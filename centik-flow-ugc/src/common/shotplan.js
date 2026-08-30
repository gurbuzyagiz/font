/* Çentik UGC Studio — shot plan doğrulama ve normalizasyon. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  const util = CENTIK.util;
  const prompts = CENTIK.prompts;

  function asArray(v) {
    if (Array.isArray(v)) return v;
    if (v === null || v === undefined || v === '') return [];
    return [v];
  }

  function str(v, fallback = '') {
    if (v === null || v === undefined) return fallback;
    if (typeof v === 'string') return v.trim();
    return String(v);
  }

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  /* Ham ChatGPT çıktısını plan nesnesine çevirir. */
  function parse(text) {
    return util.extractJson(text);
  }

  /* Eksik alanları tamamlar, handle'ları düzeltir, flowPrompt yoksa yerel şablonla üretir. */
  function normalize(raw, settings) {
    const s = settings || {};
    const plan = raw && typeof raw === 'object' ? util.clone(raw) : {};

    plan.projectName = str(plan.projectName) ||
      `${s.projectPrefix || 'ÇENTİK UGC'} ${new Date().toISOString().slice(0, 10)} — ${s.campaign || 'Paper Card'}`;
    plan.concept = str(plan.concept);

    const persona = plan.persona && typeof plan.persona === 'object' ? plan.persona : {};
    persona.handle = normalizeHandle(str(persona.handle) || '@CentikUGC01');
    persona.description = str(persona.description);
    persona.imagePrompt = str(persona.imagePrompt) || prompts.characterImagePrompt(persona, 'portrait');
    plan.persona = persona;

    const location = plan.location && typeof plan.location === 'object' ? plan.location : {};
    location.handle = normalizeHandle(str(location.handle) || '@CentikCafe01');
    location.description = str(location.description);
    location.imagePrompt = str(location.imagePrompt) || prompts.locationImagePrompt(location);
    plan.location = location;

    const voice = plan.voice && typeof plan.voice === 'object' ? plan.voice : {};
    voice.handle = normalizeHandle(str(voice.handle) || '@CentikVoice01');
    voice.performance = str(voice.performance) || prompts.voicePerformanceLine(voice);
    voice.testLine = str(voice.testLine);
    plan.voice = voice;

    const shots = asArray(plan.shots).filter((x) => x && typeof x === 'object');
    plan.shots = shots.map((shot, i) => {
      const id = str(shot.id) || `SHOT ${String(i + 1).padStart(2, '0')}`;
      const out = {
        id,
        beat: str(shot.beat) || ['Hook', 'Keşif', 'Nasıl çalışıyor', 'Fayda', 'Final'][i] || 'Sahne',
        seconds: num(shot.seconds, s.shotSeconds || 8),
        dialogueTr: str(shot.dialogueTr || shot.dialogue || shot.line),
        action: str(shot.action),
        performance: str(shot.performance),
        cameraLine: str(shot.cameraLine || shot.camera),
        audio: str(shot.audio),
        characterLine: persona.description,
        locationLine: location.description,
        ingredients: asArray(shot.ingredients).map((x) => normalizeHandle(str(x))).filter(Boolean),
        useStartFrameFromPreviousShot: i > 0 && shot.useStartFrameFromPreviousShot !== false,
        saveFrameAs: normalizeHandle(str(shot.saveFrameAs) || `@Shot${String(i + 1).padStart(2, '0')}_End`),
        negatives: str(shot.negatives) || prompts.NEGATIVES,
        checklist: asArray(shot.checklist).map((x) => str(x)).filter(Boolean),
        editNote: str(shot.editNote),
        flowPrompt: str(shot.flowPrompt)
      };
      if (!out.ingredients.length) {
        out.ingredients = [persona.handle, location.handle].filter(Boolean);
      }
      if (!out.flowPrompt) out.flowPrompt = prompts.masterPrompt(out, { characterLine: persona.description, locationLine: location.description });
      if (!out.checklist.length) {
        out.checklist = [
          'Yüz referansla aynı mı?',
          'Türkçe replik birebir doğru mu?',
          'Dudak senkronu iyi mi?',
          'El/parmak bozuk mu?',
          'Kamera UGC hissi veriyor mu (reklam değil)?',
          '"Çentik" doğru telaffuz edildi mi?'
        ];
      }
      return out;
    });

    plan.broll = asArray(plan.broll)
      .filter((x) => x && typeof x === 'object')
      .map((b, i) => ({
        id: str(b.id) || `BROLL ${String(i + 1).padStart(2, '0')}`,
        seconds: num(b.seconds, 4),
        description: str(b.description),
        ingredients: asArray(b.ingredients).map((x) => normalizeHandle(str(x))).filter(Boolean),
        flowPrompt: str(b.flowPrompt) || brollFallbackPrompt(b, location)
      }));

    plan.sceneBuilder = asArray(plan.sceneBuilder)
      .filter((x) => x && typeof x === 'object')
      .map((c) => ({
        clip: str(c.clip),
        start: str(c.start),
        end: str(c.end),
        note: str(c.note)
      }));
    if (!plan.sceneBuilder.length) {
      let t = 0;
      plan.sceneBuilder = plan.shots.map((sh) => {
        const start = t;
        t += sh.seconds;
        return { clip: sh.id, start: fmt(start), end: fmt(t), note: sh.beat };
      });
    }

    plan.hookVariants = asArray(plan.hookVariants).map((x) => str(x)).filter(Boolean);
    plan.captions = asArray(plan.captions)
      .filter((x) => x && typeof x === 'object')
      .map((c) => ({ time: str(c.time), text: str(c.text), highlight: str(c.highlight) }));
    plan.finalEdit = asArray(plan.finalEdit).map((x) => str(x)).filter(Boolean);
    if (!plan.finalEdit.length) {
      plan.finalEdit = [
        'Gerçek Çentik logosu (AI üretimi değil)',
        'Gerçek centik.app UI ekran görüntüsü, perspective track ile bindirilir',
        'Türkçe altyazı: beyaz/koyu + #CEFB74 highlight, minimal',
        'Son 2 saniye marka kartı: "Her geliş bir Çentik." + centik.app',
        'Ses mix: kafe ambiyansı + net konuşma, müzik sonradan'
      ];
    }
    plan.totalSeconds = num(plan.totalSeconds, plan.shots.reduce((a, b) => a + (b.seconds || 0), 0));
    return plan;
  }

  function fmt(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function normalizeHandle(h) {
    const v = str(h);
    if (!v) return '';
    const clean = v.replace(/^@+/, '').replace(/\s+/g, '');
    return clean ? '@' + clean : '';
  }

  function brollFallbackPrompt(b, location) {
    return [
      'FORMAT',
      `Vertical 9:16 authentic smartphone B-roll, ${num(b && b.seconds, 4)} seconds. No dialogue, nobody speaking.`,
      '',
      'ACTION',
      str(b && b.description) || 'Close-up of a hand tapping a smartphone on the NFC point at the cafe counter.',
      '',
      'LOCATION',
      str(location && location.description) || 'A small independent specialty coffee shop in Kadıköy, Istanbul.',
      '',
      'CAMERA',
      'Handheld smartphone rear camera, casual close framing, slight natural movement, natural exposure.',
      '',
      'AUDIO',
      'Natural cafe room tone, espresso machine, ceramic cups. No music, no speech.',
      '',
      'EXCLUSIONS',
      prompts.NEGATIVES
    ].join('\n');
  }

  /* Plan doğrulama — hata listesi döner (boş dizi = geçerli). */
  function validate(plan) {
    const errors = [];
    if (!plan || typeof plan !== 'object') {
      errors.push('Plan bir JSON nesnesi değil.');
      return errors;
    }
    if (!str(plan.projectName)) errors.push('projectName boş.');
    if (!plan.persona || !str(plan.persona.handle)) errors.push('persona.handle eksik.');
    if (!plan.persona || !str(plan.persona.imagePrompt)) errors.push('persona.imagePrompt eksik.');
    const shots = asArray(plan.shots);
    if (shots.length < 2) errors.push('En az 2 shot gerekli (shots dizisi eksik veya kısa).');
    shots.forEach((shot, i) => {
      const label = str(shot && shot.id) || `shots[${i}]`;
      if (!shot || typeof shot !== 'object') {
        errors.push(`${label}: nesne değil.`);
        return;
      }
      if (!str(shot.dialogueTr)) errors.push(`${label}: dialogueTr (Türkçe replik) boş.`);
      const fp = str(shot.flowPrompt);
      if (!fp) {
        errors.push(`${label}: flowPrompt boş.`);
      } else {
        if (fp.length < 200) errors.push(`${label}: flowPrompt çok kısa (${fp.length} karakter).`);
        if (!/says exactly/i.test(fp)) errors.push(`${label}: flowPrompt içinde "says exactly:" kalıbı yok.`);
        if (str(shot.dialogueTr) && fp.indexOf(str(shot.dialogueTr)) === -1) {
          errors.push(`${label}: Türkçe replik flowPrompt içinde birebir geçmiyor.`);
        }
        if (!/EXCLUSIONS/i.test(fp)) errors.push(`${label}: flowPrompt içinde EXCLUSIONS bloğu yok.`);
      }
      const words = str(shot.dialogueTr).split(/\s+/).filter(Boolean).length;
      if (words > 20) errors.push(`${label}: Türkçe replik ${words} kelime — 8 saniyeye sığmaz, kısalt.`);
    });
    return errors;
  }

  /* Plan + çalışma durumundan insan okunur üretim paketi (dışa aktarım). */
  function toMarkdown(plan, run) {
    if (!plan) return '# Plan yok';
    const L = [];
    L.push(`# ${plan.projectName}`);
    if (plan.concept) L.push(`\n> ${plan.concept}\n`);
    L.push(`\n**Toplam süre:** ~${plan.totalSeconds || 0} sn · **Format:** 9:16 · **Replik:** Türkçe · **Prompt:** İngilizce\n`);
    L.push(`\n## Referanslar\n`);
    L.push(`- Karakter: \`${plan.persona.handle}\` — ${plan.persona.description || ''}`);
    L.push(`- Mekan: \`${plan.location.handle}\` — ${plan.location.description || ''}`);
    L.push(`- Ses: \`${plan.voice.handle}\` — ${plan.voice.performance || ''}`);
    L.push(`\n## Shot listesi\n`);
    (plan.shots || []).forEach((shot) => {
      const res = (run && run.shotResults && run.shotResults[shot.id]) || {};
      L.push(`\n### ${shot.id} — ${shot.beat} (${shot.seconds} sn)${res.locked ? ' ✅ LOCK' : ''}`);
      L.push(`\n**Türkçe replik:** "${shot.dialogueTr}"`);
      L.push(`\n**Ingredients:** ${(shot.ingredients || []).join(', ') || '-'}`);
      if (shot.useStartFrameFromPreviousShot) L.push(`\n**Start frame:** bir önceki klibin son frame'i`);
      L.push(`\n**Save frame:** \`${shot.saveFrameAs}\``);
      L.push(`\n**Flow prompt:**\n\n\`\`\`\n${res.prompt || shot.flowPrompt}\n\`\`\`\n`);
      if (shot.editNote) L.push(`**Edit notu:** ${shot.editNote}\n`);
    });
    if ((plan.broll || []).length) {
      L.push(`\n## B-roll\n`);
      plan.broll.forEach((b) => {
        L.push(`\n### ${b.id} (${b.seconds} sn)\n${b.description || ''}\n\n\`\`\`\n${b.flowPrompt}\n\`\`\`\n`);
      });
    }
    L.push(`\n## SceneBuilder sırası\n`);
    (plan.sceneBuilder || []).forEach((c) => L.push(`- ${c.start}–${c.end} · ${c.clip} ${c.note ? '· ' + c.note : ''}`));
    if ((plan.captions || []).length) {
      L.push(`\n## Altyazılar\n`);
      plan.captions.forEach((c) => L.push(`- ${c.time}: ${c.text}${c.highlight ? `  _(lime: ${c.highlight})_` : ''}`));
    }
    if ((plan.hookVariants || []).length) {
      L.push(`\n## Hook varyasyonları (A/B testi)\n`);
      plan.hookVariants.forEach((h, i) => L.push(`${i + 1}. "${h}"`));
    }
    L.push(`\n## Final edit kontrol listesi\n`);
    (plan.finalEdit || []).forEach((f) => L.push(`- [ ] ${f}`));
    return L.join('\n');
  }

  CENTIK.shotplan = { parse, normalize, validate, toMarkdown, normalizeHandle };
})();
