/* Çentik UGC Studio — ortak sabitler.
 * Bu dosya hem service worker (importScripts) hem content script hem de side panel
 * tarafından yüklenir. Bu yüzden klasik script + IIFE deseni kullanılır.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});

  const K = {
    VERSION: '1.0.0',

    /* ---------------- Mesaj tipleri ---------------- */
    MSG: {
      // panel -> background
      PANEL_READY: 'panel.ready',
      GET_STATE: 'state.get',
      RUN_START: 'run.start',
      RUN_PAUSE: 'run.pause',
      RUN_RESUME: 'run.resume',
      RUN_STOP: 'run.stop',
      RUN_RESET: 'run.reset',
      STEP_RETRY: 'step.retry',
      STEP_SKIP: 'step.skip',
      PENDING_RESOLVE: 'pending.resolve',
      PROBE_FLOW: 'flow.probeFromPanel',
      ASK_CHATGPT: 'chatgpt.ask',
      TROUBLESHOOT: 'run.troubleshoot',
      SETTINGS_SAVE: 'settings.save',
      ASSET_ADD: 'asset.add',
      ASSET_DELETE: 'asset.delete',
      ASSET_LIST: 'asset.list',
      ASSET_UPDATE: 'asset.update',
      ASSET_UPLOAD_NOW: 'asset.uploadNow',
      SELECTOR_TEACH: 'selector.teach',
      SELECTOR_CLEAR: 'selector.clear',
      SELECTOR_LIST: 'selector.list',
      OPEN_TAB: 'tab.open',
      DOC_FETCH: 'doc.fetch',
      EXPORT_PACKAGE: 'run.export',
      PING: 'ping',

      // background -> panel (broadcast)
      STATE_CHANGED: 'state.changed',

      // background -> content script (Flow)
      FLOW_PING: 'flow.ping',
      FLOW_STATUS: 'flow.status',
      FLOW_NEW_PROJECT: 'flow.newProject',
      FLOW_APPLY_SETTINGS: 'flow.applySettings',
      FLOW_UPLOAD_ASSETS: 'flow.uploadAssets',
      FLOW_SUBMIT_PROMPT: 'flow.submitPrompt',
      FLOW_APPROVE: 'flow.approve',
      FLOW_SAVE_FRAME: 'flow.saveFrame',
      FLOW_OPEN_SCENEBUILDER: 'flow.openSceneBuilder',
      FLOW_HUD: 'flow.hud',
      FLOW_PROBE: 'flow.probe',
      FLOW_START_PICKER: 'flow.startPicker',

      // background -> content script (ChatGPT)
      GPT_PING: 'gpt.ping',
      GPT_SEND: 'gpt.send',
      GPT_STATUS: 'gpt.status',
      GPT_NEW_CHAT: 'gpt.newChat',

      // background -> content script (Docs)
      DOCS_PING: 'docs.ping',
      DOCS_READ: 'docs.read',

      // content -> background
      CS_EVENT: 'cs.event',
      SELECTOR_LEARNED: 'selector.learned'
    },

    /* ---------------- Pipeline adımları ---------------- */
    STEP: {
      BRIEF: 'brief',
      GUIDE: 'guide',
      SCRIPT: 'script',
      SHOTPLAN: 'shotplan',
      PROJECT: 'project',
      SETTINGS: 'settings',
      ASSETS: 'assets',
      CHARACTER: 'character',
      LOCATION: 'location',
      VOICE: 'voice',
      SHOTS: 'shots',
      BROLL: 'broll',
      SCENEBUILDER: 'scenebuilder',
      EXPORT: 'export'
    },

    STEP_TITLES: {
      brief: '1 · Brief dokümanını oku',
      guide: '2 · Prompt standardı dokümanını oku',
      script: '3 · ChatGPT: UGC senaryosu',
      shotplan: '4 · ChatGPT: Shot listesi + Flow promptları',
      project: '5 · Flow: Yeni proje',
      settings: '6 · Flow: Ajan ayarları (9:16 · Nano Banana Pro · Omni Flash · Her zaman onay)',
      assets: '7 · Flow: Kayıtlı dosyaları yükle',
      character: '8 · Flow: UGC karakteri üret ve kilitle',
      location: '9 · Flow: Kafe/mekan referansı',
      voice: '10 · Flow: Türkçe ses testi',
      shots: '11 · Flow: SHOT üretimi (üret → kontrol → LOCK → Save Frame)',
      broll: '12 · Flow: B-roll klipleri',
      scenebuilder: '13 · Flow: SceneBuilder kaba montaj',
      export: '14 · Export + final edit paketi'
    },

    /* ---------------- Çalışma durumları ---------------- */
    STATUS: {
      IDLE: 'idle',
      RUNNING: 'running',
      WAITING_USER: 'waiting_user',   // kullanıcı onayı / manuel adım bekleniyor
      PAUSED: 'paused',
      BLOCKED: 'blocked',             // hata + ChatGPT teşhisi bekliyor/geldi
      DONE: 'done',
      STOPPED: 'stopped'
    },

    STEP_STATE: {
      PENDING: 'pending',
      ACTIVE: 'active',
      WAITING: 'waiting',
      DONE: 'done',
      SKIPPED: 'skipped',
      ERROR: 'error'
    },

    /* ---------------- Storage anahtarları ---------------- */
    SK: {
      SETTINGS: 'centik.settings',
      RUN: 'centik.run',
      LOGS: 'centik.logs',
      ASSET_INDEX: 'centik.assets',
      ASSET_PREFIX: 'centik.asset.',
      SELECTORS: 'centik.selectors'
    },

    /* ---------------- Marka sabitleri ---------------- */
    BRAND: {
      NAME: 'Çentik',
      LIME: '#CEFB74',
      DARK: '#14121C',
      SITE: 'centik.app',
      CLAIM: 'Her geliş bir Çentik.'
    },

    /* ---------------- URL'ler ---------------- */
    URL: {
      FLOW: 'https://labs.google/fx/tools/flow',
      CHATGPT: 'https://chatgpt.com/',
      DOC: (id) => `https://docs.google.com/document/d/${id}/edit`,
      DOC_EXPORT: (id) => `https://docs.google.com/document/d/${id}/export?format=txt`
    },

    /* ---------------- Zaman aşımları (ms) ---------------- */
    TIMEOUT: {
      CS_PING: 2500,
      ACTION: 45000,
      TAB_LOAD: 60000,
      GPT_ANSWER: 8 * 60 * 1000,
      IMAGE_GEN: 6 * 60 * 1000,
      VIDEO_GEN: 15 * 60 * 1000,
      POLL_INTERVAL: 2500
    },

    /* Flow arayüzünde otomasyonun aradığı hedefler (panelde "Öğret" listesi). */
    FLOW_TARGETS: {
      newProject: 'Yeni proje butonu',
      projectNameInput: 'Proje adı alanı',
      projectCreateConfirm: 'Proje oluştur onayı',
      agentSettingsOpen: 'Ajan ayarları düğmesi',
      agentSettingsDialog: 'Ajan ayarları paneli',
      approvalAlways: '"Her zaman" onay seçeneği',
      approvalNever: '"Hiçbir zaman" onay seçeneği',
      imageSectionHeading: 'Varsayılan görüntü üretimi başlığı',
      videoSectionHeading: 'Varsayılan video üretimi başlığı',
      dialogClose: 'Paneli kapat',
      promptInput: 'Prompt yazma alanı',
      promptSend: 'Gönder / üret düğmesi',
      approveGeneration: 'Üretimi onayla düğmesi',
      stopGeneration: 'Üretimi durdur',
      addIngredient: 'Referans / dosya ekle',
      fileInput: 'Dosya seçici (input[type=file])',
      dropZone: 'Sürükle bırak alanı',
      saveFrame: 'Kareyi kaydet (Save frame)',
      sceneBuilder: 'SceneBuilder',
      busyIndicator: 'Üretiliyor göstergesi',
      mediaResult: 'Üretilen medya'
    },

    LOG_LIMIT: 500
  };

  CENTIK.K = K;
})();
