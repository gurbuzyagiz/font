/* Çentik UGC Studio — sekme ve content script yönetimi. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  const K = CENTIK.K;
  const util = CENTIK.util;

  const COMMON = ['src/common/constants.js', 'src/common/util.js', 'src/common/store.js'];

  const SITES = {
    flow: {
      patterns: ['https://labs.google/fx/tools/flow*', 'https://labs.google/fx/*/tools/flow*'],
      url: K.URL.FLOW,
      ping: K.MSG.FLOW_PING,
      js: COMMON.concat([
        'src/common/prompts.js',
        'src/content/shared/cs-core.js',
        'src/content/shared/cs-dom.js',
        'src/content/shared/cs-picker.js',
        'src/content/flow/flow-selectors.js',
        'src/content/flow/flow-actions.js',
        'src/content/flow/flow-hud.js',
        'src/content/flow/flow-main.js'
      ]),
      css: ['src/content/shared/overlay.css']
    },
    chatgpt: {
      patterns: ['https://chatgpt.com/*', 'https://chat.openai.com/*'],
      url: K.URL.CHATGPT,
      ping: K.MSG.GPT_PING,
      js: COMMON.concat([
        'src/content/shared/cs-core.js',
        'src/content/shared/cs-dom.js',
        'src/content/chatgpt/chatgpt-main.js'
      ]),
      css: ['src/content/shared/overlay.css']
    },
    docs: {
      patterns: ['https://docs.google.com/document/*'],
      url: 'https://docs.google.com/',
      ping: K.MSG.DOCS_PING,
      js: COMMON.concat([
        'src/content/shared/cs-core.js',
        'src/content/shared/cs-dom.js',
        'src/content/docs/docs-main.js'
      ]),
      css: []
    }
  };

  function withTimeout(promise, ms, label) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Zaman aşımı: ${label} (${Math.round(ms / 1000)} sn)`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  async function queryTabs(patterns) {
    const found = [];
    for (const p of patterns) {
      try {
        const list = await chrome.tabs.query({ url: p });
        found.push(...list);
      } catch (_) {}
    }
    // En son kullanılan sekme önce gelsin.
    return found.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  }

  async function waitForComplete(tabId, timeout = K.TIMEOUT.TAB_LOAD) {
    await util.waitUntil(
      async () => {
        const tab = await chrome.tabs.get(tabId).catch(() => null);
        return tab && tab.status === 'complete';
      },
      { timeout, interval: 500, label: 'sekme yüklenmesi' }
    );
  }

  async function inject(site, tabId) {
    const cfg = SITES[site];
    if (!cfg) throw new Error('Bilinmeyen site: ' + site);
    try {
      if (cfg.css && cfg.css.length) {
        await chrome.scripting.insertCSS({ target: { tabId }, files: cfg.css });
      }
      await chrome.scripting.executeScript({ target: { tabId }, files: cfg.js });
      await util.sleep(400);
      return true;
    } catch (err) {
      throw new Error(`Content script yüklenemedi (${site}): ${util.errText(err)}`);
    }
  }

  async function ping(site, tabId) {
    const cfg = SITES[site];
    try {
      const res = await withTimeout(chrome.tabs.sendMessage(tabId, { type: cfg.ping, payload: {} }), K.TIMEOUT.CS_PING, 'ping');
      return res && res.ok ? res : null;
    } catch (_) {
      return null;
    }
  }

  /* İlgili site için hazır (content script yüklü) bir sekme döndürür. */
  async function ensureTab(site, opts) {
    const o = opts || {};
    const cfg = SITES[site];
    if (!cfg) throw new Error('Bilinmeyen site: ' + site);

    let tabs = await queryTabs(cfg.patterns);
    let tab = tabs[0];

    if (!tab) {
      tab = await chrome.tabs.create({ url: o.url || cfg.url, active: !!o.active });
      await waitForComplete(tab.id).catch(() => {});
      await util.sleep(1200);
    } else if (o.url && o.navigate) {
      await chrome.tabs.update(tab.id, { url: o.url });
      await waitForComplete(tab.id).catch(() => {});
      await util.sleep(1000);
    }

    if (o.focus) {
      try {
        await chrome.tabs.update(tab.id, { active: true });
        await chrome.windows.update(tab.windowId, { focused: true });
      } catch (_) {}
    }

    let alive = await ping(site, tab.id);
    if (!alive) {
      await inject(site, tab.id);
      alive = await ping(site, tab.id);
    }
    if (!alive) {
      // Sayfa hâlâ yükleniyor olabilir; biraz daha bekle.
      await util.sleep(2000);
      alive = await ping(site, tab.id);
    }
    if (!alive) {
      throw new Error(
        `${site} sekmesiyle iletişim kurulamadı. Sekmeyi yenileyip tekrar dene (gerekiyorsa Google/OpenAI oturumunu aç).`
      );
    }
    return { tabId: tab.id, windowId: tab.windowId, url: alive.url || tab.url };
  }

  /* Content script'e komut gönderir; bağlantı koptuysa yeniden enjekte edip dener. */
  async function send(site, tabId, type, payload, opts) {
    const o = opts || {};
    const timeout = o.timeout || K.TIMEOUT.ACTION;
    try {
      const res = await withTimeout(chrome.tabs.sendMessage(tabId, { type, payload: payload || {} }), timeout, type);
      if (res && res.ok === false) throw new Error(res.error || 'Bilinmeyen içerik hatası');
      return res || { ok: true };
    } catch (err) {
      const msg = util.errText(err);
      if (/Receiving end does not exist|message port closed|Could not establish/i.test(msg)) {
        await inject(site, tabId);
        const res = await withTimeout(chrome.tabs.sendMessage(tabId, { type, payload: payload || {} }), timeout, type);
        if (res && res.ok === false) throw new Error(res.error || 'Bilinmeyen içerik hatası');
        return res || { ok: true };
      }
      throw err;
    }
  }

  /* Sekmeyi bulup komutu tek adımda gönderir. */
  async function command(site, type, payload, opts) {
    const o = opts || {};
    const tab = await ensureTab(site, o);
    const res = await send(site, tab.tabId, type, payload, o);
    return Object.assign({ tabId: tab.tabId }, res);
  }

  CENTIK.tabs = { SITES, ensureTab, send, command, ping, inject, waitForComplete, withTimeout, queryTabs };
})();
