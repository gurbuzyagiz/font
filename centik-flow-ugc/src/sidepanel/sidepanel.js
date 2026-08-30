/* Çentik UGC Studio — yan panel arayüzü. */
(function () {
  const CENTIK = globalThis.CENTIK;
  const K = CENTIK.K;
  const util = CENTIK.util;

  let state = null;

  /* ---------------- Yardımcılar ---------------- */

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function send(type, payload) {
    const res = await chrome.runtime.sendMessage({ type, payload: payload || {} });
    if (!res) throw new Error('Arka plan servisi yanıt vermedi.');
    if (res.ok === false) throw new Error(res.error || 'Bilinmeyen hata');
    return res;
  }

  let toastTimer = null;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  async function guard(fn, okMessage) {
    try {
      const res = await fn();
      if (okMessage) toast(okMessage);
      return res;
    } catch (err) {
      toast('Hata: ' + util.errText(err));
      return null;
    }
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      toast((label || 'Metin') + ' kopyalandı');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast((label || 'Metin') + ' kopyalandı');
    }
  }

  function download(filename, text) {
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------------- Render ---------------- */

  function statusLabel(status) {
    return {
      idle: 'hazır',
      running: 'çalışıyor',
      waiting_user: 'seni bekliyor',
      paused: 'duraklatıldı',
      blocked: 'takıldı',
      done: 'tamamlandı',
      stopped: 'durduruldu'
    }[status] || status;
  }

  function statusClass(status) {
    if (status === K.STATUS.RUNNING) return 'running';
    if (status === K.STATUS.WAITING_USER || status === K.STATUS.PAUSED) return 'waiting';
    if (status === K.STATUS.BLOCKED) return 'error';
    if (status === K.STATUS.DONE) return 'done';
    return '';
  }

  function renderTop() {
    const run = state.run;
    const badge = $('statusBadge');
    badge.textContent = statusLabel(run.status);
    badge.className = 'badge ' + statusClass(run.status);

    const parts = [];
    if (run.projectName) parts.push(`<b>${esc(run.projectName)}</b>`);
    if (run.plan) parts.push(`${run.plan.shots.length} klip · ${run.plan.totalSeconds || 0} sn`);
    const locked = Object.values(run.shotResults || {}).filter((r) => r.locked).length;
    if (locked) parts.push(`${locked} klip LOCK`);
    $('projectLine').innerHTML = parts.join(' · ') || 'Henüz üretim başlatılmadı.';
  }

  function renderPending() {
    const card = $('pendingCard');
    const p = state.run.pending;
    if (!p) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    $('pendingKind').textContent = { approve: 'onay', manual: 'elle', review: 'kontrol', error: 'hata' }[p.kind] || 'bekliyor';
    $('pendingTitle').textContent = p.title || '—';
    $('pendingMessage').textContent = p.message || '';

    const details = $('pendingDetails');
    details.innerHTML = (p.details || []).map((d) => `<li>${esc(d)}</li>`).join('');

    const body = $('pendingBody');
    if (p.body) {
      body.textContent = p.body;
      body.classList.remove('hidden');
    } else {
      body.classList.add('hidden');
    }

    const copies = $('pendingCopy');
    copies.innerHTML = '';
    (p.copy || []).forEach((c, i) => {
      const row = document.createElement('div');
      row.className = 'copy-item';
      const span = document.createElement('span');
      span.textContent = c.label;
      const btn = document.createElement('button');
      btn.className = 'chip';
      btn.textContent = 'Kopyala';
      btn.addEventListener('click', () => copyText(c.text, c.label));
      row.appendChild(span);
      row.appendChild(btn);
      copies.appendChild(row);
    });

    const needsInput = (p.actions || []).some((a) => a.needsInput);
    const wrap = $('pendingInputWrap');
    if (needsInput) {
      wrap.classList.remove('hidden');
      const withInput = (p.actions || []).find((a) => a.needsInput);
      $('pendingInputLabel').textContent = (withInput && withInput.inputLabel) || 'Not';
    } else {
      wrap.classList.add('hidden');
      $('pendingInput').value = '';
    }

    const actions = $('pendingActions');
    actions.innerHTML = '';
    (p.actions || []).forEach((a) => {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (a.kind === 'primary' ? 'primary' : a.kind === 'danger' ? 'ghost danger' : 'ghost');
      btn.textContent = a.label;
      btn.addEventListener('click', async () => {
        const input = $('pendingInput').value.trim();
        if (a.id === 'download') {
          const run = state.run;
          const md = run.exportMd || (run.plan ? CENTIK.shotplan.toMarkdown(run.plan, run) : '');
          download(`${util.slug(run.projectName, 'centik-ugc')}.md`, md);
          return;
        }
        btn.disabled = true;
        await guard(() => send(K.MSG.PENDING_RESOLVE, { action: a.id, input }));
        await refresh();
      });
      actions.appendChild(btn);
    });

    const diag = p.diagnosis || state.run.diagnosis;
    if (p.diagnosing) {
      $('diagnosisWrap').classList.remove('hidden');
      $('diagnosisText').textContent = 'ChatGPT ile konuşuluyor, teşhis hazırlanıyor…';
    } else if (diag) {
      $('diagnosisWrap').classList.remove('hidden');
      $('diagnosisText').textContent = diag;
    } else {
      $('diagnosisWrap').classList.add('hidden');
    }
  }

  function renderSteps() {
    const list = $('stepList');
    const run = state.run;
    list.innerHTML = '';
    state.order.forEach((stepId, i) => {
      const info = run.steps[stepId] || {};
      const li = document.createElement('li');
      const isActive = i === run.stepIndex && run.status !== K.STATUS.DONE;
      const cls = [];
      if (isActive) cls.push('active');
      if (info.state === K.STEP_STATE.DONE) cls.push('done');
      if (info.state === K.STEP_STATE.ERROR) cls.push('error');
      if (info.state === K.STEP_STATE.SKIPPED) cls.push('skipped');
      if (info.state === K.STEP_STATE.WAITING) cls.push('waiting');
      li.className = cls.join(' ');

      const dot = document.createElement('div');
      dot.className = 'dot';
      dot.textContent = info.state === K.STEP_STATE.DONE ? '✓' : info.state === K.STEP_STATE.ERROR ? '!' : '';

      const txt = document.createElement('div');
      txt.innerHTML =
        `<div class="txt">${esc(state.titles[stepId] || stepId)}</div>` +
        (info.error ? `<div class="sub">${esc(info.error)}</div>` : '');

      li.appendChild(dot);
      li.appendChild(txt);
      list.appendChild(li);
    });
  }

  function renderShots() {
    const board = $('shotBoard');
    const run = state.run;
    board.innerHTML = '';
    if (!run.plan || !run.plan.shots) return;
    const onShotsStep = state.order[run.stepIndex] === K.STEP.SHOTS;
    run.plan.shots.forEach((shot, i) => {
      const res = (run.shotResults || {})[shot.id] || {};
      const div = document.createElement('div');
      div.className = 'shot' + (res.locked ? ' locked' : '');
      div.innerHTML =
        `<div class="head"><span>${esc(shot.id)} · ${esc(shot.beat)}</span>` +
        `<span>${res.locked ? '🔒 LOCK' : onShotsStep && i === run.shotIndex ? '▶ sırada' : ''} ${res.attempts ? '· ' + res.attempts + ' deneme' : ''}</span></div>` +
        `<div class="line">"${esc(shot.dialogueTr)}"</div>`;
      const btn = document.createElement('button');
      btn.className = 'chip';
      btn.textContent = 'Promptu kopyala';
      btn.addEventListener('click', () => copyText(res.prompt || shot.flowPrompt, shot.id + ' promptu'));
      div.appendChild(btn);
      board.appendChild(div);
    });
  }

  function renderAssets() {
    const wrap = $('assetList');
    wrap.innerHTML = '';
    $('autoUploadAssets').checked = !!state.settings.autoUploadAssets;
    (state.assets || []).forEach((a) => {
      const div = document.createElement('div');
      div.className = 'asset';
      div.innerHTML =
        `<div class="top-row"><div class="name">${esc(a.name)}</div>` +
        `<div class="meta">${esc(util.humanSize(a.size))}</div></div>`;

      const fields = document.createElement('div');
      fields.className = 'fields';

      const roleSel = document.createElement('select');
      [
        ['character', 'Karakter'],
        ['product', 'Ürün (Çentik Stamp)'],
        ['location', 'Mekan / kafe'],
        ['logo', 'Logo'],
        ['voice', 'Ses'],
        ['other', 'Diğer']
      ].forEach(([v, l]) => {
        const opt = document.createElement('option');
        opt.value = v;
        opt.textContent = l;
        if (a.role === v) opt.selected = true;
        roleSel.appendChild(opt);
      });
      roleSel.addEventListener('change', async () => {
        await guard(() => send(K.MSG.ASSET_UPDATE, { id: a.id, patch: { role: roleSel.value } }), 'Kaydedildi');
      });

      const handle = document.createElement('input');
      handle.type = 'text';
      handle.placeholder = '@CentikStamp';
      handle.value = a.handle || '';
      handle.addEventListener('change', async () => {
        await guard(() => send(K.MSG.ASSET_UPDATE, { id: a.id, patch: { handle: handle.value.trim() } }), 'Kaydedildi');
      });

      fields.appendChild(roleSel);
      fields.appendChild(handle);
      div.appendChild(fields);

      const del = document.createElement('button');
      del.className = 'chip danger';
      del.textContent = 'Sil';
      del.style.marginTop = '6px';
      del.addEventListener('click', async () => {
        await guard(() => send(K.MSG.ASSET_DELETE, { id: a.id }), 'Silindi');
        await refresh();
      });
      div.appendChild(del);
      wrap.appendChild(div);
    });
    if (!(state.assets || []).length) {
      wrap.innerHTML = '<p class="hint">Henüz dosya eklenmedi.</p>';
    }
  }

  function renderSettings() {
    const s = state.settings;
    $('briefDocUrl').value = s.briefDocUrl || '';
    $('guideDocUrl').value = s.guideDocUrl || '';
    $('approval').value = s.approval || 'always';
    $('imageRatio').value = s.image.ratio;
    $('imageCount').value = String(s.image.count);
    $('imageModel').value = s.image.model;
    $('videoRatio').value = s.video.ratio;
    $('videoCount').value = String(s.video.count);
    $('videoModel').value = s.video.model;
    $('projectPrefix').value = s.projectPrefix || '';
    $('campaign').value = s.campaign || '';
    $('audience').value = s.audience || 'consumer';
    $('shotCount').value = s.shotCount;
    $('shotSeconds').value = s.shotSeconds;
    $('hookBrief').value = s.hookBrief || '';
    $('extraNotes').value = s.extraNotes || '';
    $('autonomy').value = s.autonomy || 'assisted';
    $('autoApproveInFlow').checked = !!s.autoApproveInFlow;
    $('askChatGptOnStuck').checked = !!s.askChatGptOnStuck;
    $('newChatPerRun').checked = !!s.newChatPerRun;
    $('videoTimeoutMin').value = s.videoTimeoutMin;
    $('imageTimeoutMin').value = s.imageTimeoutMin;
  }

  function renderSelectors() {
    const wrap = $('selectorList');
    wrap.innerHTML = '';
    const taught = state.selectors || {};
    Object.entries(K.FLOW_TARGETS).forEach(([key, label]) => {
      const row = document.createElement('div');
      row.className = 'selector';
      const left = document.createElement('div');
      left.innerHTML = `<div class="lbl">${esc(label)}</div><div class="state ${taught[key] ? 'taught' : ''}">${
        taught[key] ? 'öğretildi: ' + esc(taught[key].kind + ':' + String(taught[key].value).slice(0, 28)) : 'otomatik arama'
      }</div>`;
      const right = document.createElement('div');
      right.className = 'row gap';
      const teach = document.createElement('button');
      teach.className = 'chip';
      teach.textContent = 'Öğret';
      teach.addEventListener('click', async () => {
        await guard(() => send(K.MSG.SELECTOR_TEACH, { key, label }), 'Flow sekmesinde öğeyi tıkla');
      });
      right.appendChild(teach);
      if (taught[key]) {
        const clear = document.createElement('button');
        clear.className = 'chip danger';
        clear.textContent = 'Sil';
        clear.addEventListener('click', async () => {
          await guard(() => send(K.MSG.SELECTOR_CLEAR, { key }), 'Silindi');
          await refresh();
        });
        right.appendChild(clear);
      }
      row.appendChild(left);
      row.appendChild(right);
      wrap.appendChild(row);
    });
  }

  function renderLogs() {
    const wrap = $('logList');
    wrap.innerHTML = '';
    (state.logs || [])
      .slice()
      .reverse()
      .forEach((l) => {
        const div = document.createElement('div');
        div.className = 'log ' + (l.level || 'info');
        div.innerHTML = `<span class="t">${esc(l.clock || '')}</span><span>${esc(l.message)}</span>`;
        wrap.appendChild(div);
      });
  }

  function render() {
    if (!state) return;
    renderTop();
    renderPending();
    renderSteps();
    renderShots();
    renderAssets();
    renderSettings();
    renderSelectors();
    renderLogs();
  }

  async function refresh() {
    try {
      state = await send(K.MSG.GET_STATE);
      render();
    } catch (err) {
      toast('Durum alınamadı: ' + util.errText(err));
    }
  }

  /* ---------------- Olaylar ---------------- */

  function wire() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        $('tab-' + tab.dataset.tab).classList.add('active');
      });
    });

    $('btnStart').addEventListener('click', async () => {
      await guard(() => send(K.MSG.RUN_START, { fresh: true }), 'Üretim başladı');
      await refresh();
    });
    $('btnResume').addEventListener('click', async () => {
      await guard(() => send(K.MSG.RUN_RESUME), 'Devam ediliyor');
      await refresh();
    });
    $('btnPause').addEventListener('click', async () => {
      await guard(() => send(K.MSG.RUN_PAUSE), 'Duraklatıldı');
      await refresh();
    });
    $('btnStop').addEventListener('click', async () => {
      await guard(() => send(K.MSG.RUN_STOP), 'Durduruldu');
      await refresh();
    });
    $('btnReset').addEventListener('click', async () => {
      if (!confirm('Tüm üretim durumu sıfırlansın mı? (Dosyalar ve ayarlar korunur)')) return;
      await guard(() => send(K.MSG.RUN_RESET), 'Sıfırlandı');
      await refresh();
    });

    $('btnOpenFlow').addEventListener('click', () => guard(() => send(K.MSG.OPEN_TAB, { site: 'flow' })));
    $('btnOpenGpt').addEventListener('click', () => guard(() => send(K.MSG.OPEN_TAB, { site: 'chatgpt' })));
    $('btnAskGpt').addEventListener('click', async () => {
      toast('ChatGPT ile konuşuluyor…');
      const res = await guard(() => send(K.MSG.TROUBLESHOOT));
      if (res) {
        await refresh();
        toast('Teşhis hazır');
      }
    });
    $('btnExport').addEventListener('click', async () => {
      const res = await guard(() => send(K.MSG.EXPORT_PACKAGE));
      if (res) download(res.filename, res.markdown);
    });

    $('fileInput').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        if (f.size > 24 * 1024 * 1024) {
          toast(`${f.name} çok büyük (24 MB üstü), atlandı`);
          continue;
        }
        const dataUrl = await util.fileToDataUrl(f);
        await guard(() =>
          send(K.MSG.ASSET_ADD, {
            meta: { name: f.name, type: f.type, size: f.size, role: guessRole(f.name) },
            dataUrl
          })
        );
      }
      e.target.value = '';
      await refresh();
      toast('Dosyalar kaydedildi');
    });

    $('btnUploadNow').addEventListener('click', async () => {
      toast('Flow\'a yükleniyor…');
      await guard(() => send(K.MSG.ASSET_UPLOAD_NOW), 'Yükleme denendi');
      await refresh();
    });

    $('autoUploadAssets').addEventListener('change', async (e) => {
      await guard(() => send(K.MSG.SETTINGS_SAVE, { settings: { autoUploadAssets: e.target.checked } }), 'Kaydedildi');
    });

    $('btnSaveSettings').addEventListener('click', async () => {
      const settings = {
        briefDocUrl: $('briefDocUrl').value.trim(),
        guideDocUrl: $('guideDocUrl').value.trim(),
        approval: $('approval').value,
        image: { ratio: $('imageRatio').value, count: Number($('imageCount').value), model: $('imageModel').value.trim() },
        video: { ratio: $('videoRatio').value, count: Number($('videoCount').value), model: $('videoModel').value.trim() },
        projectPrefix: $('projectPrefix').value.trim(),
        campaign: $('campaign').value.trim(),
        audience: $('audience').value,
        shotCount: Number($('shotCount').value),
        shotSeconds: Number($('shotSeconds').value),
        hookBrief: $('hookBrief').value.trim(),
        extraNotes: $('extraNotes').value.trim(),
        autonomy: $('autonomy').value,
        autoApproveInFlow: $('autoApproveInFlow').checked,
        askChatGptOnStuck: $('askChatGptOnStuck').checked,
        newChatPerRun: $('newChatPerRun').checked,
        videoTimeoutMin: Number($('videoTimeoutMin').value),
        imageTimeoutMin: Number($('imageTimeoutMin').value)
      };
      await guard(() => send(K.MSG.SETTINGS_SAVE, { settings }), 'Ayarlar kaydedildi');
      await refresh();
    });

    $('btnProbe').addEventListener('click', async () => {
      toast('Flow taranıyor…');
      const res = await guard(() => send(K.MSG.PROBE_FLOW));
      const wrap = $('probeResult');
      wrap.innerHTML = '';
      if (!res) return;
      Object.entries(res.probe.found || {}).forEach(([key, val]) => {
        const row = document.createElement('div');
        row.className = 'prow ' + (val ? 'hit' : 'miss');
        row.innerHTML = `<span>${esc(K.FLOW_TARGETS[key] || key)}</span><span>${val ? esc(String(val).slice(0, 40)) : 'bulunamadı'}</span>`;
        wrap.appendChild(row);
      });
    });

    $('btnClearSelectors').addEventListener('click', async () => {
      if (!confirm('Öğretilen tüm seçiciler silinsin mi?')) return;
      await guard(() => send(K.MSG.SELECTOR_CLEAR, {}), 'Silindi');
      await refresh();
    });

    $('btnClearLogs').addEventListener('click', async () => {
      await chrome.storage.local.set({ [K.SK.LOGS]: [] });
      await refresh();
    });
    $('btnRefresh').addEventListener('click', refresh);

    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === K.MSG.STATE_CHANGED) refresh();
    });

    setInterval(refresh, 5000);
  }

  function guessRole(name) {
    const n = util.norm(name);
    if (n.indexOf('stamp') !== -1 || n.indexOf('nfc') !== -1) return 'product';
    if (n.indexOf('logo') !== -1) return 'logo';
    if (n.indexOf('kafe') !== -1 || n.indexOf('cafe') !== -1 || n.indexOf('mekan') !== -1) return 'location';
    if (n.indexOf('karakter') !== -1 || n.indexOf('persona') !== -1 || n.indexOf('model') !== -1) return 'character';
    return 'other';
  }

  document.addEventListener('DOMContentLoaded', async () => {
    wire();
    await refresh();
  });
})();
