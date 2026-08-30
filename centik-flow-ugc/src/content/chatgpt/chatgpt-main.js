/* Çentik UGC Studio — ChatGPT (chatgpt.com) otomasyonu.
 * Kullanıcının kendi oturumunda, kendi tarayıcısında çalışır; API anahtarı kullanmaz.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK;
  if (!CENTIK || !CENTIK.cs) return;
  const cs = CENTIK.cs;
  const dom = CENTIK.dom;
  const util = CENTIK.util;
  const K = CENTIK.K;

  cs.site = 'chatgpt';

  function composer() {
    return (
      dom.find({ css: '#prompt-textarea' }) ||
      dom.find({ css: 'div[contenteditable="true"][id="prompt-textarea"]' }) ||
      dom.find({ css: 'textarea[data-id], textarea[placeholder]' }) ||
      dom.find({ css: 'div[contenteditable="true"]' })
    );
  }

  function sendButton() {
    return (
      dom.find({ testid: ['send-button', 'fruitjuice-send-button'] }) ||
      dom.find({ css: '#composer-submit-button' }) ||
      dom.find({ css: 'button[aria-label*="Send" i], button[aria-label*="Gönder" i]' })
    );
  }

  function stopButton() {
    return (
      dom.find({ testid: ['stop-button'] }) ||
      dom.find({ css: 'button[aria-label*="Stop" i], button[aria-label*="Durdur" i]' })
    );
  }

  function assistantTurns() {
    let list = dom.deepQueryAll('[data-message-author-role="assistant"]');
    if (!list.length) list = dom.deepQueryAll('.agent-turn, [data-testid^="conversation-turn"]');
    return list.filter((el) => dom.textOf(el).length > 0);
  }

  function lastAnswer() {
    const turns = assistantTurns();
    if (!turns.length) return '';
    const el = turns[turns.length - 1];
    const md = el.querySelector('.markdown') || el;
    return (md.innerText || md.textContent || '').trim();
  }

  function loginWall() {
    const t = util.norm(document.body ? document.body.innerText || '' : '');
    if (!t) return false;
    const hasComposer = !!composer();
    if (hasComposer) return false;
    return t.indexOf('log in') !== -1 || t.indexOf('giris yap') !== -1 || t.indexOf('sign up') !== -1;
  }

  async function insertPrompt(el, text) {
    // Uzun metinlerde önce yapıştırma olayı (ProseMirror'da çok daha hızlı ve güvenli).
    if (text.length > 1200 && el.getAttribute && el.getAttribute('contenteditable') === 'true') {
      el.focus({ preventScroll: true });
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('delete');
      } catch (_) {}
      try {
        const dt = new DataTransfer();
        dt.setData('text/plain', text);
        const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true, composed: true, clipboardData: dt });
        el.dispatchEvent(ev);
        await util.sleep(350);
        const now = (el.innerText || el.textContent || '').trim();
        if (now.length > Math.min(200, text.length * 0.3)) return true;
      } catch (_) {}
    }
    return dom.typeInto(el, text);
  }

  cs.on(K.MSG.GPT_PING, () => cs.ok({ url: location.href, ready: !!composer(), login: loginWall() }));

  cs.on(K.MSG.GPT_STATUS, (p) => {
    const prior = Number(p && p.priorCount) || 0;
    const turns = assistantTurns();
    const streaming = !!stopButton();
    const text = lastAnswer();
    let state = 'idle';
    if (streaming) state = 'streaming';
    else if (turns.length > prior && text) state = 'done';
    else if (turns.length > prior) state = 'streaming';
    return cs.ok({ state, count: turns.length, streaming, text, login: loginWall() });
  });

  cs.on(K.MSG.GPT_NEW_CHAT, async () => {
    const btn =
      dom.find({ testid: ['create-new-chat-button'] }) ||
      dom.find({ css: 'a[href="/"][data-discover], nav a[href="/"]' }) ||
      dom.find({ texts: ['new chat', 'yeni sohbet'] });
    if (btn) {
      await dom.click(btn);
      await util.sleep(1200);
      return cs.ok({ method: 'button' });
    }
    location.href = 'https://chatgpt.com/';
    return cs.ok({ method: 'navigate' });
  });

  cs.on(K.MSG.GPT_SEND, async (p) => {
    const text = String((p && p.text) || '');
    if (!text.trim()) throw new Error('Boş mesaj gönderilemez.');
    if (loginWall()) throw new Error('ChatGPT oturumu açık değil. Sekmede giriş yapıp tekrar dene.');

    const el = await util.waitUntil(() => composer(), { timeout: 20000, interval: 400, label: 'ChatGPT yazma alanı' });
    const priorCount = assistantTurns().length;

    await insertPrompt(el, text);
    await util.sleep(400);

    let btn = sendButton();
    if (!btn || !dom.enabled(btn)) {
      await util.sleep(700);
      btn = sendButton();
    }
    if (btn && dom.enabled(btn)) {
      await dom.click(btn);
    } else {
      dom.pressKey(el, 'Enter');
    }

    // Gönderim doğrulaması: alan boşaldı ya da yanıt akışı başladı.
    const started = await util
      .waitUntil(
        () => {
          const emptied = (el.innerText || el.value || '').trim().length < 5;
          return emptied || !!stopButton() || assistantTurns().length > priorCount;
        },
        { timeout: 15000, interval: 400, label: 'mesaj gönderimi' }
      )
      .catch(() => false);

    return cs.ok({ sent: !!started, priorCount, url: location.href });
  });

  cs.emit('gpt.ready', { url: location.href });
  cs.log('ChatGPT content script hazır');
})();
