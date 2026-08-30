/* Çentik UGC Studio — Google Flow arayüzü için seçici kayıt defteri.
 *
 * Flow'un DOM'u herkese açık ve sabit bir API değildir; Google arayüzü
 * güncelledikçe etiketler değişebilir. Bu yüzden her hedef için birden çok
 * strateji tanımlanır (test id → aria-label → görünen metin → Material ikon
 * ligature'ı) ve kullanıcının "Öğret" moduyla kaydettiği seçici hepsinden
 * önce gelir.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  if (CENTIK.flowSel) return;
  const dom = CENTIK.dom;
  const K = CENTIK.K;

  /* Kullanıcının öğrettiği seçiciler (chrome.storage.local'dan canlı okunur). */
  let taught = {};
  chrome.storage.local.get(K.SK.SELECTORS).then((o) => {
    taught = (o && o[K.SK.SELECTORS]) || {};
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[K.SK.SELECTORS]) {
      taught = changes[K.SK.SELECTORS].newValue || {};
    }
  });

  /* Her hedef: sırayla denenecek strateji listesi. */
  const REGISTRY = {
    newProject: {
      label: 'Yeni proje butonu',
      strategies: [
        { testid: ['new-project-button', 'create-project', 'new-project'] },
        { texts: ['yeni proje', 'new project', 'yeni bir proje', 'create new project', 'proje oluştur', 'create project'] },
        { texts: ['yeni', 'new'], ligature: ['add', 'add_circle'] }
      ]
    },
    projectNameInput: {
      label: 'Proje adı alanı',
      strategies: [
        { css: 'dialog input[type="text"], [role="dialog"] input[type="text"]' },
        { css: 'input[placeholder*="roje" i], input[placeholder*="roject" i], input[name*="name" i]' },
        { css: '[role="dialog"] textarea' }
      ]
    },
    projectCreateConfirm: {
      label: 'Proje oluştur onayı',
      strategies: [
        { texts: ['oluştur', 'create', 'kaydet', 'save', 'devam', 'continue', 'başla', 'start'], exact: true },
        { texts: ['oluştur', 'create'] }
      ]
    },

    agentSettingsOpen: {
      label: 'Ajan ayarları düğmesi',
      strategies: [
        { testid: ['agent-settings', 'settings-button'] },
        { texts: ['ajan ayarları', 'agent settings', 'ajan ayari'] },
        { ligature: ['tune'], texts: [] },
        { ligature: ['settings'] }
      ]
    },
    agentSettingsDialog: {
      label: 'Ajan ayarları paneli',
      strategies: [
        { css: '[role="dialog"]', filterText: ['ajan ayarları', 'agent settings', 'üretme işleminden önce', 'before generating'] },
        { css: 'dialog', filterText: ['ajan ayarları', 'agent settings'] }
      ]
    },
    approvalAlways: {
      label: '"Her zaman" onay seçeneği',
      strategies: [
        { texts: ['her zaman', 'always'], exact: true },
        { texts: ['her zaman', 'always'] }
      ]
    },
    approvalNever: {
      label: '"Hiçbir zaman" onay seçeneği',
      strategies: [
        { texts: ['hiçbir zaman', 'hicbir zaman', 'never'], exact: true },
        { texts: ['hiçbir zaman', 'never'] }
      ]
    },
    imageSectionHeading: {
      label: 'Varsayılan görüntü üretimi başlığı',
      strategies: [
        { texts: ['varsayılan görüntü üretimi', 'default image generation', 'görüntü üretimi', 'image generation'], clickable: false }
      ]
    },
    videoSectionHeading: {
      label: 'Varsayılan video üretimi başlığı',
      strategies: [
        { texts: ['varsayılan video üretimi', 'default video generation', 'video üretimi', 'video generation'], clickable: false }
      ]
    },
    dialogClose: {
      label: 'Paneli kapat',
      strategies: [
        { texts: ['kapat', 'close'], exact: true },
        { ligature: ['close'] },
        { css: '[aria-label="Kapat"], [aria-label="Close"]' }
      ]
    },

    promptInput: {
      label: 'Prompt yazma alanı',
      strategies: [
        { testid: ['prompt-input', 'composer-input'] },
        { css: 'textarea[placeholder], textarea' },
        { css: '[contenteditable="true"][role="textbox"], [contenteditable="true"]' }
      ]
    },
    promptSend: {
      label: 'Gönder / üret düğmesi',
      strategies: [
        { testid: ['send-button', 'generate-button', 'submit-prompt'] },
        { texts: ['oluştur', 'üret', 'generate', 'gönder', 'send'], exact: true },
        { ligature: ['arrow_upward', 'send', 'arrow_forward'] },
        { css: 'button[type="submit"]' }
      ]
    },
    approveGeneration: {
      label: 'Üretimi onayla düğmesi',
      strategies: [
        { texts: ['onayla', 'approve', 'onayla ve üret', 'evet, üret', 'generate anyway', 'confirm'], exact: true },
        { texts: ['onayla', 'approve', 'confirm'] }
      ]
    },
    stopGeneration: {
      label: 'Üretimi durdur',
      strategies: [
        { texts: ['durdur', 'stop', 'iptal', 'cancel'], exact: true },
        { ligature: ['stop', 'stop_circle'] }
      ]
    },

    addIngredient: {
      label: 'Referans / dosya ekle',
      strategies: [
        { testid: ['add-ingredient', 'upload-button', 'add-media'] },
        { texts: ['referans ekle', 'ingredient', 'malzeme', 'görsel ekle', 'medya ekle', 'dosya ekle', 'add reference', 'add image', 'upload', 'yükle'] },
        { ligature: ['add_photo_alternate', 'upload', 'attach_file', 'image', 'add'] }
      ]
    },
    fileInput: {
      label: 'Dosya seçici (input[type=file])',
      strategies: [{ css: 'input[type="file"]', visibleOnly: false }]
    },
    dropZone: {
      label: 'Sürükle bırak alanı',
      strategies: [
        { css: '[data-testid*="drop" i], [class*="dropzone" i], [class*="drop-zone" i]' },
        { texts: ['sürükle', 'drag', 'bırak', 'drop'] }
      ]
    },

    saveFrame: {
      label: 'Kareyi kaydet (Save frame)',
      strategies: [
        { texts: ['kareyi kaydet', 'save frame', 'kare kaydet', 'frame kaydet', 'save this frame'] },
        { ligature: ['photo_camera', 'add_a_photo', 'crop_free'] }
      ]
    },
    sceneBuilder: {
      label: 'SceneBuilder',
      strategies: [
        { texts: ['scenebuilder', 'scene builder', 'sahne oluşturucu', 'sahne düzenleyici'] },
        { ligature: ['movie', 'video_library', 'view_timeline'] }
      ]
    },
    busyIndicator: {
      label: 'Üretiliyor göstergesi',
      strategies: [
        { css: '[role="progressbar"]', visibleOnly: true },
        { texts: ['oluşturuluyor', 'üretiliyor', 'generating', 'creating', 'yükleniyor', 'loading', 'işleniyor', 'processing'], clickable: false }
      ]
    },
    mediaResult: {
      label: 'Üretilen medya',
      strategies: [{ css: 'video, [data-testid*="result" i] img, [class*="result" i] img', visibleOnly: true }]
    }
  };

  /* Tek bir stratejiyi çalıştır. */
  function runStrategy(strategy, scope) {
    const opts = Object.assign({}, strategy);
    const filterText = opts.filterText;
    delete opts.filterText;
    if (scope) opts.scope = scope;
    let el = dom.find(opts);
    if (el && filterText && filterText.length) {
      const all = dom.findAll(opts) || [];
      el = all.find((cand) => dom.matches(cand, filterText)) || null;
    }
    return el;
  }

  /* Bir hedefi çözer. Bulunamazsa null döner. */
  function resolve(key, opts) {
    const o = opts || {};
    const entry = REGISTRY[key];
    if (!entry) return null;

    if (taught[key]) {
      const el = dom.resolveTaught(taught[key]);
      if (el) return el;
    }
    for (const strategy of entry.strategies) {
      let el = null;
      try {
        el = runStrategy(strategy, o.scope);
      } catch (_) {
        el = null;
      }
      if (el) return el;
    }
    return null;
  }

  function resolveAll(key, opts) {
    const o = opts || {};
    const entry = REGISTRY[key];
    if (!entry) return [];
    for (const strategy of entry.strategies) {
      const s = Object.assign({}, strategy, { all: true });
      delete s.filterText;
      if (o.scope) s.scope = o.scope;
      let list = [];
      try {
        list = dom.findAll(s) || [];
      } catch (_) {
        list = [];
      }
      if (list.length) return list;
    }
    return [];
  }

  async function require(key, opts) {
    const o = opts || {};
    const timeout = o.timeout || 12000;
    const el = await CENTIK.util
      .waitUntil(() => resolve(key, o), { timeout, interval: 350, label: (REGISTRY[key] && REGISTRY[key].label) || key })
      .catch(() => null);
    if (!el) {
      throw new Error(`Flow arayüzünde bulunamadı: ${(REGISTRY[key] && REGISTRY[key].label) || key}. Panelden "Öğret" ile bu öğeyi gösterebilirsin.`);
    }
    return el;
  }

  function labelOf(key) {
    return (REGISTRY[key] && REGISTRY[key].label) || key;
  }

  function keys() {
    return Object.keys(REGISTRY);
  }

  function taughtMap() {
    return taught;
  }

  CENTIK.flowSel = { REGISTRY, resolve, resolveAll, require, labelOf, keys, taughtMap };
})();
