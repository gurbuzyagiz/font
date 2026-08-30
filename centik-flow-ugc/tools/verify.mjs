/* Çentik UGC Studio — kendi kendini denetleme aracı.
 *
 * Ne yapar:
 *  1. manifest.json şemasını ve referans verdiği tüm dosyaların varlığını kontrol eder
 *  2. Tüm .js dosyalarını sözdizimi açısından derler
 *  3. HTML'deki <script src> ve <link href> yollarını doğrular
 *  4. Ortak + arka plan + içerik modüllerini sahte bir chrome/DOM ortamında yükler
 *  5. Prompt motoru ve shot plan doğrulayıcısını gerçek veriyle çalıştırır
 *
 * Kullanım: node tools/verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createEnv, LOAD_ORDER, ROOT } from './sandbox.mjs';
const problems = [];
const notes = [];

function fail(msg) {
  problems.push(msg);
}
function ok(msg) {
  notes.push(msg);
}
function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

/* ---------- 1. manifest ---------- */
let manifest;
try {
  manifest = JSON.parse(read('manifest.json'));
  ok('manifest.json ayrıştırıldı');
} catch (err) {
  fail('manifest.json okunamadı: ' + err.message);
  report();
}

if (manifest.manifest_version !== 3) fail('manifest_version 3 olmalı');
for (const key of ['name', 'version', 'description', 'permissions', 'host_permissions', 'background', 'icons']) {
  if (!manifest[key]) fail(`manifest.${key} eksik`);
}

const referenced = new Set();
function requireFile(rel, where) {
  referenced.add(rel);
  if (!exists(rel)) fail(`${where} -> dosya yok: ${rel}`);
}

requireFile(manifest.background.service_worker, 'background.service_worker');
requireFile(manifest.side_panel.default_path, 'side_panel.default_path');
for (const [size, p] of Object.entries(manifest.icons)) requireFile(p, `icons.${size}`);
for (const [size, p] of Object.entries((manifest.action && manifest.action.default_icon) || {})) requireFile(p, `action.icon.${size}`);
for (const cs of manifest.content_scripts || []) {
  for (const j of cs.js || []) requireFile(j, `content_scripts(${cs.matches[0]}).js`);
  for (const c of cs.css || []) requireFile(c, `content_scripts(${cs.matches[0]}).css`);
  if (!cs.matches || !cs.matches.length) fail('content_scripts girdisinde matches yok');
}

/* ---------- 2. sözdizimi ---------- */
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}
const allFiles = walk(ROOT).filter((f) => !f.includes(`${path.sep}.git${path.sep}`));
const jsFiles = allFiles.filter((f) => f.endsWith('.js'));
for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  try {
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: rel });
  } catch (err) {
    fail(`Sözdizimi hatası: ${rel} — ${err.message}`);
  }
}
ok(`${jsFiles.length} JavaScript dosyası derlendi`);

/* ---------- 3. HTML referansları ---------- */
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));
for (const file of htmlFiles) {
  const rel = path.relative(ROOT, file);
  const html = fs.readFileSync(file, 'utf8');
  const dir = path.dirname(file);
  const refs = [...html.matchAll(/<script[^>]*src="([^"]+)"/g), ...html.matchAll(/<link[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^https?:/.test(ref)) {
      fail(`${rel}: uzak kaynak kullanılamaz (MV3 CSP): ${ref}`);
      continue;
    }
    const target = path.resolve(dir, ref);
    if (!fs.existsSync(target)) fail(`${rel}: bulunamayan kaynak ${ref}`);
    referenced.add(path.relative(ROOT, target));
  }
  if (/on(click|load|change)=/.test(html)) fail(`${rel}: satır içi olay işleyicisi MV3 CSP'de çalışmaz`);
}
ok(`${htmlFiles.length} HTML dosyası denetlendi`);

/* ---------- 4. sahte ortamda yükleme ---------- */
const env = createEnv();
for (const e of env.errors) fail('Yüklenemedi: ' + e);
ok(`${LOAD_ORDER.length} modül sahte ortamda yüklendi`);

const C = env.CENTIK;
if (!C) fail('CENTIK ad alanı oluşmadı');

/* ---------- 5. işlevsel kontroller ---------- */
async function functional() {
  if (!C) return;

  for (const ns of ['K', 'util', 'store', 'prompts', 'shotplan', 'tabs', 'docs', 'chatgpt', 'flow', 'orchestrator', 'dom', 'flowSel', 'flowActions', 'picker']) {
    if (!C[ns]) fail(`CENTIK.${ns} tanımlanmadı`);
  }

  // Seçici kayıt defteri ile panel etiketleri aynı anahtarlara sahip mi?
  const regKeys = new Set(C.flowSel.keys());
  const labelKeys = new Set(Object.keys(C.K.FLOW_TARGETS));
  for (const k of regKeys) if (!labelKeys.has(k)) fail(`FLOW_TARGETS içinde eksik seçici etiketi: ${k}`);
  for (const k of labelKeys) if (!regKeys.has(k)) fail(`Seçici kayıt defterinde olmayan etiket: ${k}`);
  ok(`${regKeys.size} Flow seçicisi ve panel etiketi eşleşti`);

  // Pipeline adımları ve başlıkları
  const order = C.orchestrator.ORDER;
  if (order.length !== 14) fail(`Adım sayısı beklenenden farklı: ${order.length}`);
  for (const s of order) if (!C.K.STEP_TITLES[s]) fail(`Adım başlığı yok: ${s}`);
  ok(`${order.length} adımlık üretim hattı doğrulandı`);

  // Ayar varsayılanları kullanıcı isteğine uyuyor mu?
  const settings = await C.store.getSettings();
  const expect = [
    [settings.approval, 'always', 'onay = Her zaman'],
    [settings.image.ratio, '9:16', 'görüntü oranı'],
    [settings.video.ratio, '9:16', 'video oranı'],
    [settings.image.model, 'Nano Banana Pro', 'görüntü modeli'],
    [settings.video.model, 'Omni 1.1 Flash', 'video modeli'],
    [settings.contentLanguage, 'tr', 'içerik dili'],
    [settings.promptLanguage, 'en', 'prompt dili'],
    [settings.autoUploadAssets, true, 'otomatik dosya yükleme']
  ];
  for (const [got, want, label] of expect) {
    if (got !== want) fail(`Varsayılan ayar yanlış (${label}): ${got} ≠ ${want}`);
  }
  ok('Varsayılan ajan ayarları doğrulandı (9:16 · Nano Banana Pro · Omni 1.1 Flash · Her zaman onay)');

  // Prompt motoru
  const scenario = C.prompts.scenarioPrompt({ brief: '', guide: '', settings });
  if (scenario.length < 800) fail('Senaryo promptu beklenenden kısa');
  if (!/ÇIKTI FORMATI/.test(scenario)) fail('Senaryo promptunda çıktı formatı yok');
  const planPrompt = C.prompts.shotplanPrompt({ script: 'test', settings, assets: [] });
  if (!/ZORUNLU KURALLAR/.test(planPrompt)) fail('Shot plan promptunda kurallar bölümü yok');
  if (!/9:16/.test(planPrompt)) fail('Shot plan promptunda 9:16 geçmiyor');
  ok('Prompt motoru çıktıları üretildi');

  // Shot plan normalizasyonu: eksik bir plan tam ve geçerli hale gelmeli
  const raw = {
    projectName: 'ÇENTİK UGC 001 — Paper Card',
    shots: [
      { id: 'SHOT 01', beat: 'Hook', seconds: 8, dialogueTr: 'Kağıt kahve kartlarını sürekli kaybeden tek kişi ben miyim?' },
      { id: 'SHOT 02', beat: 'Keşif', seconds: 8, dialogueTr: 'Geçen gün kafede Çentik diye bir şey gördüm.' }
    ]
  };
  const normalized = C.shotplan.normalize(raw, settings);
  const errors = C.shotplan.validate(normalized);
  if (errors.length) fail('Normalize edilen plan geçersiz: ' + errors.join(' | '));
  if (!normalized.shots[0].flowPrompt.includes('says exactly')) fail('Üretilen Flow promptunda diyalog kalıbı yok');
  if (!normalized.shots[0].flowPrompt.includes(raw.shots[0].dialogueTr)) fail('Türkçe replik prompta girmemiş');
  if (!/EXCLUSIONS/.test(normalized.shots[0].flowPrompt)) fail('Prompt negatif bloğu içermiyor');
  if (!normalized.shots[1].useStartFrameFromPreviousShot) fail('İkinci klip start frame kullanmıyor');
  ok('Shot plan normalizasyonu ve doğrulaması çalışıyor');

  // Geçersiz planı yakalıyor mu?
  const badErrors = C.shotplan.validate({ projectName: '', shots: [{ id: 'X', dialogueTr: '', flowPrompt: 'kısa' }] });
  if (badErrors.length < 3) fail('Doğrulayıcı bozuk planı yakalamıyor');
  ok('Doğrulayıcı bozuk planı reddetti (' + badErrors.length + ' hata)');

  // JSON çıkarıcı
  const extracted = C.util.extractJson('bla bla\n```json\n{"a":{"b":[1,2]}}\n```\nson');
  if (!extracted || extracted.a.b[1] !== 2) fail('extractJson kod bloğunu ayrıştıramadı');
  const extracted2 = C.util.extractJson('Cevap: {"x": "}{ tuzak", "y": 3} bitti');
  if (!extracted2 || extracted2.y !== 3) fail('extractJson gömülü JSON nesnesini ayrıştıramadı');
  ok('JSON ayrıştırıcı (kod bloğu + gömülü nesne) doğrulandı');

  // Türkçe normalizasyon
  if (C.util.norm('Ajan Ayarları') !== 'ajan ayarlari') fail('Türkçe normalizasyon hatalı: ' + C.util.norm('Ajan Ayarları'));
  if (C.util.ratioLigature('9:16') !== 'crop_9_16') fail('Oran ligature dönüşümü hatalı');
  if (C.util.docIdFrom('https://docs.google.com/document/d/1MZC2kCmIuMUDX2ctVE1PELXGdB1b1EcUZUT9DnlwHq4/edit?tab=t.0') !== '1MZC2kCmIuMUDX2ctVE1PELXGdB1b1EcUZUT9DnlwHq4') {
    fail('Doküman kimliği çıkarılamadı');
  }
  ok('Metin yardımcıları (Türkçe normalizasyon, oran, doküman kimliği) doğrulandı');

  // Depolama katmanı
  await C.store.saveRun(Object.assign(C.store.emptyRun(), { id: 'r1', projectName: 'Test' }));
  const run = await C.store.getRun();
  if (run.projectName !== 'Test') fail('Run kaydı okunamadı');
  await C.store.addAsset({ name: 'stamp.png', type: 'image/png', size: 10, role: 'product', handle: '@CentikStamp' }, 'data:image/png;base64,AA==');
  const assets = await C.store.listAssets();
  if (assets.length !== 1 || assets[0].handle !== '@CentikStamp') fail('Varlık kaydı çalışmıyor');
  ok('Kalıcı depolama katmanı çalışıyor');

  // Markdown paketi
  const md = C.shotplan.toMarkdown(normalized, run);
  if (!md.includes('SHOT 01') || !md.includes('Final edit kontrol listesi')) fail('Üretim paketi markdown eksik');
  ok('Üretim paketi (Markdown) üretildi');

  // Kaynakta kullanılan sabit adları gerçekten tanımlı mı? (yazım hatası avı)
  const namespaces = { MSG: C.K.MSG, STEP: C.K.STEP, STATUS: C.K.STATUS, STEP_STATE: C.K.STEP_STATE, SK: C.K.SK, TIMEOUT: C.K.TIMEOUT, FLOW_TARGETS: C.K.FLOW_TARGETS };
  let refCount = 0;
  for (const file of jsFiles) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (rel.startsWith('tools/')) continue;
    const src = fs.readFileSync(file, 'utf8');
    for (const [ns, table] of Object.entries(namespaces)) {
      const re = new RegExp(`K\\.${ns}\\.([A-Z_a-z][A-Za-z0-9_]*)`, 'g');
      for (const m of src.matchAll(re)) {
        refCount++;
        if (!(m[1] in table)) fail(`${rel}: tanımsız sabit K.${ns}.${m[1]}`);
      }
    }
  }
  ok(`${refCount} sabit referansı doğrulandı`);

  // Mesaj sabitleri benzersiz mi?
  const values = Object.values(C.K.MSG);
  if (new Set(values).size !== values.length) fail('Mesaj tipi sabitleri benzersiz değil');
  ok(`${values.length} mesaj tipi benzersiz`);
}

/* ---------- 6. içerik betiği bağımlılık sırası ---------- */
for (const cs of manifest.content_scripts || []) {
  const js = cs.js || [];
  const idx = (f) => js.indexOf(f);
  if (idx('src/common/constants.js') !== 0) fail(`content_scripts(${cs.matches[0]}): constants.js ilk sırada olmalı`);
  if (idx('src/common/util.js') < 0 || idx('src/common/util.js') < idx('src/common/constants.js')) {
    fail(`content_scripts(${cs.matches[0]}): util.js sırası yanlış`);
  }
  const core = idx('src/content/shared/cs-core.js');
  const domIdx = idx('src/content/shared/cs-dom.js');
  if (core < 0 || domIdx < 0 || domIdx < core) fail(`content_scripts(${cs.matches[0]}): cs-core/cs-dom sırası yanlış`);
}
ok('İçerik betiği yükleme sırası doğrulandı');

/* manifest içerik betikleri ile tabs.js yeniden enjeksiyon listesi birebir aynı olmalı */
if (C && C.tabs) {
  const bySite = {
    flow: manifest.content_scripts.find((c) => c.matches.some((m) => m.includes('labs.google'))),
    chatgpt: manifest.content_scripts.find((c) => c.matches.some((m) => m.includes('chatgpt.com'))),
    docs: manifest.content_scripts.find((c) => c.matches.some((m) => m.includes('docs.google.com')))
  };
  for (const [site, cs] of Object.entries(bySite)) {
    if (!cs) {
      fail(`manifest içinde ${site} için content_scripts girdisi yok`);
      continue;
    }
    const injected = C.tabs.SITES[site].js;
    if (JSON.stringify(injected) !== JSON.stringify(cs.js)) {
      fail(`${site}: manifest ve tabs.js betik listeleri farklı\n      manifest: ${cs.js.join(', ')}\n      tabs.js : ${injected.join(', ')}`);
    }
    const injectedCss = C.tabs.SITES[site].css || [];
    if (JSON.stringify(injectedCss) !== JSON.stringify(cs.css || [])) {
      fail(`${site}: manifest ve tabs.js CSS listeleri farklı`);
    }
  }
  ok('manifest ve yeniden enjeksiyon listeleri eşleşiyor');
}

/* ---------- 7. kullanılmayan / eksik dosya ---------- */
const srcFiles = allFiles
  .map((f) => path.relative(ROOT, f))
  .filter((f) => f.startsWith('src' + path.sep) || f.startsWith('icons' + path.sep))
  .map((f) => f.split(path.sep).join('/'));
for (const f of srcFiles) {
  if (f.endsWith('.js') || f.endsWith('.css') || f.endsWith('.png') || f.endsWith('.html')) {
    const isBg = manifest.background.service_worker === f;
    const imported = read(manifest.background.service_worker).includes(`/${f}`);
    if (!referenced.has(f) && !isBg && !imported) {
      fail(`Hiçbir yerden referans verilmeyen dosya: ${f}`);
    }
  }
}
ok('Tüm kaynak dosyalar bir yerden referanslı');

function report() {
  console.log('');
  console.log('  Çentik UGC Studio — doğrulama');
  console.log('  ' + '─'.repeat(46));
  for (const n of notes) console.log('  ✓ ' + n);
  if (problems.length) {
    console.log('');
    for (const p of problems) console.log('  ✗ ' + p);
    console.log('');
    console.log(`  ${problems.length} sorun bulundu.`);
    process.exit(1);
  }
  console.log('');
  console.log('  Tüm kontroller geçti.');
  process.exit(0);
}

await functional();
report();
