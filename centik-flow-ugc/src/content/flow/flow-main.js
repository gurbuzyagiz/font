/* Çentik UGC Studio — Flow content script giriş noktası. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK;
  if (!CENTIK || !CENTIK.cs) return;
  const cs = CENTIK.cs;
  const K = CENTIK.K;
  const A = CENTIK.flowActions;

  cs.site = 'flow';

  cs.on(K.MSG.FLOW_PING, () => cs.ok({ url: location.href, site: 'flow' }));
  cs.on(K.MSG.FLOW_STATUS, () => A.status());
  cs.on(K.MSG.FLOW_PROBE, () => A.probe());
  cs.on(K.MSG.FLOW_NEW_PROJECT, (p) => A.newProject(p));
  cs.on(K.MSG.FLOW_APPLY_SETTINGS, (p) => A.applySettings(p));
  cs.on(K.MSG.FLOW_UPLOAD_ASSETS, (p) => A.uploadAssets(p));
  cs.on(K.MSG.FLOW_SUBMIT_PROMPT, (p) => A.submitPrompt(p));
  cs.on(K.MSG.FLOW_APPROVE, () => A.approve());
  cs.on(K.MSG.FLOW_SAVE_FRAME, () => A.saveFrame());
  cs.on(K.MSG.FLOW_OPEN_SCENEBUILDER, () => A.openSceneBuilder());
  cs.on(K.MSG.FLOW_HUD, (p) => {
    CENTIK.flowHud.update(p);
    return cs.ok();
  });
  cs.on(K.MSG.FLOW_START_PICKER, (p) => {
    CENTIK.picker.start(p.key, p.label);
    return cs.ok();
  });

  CENTIK.flowHud.update({ status: 'Hazır', step: 'Bekleniyor', detail: '' });
  cs.emit('flow.ready', { url: location.href });
  cs.log('Flow content script hazır', location.href);
})();
