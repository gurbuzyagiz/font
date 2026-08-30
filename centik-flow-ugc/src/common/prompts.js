/* Çentik UGC Studio — prompt motoru.
 * Buradaki metinler "Çentik Flow Prompt Standard" dokümanına ve marka brief'ine göre
 * hazırlanmıştır. Dokümanlar çalışma anında canlı olarak da çekilir; buradaki
 * özet, doküman okunamazsa devreye giren güvenli yedektir.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});

  const BRAND_FACTS = `ÇENTİK — MARKA GERÇEKLERİ (yedek özet)
- Çentik, fiziksel işletmelerin müşterisini tanımasını, tekrar ziyareti artırmasını ve müşteriyi müdavime dönüştürmesini sağlayan NFC + QR tabanlı dijital sadakat ve müşteri altyapısıdır. İlk odak: bağımsız kafeler.
- Müşteri uygulama indirmez. Barista, Çentik Stamp (NFC) ile telefona dokundurur veya müşterinin QR kodunu okutur. Dijital sadakat kartı anında güncellenir: örn. 6 / 8 Çentik.
- Kart tamamlanınca işletmenin belirlediği ödül açılır (örn. 8 kahve → 1 kahve ücretsiz).
- Ürün katmanları: dijital sadakat kartı, Çentik Stamp (NFC), QR ile Çentik, ücretsiz QR Menü, kafe profili, Çentik Keşfet, mekan dizini, müşteri yönetimi, analiz, kampanyalar (2x Çentik / Seni Özledik / Doğum Günü), çok şubeli kullanım, barista hesapları, Çentik Work (kurumsal çalışan yan hakkı).
- Kullanıcı mesajı: "Her geliş bir Çentik." · Kafe mesajı: "Müşterini müdavime dönüştür." · Work mesajı: "Çalışanına kahve ver. Mahallene kazandır."
- Renkler: lime #CEFB74, koyu #14121C. Site: centik.app.
- Örnek işletme adları: Fındık Cafe, Coffee Lab, Alba Noa.`;

  const STANDARD = `ÇENTİK FLOW PROMPT STANDARD (yedek özet — 40 maddelik dokümanın çekirdeği)
1. Yönetmenlik/prompt İNGİLİZCE, replik TÜRKÇE. Replik tırnak içinde ve "says exactly:" ile verilir.
2. Tek klip = tek fikir. 30 saniyelik reklamı tek promptla üretme. Klipler 6–8 saniye.
3. Türkçe replik kısa olsun (8 saniyeye en fazla ~12–14 kelime). Kısa cümle telaffuzu ve dudak senkronunu düzeltir.
4. Tek konuşmacı, tek ses, tek fikir. İlk kampanyada karşılıklı diyalog yok.
5. Karakter önce Ingredient olarak oluşturulur ve tüm kliplerde aynı referans kullanılır (@handle).
6. "Çok güzel kadın / yakışıklı erkek" yazma; reklam modeli üretir. "relatable, ordinary but attractive, natural skin texture, minimal everyday makeup, slightly imperfect hair, believable micro-creator, not a fashion model" tercih edilir.
7. Kamera reklam kamerası olmamalı: handheld smartphone front camera, selfie framing, slight natural hand movement, subtle autofocus breathing, occasional micro shake, natural exposure, arm's-length phone camera. Anamorphic/crane/dolly/dramatic commercial lighting YOK.
8. 9:16 dikey şart.
9. Önce ucuz/draft model ile test, kazanan shot çıkınca yüksek kalite.
10. Çentik logosunu AI'ya çizdirme; logo Ingredient olarak yüklenir veya editte eklenir. Karakterin tişörtüne logo koyma.
11. Telefon UI'ını Veo'ya yazdırma ("screen says 6/8" deme). Ekran sade tutulur, gerçek UI post-prodüksiyonda bindirilir.
12. Çentik Stamp için gerçek ürün fotoğrafı referans olarak kullanılır (ön / 45 derece / yan, sade arka plan).
13. Mekan da referans olabilir; "Turkish cafe" deyip bırakma, Kadıköy bağımsız specialty kafe detayıyla tarif et.
14. Karakter gerçek insan gibi konuşmalı; kurumsal pazarlama cümlesi kurmamalı.
15. Marka ilk 1 saniyede anlatılmaz: insan problemi → keşif → çözüm → marka.
16. İki persona: "Çentik kullanan müşteri" ve "Çentik kullanan kafe sahibi".
17. Sahte testimonial yok; uydurma istatistik/oran dedirtme.
18. Ses ortamı sessiz olmamalı: espresso makinesi, fincan, uzak sohbet, doğal kafe ambiyansı; konuşan kişinin sesi net ve telefona yakın.
19. Müziksiz üret; trend audio sonradan eklenir.
20. Ses tonu promptta tanımlanır (conversational, slightly fast but clear, like telling a friend; no announcer voice).
21. "natural contemporary Istanbul Turkish", "casual conversational pronunciation" belirt.
22. Marka adı telaffuzu öğretilir: The brand name is "Çentik", pronounced naturally in Turkish; not English "centik".
23. Altyazıyı Veo üretmesin: no generated subtitles, no captions, no on-screen text.
24. Altyazı stili sonradan: beyaz/koyu + #CEFB74 highlight, minimal.
25. UGC kusurları promptta açıkça istenir: slight framing imperfection, subtle hand movement, natural blinking, small pauses, realistic breaths, spontaneous reactions.
26. "low quality" deme; "high-quality modern smartphone camera image, but casual handheld amateur composition" de.
27. Her promptun sonunda sabit negative bloğu bulunur.
28. İlk format 24–28 sn: 0–6 hook / 6–12 keşif / 12–18 nasıl çalışıyor / 18–24 fayda / 24–28 CTA-logo.
31. Character continuity: iyi çıkan klibin son frame'i Save Frame ile kaydedilir, sonraki klipte start frame/ingredient olur.
32. First/Last frame kullan; kameranın nereye gideceğini modele bırakma.
33. Flow final editör değildir: gerçek logo, gerçek UI, caption, CTA, mix dışarıda yapılır.
34. Prompt formülü: Cinematography + Subject + Action + Context + Style/Ambiance.
35. Master şablon sırası: FORMAT / CHARACTER / LOCATION / CAMERA / ACTION / PERFORMANCE / DIALOGUE / AUDIO / BRAND-PRODUCT / STYLE / EXCLUSIONS.
37. Her klip için 2–4 varyasyon (A daha enerjik, B daha sakin, C dry humor, D şaşırmış).
38. Önce hook test edilir; kazanan hook bulunduktan sonra gövde üretilir.`;

  const NEGATIVES = `No cinematic commercial look. No studio lighting. No beauty filter. No plastic skin. No exaggerated influencer gestures. No unnatural hand gestures. No generated subtitles. No captions. No on-screen text. No distorted smartphone. No fake UI. No fake app screen text. No excessive background blur. No American coffee shop aesthetic. No English speech. No presenter or announcer voice. No background music.`;

  const VARIATION_HINTS = [
    'Variation A — slightly more energetic delivery, a bit faster pace.',
    'Variation B — calmer, softer delivery with a longer natural pause before the first word.',
    'Variation C — dry humour, small smirk at the end instead of a smile.',
    'Variation D — mildly surprised delivery, as if she just realised it while speaking.'
  ];

  /* ---------- Yerel (ChatGPT'siz) master prompt üretimi ---------- */
  function masterPrompt(shot, ctx) {
    const c = ctx || {};
    const ing = (shot.ingredients || []).filter(Boolean);
    const lines = [];
    lines.push('FORMAT');
    lines.push(`Vertical 9:16 authentic smartphone UGC video, ${shot.seconds || 8} seconds, single continuous take.`);
    lines.push('');
    lines.push('CHARACTER');
    lines.push(shot.characterLine || c.characterLine || 'A relatable 26-year-old Turkish woman, natural everyday appearance, realistic skin texture, minimal everyday makeup, casual white t-shirt and light gray overshirt, believable micro-creator, not a fashion model.');
    if (ing.length) lines.push(`Use the provided reference ingredients exactly: ${ing.join(', ')}. Keep face, hair, clothing and product proportions identical to the references.`);
    lines.push('');
    lines.push('LOCATION');
    lines.push(shot.locationLine || c.locationLine || 'A small independent specialty coffee shop in Kadıköy, Istanbul: warm wooden counter, espresso machine, daylight through street-facing windows, modest contemporary design, neighbourhood atmosphere, not a chain.');
    lines.push('');
    lines.push('CAMERA');
    lines.push(shot.cameraLine || 'Handheld smartphone front camera at arm\'s length, selfie framing, slight natural hand movement, subtle autofocus breathing, occasional micro shake, natural exposure. High-quality modern smartphone camera image, but casual handheld amateur composition.');
    lines.push('');
    lines.push('ACTION');
    lines.push(shot.action || 'She talks directly into the phone camera as if casually telling a friend something she just discovered.');
    lines.push('');
    lines.push('PERFORMANCE');
    lines.push(shot.performance || 'Natural blinking, a small pause before speaking, realistic breath, spontaneous micro expressions, slight framing imperfection. It should feel authentically user-generated rather than professionally produced.');
    lines.push('');
    lines.push('DIALOGUE');
    lines.push('She speaks natural contemporary Istanbul Turkish, conversationally, slightly fast but clearly, with casual pronunciation. No announcer voice, no theatrical emphasis.');
    lines.push(`She says exactly: "${shot.dialogueTr || ''}"`);
    lines.push('The brand name is "Çentik", pronounced naturally in Turkish exactly like the Turkish word "çentik". Do not pronounce it as English "centik". The spoken language must be Turkish.');
    lines.push('');
    lines.push('AUDIO');
    lines.push(shot.audio || 'Natural Turkish cafe room tone: espresso machine quietly steaming, occasional ceramic cup sounds, soft distant customer chatter. Her voice stays clear and close to the smartphone microphone. No music.');
    lines.push('');
    lines.push('BRAND / PRODUCT');
    lines.push(shot.brandLine || 'If the Çentik Stamp appears, use the provided product reference exactly and keep its proportions and lime accent. The phone screen stays plain and unreadable; the real Çentik interface is added later in post-production.');
    lines.push('');
    lines.push('STYLE');
    lines.push('Authentic Turkish social media user-generated video, not an advertisement.');
    lines.push('');
    lines.push('EXCLUSIONS');
    lines.push(shot.negatives || NEGATIVES);
    if (shot.variationHint) {
      lines.push('');
      lines.push('PERFORMANCE VARIATION');
      lines.push(shot.variationHint);
    }
    return lines.join('\n');
  }

  function characterImagePrompt(persona, view) {
    const p = persona || {};
    const base = p.description ||
      '26-year-old Turkish woman living in Kadıköy, Istanbul. Ordinary but attractive, relatable, natural skin texture with visible pores, minimal everyday makeup, slightly imperfect shoulder-length brown hair, basic white t-shirt with a light gray overshirt, minimal jewellery. Believable micro-creator, not a fashion model, not an influencer.';
    const views = {
      portrait: 'Clean vertical portrait, head and shoulders, neutral daylight, plain uncluttered background, sharp natural detail. Neutral friendly expression, looking into the camera.',
      mid: 'Vertical medium shot from the waist up, same person, same clothing, plain background, natural daylight, relaxed posture.',
      cafe: 'Vertical medium shot of the same person sitting at a table inside a small independent specialty coffee shop in Kadıköy, Istanbul, warm wooden surfaces, daylight from a street-facing window, natural everyday atmosphere.'
    };
    return [
      'Photorealistic 9:16 reference photograph for character consistency.',
      base,
      views[view] || views.portrait,
      'Shot on a modern smartphone, natural light, realistic colour, no beauty filter, no plastic skin, no studio lighting, no text, no logo, no watermark.'
    ].join('\n\n');
  }

  function locationImagePrompt(location) {
    const l = location || {};
    return [
      'Photorealistic 9:16 reference photograph of a location for visual consistency.',
      l.description ||
        'A small independent specialty coffee shop in Kadıköy, Istanbul. Warm wooden counter, espresso machine, pastry display, daylight through street-facing windows, modest contemporary neighbourhood design, a few plants, not a chain, no visible brand logos.',
      'Empty of recognisable people. Natural daylight, realistic colour, smartphone photo look, no text, no logo, no watermark.'
    ].join('\n\n');
  }

  function voicePerformanceLine(voice) {
    const v = voice || {};
    return v.performance ||
      'Young Turkish woman, conversational, warm, slightly amused, contemporary Istanbul Turkish, casual smartphone UGC delivery, not an announcer, not theatrical, normal speaking pace.';
  }

  /* ---------- ChatGPT promptları ---------- */

  function scenarioPrompt(ctx) {
    const s = ctx.settings || {};
    const audience = s.audience === 'owner'
      ? 'Kafe sahibi / işletmeci (B2B). Konuşan kişi kafe sahibidir.'
      : 'Kafe müşterisi, 18–35 yaş (B2C). Konuşan kişi sıradan bir kahve müşterisidir.';
    return `Sen Çentik markası için Türkçe UGC reklam senaryosu yazan bir kreatif direktörsün.

Aşağıda iki kaynak var:
(A) Çentik marka dokümanı
(B) Çentik Flow Prompt Standard (Google Flow üretim kuralları)

Bu iki kaynağa MUTLAKA sadık kal. Uydurma özellik, uydurma istatistik, uydurma müşteri yorumu yazma.

=== (A) MARKA DOKÜMANI ===
${CENTIK.util.clip(ctx.brief || BRAND_FACTS, 14000)}

=== (B) PROMPT STANDARDI ===
${CENTIK.util.clip(ctx.guide || STANDARD, 14000)}

=== GÖREV ===
Hedef kitle: ${audience}
Kampanya teması: ${s.campaign || 'Paper Card'}
Toplam süre: ${(s.shotCount || 4) * (s.shotSeconds || 8)} saniye civarı, ${s.shotCount || 4} klip.
${s.hookBrief ? 'İstenen hook yönü: ' + s.hookBrief : ''}
${s.extraNotes ? 'Ek not: ' + s.extraNotes : ''}
${ctx.feedback ? 'REVİZYON İSTEĞİ (öncekinden farklı olmalı): ' + ctx.feedback : ''}

Şu yapıda TEK bir UGC senaryosu yaz:
- Hook (insan problemi, markadan bahsetmeden)
- Keşif ("geçen gün kafede gördüm" hissi)
- Nasıl çalışıyor (NFC dokundurma, Çentik geliyor)
- Fayda (8 Çentik → ücretsiz kahve gibi somut ve doğru fayda)
- Final (kuru mizah, gerçek insan bitişi)

KURALLAR:
- Replikler Türkçe, kısa, günlük konuşma dili. Her replik tek klipte en fazla 8 saniyeye sığmalı (≈12–14 kelime).
- Kurumsal pazarlama cümlesi kurma. "yenilikçi platform", "eşsiz avantaj" gibi ifadeler yasak.
- Marka ilk saniyede anlatılmaz.
- Sahte testimonial ve sayısal iddia yok.
- Telefon ekranındaki yazıyı anlatma; UI sonradan editte eklenecek.

ÇIKTI FORMATI (markdown, kısa):
## SENARYO
**Hook:** "..."
**Keşif:** "..."
**Nasıl çalışıyor:** "..."
**Fayda:** "..."
**Final:** "..."

## NEDEN İŞE YARAR
3 madde, kısa.

## ALTERNATİF HOOK'LAR
4 adet farklı hook cümlesi.`;
  }

  const PLAN_SCHEMA = `{
  "projectName": "string — Flow proje adı, örn. 'ÇENTİK UGC 001 — Paper Card'",
  "concept": "string — tek cümlelik fikir",
  "totalSeconds": number,
  "persona": {
    "handle": "string — @ ile başlayan kısa handle, örn. '@EceUGC'",
    "description": "string — İngilizce karakter tanımı (yaş, görünüm, kıyafet, micro-creator hissi)",
    "imagePrompt": "string — Flow image generation için İngilizce portre promptu"
  },
  "location": {
    "handle": "string — örn. '@CentikCafe01'",
    "description": "string — İngilizce mekan tanımı",
    "imagePrompt": "string — Flow image generation için İngilizce mekan promptu"
  },
  "voice": {
    "handle": "string — örn. '@EceVoice'",
    "performance": "string — İngilizce voice performance tanımı",
    "testLine": "string — Türkçe tek cümlelik ses testi repliği"
  },
  "shots": [
    {
      "id": "SHOT 01",
      "beat": "Hook | Keşif | Nasıl çalışıyor | Fayda | Final",
      "seconds": number,
      "dialogueTr": "string — Türkçe replik, tırnaksız",
      "action": "string — İngilizce aksiyon tanımı",
      "performance": "string — İngilizce performans notu",
      "cameraLine": "string — İngilizce kamera notu",
      "audio": "string — İngilizce ambiyans notu",
      "ingredients": ["@EceUGC", "@CentikCafe01"],
      "useStartFrameFromPreviousShot": boolean,
      "saveFrameAs": "string — örn. '@UGC01_Shot01_End'",
      "flowPrompt": "string — Flow'a yapıştırılacak TAM prompt. FORMAT/CHARACTER/LOCATION/CAMERA/ACTION/PERFORMANCE/DIALOGUE/AUDIO/BRAND-PRODUCT/STYLE/EXCLUSIONS sırasıyla, İngilizce, Türkçe replik tırnak içinde.",
      "checklist": ["string — bu klipte özellikle kontrol edilecek şey"],
      "editNote": "string — final editte yapılacak iş"
    }
  ],
  "broll": [
    {
      "id": "BROLL 01",
      "seconds": number,
      "description": "string — ne gösteriyor",
      "ingredients": ["@CentikStamp"],
      "flowPrompt": "string — İngilizce, konuşmasız B-roll promptu"
    }
  ],
  "sceneBuilder": [
    { "clip": "SHOT 01", "start": "00:00", "end": "00:06", "note": "string" }
  ],
  "hookVariants": ["string — alternatif Türkçe hook repliği"],
  "captions": [ { "time": "0-6", "text": "string — Türkçe altyazı", "highlight": "string — lime ile vurgulanacak kelime" } ],
  "finalEdit": ["string — post prodüksiyon maddesi"]
}`;

  function shotplanPrompt(ctx) {
    const s = ctx.settings || {};
    const assets = (ctx.assets || [])
      .map((a) => `- ${a.handle || '@' + (a.name || '').replace(/\.[^.]+$/, '')} (${a.role}) — dosya: ${a.name}`)
      .join('\n') || '- (yüklü referans dosyası yok)';
    return `Sen Çentik için Google Flow üretim planı hazırlayan bir prodüksiyon yönetmenisin.

Aşağıdaki senaryoyu, Google Flow'da klip klip üretilebilecek bir SHOT PLAN'a çevir.

=== SENARYO ===
${CENTIK.util.clip(ctx.script || '', 8000)}

=== PROMPT STANDARDI (bağlayıcı) ===
${CENTIK.util.clip(ctx.guide || STANDARD, 12000)}

=== MARKA (bağlayıcı) ===
${CENTIK.util.clip(ctx.brief || BRAND_FACTS, 8000)}

=== FLOW'A YÜKLENMİŞ REFERANS DOSYALARI ===
${assets}

=== ÜRETİM AYARLARI ===
- En boy oranı: 9:16 (zorunlu)
- Görüntü modeli: ${(s.image && s.image.model) || 'Nano Banana Pro'}
- Video modeli: ${(s.video && s.video.model) || 'Omni 1.1 Flash'}
- Klip sayısı: ${s.shotCount || 4}, klip süresi hedefi: ${s.shotSeconds || 8} saniye
- Replik dili: Türkçe · Prompt dili: İngilizce

${ctx.feedback ? '=== REVİZYON İSTEĞİ ===\n' + ctx.feedback + '\n' : ''}
=== ZORUNLU KURALLAR ===
1. Her "flowPrompt" TAM ve tek başına çalışır olmalı; FORMAT / CHARACTER / LOCATION / CAMERA / ACTION / PERFORMANCE / DIALOGUE / AUDIO / BRAND-PRODUCT / STYLE / EXCLUSIONS başlıklarını bu sırayla içermeli.
2. Diyalog satırı şu kalıpta olmalı: She says exactly: "<Türkçe replik>"  (erkek karakterde He says exactly)
3. Prompt içinde marka telaffuz notu bulunmalı.
4. EXCLUSIONS bloğu şu negatifleri içermeli: ${NEGATIVES}
5. Telefon ekranı yazısı, altyazı, on-screen text ÜRETİLMEYECEK.
6. SHOT 02 ve sonrası için "useStartFrameFromPreviousShot" alanını mantıklı şekilde doldur (devamlılık gerekiyorsa true).
7. Yalnızca yukarıda listelenen referans handle'larını ve persona/location/voice handle'larını kullan; olmayan asset uydurma.
8. Türkçe replikler kısa olmalı; ${s.shotSeconds || 8} saniyeye rahat sığmalı.

=== ÇIKTI ===
SADECE tek bir JSON nesnesi döndür. Açıklama, giriş cümlesi, markdown başlığı yazma.
JSON'u \`\`\`json bloğu içine al. Şema:

${PLAN_SCHEMA}`;
  }

  function repairJsonPrompt(errors, raw) {
    return `Önceki JSON çıktın geçersizdi.

Hatalar:
${(errors || []).map((e) => '- ' + e).join('\n')}

Aynı içeriği koru, sadece şemaya uygun GEÇERLİ JSON üret. Yine yalnızca \`\`\`json bloğu içinde tek bir JSON nesnesi döndür, başka hiçbir şey yazma.

Düzeltilecek çıktı:
${CENTIK.util.clip(raw || '', 12000)}`;
  }

  function troubleshootPrompt(ctx) {
    return `Google Flow (labs.google/fx/tools/flow) üzerinde çalışan bir tarayıcı otomasyonu takıldı. Bana kısa ve uygulanabilir bir çözüm ver.

ADIM: ${ctx.step || '-'}
HATA: ${ctx.error || '-'}
SAYFA: ${ctx.url || '-'}

Otomasyonun sayfada gördüğü tıklanabilir öğeler (etiket listesi):
${CENTIK.util.clip((ctx.candidates || []).join(' | '), 4000) || '(liste alınamadı)'}

Ek bağlam:
${CENTIK.util.clip(ctx.extra || '-', 3000)}

Cevabını Türkçe ve şu formatta ver:
## OLASI SEBEP
2-3 madde.
## ŞİMDİ NE YAPMALIYIM
Kullanıcının Flow arayüzünde elle yapacağı adımlar, numaralı ve net.
## OTOMASYON İÇİN İPUCU
Hangi butonun hangi etiketle aranması gerektiği (varsa yukarıdaki listeden birebir etiket adı ver).`;
  }

  function promptFixPrompt(ctx) {
    return `Google Flow'da üretilen bir Çentik UGC klibi beğenilmedi. Promptu düzelt.

KLİP: ${ctx.shotId || '-'} (${ctx.beat || '-'})
TÜRKÇE REPLİK: "${ctx.dialogueTr || ''}"
KULLANICI GERİ BİLDİRİMİ: ${ctx.feedback || '(belirtilmedi)'}

MEVCUT PROMPT:
${CENTIK.util.clip(ctx.currentPrompt || '', 6000)}

PROMPT STANDARDI (bağlayıcı):
${CENTIK.util.clip(ctx.guide || STANDARD, 8000)}

Kuralları koruyarak promptu yeniden yaz:
- Aynı başlık sırası (FORMAT/CHARACTER/LOCATION/CAMERA/ACTION/PERFORMANCE/DIALOGUE/AUDIO/BRAND-PRODUCT/STYLE/EXCLUSIONS)
- Türkçe replik aynı kalsın (kullanıcı repliği değiştir demediyse)
- Geri bildirimdeki sorunu pozitif tarifle çöz, sadece "no X" ekleyerek değil.

ÇIKTI: Önce tek satır "## DEĞİŞİKLİK" başlığı altında ne değiştirdiğini 2 madde yaz, sonra "## PROMPT" başlığı altında yeni promptun tamamını düz metin olarak ver.`;
  }

  CENTIK.prompts = {
    BRAND_FACTS,
    STANDARD,
    NEGATIVES,
    VARIATION_HINTS,
    PLAN_SCHEMA,
    masterPrompt,
    characterImagePrompt,
    locationImagePrompt,
    voicePerformanceLine,
    scenarioPrompt,
    shotplanPrompt,
    repairJsonPrompt,
    troubleshootPrompt,
    promptFixPrompt
  };
})();
