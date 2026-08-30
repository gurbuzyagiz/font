/* Çentik UGC Studio — "Öğret" modu: kullanıcı arayüzdeki bir öğeyi tıklar,
 * eklenti o öğe için dayanıklı bir seçici kaydeder.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  if (CENTIK.picker) return;
  const dom = CENTIK.dom;
  const K = CENTIK.K;

  let active = null;

  function box() {
    let el = document.getElementById('centik-picker-box');
    if (!el) {
      el = document.createElement('div');
      el.id = 'centik-picker-box';
      el.className = 'centik-picker-box';
      document.documentElement.appendChild(el);
    }
    return el;
  }

  function banner(text) {
    let el = document.getElementById('centik-picker-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'centik-picker-banner';
      el.className = 'centik-banner';
      document.documentElement.appendChild(el);
    }
    el.textContent = text;
    return el;
  }

  function cleanup() {
    const b = document.getElementById('centik-picker-box');
    const n = document.getElementById('centik-picker-banner');
    if (b) b.remove();
    if (n) n.remove();
    if (active) {
      document.removeEventListener('mousemove', active.onMove, true);
      document.removeEventListener('click', active.onClick, true);
      document.removeEventListener('keydown', active.onKey, true);
      active = null;
    }
  }

  function start(key, label) {
    cleanup();
    const state = { key, label, target: null };
    banner(`ÖĞRET MODU · "${label || key}" için doğru öğeyi tıkla · ESC = iptal`);

    state.onMove = (e) => {
      const el = e.composedPath ? e.composedPath()[0] : e.target;
      if (!el || el.id === 'centik-picker-box' || el.id === 'centik-picker-banner') return;
      state.target = el;
      const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!r) return;
      const b = box();
      b.style.top = r.top + 'px';
      b.style.left = r.left + 'px';
      b.style.width = r.width + 'px';
      b.style.height = r.height + 'px';
    };

    state.onClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const el = (e.composedPath ? e.composedPath()[0] : e.target) || state.target;
      const desc = dom.selectorFor(el);
      cleanup();
      if (!desc) return;
      chrome.runtime
        .sendMessage({ type: K.MSG.SELECTOR_LEARNED, payload: { key, descriptor: desc, describe: dom.describe(el) } })
        .catch(() => {});
      toast(`Öğrenildi: ${label || key} → ${desc.kind}:${String(desc.value).slice(0, 40)}`);
    };

    state.onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup();
        toast('Öğret modu iptal edildi');
      }
    };

    document.addEventListener('mousemove', state.onMove, true);
    document.addEventListener('click', state.onClick, true);
    document.addEventListener('keydown', state.onKey, true);
    active = state;
    return true;
  }

  function toast(text, ms = 4000) {
    const el = document.createElement('div');
    el.className = 'centik-toast';
    el.textContent = text;
    document.documentElement.appendChild(el);
    setTimeout(() => el.remove(), ms);
    return el;
  }

  CENTIK.picker = { start, cleanup, toast };
})();
