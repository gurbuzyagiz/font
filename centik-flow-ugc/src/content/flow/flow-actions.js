/* Çentik UGC Studio — Google Flow üzerindeki eylemler. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  if (CENTIK.flowActions) return;
  const dom = CENTIK.dom;
  const util = CENTIK.util;
  const sel = CENTIK.flowSel;
  const K = CENTIK.K;

  /* ------------------------------------------------------------------ */
  /* Durum                                                               */
  /* ------------------------------------------------------------------ */

  function isProjectView() {
    return /\/project\//.test(location.href) || !!sel.resolve('promptInput');
  }

  function busy() {
    const stop = sel.resolve('stopGeneration');
    if (stop) return true;
    const bars = dom.deepQueryAll('[role="progressbar"]').filter(dom.visible);
    if (bars.length) return true;
    const txt = dom.findText(['oluşturuluyor', 'üretiliyor', 'generating', 'creating', 'işleniyor', 'processing', 'rendering']);
    return !!txt;
  }

  function mediaCount() {
    const videos = dom.deepQueryAll('video').filter(dom.visible).length;
    const imgs = dom
      .deepQueryAll('img')
      .filter((el) => dom.visible(el) && el.naturalWidth > 180 && el.naturalHeight > 180).length;
    return { videos, images: imgs, total: videos + imgs };
  }

  function status() {
    const counts = mediaCount();
    // Ayar paneli açıkken "onayla" metni yanlış pozitif verebilir; onu ayıklıyoruz.
    const settingsOpen = !!sel.resolve('agentSettingsDialog');
    return {
      ok: true,
      url: location.href,
      title: document.title,
      projectView: isProjectView(),
      busy: busy(),
      needsApproval: !settingsOpen && !!sel.resolve('approveGeneration'),
      hasPromptInput: !!sel.resolve('promptInput'),
      settingsDialogOpen: settingsOpen,
      media: counts
    };
  }

  function probe() {
    const found = {};
    for (const key of sel.keys()) {
      const el = sel.resolve(key);
      found[key] = el ? dom.describe(el) : null;
    }
    return { ok: true, url: location.href, found, candidates: dom.candidates(90), taught: sel.taughtMap() };
  }

  /* ------------------------------------------------------------------ */
  /* Proje                                                               */
  /* ------------------------------------------------------------------ */

  async function newProject(payload) {
    const name = String((payload && payload.name) || '').trim();
    const beforeUrl = location.href;

    const btn = sel.resolve('newProject');
    if (!btn) {
      if (isProjectView()) {
        return { ok: true, skipped: true, note: 'Zaten bir proje görünümündesin; "Yeni proje" düğmesi görünmüyor.', url: location.href };
      }
      throw new Error('"Yeni proje" düğmesi bulunamadı. Flow ana ekranında olduğundan emin ol veya panelden "Öğret" ile düğmeyi göster.');
    }
    await dom.click(btn);
    await util.sleep(900);

    // İsim alanı çıktıysa doldur.
    const input = sel.resolve('projectNameInput');
    if (input && name) {
      await dom.typeInto(input, name);
      const confirm = sel.resolve('projectCreateConfirm');
      if (confirm) await dom.click(confirm);
      else dom.pressKey(input, 'Enter');
      await util.sleep(900);
    }

    // Proje görünümüne geçti mi?
    const entered = await util
      .waitUntil(() => (location.href !== beforeUrl && isProjectView()) || isProjectView(), {
        timeout: 15000,
        interval: 500,
        label: 'proje görünümü'
      })
      .catch(() => false);

    return {
      ok: true,
      entered: !!entered,
      url: location.href,
      renamed: !!(input && name),
      note: entered ? 'Proje açıldı.' : 'Proje görünümü doğrulanamadı, panelden kontrol et.'
    };
  }

  /* Proje adını sonradan değiştirmeyi dener (başlık alanına tıklayıp yazar). */
  async function renameProject(name) {
    const heading = dom.find({ css: '[contenteditable="true"], input[type="text"]', filter: (el) => dom.visible(el) });
    if (!heading) return { ok: false, error: 'Proje adı alanı bulunamadı' };
    await dom.click(heading);
    await dom.typeInto(heading, name);
    dom.pressKey(heading, 'Enter');
    return { ok: true };
  }

  /* ------------------------------------------------------------------ */
  /* Ajan ayarları                                                       */
  /* ------------------------------------------------------------------ */

  async function openSettingsDialog() {
    let dialog = sel.resolve('agentSettingsDialog');
    if (dialog) return dialog;
    const btn = sel.resolve('agentSettingsOpen');
    if (!btn) throw new Error('"Ajan ayarları" düğmesi bulunamadı. Panelden "Öğret" ile gösterebilirsin.');
    await dom.click(btn);
    dialog = await util
      .waitUntil(() => sel.resolve('agentSettingsDialog'), { timeout: 8000, interval: 300, label: 'ajan ayarları paneli' })
      .catch(() => null);
    if (!dialog) {
      // Panel role="dialog" değilse: başlığın en yakın kapsayıcısını kullan.
      const heading = dom.findText(['ajan ayarları', 'agent settings']);
      if (heading) {
        let node = heading;
        for (let i = 0; i < 6 && node.parentElement; i++) node = node.parentElement;
        dialog = node;
      }
    }
    if (!dialog) throw new Error('Ajan ayarları paneli açılamadı.');
    return dialog;
  }

  /* Panel içindeki öğeleri belge sırasına göre bölümlere ayırır. */
  function sectionSplitter(dialog) {
    const order = Array.from(dialog.querySelectorAll('*'));
    const idx = (el) => order.indexOf(el);
    const imgHeading = sel.resolve('imageSectionHeading', { scope: dialog });
    const vidHeading = sel.resolve('videoSectionHeading', { scope: dialog });
    const imgIdx = imgHeading ? idx(imgHeading) : -1;
    const vidIdx = vidHeading ? idx(vidHeading) : -1;
    return {
      order,
      imgIdx,
      vidIdx,
      inImage(el) {
        const i = idx(el);
        if (i < 0) return false;
        if (imgIdx < 0) return vidIdx < 0 ? true : i < vidIdx;
        if (vidIdx < 0) return i > imgIdx;
        return i > imgIdx && i < vidIdx;
      },
      inVideo(el) {
        const i = idx(el);
        if (i < 0) return false;
        if (vidIdx < 0) return false;
        return i > vidIdx;
      }
    };
  }

  async function setApproval(dialog, mode) {
    const key = mode === 'never' ? 'approvalNever' : 'approvalAlways';
    const target = sel.resolve(key, { scope: dialog });
    if (!target) return { ok: false, error: `Onay seçeneği bulunamadı (${mode})` };
    // Zaten seçili mi?
    const row = target.closest ? target.closest('[role="radio"], label, li, div') || target : target;
    const already =
      (row.getAttribute && row.getAttribute('aria-checked') === 'true') ||
      /radio_button_checked/.test(dom.textOf(row));
    if (already) return { ok: true, already: true };
    await dom.click(target);
    return { ok: true };
  }

  async function pickRatio(dialog, split, which, ratio) {
    const lig = util.ratioLigature(ratio); // crop_9_16
    const all = dom.findAll({ scope: dialog, texts: [ratio, lig] }) || [];
    const scoped = all.filter((el) => (which === 'image' ? split.inImage(el) : split.inVideo(el)));
    const pool = scoped.length ? scoped : all;
    const el = dom.pickBest(pool);
    if (!el) return { ok: false, error: `${which}: ${ratio} seçeneği bulunamadı` };
    await dom.click(el);
    return { ok: true, picked: dom.describe(el) };
  }

  async function pickCount(dialog, split, which, count) {
    const label = 'x' + String(count);
    const all = (dom.findAll({ scope: dialog, texts: [label], exact: true }) || []).filter((el) => {
      const t = util.norm(dom.textOf(el));
      return t === util.norm(label);
    });
    const scoped = all.filter((el) => (which === 'image' ? split.inImage(el) : split.inVideo(el)));
    const pool = scoped.length ? scoped : all;
    const el = dom.pickBest(pool);
    if (!el) return { ok: false, error: `${which}: ${label} seçeneği bulunamadı` };
    await dom.click(el);
    return { ok: true, picked: dom.describe(el) };
  }

  function modelTokens(model) {
    const m = util.norm(model);
    const list = [model, m];
    if (m.indexOf('nano banana') !== -1) list.push('nano banana pro', 'nano banana');
    if (m.indexOf('omni') !== -1) list.push('omni 1.1 flash', 'omni flash', 'omni');
    return Array.from(new Set(list.filter(Boolean)));
  }

  async function pickModel(dialog, split, which, model) {
    const tokens = modelTokens(model);
    // 1) Bölümdeki açılır menü tetikleyicisini bul (mevcut model adı veya arrow_drop_down).
    const triggers = (dom.findAll({ scope: dialog, ligature: ['arrow_drop_down', 'expand_more'] }) || []).filter((el) =>
      which === 'image' ? split.inImage(el) : split.inVideo(el)
    );
    let trigger = dom.pickBest(triggers);
    if (!trigger) {
      const byName = (dom.findAll({ scope: dialog, texts: tokens }) || []).filter((el) =>
        which === 'image' ? split.inImage(el) : split.inVideo(el)
      );
      trigger = dom.pickBest(byName);
    }
    if (!trigger) return { ok: false, error: `${which}: model menüsü bulunamadı` };

    // Zaten doğru model seçiliyse dokunma.
    if (dom.matches(trigger, tokens)) return { ok: true, already: true, picked: dom.describe(trigger) };

    await dom.click(trigger);
    await util.sleep(500);

    // 2) Menü belge kökünde açılmış olabilir; tüm sayfada ara.
    const option = await util
      .waitUntil(
        () => {
          const opts = dom.findAll({ texts: tokens }) || [];
          const menuOpts = opts.filter((el) => {
            const role = el.getAttribute && el.getAttribute('role');
            return role === 'option' || role === 'menuitem' || role === 'menuitemradio' || el.closest('[role="listbox"],[role="menu"]');
          });
          return dom.pickBest(menuOpts.length ? menuOpts : opts.filter((el) => el !== trigger));
        },
        { timeout: 6000, interval: 300, label: `${which} model seçeneği` }
      )
      .catch(() => null);

    if (!option) {
      dom.pressKey(document.activeElement, 'Escape');
      return { ok: false, error: `${which}: "${model}" seçeneği menüde bulunamadı` };
    }
    await dom.click(option);
    await util.sleep(300);
    return { ok: true, picked: dom.describe(option) };
  }

  async function applySettings(payload) {
    const cfg = (payload && payload.settings) || {};
    const applied = [];
    const failed = [];
    const dialog = await openSettingsDialog();
    await util.sleep(400);
    const split = sectionSplitter(dialog);

    const record = (name, res) => {
      if (res && res.ok) applied.push(`${name}${res.already ? ' (zaten ayarlı)' : ''}`);
      else failed.push(`${name}: ${(res && res.error) || 'bilinmeyen hata'}`);
    };

    record('Onay = ' + (cfg.approval === 'never' ? 'Hiçbir zaman' : 'Her zaman'), await setApproval(dialog, cfg.approval || 'always'));

    const img = cfg.image || {};
    record('Görüntü oranı ' + (img.ratio || '9:16'), await pickRatio(dialog, split, 'image', img.ratio || '9:16'));
    record('Görüntü adedi x' + (img.count || 1), await pickCount(dialog, split, 'image', img.count || 1));
    record('Görüntü modeli ' + (img.model || 'Nano Banana Pro'), await pickModel(dialog, split, 'image', img.model || 'Nano Banana Pro'));

    const vid = cfg.video || {};
    record('Video oranı ' + (vid.ratio || '9:16'), await pickRatio(dialog, split, 'video', vid.ratio || '9:16'));
    record('Video adedi x' + (vid.count || 1), await pickCount(dialog, split, 'video', vid.count || 1));
    record('Video modeli ' + (vid.model || 'Omni 1.1 Flash'), await pickModel(dialog, split, 'video', vid.model || 'Omni 1.1 Flash'));

    // Paneli kapat
    const close = sel.resolve('dialogClose', { scope: dialog }) || sel.resolve('dialogClose');
    if (close) {
      await dom.click(close);
    } else {
      dom.pressKey(document.activeElement, 'Escape');
    }
    await util.sleep(300);

    return { ok: failed.length === 0, applied, failed, note: failed.length ? 'Bazı ayarlar elle kontrol edilmeli.' : 'Tüm ajan ayarları uygulandı.' };
  }

  /* ------------------------------------------------------------------ */
  /* Dosya yükleme                                                       */
  /* ------------------------------------------------------------------ */

  async function loadFiles(ids) {
    const files = [];
    const index = (await chrome.storage.local.get(K.SK.ASSET_INDEX))[K.SK.ASSET_INDEX] || [];
    for (const id of ids) {
      const meta = index.find((a) => a.id === id);
      if (!meta) continue;
      const store = await chrome.storage.local.get(K.SK.ASSET_PREFIX + id);
      const dataUrl = store[K.SK.ASSET_PREFIX + id];
      if (!dataUrl) continue;
      files.push({ meta, file: dom.dataUrlToFile(dataUrl, meta.name, meta.type) });
    }
    return files;
  }

  async function uploadAssets(payload) {
    const ids = (payload && payload.ids) || [];
    if (!ids.length) return { ok: true, uploaded: [], note: 'Yüklenecek dosya yok.' };
    const loaded = await loadFiles(ids);
    if (!loaded.length) return { ok: false, error: 'Kayıtlı dosya verisi okunamadı.' };
    const files = loaded.map((x) => x.file);

    // 1) Gizli input[type=file] varsa doğrudan kullan (native pencere açılmaz).
    let input = sel.resolve('fileInput');
    if (input) {
      await dom.setInputFiles(input, files);
      await util.sleep(1200);
      return { ok: true, method: 'input', uploaded: loaded.map((x) => x.meta.name) };
    }

    // 2) Sürükle-bırak alanı
    const zone = sel.resolve('dropZone') || sel.resolve('promptInput') || document.body;
    if (zone) {
      await dom.dropFiles(zone, files);
      await util.sleep(1200);
      input = sel.resolve('fileInput');
      const after = mediaCount();
      if (!input) {
        return { ok: true, method: 'drop', uploaded: loaded.map((x) => x.meta.name), media: after };
      }
    }

    // 3) "Ekle" düğmesine tıkla, sonra input'u tekrar dene.
    const add = sel.resolve('addIngredient');
    if (add) {
      await dom.click(add);
      await util.sleep(900);
      input = await util.waitUntil(() => sel.resolve('fileInput'), { timeout: 5000, interval: 300, label: 'dosya girişi' }).catch(() => null);
      if (input) {
        await dom.setInputFiles(input, files);
        await util.sleep(1200);
        return { ok: true, method: 'input-after-click', uploaded: loaded.map((x) => x.meta.name) };
      }
    }
    throw new Error('Dosya yükleme alanı bulunamadı. Flow\'da referans/ingredient panelini aç, sonra bu adımı tekrar dene (veya "Öğret" ile alanı göster).');
  }

  /* ------------------------------------------------------------------ */
  /* Prompt gönderme ve üretim                                           */
  /* ------------------------------------------------------------------ */

  async function submitPrompt(payload) {
    const text = String((payload && payload.text) || '');
    if (!text.trim()) throw new Error('Boş prompt gönderilemez.');
    const input = await sel.require('promptInput', { timeout: 15000 });
    await dom.typeInto(input, text);
    await util.sleep(400);

    const before = mediaCount();
    let sent = false;
    const send = sel.resolve('promptSend');
    if (send && dom.enabled(send)) {
      await dom.click(send);
      sent = true;
    } else {
      dom.pressKey(input, 'Enter');
      sent = true;
    }
    await util.sleep(1200);

    return {
      ok: true,
      sent,
      before,
      needsApproval: !!sel.resolve('approveGeneration'),
      busy: busy(),
      note: sent ? 'Prompt gönderildi.' : 'Prompt gönderilemedi.'
    };
  }

  async function approve() {
    const btn = sel.resolve('approveGeneration');
    if (!btn) return { ok: false, error: 'Onay düğmesi görünmüyor.' };
    await dom.click(btn);
    await util.sleep(800);
    return { ok: true, busy: busy() };
  }

  async function saveFrame() {
    const btn = sel.resolve('saveFrame');
    if (!btn) {
      throw new Error('"Kareyi kaydet / Save frame" düğmesi bulunamadı. Videoyu aç, iyi bir karede duraklat ve düğmeyi göster (Öğret) veya elle kaydet.');
    }
    await dom.click(btn);
    await util.sleep(900);
    return { ok: true };
  }

  async function openSceneBuilder() {
    const btn = sel.resolve('sceneBuilder');
    if (!btn) throw new Error('SceneBuilder düğmesi bulunamadı.');
    await dom.click(btn);
    await util.sleep(1200);
    return { ok: true, url: location.href };
  }

  CENTIK.flowActions = {
    status,
    probe,
    newProject,
    renameProject,
    applySettings,
    uploadAssets,
    submitPrompt,
    approve,
    saveFrame,
    openSceneBuilder,
    busy,
    mediaCount,
    isProjectView
  };
})();
