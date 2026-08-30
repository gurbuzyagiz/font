/* Çentik UGC Studio — üretim hattı orkestratörü.
 *
 * Akış:
 *   Brief → Prompt standardı → ChatGPT senaryo → ChatGPT shot plan →
 *   Flow proje → Ajan ayarları → Dosya yükleme → Karakter → Mekan → Ses →
 *   SHOT üretimi (üret → kontrol → LOCK → Save Frame) → B-roll →
 *   SceneBuilder → Export paketi
 *
 * Her adım kalıcı durumla çalışır; service worker uyusa bile kaldığı yerden devam eder.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  const K = CENTIK.K;
  const util = CENTIK.util;
  const store = CENTIK.store;
  const prompts = CENTIK.prompts;
  const shotplan = CENTIK.shotplan;
  const flow = CENTIK.flow;
  const chatgpt = CENTIK.chatgpt;
  const docs = CENTIK.docs;

  const ORDER = [
    K.STEP.BRIEF,
    K.STEP.GUIDE,
    K.STEP.SCRIPT,
    K.STEP.SHOTPLAN,
    K.STEP.PROJECT,
    K.STEP.SETTINGS,
    K.STEP.ASSETS,
    K.STEP.CHARACTER,
    K.STEP.LOCATION,
    K.STEP.VOICE,
    K.STEP.SHOTS,
    K.STEP.BROLL,
    K.STEP.SCENEBUILDER,
    K.STEP.EXPORT
  ];

  let pumping = false;
  let pumpQueued = false;

  /* ------------------------------------------------------------------ */
  /* Yardımcılar                                                         */
  /* ------------------------------------------------------------------ */

  function broadcast() {
    try {
      chrome.runtime.sendMessage({ type: K.MSG.STATE_CHANGED }).catch(() => {});
    } catch (_) {}
  }

  async function log(level, message, data) {
    await store.log(level, message, data);
    broadcast();
  }

  async function hud(run, extra) {
    const stepId = ORDER[run.stepIndex] || 'done';
    await flow.hud(
      Object.assign(
        {
          status: run.status,
          step: K.STEP_TITLES[stepId] || stepId,
          shot: run.plan && run.plan.shots && run.plan.shots[run.shotIndex] ? run.plan.shots[run.shotIndex].id : ''
        },
        extra || {}
      )
    );
  }

  function pending(run, card) {
    run.pending = Object.assign({ id: util.uid('ask'), createdAt: util.nowIso() }, card);
    run.status = K.STATUS.WAITING_USER;
    return { pending: true };
  }

  async function troubleshoot(run, stepId, error) {
    const settings = await store.getSettings();
    if (!settings.askChatGptOnStuck) return '';
    let candidates = [];
    let url = '';
    const flowSteps = [K.STEP.PROJECT, K.STEP.SETTINGS, K.STEP.ASSETS, K.STEP.CHARACTER, K.STEP.LOCATION, K.STEP.SHOTS, K.STEP.BROLL, K.STEP.SCENEBUILDER];
    if (flowSteps.indexOf(stepId) !== -1) {
      try {
        const probe = await flow.probe();
        candidates = probe.candidates || [];
        url = probe.url || '';
      } catch (_) {}
    }
    try {
      await log('info', 'Takılma ChatGPT ile konuşuluyor…', { step: stepId });
      const answer = await chatgpt.ask(
        prompts.troubleshootPrompt({
          step: K.STEP_TITLES[stepId] || stepId,
          error: util.errText(error),
          url,
          candidates,
          extra: run.plan ? `Proje: ${run.plan.projectName}` : ''
        }),
        { label: 'teşhis', timeout: 4 * 60 * 1000 }
      );
      return answer;
    } catch (err) {
      await log('warn', 'ChatGPT teşhisi alınamadı', util.errText(err));
      return '';
    }
  }

  /* Üretim gönder + bekle (service worker yeniden başlarsa kaldığı yerden devam eder). */
  async function generateAndWait(run, opts) {
    const o = opts || {};
    const settings = await store.getSettings();
    const timeout = o.timeout || (o.kind === 'image' ? settings.imageTimeoutMin : settings.videoTimeoutMin) * 60 * 1000;

    if (!run.wait || run.wait.label !== o.label) {
      const before = await flow.status().catch(() => ({ media: { total: 0 } }));
      await flow.submitPrompt(o.prompt);
      run.wait = { kind: 'flow-gen', label: o.label, baseline: before.media || { total: 0 }, startedAt: Date.now() };
      await store.saveRun(run);
      await log('info', `Flow'a gönderildi: ${o.label}`);
    } else {
      await log('info', `Bekleyen üretime devam ediliyor: ${o.label}`);
    }

    const res = await flow.waitForGeneration({
      baseline: run.wait.baseline,
      timeout,
      autoApprove: !!settings.autoApproveInFlow,
      onTick: async (st) => {
        await flow.hud({ detail: st.busy ? 'Üretiliyor…' : st.needsApproval ? 'Onay bekleniyor' : 'Bekleniyor' });
      }
    });

    if (res.needsApproval) return { needsApproval: true };
    run.wait = null;
    await store.saveRun(run);
    return res;
  }

  function approvalCard(label) {
    return {
      kind: 'approve',
      title: 'Flow onay bekliyor',
      message: `"${label}" üretimi için Flow senden onay istiyor (ajan ayarı: Her zaman onayla). Flow sekmesinde onayı ver, sonra buradan devam et.`,
      actions: [
        { id: 'approve_auto', label: 'Onayı eklenti versin', kind: 'primary' },
        { id: 'continue', label: 'Onayladım, devam et', kind: 'ghost' },
        { id: 'skip', label: 'Bu adımı atla', kind: 'ghost' }
      ]
    };
  }

  /* ------------------------------------------------------------------ */
  /* Adım işleyicileri                                                   */
  /* ------------------------------------------------------------------ */

  const handlers = {
    /* 1 · Marka brief'i */
    async [K.STEP.BRIEF](run) {
      const settings = await store.getSettings();
      if (run.brief && run.brief.length > 200) return {};
      if (!settings.briefDocUrl) {
        run.brief = prompts.BRAND_FACTS;
        await log('warn', 'Brief dokümanı tanımlı değil, yerleşik marka özeti kullanılacak.');
        return {};
      }
      const res = await docs.read(settings.briefDocUrl);
      run.brief = res.text;
      await log('info', `Brief okundu (${res.length} karakter, ${res.method}).`);
      return {};
    },

    /* 2 · Prompt standardı */
    async [K.STEP.GUIDE](run) {
      const settings = await store.getSettings();
      if (run.guide && run.guide.length > 200) return {};
      if (!settings.guideDocUrl) {
        run.guide = prompts.STANDARD;
        await log('warn', 'Standart dokümanı tanımlı değil, yerleşik özet kullanılacak.');
        return {};
      }
      const res = await docs.read(settings.guideDocUrl);
      run.guide = res.text;
      await log('info', `Prompt standardı okundu (${res.length} karakter, ${res.method}).`);
      return {};
    },

    /* 3 · ChatGPT: senaryo */
    async [K.STEP.SCRIPT](run) {
      const settings = await store.getSettings();
      if (!run.script) {
        if (settings.newChatPerRun && !run.chatStarted) {
          await chatgpt.newChat();
          run.chatStarted = true;
          await store.saveRun(run);
        }
        const answer = await chatgpt.ask(
          prompts.scenarioPrompt({ brief: run.brief, guide: run.guide, settings, feedback: run.scriptFeedback || '' }),
          { label: 'senaryo' }
        );
        run.script = answer;
        await store.saveRun(run);
        await log('info', 'Senaryo alındı.');
      }
      if (settings.autonomy === 'auto') return {};
      return pending(run, {
        kind: 'review',
        title: 'Senaryoyu onayla',
        message: 'ChatGPT senaryoyu yazdı. Onaylarsan shot listesine geçiyorum.',
        body: run.script,
        actions: [
          { id: 'continue', label: 'Onayla, devam', kind: 'primary' },
          { id: 'redo_script', label: 'Yeniden yazdır', kind: 'ghost', needsInput: true, inputLabel: 'Neyi değiştirsin? (opsiyonel)' }
        ]
      });
    },

    /* 4 · ChatGPT: shot plan (JSON) */
    async [K.STEP.SHOTPLAN](run) {
      const settings = await store.getSettings();
      if (!run.plan) {
        const assets = await store.listAssets();
        let raw = await chatgpt.ask(
          prompts.shotplanPrompt({
            script: run.script,
            brief: run.brief,
            guide: run.guide,
            settings,
            assets,
            feedback: run.planFeedback || ''
          }),
          { label: 'shot planı' }
        );
        let parsed = shotplan.parse(raw);
        let errors = parsed ? shotplan.validate(parsed) : ['JSON ayrıştırılamadı.'];

        for (let attempt = 0; attempt < 2 && errors.length; attempt++) {
          await log('warn', `Shot planı geçersiz, ChatGPT'ye düzelttiriliyor (deneme ${attempt + 1})`, errors.slice(0, 6));
          raw = await chatgpt.ask(prompts.repairJsonPrompt(errors, raw), { label: 'plan düzeltme' });
          parsed = shotplan.parse(raw);
          errors = parsed ? shotplan.validate(parsed) : ['JSON ayrıştırılamadı.'];
        }
        if (!parsed) throw new Error('ChatGPT geçerli bir JSON shot planı üretemedi. Panelden senaryoyu sadeleştirip tekrar dene.');

        run.plan = shotplan.normalize(parsed, settings);
        run.planWarnings = errors;
        run.projectName = run.plan.projectName;
        await store.saveRun(run);
        await log('info', `Shot planı hazır: ${run.plan.shots.length} klip, ${run.plan.broll.length} B-roll.`, errors.length ? { kalanUyarilar: errors } : null);
      }
      if (settings.autonomy === 'auto') return {};
      return pending(run, {
        kind: 'review',
        title: 'Shot planını onayla',
        message: `${run.plan.shots.length} klip hazır. Onaylarsan Flow'da proje açıyorum.`,
        body: shotplan.toMarkdown(run.plan, run),
        actions: [
          { id: 'continue', label: 'Onayla, Flow\'a geç', kind: 'primary' },
          { id: 'redo_plan', label: 'Planı yeniden kurdur', kind: 'ghost', needsInput: true, inputLabel: 'Ne değişsin? (opsiyonel)' }
        ]
      });
    },

    /* 5 · Flow: yeni proje */
    async [K.STEP.PROJECT](run) {
      const name = (run.plan && run.plan.projectName) || run.projectName || 'ÇENTİK UGC';
      const res = await flow.newProject(name);
      run.projectUrl = res.url || '';
      run.projectName = name;
      await store.saveRun(run);
      if (res.skipped || !res.entered) {
        return pending(run, {
          kind: 'manual',
          title: 'Projeyi doğrula',
          message: res.note || 'Flow\'da proje görünümüne geçildiğini doğrula.',
          details: [`Proje adı: ${name}`, res.renamed ? 'Ad otomatik yazıldı.' : 'Proje adını elle yazman gerekebilir.'],
          copy: [{ label: 'Proje adı', text: name }],
          actions: [
            { id: 'continue', label: 'Proje hazır, devam', kind: 'primary' },
            { id: 'retry', label: 'Tekrar dene', kind: 'ghost' }
          ]
        });
      }
      await log('info', `Flow projesi açıldı: ${name}`);
      return {};
    },

    /* 6 · Flow: ajan ayarları */
    async [K.STEP.SETTINGS](run) {
      const settings = await store.getSettings();
      const res = await flow.applySettings({
        approval: settings.approval,
        image: settings.image,
        video: settings.video
      });
      run.settingsReport = res;
      await store.saveRun(run);
      await log(res.ok ? 'info' : 'warn', 'Ajan ayarları uygulandı', res);
      if (!res.ok) {
        return pending(run, {
          kind: 'manual',
          title: 'Ajan ayarlarını elle tamamla',
          message: 'Bazı ayarlar otomatik uygulanamadı. Flow\'daki "Ajan ayarları" panelinden şunları kontrol et:',
          details: [
            `Üretimden önce onayla: ${settings.approval === 'never' ? 'Hiçbir zaman' : 'Her zaman'}`,
            `Görüntü: ${settings.image.ratio} · x${settings.image.count} · ${settings.image.model}`,
            `Video: ${settings.video.ratio} · x${settings.video.count} · ${settings.video.model}`,
            '— Uygulananlar: ' + (res.applied || []).join(', '),
            '— Uygulanamayanlar: ' + (res.failed || []).join(' | ')
          ],
          actions: [
            { id: 'continue', label: 'Elle ayarladım, devam', kind: 'primary' },
            { id: 'retry', label: 'Otomatiği tekrar dene', kind: 'ghost' }
          ]
        });
      }
      return {};
    },

    /* 7 · Flow: kayıtlı dosyaları yükle */
    async [K.STEP.ASSETS](run) {
      const settings = await store.getSettings();
      const assets = await store.listAssets();
      if (!assets.length) {
        await log('info', 'Yüklenecek kayıtlı dosya yok, adım atlandı.');
        return {};
      }
      if (!settings.autoUploadAssets) {
        await log('info', 'Otomatik yükleme kapalı, adım atlandı.');
        return {};
      }
      const res = await flow.uploadAssets(assets.map((a) => a.id));
      run.uploadedAssets = res.uploaded || [];
      await store.saveRun(run);
      await log('info', `Dosyalar Flow'a yüklendi (${res.method}): ${(res.uploaded || []).join(', ')}`);
      return pending(run, {
        kind: 'manual',
        title: 'Yüklenen referansları adlandır',
        message: 'Dosyalar Flow\'a gönderildi. Flow\'da her referansa handle ver ki promptlarda çağırabilelim.',
        details: assets.map((a) => `${a.name} → ${a.handle || '(handle tanımlı değil)'} (${a.role})`),
        actions: [
          { id: 'continue', label: 'Adlandırdım, devam', kind: 'primary' },
          { id: 'retry', label: 'Yüklemeyi tekrarla', kind: 'ghost' },
          { id: 'skip', label: 'Atla', kind: 'ghost' }
        ]
      });
    },

    /* 8 · Karakter görseli */
    async [K.STEP.CHARACTER](run) {
      const plan = run.plan;
      const persona = plan.persona;
      const label = 'karakter görseli';
      const res = await generateAndWait(run, { label, prompt: persona.imagePrompt, kind: 'image' });
      if (res.needsApproval) return pending(run, approvalCard(label));
      return pending(run, {
        kind: 'manual',
        title: 'Karakteri kilitle',
        message: `En iyi portreyi seç ve Flow'da referans olarak ${persona.handle} adıyla kaydet. Bundan sonraki tüm promptlar bu handle ile çalışacak.`,
        details: [
          `Handle: ${persona.handle}`,
          'Kontrol: gerçek cilt dokusu, doğal makyaj, model gibi görünmüyor, UGC hissi var.',
          'İstersen orta plan ve kafede oturan bir kare daha üret.'
        ],
        copy: [
          { label: 'Portre promptu', text: persona.imagePrompt },
          { label: 'Orta plan promptu', text: prompts.characterImagePrompt(persona, 'mid') },
          { label: 'Kafede promptu', text: prompts.characterImagePrompt(persona, 'cafe') }
        ],
        actions: [
          { id: 'continue', label: 'Karakter kilitlendi, devam', kind: 'primary' },
          { id: 'retry', label: 'Yeniden üret', kind: 'ghost' },
          { id: 'skip', label: 'Atla', kind: 'ghost' }
        ]
      });
    },

    /* 9 · Mekan referansı */
    async [K.STEP.LOCATION](run) {
      const plan = run.plan;
      const loc = plan.location;
      const assets = await store.listAssets();
      const hasLocationAsset = assets.some((a) => a.role === 'location');
      if (hasLocationAsset) {
        await log('info', 'Gerçek mekan fotoğrafı yüklü, AI mekan üretimi atlandı.');
        return {};
      }
      const label = 'mekan görseli';
      const res = await generateAndWait(run, { label, prompt: loc.imagePrompt, kind: 'image' });
      if (res.needsApproval) return pending(run, approvalCard(label));
      return pending(run, {
        kind: 'manual',
        title: 'Mekanı kilitle',
        message: `Kafe görselini ${loc.handle} adıyla referans olarak kaydet. Çentik'in görsel dünyası her videoda aynı kalmalı.`,
        details: [`Handle: ${loc.handle}`, 'Aynı kafe tüm kliplerde kullanılacak.'],
        copy: [{ label: 'Mekan promptu', text: loc.imagePrompt }],
        actions: [
          { id: 'continue', label: 'Mekan kilitlendi, devam', kind: 'primary' },
          { id: 'retry', label: 'Yeniden üret', kind: 'ghost' },
          { id: 'skip', label: 'Atla', kind: 'ghost' }
        ]
      });
    },

    /* 10 · Ses testi */
    async [K.STEP.VOICE](run) {
      const voice = run.plan.voice;
      return pending(run, {
        kind: 'manual',
        title: 'Türkçe sesi test et',
        message: 'Videoya geçmeden önce sesi çöz. Tek cümleyle test et; telaffuz kötüyse burada dur.',
        details: [
          `Ses handle: ${voice.handle}`,
          'Kontrol: "Çentik" kelimesi Türkçe telaffuz ediliyor mu? Spikere benziyor mu? Tempo doğal mı?'
        ],
        copy: [
          { label: 'Voice performance (İngilizce)', text: voice.performance },
          { label: 'Test repliği (Türkçe)', text: voice.testLine || (run.plan.shots[0] && run.plan.shots[0].dialogueTr) || '' }
        ],
        actions: [
          { id: 'continue', label: 'Ses tamam, kliplere geç', kind: 'primary' },
          { id: 'skip', label: 'Ses adımını atla', kind: 'ghost' }
        ]
      });
    },

    /* 11 · SHOT üretimi */
    async [K.STEP.SHOTS](run) {
      const plan = run.plan;
      const shots = plan.shots || [];
      if (run.shotIndex >= shots.length) {
        await log('info', 'Tüm klipler tamamlandı.');
        run.shotIndex = 0;
        return {};
      }
      const shot = shots[run.shotIndex];
      const result = run.shotResults[shot.id] || { attempts: 0, locked: false, prompt: shot.flowPrompt, notes: [] };
      run.shotResults[shot.id] = result;

      if (run.shotPhase === 'saveframe') {
        return pending(run, {
          kind: 'manual',
          title: `${shot.id} · son kareyi kaydet`,
          message: 'Klibi aç, iyi bir son karede duraklat ve "Kareyi kaydet / Save frame" de. Bir sonraki klip bu kareden başlayacak.',
          details: [`Kaydedilecek ad: ${shot.saveFrameAs}`, 'Bu adım devamlılığın en güçlü aracı.'],
          copy: [{ label: 'Frame adı', text: shot.saveFrameAs }],
          actions: [
            { id: 'save_frame_auto', label: 'Eklenti denesin', kind: 'primary' },
            { id: 'save_frame_done', label: 'Kaydettim, sonraki klip', kind: 'ghost' },
            { id: 'skip_shot', label: 'Frame\'siz devam et', kind: 'ghost' }
          ],
          data: { shotId: shot.id }
        });
      }

      if (run.shotPhase === 'review') {
        const varHint = prompts.VARIATION_HINTS[Math.min(result.attempts, prompts.VARIATION_HINTS.length - 1)];
        return pending(run, {
          kind: 'review',
          title: `${shot.id} · kontrol et ve kilitle`,
          message: `"${shot.dialogueTr}"\n\nDeneme ${result.attempts}. En iyi varyasyonu seç. Kontrol listesi tamam değilse yeniden üret.`,
          details: shot.checklist,
          copy: [
            { label: 'Bu klibin promptu', text: result.prompt },
            { label: 'Sonraki varyasyon ipucu', text: varHint }
          ],
          actions: [
            { id: 'lock', label: 'LOCK — bu klip tamam', kind: 'primary' },
            { id: 'redo_shot', label: 'Yeniden üret (varyasyon)', kind: 'ghost' },
            { id: 'fix_prompt', label: 'Promptu ChatGPT ile düzelt', kind: 'ghost', needsInput: true, inputLabel: 'Sorun ne? (ör. dudak senkronu bozuk, kafe yanlış)' },
            { id: 'skip_shot', label: 'Bu klibi atla', kind: 'ghost' }
          ],
          data: { shotId: shot.id }
        });
      }

      // generate
      const promptText = result.prompt || shot.flowPrompt;
      const label = `${shot.id} üretimi`;
      const startNote = shot.useStartFrameFromPreviousShot && run.shotIndex > 0
        ? `Not: ${shots[run.shotIndex - 1].saveFrameAs} karesini start frame olarak seç.`
        : '';
      if (startNote) await log('info', `${shot.id}: ${startNote}`);

      const res = await generateAndWait(run, { label, prompt: promptText, kind: 'video' });
      if (res.needsApproval) return pending(run, approvalCard(label));

      result.attempts = (result.attempts || 0) + 1;
      result.prompt = promptText;
      run.shotResults[shot.id] = result;
      run.shotPhase = 'review';
      await store.saveRun(run);
      await log('info', `${shot.id} üretildi (deneme ${result.attempts}).`);
      return { advance: false };
    },

    /* 12 · B-roll */
    async [K.STEP.BROLL](run) {
      const list = (run.plan && run.plan.broll) || [];
      if (!list.length) {
        await log('info', 'B-roll tanımı yok, adım atlandı.');
        return {};
      }
      if (run.brollIndex >= list.length) {
        run.brollIndex = 0;
        await log('info', 'B-roll klipleri tamamlandı.');
        return {};
      }
      const b = list[run.brollIndex];
      const label = `${b.id} üretimi`;
      const res = await generateAndWait(run, { label, prompt: b.flowPrompt, kind: 'video' });
      if (res.needsApproval) return pending(run, approvalCard(label));
      run.brollIndex++;
      await store.saveRun(run);
      await log('info', `${b.id} üretildi.`);
      return { advance: false };
    },

    /* 13 · SceneBuilder */
    async [K.STEP.SCENEBUILDER](run) {
      let opened = false;
      try {
        await flow.openSceneBuilder();
        opened = true;
      } catch (err) {
        await log('warn', 'SceneBuilder otomatik açılamadı', util.errText(err));
      }
      const seq = (run.plan && run.plan.sceneBuilder) || [];
      return pending(run, {
        kind: 'manual',
        title: 'SceneBuilder kaba montaj',
        message: opened
          ? 'SceneBuilder açıldı. Klipleri şu sırayla diz, baş/son trimlerini yap.'
          : 'SceneBuilder\'ı elle aç ve klipleri şu sırayla diz.',
        details: seq.map((c) => `${c.start}–${c.end} · ${c.clip}${c.note ? ' · ' + c.note : ''}`),
        actions: [
          { id: 'continue', label: 'Montaj hazır, devam', kind: 'primary' },
          { id: 'skip', label: 'Atla', kind: 'ghost' }
        ]
      });
    },

    /* 14 · Export paketi */
    async [K.STEP.EXPORT](run) {
      const md = shotplan.toMarkdown(run.plan, run);
      run.exportMd = md;
      await store.saveRun(run);
      return pending(run, {
        kind: 'manual',
        title: 'Üretim paketi hazır',
        message: 'Flow tarafı bitti. Final marka doğruluğu CapCut / Premiere / DaVinci tarafında yapılacak.',
        details: (run.plan && run.plan.finalEdit) || [],
        copy: [{ label: 'Üretim paketi (Markdown)', text: md }],
        actions: [
          { id: 'finish', label: 'Bitir', kind: 'primary' },
          { id: 'download', label: 'Paketi indir', kind: 'ghost' }
        ]
      });
    }
  };

  /* ------------------------------------------------------------------ */
  /* Ana döngü                                                           */
  /* ------------------------------------------------------------------ */

  /* Döngüyü tek sıra hâlinde çalıştırır: çalışırken gelen istek düşmez, sıraya girer.
   * (Kullanıcı "tekrar dene"ye basarken önceki tur hâlâ hata teşhisi yapıyor olabilir.) */
  async function pump() {
    if (pumping) {
      pumpQueued = true;
      return;
    }
    pumping = true;
    try {
      do {
        pumpQueued = false;
        await runLoop();
      } while (pumpQueued);
    } finally {
      pumping = false;
    }
    broadcast();
  }

  async function runLoop() {
    for (let guard = 0; guard < 200; guard++) {
      const run = await store.getRun();
      if (run.status !== K.STATUS.RUNNING) break;
      if (run.pending) break;

      const stepId = ORDER[run.stepIndex];
      if (!stepId) {
        run.status = K.STATUS.DONE;
        await store.saveRun(run);
        await log('info', '🎉 Üretim hattı tamamlandı.');
        break;
      }

      await store.setStep(stepId, K.STEP_STATE.ACTIVE);
      await hud(run);
      broadcast();

      let result;
      try {
        result = (await handlers[stepId](run)) || {};
      } catch (err) {
        const message = util.errText(err);
        await log('error', `${K.STEP_TITLES[stepId] || stepId} — hata: ${message}`);
        const fresh = await store.getRun();
        fresh.lastError = message;
        fresh.status = K.STATUS.BLOCKED;
        fresh.steps[stepId] = { state: K.STEP_STATE.ERROR, error: message, updatedAt: util.nowIso() };
        fresh.pending = {
          id: util.uid('err'),
          kind: 'error',
          title: 'Takıldım',
          message,
          details: [],
          actions: [
            { id: 'retry', label: 'Tekrar dene', kind: 'primary' },
            { id: 'manual_done', label: 'Elle yaptım, devam', kind: 'ghost' },
            { id: 'skip', label: 'Bu adımı atla', kind: 'ghost' },
            { id: 'stop', label: 'Durdur', kind: 'danger' }
          ]
        };
        const cfg = await store.getSettings();
        if (cfg.askChatGptOnStuck) fresh.pending.diagnosing = true;
        await store.saveRun(fresh);
        broadcast();

        const diagnosis = await troubleshoot(fresh, stepId, err);
        const f2 = await store.getRun();
        if (f2.pending) f2.pending.diagnosing = false;
        if (diagnosis) {
          f2.diagnosis = diagnosis;
          if (f2.pending) f2.pending.diagnosis = diagnosis;
        }
        await store.saveRun(f2);
        if (diagnosis) await log('info', 'ChatGPT teşhisi hazır.');
        broadcast();
        break;
      }

      // Handler `run` nesnesini yerinde günceller; kalıcı durum bu nesneden yazılır.
      if (result.pending) {
        run.status = K.STATUS.WAITING_USER;
        run.steps[stepId] = { state: K.STEP_STATE.WAITING, updatedAt: util.nowIso() };
        await store.saveRun(run);
        await hud(run, { detail: (run.pending && run.pending.title) || 'Onay bekleniyor' });
        broadcast();
        break;
      }

      if (result.advance === false) {
        run.steps[stepId] = { state: K.STEP_STATE.ACTIVE, updatedAt: util.nowIso() };
        await store.saveRun(run);
        broadcast();
        continue;
      }

      run.steps[stepId] = { state: K.STEP_STATE.DONE, updatedAt: util.nowIso() };
      run.stepIndex = run.stepIndex + 1;
      await store.saveRun(run);
      broadcast();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Kontrol arayüzü                                                     */
  /* ------------------------------------------------------------------ */

  async function start(opts) {
    const o = opts || {};
    const prev = await store.getRun();
    const run = o.fresh || !prev.id ? store.emptyRun() : prev;
    if (!run.id) run.id = util.uid('run');
    if (!run.startedAt) run.startedAt = util.nowIso();
    run.status = K.STATUS.RUNNING;
    run.pending = null;
    run.lastError = '';
    await store.saveRun(run);
    await log('info', o.fresh ? 'Yeni üretim başlatıldı.' : 'Üretim devam ediyor.');
    pump();
    return run;
  }

  async function pause() {
    const run = await store.getRun();
    run.status = K.STATUS.PAUSED;
    await store.saveRun(run);
    await log('info', 'Duraklatıldı.');
    broadcast();
    return run;
  }

  async function stop() {
    const run = await store.getRun();
    run.status = K.STATUS.STOPPED;
    run.pending = null;
    run.wait = null;
    await store.saveRun(run);
    await log('info', 'Durduruldu.');
    broadcast();
    return run;
  }

  async function reset() {
    const run = store.emptyRun();
    await store.saveRun(run);
    await store.clearLogs();
    await log('info', 'Durum sıfırlandı.');
    broadcast();
    return run;
  }

  async function retryStep() {
    const run = await store.getRun();
    run.pending = null;
    run.wait = null;
    run.status = K.STATUS.RUNNING;
    await store.saveRun(run);
    pump();
    return run;
  }

  async function skipStep() {
    const run = await store.getRun();
    const stepId = ORDER[run.stepIndex];
    run.pending = null;
    run.wait = null;
    run.steps[stepId] = { state: K.STEP_STATE.SKIPPED, updatedAt: util.nowIso() };
    run.stepIndex = run.stepIndex + 1;
    run.status = K.STATUS.RUNNING;
    if (stepId === K.STEP.SHOTS) run.shotIndex = 0;
    await store.saveRun(run);
    await log('warn', `Adım atlandı: ${K.STEP_TITLES[stepId] || stepId}`);
    pump();
    return run;
  }

  /* Bekleyen kartın aksiyonunu uygular. */
  async function resolve(actionId, input) {
    const run = await store.getRun();
    const stepId = ORDER[run.stepIndex];
    const card = run.pending;
    run.pending = null;

    switch (actionId) {
      case 'continue':
      case 'manual_done': {
        run.steps[stepId] = { state: K.STEP_STATE.DONE, updatedAt: util.nowIso() };
        run.stepIndex = run.stepIndex + 1;
        run.status = K.STATUS.RUNNING;
        break;
      }
      case 'retry': {
        run.wait = null;
        run.status = K.STATUS.RUNNING;
        break;
      }
      case 'skip': {
        run.steps[stepId] = { state: K.STEP_STATE.SKIPPED, updatedAt: util.nowIso() };
        run.stepIndex = run.stepIndex + 1;
        run.wait = null;
        run.status = K.STATUS.RUNNING;
        break;
      }
      case 'stop': {
        run.status = K.STATUS.STOPPED;
        break;
      }
      case 'approve_auto': {
        run.status = K.STATUS.RUNNING;
        await store.saveRun(run);
        try {
          await flow.approve();
          await log('info', 'Flow onayı eklenti tarafından verildi.');
        } catch (err) {
          await log('warn', 'Onay verilemedi: ' + util.errText(err));
        }
        pump();
        return store.getRun();
      }
      case 'redo_script': {
        run.script = '';
        run.plan = null; // senaryo değişince plan da yeniden kurulmalı
        if (input) run.scriptFeedback = [run.scriptFeedback, input].filter(Boolean).join(' · ');
        run.status = K.STATUS.RUNNING;
        break;
      }
      case 'redo_plan': {
        run.plan = null;
        if (input) run.planFeedback = [run.planFeedback, input].filter(Boolean).join(' · ');
        run.status = K.STATUS.RUNNING;
        break;
      }
      case 'lock': {
        const shotId = (card && card.data && card.data.shotId) || '';
        const res = run.shotResults[shotId] || {};
        res.locked = true;
        run.shotResults[shotId] = res;
        run.shotPhase = 'saveframe';
        run.status = K.STATUS.RUNNING;
        await log('info', `${shotId} LOCK edildi.`);
        break;
      }
      case 'redo_shot': {
        run.shotPhase = 'generate';
        run.wait = null;
        const shotId = (card && card.data && card.data.shotId) || '';
        const res = run.shotResults[shotId] || { attempts: 0 };
        const hint = prompts.VARIATION_HINTS[Math.min(res.attempts || 0, prompts.VARIATION_HINTS.length - 1)];
        const shot = (run.plan.shots || []).find((s) => s.id === shotId);
        if (shot) {
          const base = shot.flowPrompt;
          res.prompt = base + '\n\nPERFORMANCE VARIATION\n' + hint;
          run.shotResults[shotId] = res;
        }
        run.status = K.STATUS.RUNNING;
        break;
      }
      case 'fix_prompt': {
        const shotId = (card && card.data && card.data.shotId) || '';
        const shot = (run.plan.shots || []).find((s) => s.id === shotId);
        const res = run.shotResults[shotId] || {};
        run.status = K.STATUS.RUNNING;
        await store.saveRun(run);
        try {
          const answer = await chatgpt.ask(
            prompts.promptFixPrompt({
              shotId,
              beat: shot && shot.beat,
              dialogueTr: shot && shot.dialogueTr,
              feedback: input || '',
              currentPrompt: res.prompt || (shot && shot.flowPrompt) || '',
              guide: run.guide
            }),
            { label: 'prompt düzeltme' }
          );
          const marker = answer.indexOf('## PROMPT');
          const newPrompt = marker >= 0 ? answer.slice(marker + '## PROMPT'.length).trim() : answer.trim();
          if (newPrompt.length > 150) {
            res.prompt = newPrompt;
            res.notes = (res.notes || []).concat([input || '(geri bildirim yok)']);
            const fresh = await store.getRun();
            fresh.shotResults[shotId] = res;
            fresh.shotPhase = 'generate';
            fresh.wait = null;
            fresh.status = K.STATUS.RUNNING;
            await store.saveRun(fresh);
            await log('info', `${shotId} promptu ChatGPT ile güncellendi.`);
          } else {
            await log('warn', 'ChatGPT kullanılabilir bir prompt döndürmedi, eski prompt korunuyor.');
            const fresh = await store.getRun();
            fresh.shotPhase = 'generate';
            fresh.status = K.STATUS.RUNNING;
            await store.saveRun(fresh);
          }
        } catch (err) {
          await log('warn', 'Prompt düzeltilemedi: ' + util.errText(err));
          const fresh = await store.getRun();
          fresh.shotPhase = 'generate';
          fresh.status = K.STATUS.RUNNING;
          await store.saveRun(fresh);
        }
        pump();
        return store.getRun();
      }
      case 'save_frame_auto': {
        run.status = K.STATUS.RUNNING;
        await store.saveRun(run);
        try {
          await flow.saveFrame();
          await log('info', 'Kare kaydedildi (otomatik).');
          const fresh = await store.getRun();
          advanceShot(fresh);
          await store.saveRun(fresh);
        } catch (err) {
          await log('warn', 'Kare otomatik kaydedilemedi: ' + util.errText(err));
          const fresh = await store.getRun();
          fresh.status = K.STATUS.WAITING_USER;
          fresh.pending = {
            id: util.uid('ask'),
            kind: 'manual',
            title: 'Kareyi elle kaydet',
            message: util.errText(err),
            actions: [
              { id: 'save_frame_done', label: 'Kaydettim, devam', kind: 'primary' },
              { id: 'skip_shot', label: 'Frame\'siz devam', kind: 'ghost' }
            ],
            data: card && card.data
          };
          await store.saveRun(fresh);
        }
        pump();
        return store.getRun();
      }
      case 'save_frame_done':
      case 'skip_shot': {
        advanceShot(run);
        run.status = K.STATUS.RUNNING;
        break;
      }
      case 'finish': {
        run.status = K.STATUS.DONE;
        run.steps[stepId] = { state: K.STEP_STATE.DONE, updatedAt: util.nowIso() };
        break;
      }
      case 'download': {
        run.pending = card; // kart açık kalsın, indirme panelde yapılır
        break;
      }
      default: {
        run.status = K.STATUS.RUNNING;
      }
    }

    await store.saveRun(run);
    broadcast();
    if (run.status === K.STATUS.RUNNING) pump();
    return run;
  }

  function advanceShot(run) {
    run.shotIndex = (run.shotIndex || 0) + 1;
    run.shotPhase = 'generate';
    run.wait = null;
  }

  /* Service worker uyandığında çalışmayı sürdür. */
  async function resumeIfNeeded() {
    const run = await store.getRun();
    if (run.status === K.STATUS.RUNNING && !run.pending) pump();
  }

  CENTIK.orchestrator = {
    ORDER,
    start,
    pause,
    stop,
    reset,
    retryStep,
    skipStep,
    resolve,
    pump,
    resumeIfNeeded,
    troubleshoot
  };
})();
