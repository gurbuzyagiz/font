/* Çentik UGC Studio — chrome.storage.local üzerinde kalıcı durum katmanı.
 * Service worker öldürülse bile pipeline buradan devam eder.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  const K = CENTIK.K;
  const util = CENTIK.util;

  const DEFAULT_SETTINGS = {
    /* Kaynak dokümanlar (kullanıcının verdiği iki doküman varsayılan). */
    briefDocUrl: 'https://docs.google.com/document/d/1MZC2kCmIuMUDX2ctVE1PELXGdB1b1EcUZUT9DnlwHq4/edit',
    guideDocUrl: 'https://docs.google.com/document/d/1IuFinngbznaqQHCnWKdxSgPIyknegRmd9gY3_hAhohY/edit',

    /* Flow ajan ayarları — kullanıcının istediği sabit yapı. */
    approval: 'always',            // 'always' = "Her zaman" (üretimden önce onay)
    image: { ratio: '9:16', count: 1, model: 'Nano Banana Pro' },
    video: { ratio: '9:16', count: 1, model: 'Omni 1.1 Flash' },

    /* İçerik */
    contentLanguage: 'tr',         // replikler Türkçe
    promptLanguage: 'en',          // yönetmenlik promptları İngilizce (Flow standardı)
    projectPrefix: 'ÇENTİK UGC',
    campaign: 'Paper Card',
    audience: 'consumer',          // 'consumer' | 'owner'
    shotCount: 4,
    shotSeconds: 8,
    variations: 2,
    hookBrief: '',                 // opsiyonel: "şu hook'la başla"
    extraNotes: '',

    /* Otomasyon davranışı */
    autonomy: 'assisted',          // 'auto' | 'assisted' | 'manual'
    autoApproveInFlow: false,      // Flow'un onay ekranını eklenti otomatik onaylasın mı
    autoUploadAssets: true,        // her projede kayıtlı dosyaları otomatik yükle
    askChatGptOnStuck: true,       // takılınca ChatGPT ile konuş
    newChatPerRun: true,           // her çalıştırmada yeni ChatGPT sohbeti aç

    /* Süreler */
    videoTimeoutMin: 15,
    imageTimeoutMin: 6
  };

  function emptyRun() {
    return {
      id: '',
      status: K.STATUS.IDLE,
      startedAt: '',
      updatedAt: '',
      stepIndex: 0,
      steps: {},                 // stepId -> {state, note, error, updatedAt}
      brief: '',
      guide: '',
      script: '',
      scriptFeedback: '',
      planFeedback: '',
      plan: null,
      projectName: '',
      projectUrl: '',
      shotIndex: 0,
      shotPhase: 'generate',     // generate | review | saveframe
      shotResults: {},           // shotId -> {locked, attempts, prompt, frameAsset, notes}
      brollIndex: 0,
      uploadedAssets: [],
      pending: null,             // {kind, title, message, actions:[], data}
      diagnosis: '',             // ChatGPT teşhis metni
      lastError: ''
    };
  }

  const store = {
    DEFAULT_SETTINGS,
    emptyRun,

    async getRaw(key, fallback) {
      const obj = await chrome.storage.local.get(key);
      const v = obj ? obj[key] : undefined;
      return v === undefined ? fallback : v;
    },

    async setRaw(key, value) {
      await chrome.storage.local.set({ [key]: value });
      return value;
    },

    async getSettings() {
      const saved = await store.getRaw(K.SK.SETTINGS, {});
      const merged = Object.assign({}, DEFAULT_SETTINGS, saved || {});
      merged.image = Object.assign({}, DEFAULT_SETTINGS.image, (saved && saved.image) || {});
      merged.video = Object.assign({}, DEFAULT_SETTINGS.video, (saved && saved.video) || {});
      return merged;
    },

    async saveSettings(patch) {
      const cur = await store.getSettings();
      const next = Object.assign({}, cur, patch || {});
      if (patch && patch.image) next.image = Object.assign({}, cur.image, patch.image);
      if (patch && patch.video) next.video = Object.assign({}, cur.video, patch.video);
      await store.setRaw(K.SK.SETTINGS, next);
      return next;
    },

    async getRun() {
      const r = await store.getRaw(K.SK.RUN, null);
      return r ? Object.assign(emptyRun(), r) : emptyRun();
    },

    async saveRun(run) {
      run.updatedAt = util.nowIso();
      await store.setRaw(K.SK.RUN, run);
      return run;
    },

    async patchRun(patch) {
      const run = await store.getRun();
      Object.assign(run, patch || {});
      return store.saveRun(run);
    },

    async setStep(stepId, state, extra) {
      const run = await store.getRun();
      run.steps[stepId] = Object.assign(
        { state, updatedAt: util.nowIso() },
        run.steps[stepId] || {},
        extra || {},
        { state, updatedAt: util.nowIso() }
      );
      return store.saveRun(run);
    },

    /* ---------------- Log ---------------- */
    async log(level, message, data) {
      const logs = await store.getRaw(K.SK.LOGS, []);
      const entry = {
        t: util.nowIso(),
        clock: util.clock(),
        level: level || 'info',
        message: String(message || ''),
        data: data === undefined ? null : data
      };
      logs.push(entry);
      while (logs.length > K.LOG_LIMIT) logs.shift();
      await store.setRaw(K.SK.LOGS, logs);
      return entry;
    },

    async getLogs() {
      return store.getRaw(K.SK.LOGS, []);
    },

    async clearLogs() {
      await store.setRaw(K.SK.LOGS, []);
    },

    /* ---------------- Varlıklar (yüklenecek dosyalar) ---------------- */
    async listAssets() {
      return store.getRaw(K.SK.ASSET_INDEX, []);
    },

    async addAsset(meta, dataUrl) {
      const list = await store.listAssets();
      const id = meta.id || util.uid('asset');
      const rec = {
        id,
        name: meta.name || 'dosya',
        type: meta.type || 'application/octet-stream',
        size: meta.size || 0,
        role: meta.role || 'other',   // character | product | location | logo | voice | other
        handle: meta.handle || '',    // @CentikStamp gibi
        note: meta.note || '',
        addedAt: util.nowIso()
      };
      await chrome.storage.local.set({ [K.SK.ASSET_PREFIX + id]: dataUrl });
      list.push(rec);
      await store.setRaw(K.SK.ASSET_INDEX, list);
      return rec;
    },

    async updateAsset(id, patch) {
      const list = await store.listAssets();
      const next = list.map((a) => (a.id === id ? Object.assign({}, a, patch || {}) : a));
      await store.setRaw(K.SK.ASSET_INDEX, next);
      return next;
    },

    async getAssetData(id) {
      return store.getRaw(K.SK.ASSET_PREFIX + id, '');
    },

    async deleteAsset(id) {
      const list = await store.listAssets();
      const next = list.filter((a) => a.id !== id);
      await chrome.storage.local.remove(K.SK.ASSET_PREFIX + id);
      await store.setRaw(K.SK.ASSET_INDEX, next);
      return next;
    },

    /* ---------------- Öğretilen seçiciler ---------------- */
    async getSelectors() {
      return store.getRaw(K.SK.SELECTORS, {});
    },

    async setSelector(key, value) {
      const all = await store.getSelectors();
      all[key] = value;
      await store.setRaw(K.SK.SELECTORS, all);
      return all;
    },

    async clearSelector(key) {
      const all = await store.getSelectors();
      if (key) delete all[key];
      await store.setRaw(K.SK.SELECTORS, key ? all : {});
      return key ? all : {};
    }
  };

  CENTIK.store = store;
})();
