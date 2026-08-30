/* Çentik UGC Studio — content script çekirdeği: mesajlaşma ve log. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  if (CENTIK.cs) return; // aynı sekmede iki kez yüklenmeyi engelle
  const K = CENTIK.K;

  const handlers = new Map();

  const cs = {
    site: 'unknown',

    on(type, fn) {
      handlers.set(type, fn);
    },

    /* Background'a olay gönderir (yanıt beklemeden güvenli). */
    emit(event, data) {
      try {
        chrome.runtime
          .sendMessage({ type: K.MSG.CS_EVENT, payload: { event, data, site: cs.site, url: location.href } })
          .catch(() => {});
      } catch (_) {
        /* uzantı yeniden yüklendiyse sessiz geç */
      }
    },

    async send(type, payload) {
      return chrome.runtime.sendMessage({ type, payload });
    },

    log(...args) {
      try {
        console.debug('%c[Çentik]', 'color:#8bd450;font-weight:bold', ...args);
      } catch (_) {}
    },

    ok(data) {
      return Object.assign({ ok: true }, data || {});
    },

    fail(error, data) {
      return Object.assign({ ok: false, error: CENTIK.util.errText(error) }, data || {});
    }
  };

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return false;
    const fn = handlers.get(msg.type);
    if (!fn) return false;
    Promise.resolve()
      .then(() => fn(msg.payload || {}, msg))
      .then((res) => sendResponse(res === undefined ? cs.ok() : res))
      .catch((err) => {
        cs.log('handler hatası', msg.type, err);
        sendResponse(cs.fail(err));
      });
    return true; // async yanıt
  });

  CENTIK.cs = cs;
})();
