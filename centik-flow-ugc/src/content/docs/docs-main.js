/* Çentik UGC Studio — Google Docs okuyucu.
 * Doküman metnini sayfa bağlamından (aynı origin, oturum çerezleriyle) çeker.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK;
  if (!CENTIK || !CENTIK.cs) return;
  const cs = CENTIK.cs;
  const dom = CENTIK.dom;
  const util = CENTIK.util;
  const K = CENTIK.K;

  cs.site = 'docs';

  function currentDocId() {
    const m = location.pathname.match(/\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
    return m ? m[1] : '';
  }

  /* Aynı hesap yolunu (u/0, u/1 ...) koruyarak dışa aktarma adresi üretir. */
  function exportUrl(docId) {
    const m = location.pathname.match(/^\/document\/(u\/\d+\/)?/);
    const prefix = m && m[1] ? `/document/${m[1]}` : '/document/';
    return `${location.origin}${prefix}d/${docId}/export?format=txt`;
  }

  async function fetchText(docId) {
    const url = exportUrl(docId);
    const res = await fetch(url, { credentials: 'include', redirect: 'follow' });
    if (!res.ok) throw new Error(`Doküman indirilemedi (HTTP ${res.status}). Dokümana erişimin var mı?`);
    const text = await res.text();
    if (/<html/i.test(text.slice(0, 400))) {
      throw new Error('Doküman yerine giriş sayfası döndü. Google hesabınla oturum açıp tekrar dene.');
    }
    return text;
  }

  /* Canvas render kapalıysa DOM'dan okumayı dener (yedek yol). */
  function domText() {
    const nodes = dom.deepQueryAll('.kix-paragraphrenderer, .kix-lineview, .doc-content p');
    if (nodes.length) {
      return nodes.map((n) => dom.textOf(n)).filter(Boolean).join('\n');
    }
    const body = document.querySelector('.kix-appview-editor, [role="document"]');
    return body ? (body.innerText || '').trim() : '';
  }

  cs.on(K.MSG.DOCS_PING, () => cs.ok({ url: location.href, docId: currentDocId() }));

  cs.on(K.MSG.DOCS_READ, async (p) => {
    const docId = util.docIdFrom((p && p.docId) || '') || currentDocId();
    if (!docId) throw new Error('Doküman kimliği bulunamadı.');
    try {
      const text = await fetchText(docId);
      return cs.ok({ docId, text, length: text.length, method: 'export' });
    } catch (err) {
      const fallback = domText();
      if (fallback && fallback.length > 200) {
        return cs.ok({ docId, text: fallback, length: fallback.length, method: 'dom', warning: util.errText(err) });
      }
      throw err;
    }
  });

  cs.emit('docs.ready', { url: location.href, docId: currentDocId() });
  cs.log('Docs content script hazır');
})();
