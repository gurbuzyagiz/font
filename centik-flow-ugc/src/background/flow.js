/* Çentik UGC Studio — Google Flow komut katmanı. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  const K = CENTIK.K;
  const util = CENTIK.util;
  const tabs = CENTIK.tabs;
  const store = CENTIK.store;

  async function ensure(opts) {
    return tabs.ensureTab('flow', Object.assign({ active: false }, opts || {}));
  }

  async function cmd(type, payload, opts) {
    const o = opts || {};
    const tab = await ensure({ focus: !!o.focus, url: o.url, navigate: !!o.navigate });
    return tabs.send('flow', tab.tabId, type, payload, o);
  }

  const flow = {
    ensure,
    status: (opts) => cmd(K.MSG.FLOW_STATUS, {}, Object.assign({ timeout: 15000 }, opts || {})),
    probe: () => cmd(K.MSG.FLOW_PROBE, {}, { timeout: 20000 }),
    newProject: (name) => cmd(K.MSG.FLOW_NEW_PROJECT, { name }, { timeout: 60000, focus: true }),
    applySettings: (settings) => cmd(K.MSG.FLOW_APPLY_SETTINGS, { settings }, { timeout: 90000, focus: true }),
    uploadAssets: (ids) => cmd(K.MSG.FLOW_UPLOAD_ASSETS, { ids }, { timeout: 120000, focus: true }),
    submitPrompt: (text) => cmd(K.MSG.FLOW_SUBMIT_PROMPT, { text }, { timeout: 90000 }),
    approve: () => cmd(K.MSG.FLOW_APPROVE, {}, { timeout: 30000 }),
    saveFrame: () => cmd(K.MSG.FLOW_SAVE_FRAME, {}, { timeout: 30000, focus: true }),
    openSceneBuilder: () => cmd(K.MSG.FLOW_OPEN_SCENEBUILDER, {}, { timeout: 45000, focus: true }),

    async hud(patch) {
      try {
        const tab = await tabs.queryTabs(tabs.SITES.flow.patterns);
        if (!tab.length) return false;
        await tabs.send('flow', tab[0].id, K.MSG.FLOW_HUD, patch, { timeout: 5000 });
        return true;
      } catch (_) {
        return false;
      }
    },

    async startPicker(key, label) {
      const tab = await ensure({ focus: true });
      return tabs.send('flow', tab.tabId, K.MSG.FLOW_START_PICKER, { key, label }, { timeout: 10000 });
    },

    /* Üretim bitene kadar bekler. Onay gerekiyorsa durumu bildirir. */
    async waitForGeneration(opts) {
      const o = opts || {};
      const timeout = o.timeout || K.TIMEOUT.VIDEO_GEN;
      const baseline = o.baseline || { total: 0 };
      const started = Date.now();
      let sawBusy = false;

      while (Date.now() - started < timeout) {
        await util.sleep(K.TIMEOUT.POLL_INTERVAL);
        let st;
        try {
          st = await flow.status();
        } catch (err) {
          await store.log('warn', 'Flow durumu okunamadı', util.errText(err));
          continue;
        }
        if (typeof o.onTick === 'function') {
          try {
            await o.onTick(st);
          } catch (_) {}
        }
        if (st.needsApproval) {
          if (o.autoApprove) {
            await flow.approve().catch(() => {});
            continue;
          }
          return { ok: false, needsApproval: true, status: st };
        }
        if (st.busy) {
          sawBusy = true;
          continue;
        }
        const grew = st.media && st.media.total > (baseline.total || 0);
        if (grew && (sawBusy || Date.now() - started > 15000)) {
          return { ok: true, status: st, elapsedMs: Date.now() - started };
        }
      }
      return { ok: false, timeout: true, note: 'Üretim beklenen sürede tamamlanmadı.' };
    }
  };

  CENTIK.flow = flow;
})();
