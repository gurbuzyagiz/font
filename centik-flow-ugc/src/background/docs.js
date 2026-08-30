/* Çentik UGC Studio — Google Docs okuma (önce doğrudan, sonra sekme üzerinden). */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  const K = CENTIK.K;
  const util = CENTIK.util;
  const tabs = CENTIK.tabs;

  async function directFetch(docId) {
    const res = await fetch(K.URL.DOC_EXPORT(docId), { credentials: 'include', redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (/<html/i.test(text.slice(0, 400))) throw new Error('Giriş sayfası döndü');
    if (!text.trim()) throw new Error('Boş doküman');
    return text;
  }

  /* Dokümanı okur. Önce servis işçisinden dener, olmazsa dokümanı bir sekmede açıp
   * sayfa bağlamından (oturum çerezleriyle) okur. */
  async function read(urlOrId, opts) {
    const o = opts || {};
    const docId = util.docIdFrom(urlOrId);
    if (!docId) throw new Error('Geçerli bir Google Doküman bağlantısı/kimliği değil: ' + urlOrId);

    try {
      const text = await directFetch(docId);
      return { ok: true, docId, text, method: 'direct', length: text.length };
    } catch (err) {
      // Sekme üzerinden dene
      const res = await tabs.command(
        'docs',
        K.MSG.DOCS_READ,
        { docId },
        { url: K.URL.DOC(docId), navigate: true, active: false, focus: !!o.focus, timeout: 45000 }
      );
      if (!res || !res.text) throw new Error('Doküman okunamadı: ' + util.errText(err));
      return { ok: true, docId, text: res.text, method: res.method || 'tab', length: res.text.length, warning: res.warning };
    }
  }

  CENTIK.docs = { read };
})();
