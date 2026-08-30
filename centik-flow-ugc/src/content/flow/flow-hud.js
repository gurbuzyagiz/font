/* Çentik UGC Studio — Flow sayfasındaki durum rozeti. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  if (CENTIK.flowHud) return;

  let root = null;
  let state = { step: '-', status: '-', detail: '', shot: '' };

  function ensure() {
    if (root && root.isConnected) return root;
    root = document.createElement('div');
    root.id = 'centik-hud';
    root.innerHTML = [
      '<div class="centik-hud-head"><span class="centik-dot"></span><span>Çentik UGC Studio</span></div>',
      '<div class="centik-hud-body"></div>',
      '<div class="centik-hud-foot">Başlığa tıkla: küçült/büyüt</div>'
    ].join('');
    root.querySelector('.centik-hud-head').addEventListener('click', () => {
      root.classList.toggle('centik-hud-collapsed');
    });
    document.documentElement.appendChild(root);
    return root;
  }

  function render() {
    const el = ensure();
    const body = el.querySelector('.centik-hud-body');
    const rows = [
      ['Durum', state.status || '-'],
      ['Adım', state.step || '-'],
      state.shot ? ['Klip', state.shot] : null,
      state.detail ? ['Not', state.detail] : null
    ].filter(Boolean);
    body.innerHTML = rows
      .map((r) => `<div class="centik-hud-row"><span>${esc(r[0])}</span><span>${esc(String(r[1]))}</span></div>`)
      .join('');
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function update(patch) {
    state = Object.assign(state, patch || {});
    render();
    return true;
  }

  function hide() {
    if (root) root.remove();
    root = null;
  }

  CENTIK.flowHud = { update, hide, ensure };
})();
