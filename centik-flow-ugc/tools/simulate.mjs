/* Çentik UGC Studio — uçtan uca üretim hattı simülasyonu.
 *
 * Google Flow, ChatGPT ve Google Docs katmanları sahte sürümlerle değiştirilir;
 * orkestratörün gerçek mantığı baştan sona çalıştırılır.
 *
 * Kullanım: node tools/simulate.mjs
 */
import { createEnv } from './sandbox.mjs';

const problems = [];
const steps = [];
function check(cond, message) {
  if (!cond) problems.push(message);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SCENARIO = `## SENARYO
**Hook:** "Kağıt kahve kartlarını sürekli kaybeden tek kişi ben miyim?"
**Keşif:** "Geçen gün kafede Çentik diye bir şey gördüm."
**Nasıl çalışıyor:** "Telefonu dokunduruyorsun, her kahvede Çentik geliyor."
**Fayda:** "Sekiz tane olunca kahven ücretsiz."
**Final:** "Ben zaten kahve içiyorum yani."`;

function buildPlan() {
  const dialogues = [
    ['SHOT 01', 'Hook', 'Kağıt kahve kartlarını sürekli kaybeden tek kişi ben miyim?'],
    ['SHOT 02', 'Keşif', 'Geçen gün kafede Çentik diye bir şey gördüm.'],
    ['SHOT 03', 'Nasıl çalışıyor', 'Telefonu dokunduruyorsun, her kahvede Çentik geliyor.'],
    ['SHOT 04', 'Fayda', 'Sekiz tane olunca kahven ücretsiz. Ben zaten kahve içiyorum yani.']
  ];
  return {
    projectName: 'ÇENTİK UGC 001 — Paper Card',
    concept: 'Kağıt kart kaybeden müşteri Çentik ile tanışıyor.',
    persona: { handle: '@EceUGC', description: 'Relatable 26-year-old Turkish woman.', imagePrompt: 'Photorealistic 9:16 portrait reference.' },
    location: { handle: '@CentikCafe01', description: 'Independent specialty cafe in Kadıköy.', imagePrompt: 'Photorealistic 9:16 cafe reference.' },
    voice: { handle: '@EceVoice', performance: 'Conversational Istanbul Turkish.', testLine: 'Kağıt kahve kartlarını sürekli kaybeden tek kişi ben miyim?' },
    shots: dialogues.map(([id, beat, line], i) => ({
      id,
      beat,
      seconds: 8,
      dialogueTr: line,
      ingredients: ['@EceUGC', '@CentikCafe01'],
      useStartFrameFromPreviousShot: i > 0,
      saveFrameAs: `@UGC01_${id.replace(' ', '')}_End`,
      flowPrompt: [
        'FORMAT', 'Vertical 9:16 authentic smartphone UGC video.',
        'CHARACTER', 'Relatable 26-year-old Turkish woman, natural skin texture, minimal makeup.',
        'LOCATION', 'Independent specialty coffee shop in Kadıköy, Istanbul.',
        'CAMERA', 'Handheld smartphone front camera at arm length, selfie framing.',
        'ACTION', 'She talks into the phone camera.',
        'PERFORMANCE', 'Natural blinking, small pause before speaking.',
        'DIALOGUE', `She says exactly: "${line}"`,
        'AUDIO', 'Natural cafe room tone, espresso machine, no music.',
        'BRAND', 'Phone screen stays plain.',
        'STYLE', 'Authentic Turkish social media video.',
        'EXCLUSIONS', 'No cinematic commercial look. No generated subtitles. No English speech.'
      ].join('\n')
    })),
    broll: [
      { id: 'BROLL 01', seconds: 4, description: 'NFC tap close-up', ingredients: ['@CentikStamp'], flowPrompt: 'Vertical 9:16 B-roll of an NFC tap. No dialogue. EXCLUSIONS: no text.' }
    ],
    hookVariants: ['Her gün kahve içiyorsan bunu bil.'],
    captions: [{ time: '0-6', text: 'Kağıt kartları kaybeden tek kişi ben miyim?', highlight: 'BEN MİYİM' }],
    finalEdit: ['Gerçek logo', 'Gerçek UI']
  };
}

/* Sahte servisleri kur. */
function stub(C, opts = {}) {
  const log = { flow: [], gpt: [], docs: 0 };
  let mediaTotal = 0;

  C.docs.read = async () => {
    log.docs++;
    return { ok: true, text: 'Çentik marka dokümanı. '.repeat(40), method: 'stub', length: 900 };
  };

  C.chatgpt.newChat = async () => ({ tabId: 1 });
  C.chatgpt.ask = async (prompt, o) => {
    log.gpt.push((o && o.label) || '?');
    if (/kreatif direktörsün/.test(prompt)) return SCENARIO;
    if (/SHOT PLAN'a çevir/.test(prompt) || /prodüksiyon yönetmenisin/.test(prompt)) {
      return '```json\n' + JSON.stringify(buildPlan()) + '\n```';
    }
    if (/Önceki JSON çıktın geçersizdi/.test(prompt)) return '```json\n' + JSON.stringify(buildPlan()) + '\n```';
    if (/otomasyonu takıldı/.test(prompt)) return '## OLASI SEBEP\nArayüz değişmiş olabilir.\n## ŞİMDİ NE YAPMALIYIM\n1. Paneli elle aç.';
    if (/promptu düzelt/i.test(prompt)) {
      return '## DEĞİŞİKLİK\n- Dudak senkronu için replik kısaltıldı.\n## PROMPT\n' +
        ['FORMAT', 'Vertical 9:16 UGC.', 'DIALOGUE', 'She says exactly: "Kağıt kahve kartlarını sürekli kaybeden tek kişi ben miyim?"', 'EXCLUSIONS', 'No captions.'].join('\n') +
        '\n' + 'Detailed direction. '.repeat(20);
    }
    return 'ok';
  };

  C.flow.hud = async () => true;
  C.flow.status = async () => ({ ok: true, media: { total: mediaTotal, videos: mediaTotal, images: 0 }, busy: false, needsApproval: false });
  C.flow.newProject = async (name) => {
    log.flow.push('newProject:' + name);
    return { ok: true, entered: true, url: 'https://labs.google/fx/tools/flow/project/abc' };
  };
  C.flow.applySettings = async (s) => {
    log.flow.push('applySettings');
    if (opts.failSettingsOnce && !stub.settingsFailed) {
      stub.settingsFailed = true;
      throw new Error('Ajan ayarları paneli açılamadı.');
    }
    log.flow.lastSettings = s;
    return { ok: true, applied: ['Onay = Her zaman', 'Görüntü oranı 9:16', 'Video modeli Omni 1.1 Flash'], failed: [] };
  };
  C.flow.uploadAssets = async (ids) => {
    log.flow.push('uploadAssets:' + ids.length);
    return { ok: true, method: 'input', uploaded: ['stamp.png'] };
  };
  C.flow.submitPrompt = async (text) => {
    log.flow.push('submit:' + String(text).slice(0, 12).replace(/\n/g, ' '));
    mediaTotal++;
    return { ok: true, sent: true };
  };
  C.flow.waitForGeneration = async () => ({ ok: true, status: { media: { total: mediaTotal } } });
  C.flow.approve = async () => ({ ok: true });
  C.flow.saveFrame = async () => {
    log.flow.push('saveFrame');
    return { ok: true };
  };
  C.flow.openSceneBuilder = async () => {
    log.flow.push('sceneBuilder');
    return { ok: true };
  };
  return log;
}

/* Durum durulana kadar bekle (pump asenkron çalışır). */
async function settle(C, maxMs = 5000) {
  const K = C.K;
  const started = Date.now();
  let last = '';
  while (Date.now() - started < maxMs) {
    const run = await C.store.getRun();
    const sig = `${run.status}|${run.stepIndex}|${run.shotIndex}|${run.shotPhase}|${run.pending ? run.pending.id : ''}`;
    const diagnosing = !!(run.pending && run.pending.diagnosing);
    if (run.status !== K.STATUS.RUNNING && !diagnosing && sig === last) return run;
    last = sig;
    await sleep(25);
  }
  return C.store.getRun();
}

function pickAction(run, plan) {
  const ids = (run.pending.actions || []).map((a) => a.id);
  for (const preferred of plan) if (ids.includes(preferred)) return preferred;
  return ids[0];
}

/* ------------------------------------------------------------------ */
/* Senaryo A — mutlu yol (kullanıcı her adımı onaylar)                 */
/* ------------------------------------------------------------------ */
async function scenarioHappyPath() {
  const { CENTIK: C, errors } = createEnv();
  check(!errors.length, 'Modüller yüklenemedi: ' + errors.join(', '));
  const K = C.K;
  const log = stub(C);
  stub.settingsFailed = false;

  await C.store.addAsset({ name: 'centik-stamp.png', type: 'image/png', size: 1024, role: 'product', handle: '@CentikStamp' }, 'data:image/png;base64,AA==');

  await C.orchestrator.start({ fresh: true });

  let usedFixPrompt = false;
  let guard = 0;
  let run = await settle(C);
  while (run.status !== K.STATUS.DONE && guard++ < 120) {
    if (run.pending) {
      const card = run.pending;
      let action;
      if (card.title.includes('kontrol et ve kilitle') && !usedFixPrompt) {
        action = 'fix_prompt'; // ilk klipte ChatGPT ile prompt düzeltme yolunu dene
        usedFixPrompt = true;
      } else {
        action = pickAction(run, ['lock', 'save_frame_auto', 'continue', 'finish']);
      }
      steps.push(`${card.title} → ${action}`);
      if (process.env.CENTIK_DEBUG) console.log('[dbg]', run.status, run.stepIndex, card.title, '->', action);
      await C.orchestrator.resolve(action, action === 'fix_prompt' ? 'dudak senkronu bozuk' : '');
    } else if (run.status === K.STATUS.BLOCKED) {
      check(false, 'Mutlu yolda takılma olmamalıydı: ' + run.lastError);
      break;
    } else {
      if (process.env.CENTIK_DEBUG) console.log('[dbg] bekleniyor', run.status, run.stepIndex, run.shotIndex, run.shotPhase);
      await sleep(40);
    }
    run = await settle(C);
  }

  check(run.status === K.STATUS.DONE, `Hat tamamlanmadı (durum: ${run.status}, adım: ${run.stepIndex}, hata: ${run.lastError})`);
  check(guard < 120, 'Simülasyon adım sınırına takıldı (döngü riski)');

  const locked = Object.values(run.shotResults).filter((r) => r.locked).length;
  check(locked === 4, `4 klip LOCK edilmeliydi, ${locked} oldu`);

  const saveFrames = log.flow.filter((x) => x === 'saveFrame').length;
  check(saveFrames === 4, `4 kez Save Frame beklenirdi, ${saveFrames} oldu`);

  const submits = log.flow.filter((x) => x.startsWith('submit')).length;
  // 1 karakter + 1 mekan + 4 klip + 1 yeniden üretim (fix_prompt) + 1 B-roll = 8
  check(submits === 8, `8 üretim gönderimi beklenirdi, ${submits} oldu`);

  check(log.flow.some((x) => x.startsWith('newProject:ÇENTİK UGC 001')), 'Proje plandaki adla açılmadı');
  check(log.flow.includes('applySettings'), 'Ajan ayarları uygulanmadı');
  check(log.flow.includes('uploadAssets:1'), 'Kayıtlı dosya Flow\'a yüklenmedi');
  check(log.flow.includes('sceneBuilder'), 'SceneBuilder açılmadı');
  check(log.docs === 2, `2 doküman okunmalıydı, ${log.docs} okundu`);
  check(log.gpt.includes('senaryo') && log.gpt.includes('shot planı'), 'ChatGPT senaryo/plan çağrıları eksik');
  check(log.gpt.includes('prompt düzeltme'), 'ChatGPT prompt düzeltme çağrısı yapılmadı');

  const shot01 = run.shotResults['SHOT 01'];
  check(shot01 && shot01.attempts === 2, `SHOT 01 iki kez üretilmeliydi, ${shot01 && shot01.attempts} oldu`);
  check(shot01 && /Detailed direction/.test(shot01.prompt || ''), 'ChatGPT\'nin düzelttiği prompt kullanılmadı');
  check(!!run.exportMd && run.exportMd.includes('SHOT 04'), 'Üretim paketi oluşmadı');

  return { run, log };
}

/* ------------------------------------------------------------------ */
/* Senaryo B — hata yolu (Flow ayarları başarısız, ChatGPT teşhis eder)*/
/* ------------------------------------------------------------------ */
async function scenarioFailure() {
  const { CENTIK: C } = createEnv();
  const K = C.K;
  const log = stub(C, { failSettingsOnce: true });
  stub.settingsFailed = false;

  await C.orchestrator.start({ fresh: true });

  let guard = 0;
  let run = await settle(C);
  let sawBlocked = false;
  while (run.status !== K.STATUS.DONE && guard++ < 120) {
    if (process.env.CENTIK_DEBUG) console.log('[B]', run.status, run.stepIndex, run.pending ? run.pending.title : '-', run.lastError || '');
    if (run.status === K.STATUS.BLOCKED && run.pending) {
      sawBlocked = true;
      check(!!run.diagnosis, 'Takılmada ChatGPT teşhisi alınmadı');
      check(run.pending.actions.some((a) => a.id === 'retry'), 'Hata kartında "tekrar dene" yok');
      await C.orchestrator.resolve('retry', '');
    } else if (run.pending) {
      await C.orchestrator.resolve(pickAction(run, ['lock', 'save_frame_done', 'continue', 'finish']), '');
    } else {
      await sleep(40);
    }
    run = await settle(C);
  }

  check(sawBlocked, 'Ajan ayarı hatası takılma olarak raporlanmadı');
  check(run.status === K.STATUS.DONE, `Hata sonrası hat tamamlanmadı (durum: ${run.status})`);
  check(log.flow.filter((x) => x === 'applySettings').length === 2, 'Ayarlar yeniden denenmedi');
  return { run, log };
}

/* ------------------------------------------------------------------ */
/* Senaryo C — atlama ve durdurma                                      */
/* ------------------------------------------------------------------ */
async function scenarioSkipStop() {
  const { CENTIK: C } = createEnv();
  const K = C.K;
  stub(C);
  stub.settingsFailed = false;

  await C.orchestrator.start({ fresh: true });
  let run = await settle(C);
  const skipped = C.orchestrator.ORDER[run.stepIndex];
  const beforeIndex = run.stepIndex;
  await C.orchestrator.skipStep();
  await settle(C);
  run = await C.store.getRun();
  check(run.steps[skipped] && run.steps[skipped].state === K.STEP_STATE.SKIPPED, `Adım atlama çalışmadı (${skipped})`);
  check(run.stepIndex > beforeIndex, 'Atlamadan sonra hat ilerlemedi');

  await C.orchestrator.stop();
  run = await C.store.getRun();
  check(run.status === K.STATUS.STOPPED, 'Durdurma çalışmadı');
  check(run.pending === null, 'Durdurmada bekleyen kart temizlenmedi');

  await C.orchestrator.reset();
  run = await C.store.getRun();
  check(run.stepIndex === 0 && !run.plan, 'Sıfırlama çalışmadı');
  return run;
}

/* ------------------------------------------------------------------ */
/* Senaryo D — revizyon geri bildirimi promptlara geçiyor mu?          */
/* ------------------------------------------------------------------ */
async function scenarioFeedback() {
  const { CENTIK: C } = createEnv();
  const K = C.K;
  stub(C);
  stub.settingsFailed = false;

  const seen = [];
  const baseAsk = C.chatgpt.ask;
  C.chatgpt.ask = async (prompt, o) => {
    seen.push({ label: (o && o.label) || '?', prompt });
    return baseAsk(prompt, o);
  };

  await C.orchestrator.start({ fresh: true });
  let run = await settle(C);

  check(run.pending && run.pending.title === 'Senaryoyu onayla', 'Senaryo onay kartı gelmedi');
  await C.orchestrator.resolve('redo_script', 'daha kısa ve daha kuru mizahlı olsun');
  run = await settle(C);

  const scenarioAsks = seen.filter((x) => x.label === 'senaryo');
  check(scenarioAsks.length === 2, `Senaryo iki kez istenmeliydi, ${scenarioAsks.length} oldu`);
  check(/REVİZYON İSTEĞİ/.test(scenarioAsks[1].prompt), 'Revizyon isteği senaryo promptuna girmedi');
  check(/daha kuru mizahlı/.test(scenarioAsks[1].prompt), 'Kullanıcı geri bildirimi promptta yok');

  const settings = await C.store.getSettings();
  check(!/kuru mizahlı/.test(settings.extraNotes || ''), 'Geri bildirim kalıcı ayarlara sızmış');

  await C.orchestrator.resolve('continue', '');
  run = await settle(C);
  check(run.pending && run.pending.title === 'Shot planını onayla', 'Plan onay kartı gelmedi');
  await C.orchestrator.resolve('redo_plan', 'SHOT 03 daha çok ürün göstersin');
  run = await settle(C);

  const planAsks = seen.filter((x) => x.label === 'shot planı');
  check(planAsks.length === 2, `Plan iki kez istenmeliydi, ${planAsks.length} oldu`);
  check(/SHOT 03 daha çok ürün göstersin/.test(planAsks[1].prompt), 'Plan geri bildirimi promptta yok');
  return run;
}

/* ------------------------------------------------------------------ */

const started = Date.now();
const a = await scenarioHappyPath();
await scenarioFailure();
await scenarioSkipStop();
await scenarioFeedback();

console.log('');
console.log('  Çentik UGC Studio — uçtan uca simülasyon');
console.log('  ' + '─'.repeat(46));
console.log('  Senaryo A (mutlu yol) adımları:');
for (const s of steps) console.log('    · ' + s);
console.log('');
console.log('  Flow çağrıları: ' + a.log.flow.length + ' · ChatGPT çağrıları: ' + a.log.gpt.length);
console.log('  Süre: ' + (Date.now() - started) + ' ms');
console.log('');
if (problems.length) {
  for (const p of problems) console.log('  ✗ ' + p);
  console.log('');
  console.log(`  ${problems.length} sorun bulundu.`);
  process.exit(1);
}
console.log('  ✓ Dört senaryo da beklendiği gibi çalıştı.');
process.exit(0);
