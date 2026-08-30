/* Çentik UGC Studio — arka plan servisi (MV3 service worker).
 * Klasik service worker: ortak modüller importScripts ile paylaşılır.
 */
importScripts(
  '/src/common/constants.js',
  '/src/common/util.js',
  '/src/common/store.js',
  '/src/common/prompts.js',
  '/src/common/shotplan.js',
  '/src/background/tabs.js',
  '/src/background/docs.js',
  '/src/background/chatgpt.js',
  '/src/background/flow.js',
  '/src/background/orchestrator.js'
);

(function () {
  const CENTIK = globalThis.CENTIK;
  const K = CENTIK.K;
  const util = CENTIK.util;
  const store = CENTIK.store;
  const tabs = CENTIK.tabs;
  const flow = CENTIK.flow;
  const docs = CENTIK.docs;
  const chatgpt = CENTIK.chatgpt;
  const orch = CENTIK.orchestrator;
  const shotplan = CENTIK.shotplan;

  const ALARM = 'centik-tick';

  async function enableSidePanel() {
    try {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    } catch (_) {
      /* eski Chrome sürümlerinde yok sayılır */
    }
  }

  chrome.runtime.onInstalled.addListener(async (details) => {
    await enableSidePanel();
    await chrome.alarms.create(ALARM, { periodInMinutes: 1 });
    if (details.reason === 'install') {
      await store.saveSettings({});
      await store.saveRun(store.emptyRun());
      await store.log('info', 'Çentik UGC Studio kuruldu. Panelden ayarları kontrol edip "Üretimi başlat" de.');
    } else {
      await store.log('info', `Eklenti güncellendi (v${K.VERSION}).`);
    }
  });

  chrome.runtime.onStartup.addListener(async () => {
    await enableSidePanel();
    await chrome.alarms.create(ALARM, { periodInMinutes: 1 });
    orch.resumeIfNeeded();
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM) orch.resumeIfNeeded();
  });

  chrome.action.onClicked.addListener(async (tab) => {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch (err) {
      await chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/sidepanel.html') });
    }
  });

  async function fullState() {
    const [settings, run, logs, assets, selectors] = await Promise.all([
      store.getSettings(),
      store.getRun(),
      store.getLogs(),
      store.listAssets(),
      store.getSelectors()
    ]);
    return {
      ok: true,
      version: K.VERSION,
      settings,
      run,
      logs: logs.slice(-160),
      assets,
      selectors,
      order: orch.ORDER,
      titles: K.STEP_TITLES
    };
  }

  const routes = {
    async [K.MSG.PING]() {
      return { ok: true, version: K.VERSION };
    },

    async [K.MSG.PANEL_READY]() {
      return fullState();
    },

    async [K.MSG.GET_STATE]() {
      return fullState();
    },

    async [K.MSG.RUN_START](p) {
      await orch.start({ fresh: !!(p && p.fresh) });
      return fullState();
    },

    async [K.MSG.RUN_PAUSE]() {
      await orch.pause();
      return fullState();
    },

    async [K.MSG.RUN_RESUME]() {
      await orch.start({ fresh: false });
      return fullState();
    },

    async [K.MSG.RUN_STOP]() {
      await orch.stop();
      return fullState();
    },

    async [K.MSG.RUN_RESET]() {
      await orch.reset();
      return fullState();
    },

    async [K.MSG.STEP_RETRY]() {
      await orch.retryStep();
      return fullState();
    },

    async [K.MSG.STEP_SKIP]() {
      await orch.skipStep();
      return fullState();
    },

    async [K.MSG.PENDING_RESOLVE](p) {
      await orch.resolve((p && p.action) || 'continue', (p && p.input) || '');
      return fullState();
    },

    async [K.MSG.SETTINGS_SAVE](p) {
      await store.saveSettings((p && p.settings) || {});
      await store.log('info', 'Ayarlar kaydedildi.');
      return fullState();
    },

    async [K.MSG.ASSET_ADD](p) {
      const rec = await store.addAsset(p.meta || {}, p.dataUrl || '');
      await store.log('info', `Dosya eklendi: ${rec.name} (${util.humanSize(rec.size)})`);
      return { ok: true, asset: rec, assets: await store.listAssets() };
    },

    async [K.MSG.ASSET_DELETE](p) {
      const assets = await store.deleteAsset(p.id);
      return { ok: true, assets };
    },

    async [K.MSG.ASSET_UPDATE](p) {
      const assets = await store.updateAsset(p.id, p.patch || {});
      return { ok: true, assets };
    },

    async [K.MSG.ASSET_LIST]() {
      return { ok: true, assets: await store.listAssets() };
    },

    async [K.MSG.ASSET_UPLOAD_NOW]() {
      const assets = await store.listAssets();
      if (!assets.length) throw new Error('Kayıtlı dosya yok.');
      const res = await flow.uploadAssets(assets.map((a) => a.id));
      await store.log('info', `Dosyalar yüklendi (${res.method}).`);
      return { ok: true, result: res };
    },

    async [K.MSG.SELECTOR_TEACH](p) {
      await flow.startPicker(p.key, p.label || p.key);
      return { ok: true };
    },

    async [K.MSG.SELECTOR_CLEAR](p) {
      const all = await store.clearSelector(p && p.key);
      return { ok: true, selectors: all };
    },

    async [K.MSG.SELECTOR_LIST]() {
      return { ok: true, selectors: await store.getSelectors() };
    },

    async [K.MSG.SELECTOR_LEARNED](p) {
      await store.setSelector(p.key, p.descriptor);
      await store.log('info', `Seçici öğrenildi: ${p.key} → ${p.describe || ''}`);
      broadcastState();
      return { ok: true };
    },

    async [K.MSG.PROBE_FLOW]() {
      const res = await flow.probe();
      await store.log('info', 'Flow arayüzü tarandı.', res.found);
      return { ok: true, probe: res };
    },

    async [K.MSG.OPEN_TAB](p) {
      const site = (p && p.site) || 'flow';
      const tab = await tabs.ensureTab(site, { focus: true, active: true });
      return { ok: true, tabId: tab.tabId };
    },

    async [K.MSG.DOC_FETCH](p) {
      const res = await docs.read((p && p.url) || '');
      return { ok: true, text: res.text, method: res.method, length: res.length };
    },

    async [K.MSG.ASK_CHATGPT](p) {
      const answer = await chatgpt.ask(String((p && p.text) || ''), { label: 'panel sorusu' });
      return { ok: true, answer };
    },

    async [K.MSG.TROUBLESHOOT]() {
      const run = await store.getRun();
      const stepId = orch.ORDER[run.stepIndex] || 'bilinmiyor';
      const answer = await orch.troubleshoot(run, stepId, new Error(run.lastError || 'Kullanıcı teşhis istedi'));
      const fresh = await store.getRun();
      fresh.diagnosis = answer || fresh.diagnosis;
      await store.saveRun(fresh);
      return { ok: true, diagnosis: answer };
    },

    async [K.MSG.EXPORT_PACKAGE]() {
      const run = await store.getRun();
      if (!run.plan) throw new Error('Henüz bir plan yok.');
      const md = shotplan.toMarkdown(run.plan, run);
      return { ok: true, markdown: md, filename: `${util.slug(run.plan.projectName, 'centik-ugc')}.md` };
    },

    async [K.MSG.CS_EVENT](p) {
      if (p && p.event && p.event.indexOf('ready') === -1) {
        await store.log('debug', `[${p.site}] ${p.event}`, p.data || null);
      }
      return { ok: true };
    }
  };

  function broadcastState() {
    try {
      chrome.runtime.sendMessage({ type: K.MSG.STATE_CHANGED }).catch(() => {});
    } catch (_) {}
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return false;
    const route = routes[msg.type];
    if (!route) return false;
    Promise.resolve()
      .then(() => route(msg.payload || {}, sender))
      .then((res) => sendResponse(res === undefined ? { ok: true } : res))
      .catch(async (err) => {
        const message = util.errText(err);
        await store.log('error', `Komut hatası (${msg.type}): ${message}`);
        broadcastState();
        sendResponse({ ok: false, error: message });
      });
    return true;
  });

  // Servis işçisi yeniden başladığında bekleyen çalışmayı sürdür.
  enableSidePanel();
  chrome.alarms.create(ALARM, { periodInMinutes: 1 });
  orch.resumeIfNeeded();
})();
