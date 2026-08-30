/* Çentik UGC Studio — ChatGPT ile konuşma katmanı. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  const K = CENTIK.K;
  const util = CENTIK.util;
  const tabs = CENTIK.tabs;
  const store = CENTIK.store;

  async function ensure(opts) {
    return tabs.ensureTab('chatgpt', Object.assign({ active: false }, opts || {}));
  }

  async function newChat() {
    const tab = await ensure();
    try {
      await tabs.send('chatgpt', tab.tabId, K.MSG.GPT_NEW_CHAT, {}, { timeout: 15000 });
      await util.sleep(1500);
    } catch (_) {
      /* yeni sohbet açılamazsa mevcut sohbette devam */
    }
    return tab;
  }

  /* Soru gönderir ve cevabı bekler.
   * onWait(status) her yoklamada çağrılır (arayüzü canlı tutmak için).
   */
  async function ask(prompt, opts) {
    const o = opts || {};
    const timeout = o.timeout || K.TIMEOUT.GPT_ANSWER;
    const tab = await ensure({ focus: !!o.focus });

    await store.log('info', `ChatGPT'ye soruluyor: ${o.label || 'istek'} (${prompt.length} karakter)`);
    const sent = await tabs.send('chatgpt', tab.tabId, K.MSG.GPT_SEND, { text: prompt }, { timeout: 60000 });
    const priorCount = Number(sent.priorCount) || 0;

    const answer = await waitForAnswer(tab.tabId, priorCount, { timeout, onWait: o.onWait });
    await store.log('info', `ChatGPT yanıtı alındı (${answer.length} karakter)`);
    return answer;
  }

  /* Yanıt akışını bekler; yazım bitene ve metin sabitlenene kadar yoklar. */
  async function waitForAnswer(tabId, priorCount, opts) {
    const o = opts || {};
    const timeout = o.timeout || K.TIMEOUT.GPT_ANSWER;
    const started = Date.now();
    let lastText = '';
    let stableTicks = 0;

    while (Date.now() - started < timeout) {
      await util.sleep(K.TIMEOUT.POLL_INTERVAL);
      let st;
      try {
        st = await tabs.send('chatgpt', tabId, K.MSG.GPT_STATUS, { priorCount }, { timeout: 15000 });
      } catch (err) {
        await store.log('warn', 'ChatGPT durumu okunamadı, tekrar denenecek', util.errText(err));
        continue;
      }
      if (typeof o.onWait === 'function') {
        try {
          await o.onWait(st);
        } catch (_) {}
      }
      if (st.login) throw new Error('ChatGPT oturumu kapalı görünüyor. Sekmede giriş yapıp devam et.');

      const text = String(st.text || '');
      if (!st.streaming && st.count > priorCount && text) {
        if (text === lastText) stableTicks++;
        else stableTicks = 0;
        lastText = text;
        if (stableTicks >= 1) return text;
      } else {
        lastText = text;
        stableTicks = 0;
      }
    }
    if (lastText) return lastText; // süre doldu ama elimizde kısmi yanıt var
    throw new Error('ChatGPT yanıtı zamanında alınamadı.');
  }

  CENTIK.chatgpt = { ask, newChat, ensure, waitForAnswer };
})();
