# Çentik UGC Studio — Google Flow Chrome Eklentisi

Google Docs → ChatGPT → Google Flow zincirini tek panelden yöneten bir Chrome
eklentisi. Çentik için **9:16, Türkçe replikli, İngilizce yönetmenlikli** UGC
videolarını "senaryo → shot list → karakter → ses → klip → LOCK → Save Frame →
SceneBuilder" hattı üzerinden üretir.

Eklenti **senin tarayıcında, senin oturumlarınla** çalışır. API anahtarı istemez,
hiçbir yere veri göndermez; tüm durum `chrome.storage.local` içinde kalır.

---

## Ne yapar?

| # | Adım | Ne olur |
|---|------|---------|
| 1 | Brief | Çentik marka dokümanını Google Docs'tan okur |
| 2 | Standart | "Çentik Flow Prompt Standard" dokümanını okur |
| 3 | Senaryo | ChatGPT'ye bu iki kaynakla Türkçe UGC senaryosu yazdırır |
| 4 | Shot plan | Senaryoyu JSON shot listesine çevirtir (her klip için tam Flow promptu) |
| 5 | Proje | Flow'da yeni proje açar, adını plandan verir |
| 6 | Ajan ayarları | Her zaman onay · 9:16 · Nano Banana Pro · Omni 1.1 Flash |
| 7 | Dosyalar | Kayıtlı referans dosyalarını (Çentik Stamp, logo, kafe…) yükler |
| 8 | Karakter | UGC karakterini üretir, `@handle` ile kilitlenmesini ister |
| 9 | Mekan | Kafe referansını üretir/kilitler (gerçek fotoğraf yüklüyse atlar) |
| 10 | Ses | Türkçe sesi tek cümleyle test ettirir |
| 11 | Klipler | Her SHOT için: üret → kontrol listesi → LOCK → Save Frame → sıradaki klip |
| 12 | B-roll | Konuşmasız kliplerini üretir |
| 13 | SceneBuilder | Kaba montaj sırasını verir |
| 14 | Export | Tüm promptları, replikleri ve final edit listesini Markdown paket olarak indirir |

Takıldığı her noktada ChatGPT'ye durumu anlatır, teşhis alır ve panelde gösterir.
Bir klip beğenilmezse geri bildirimi ChatGPT'ye gönderip promptu düzelttirir ve
yeniden üretir.

---

## Tasarım kararları

**Prompt İngilizce, replik Türkçe.** Prompt motoru "Çentik Flow Prompt Standard"
dokümanındaki master şablonu uygular: FORMAT / CHARACTER / LOCATION / CAMERA /
ACTION / PERFORMANCE / DIALOGUE / AUDIO / BRAND-PRODUCT / STYLE / EXCLUSIONS.
Türkçe replik `She says exactly: "…"` kalıbıyla verilir, marka telaffuzu ayrıca
öğretilir, sabit negatif blok her promptun sonuna eklenir.

**Doğrulayıcı var.** ChatGPT'nin döndürdüğü JSON plan şemaya göre denetlenir:
replik prompta birebir girmiş mi, EXCLUSIONS bloğu var mı, replik 8 saniyeye
sığar mı… Geçersizse ChatGPT'ye hataları geri gönderip düzelttirir (2 deneme),
sonra eksikleri yerel şablonla tamamlar. Yani ChatGPT bozuk çıktı verse bile
üretim durmaz.

**İnsan kontrolü kritik noktalarda.** Flow ajan ayarı "Her zaman onay" olduğu
için üretim onayı sende. Klip kilitleme (LOCK), karakter/mekan/ses kilitleme ve
Save Frame adımları da bilinçli olarak sana bırakılmıştır — UGC'de kaliteyi
belirleyen şey bu seçimler.

**Arayüz değişimine dayanıklı.** Flow'un DOM'u herkese açık ve sabit bir API
değil. Her hedef için sırayla denenen birden çok strateji var: `data-testid` →
`aria-label` → görünen metin (TR + EN) → Material ikon ligature'ı (`crop_9_16`,
`arrow_drop_down`, `close`…). Hiçbiri tutmazsa panelin **Seçiciler** sekmesinden
"Öğret"e basıp Flow'da doğru öğeyi tıklarsın; eklenti o seçiciyi kalıcı öğrenir.
Kod değiştirmen gerekmez.

**Kesintiye dayanıklı.** Tüm durum her adımda diske yazılır; Chrome service
worker'ı uyutsa bile alarm ile uyanıp kaldığı yerden devam eder. Devam eden bir
üretim beklemesi varsa promptu ikinci kez göndermez.

---

## Kurulum

Ayrıntılı anlatım: [KURULUM.md](KURULUM.md)

1. `chrome://extensions` → **Geliştirici modu** açık
2. **Paketlenmemiş öğe yükle** → bu klasörü seç
3. Araç çubuğundaki Çentik simgesine tıkla → yan panel açılır

Sorun çıkarsa: [SORUN-GIDERME.md](SORUN-GIDERME.md)

---

## Dosya yapısı

```
manifest.json                     MV3 tanımı
src/common/                       Ortak katman (SW + content + panel paylaşır)
  constants.js                    Mesaj tipleri, adımlar, Flow hedefleri, marka sabitleri
  util.js                         Türkçe normalizasyon, JSON çıkarma, bekleme, dosya dönüşümü
  store.js                        chrome.storage.local üzerinde kalıcı durum
  prompts.js                      Prompt motoru (marka özeti + 40 maddelik standart + şablonlar)
  shotplan.js                     Shot plan normalizasyonu, doğrulama, Markdown paket
src/background/                   Arka plan servisi
  service-worker.js               Mesaj yönlendirme, alarm, yan panel
  tabs.js                         Sekme bulma + content script yeniden enjeksiyonu
  docs.js                         Google Docs okuma (doğrudan → sekme üzerinden yedek)
  chatgpt.js                      ChatGPT'ye sorma ve yanıt akışını bekleme
  flow.js                         Flow komutları + üretim bekleme döngüsü
  orchestrator.js                 14 adımlık üretim hattı durum makinesi
src/content/
  shared/cs-core.js               Content script mesajlaşma çekirdeği
  shared/cs-dom.js                Shadow DOM dahil öğe bulma, React uyumlu tıklama/yazma, dosya bırakma
  shared/cs-picker.js             "Öğret" modu (öğe seçici)
  flow/flow-selectors.js          Flow hedefleri ve çoklu strateji kayıt defteri
  flow/flow-actions.js            Proje açma, ajan ayarları, yükleme, prompt, Save Frame
  flow/flow-hud.js                Flow sayfasındaki durum rozeti
  chatgpt/chatgpt-main.js         Composer'a yazma, gönderme, yanıt tespiti
  docs/docs-main.js               Doküman metnini oturum çerezleriyle çekme
src/sidepanel/                    Kontrol paneli (Üretim / Dosyalar / Ayarlar / Seçiciler / Log)
tools/
  make-icons.mjs                  İkon üretici (bağımlılıksız PNG yazıcı)
  sandbox.mjs                     Node içinde sahte chrome/DOM ortamı
  verify.mjs                      Yapı denetimi + işlevsel testler
  simulate.mjs                    Uçtan uca üretim hattı simülasyonu
```

Hiçbir dış bağımlılık yok — npm paketi, CDN, uzak script kullanılmıyor.

---

## Geliştirme ve test

```bash
node tools/verify.mjs      # manifest, dosya referansları, sözdizimi, işlevsel testler
node tools/simulate.mjs    # 3 senaryo: mutlu yol, hata + teşhis, atlama/durdurma
node tools/make-icons.mjs  # ikonları yeniden üret
```

`verify.mjs` ayrıca manifest ile `tabs.js` enjeksiyon listelerinin ve seçici
kayıt defteri ile panel etiketlerinin senkron kaldığını denetler.

---

## Sınırlar (dürüst liste)

- **Flow'un arayüz etiketleri değişebilir.** Eklenti çoklu strateji ve "Öğret"
  moduyla buna hazırlıklı, ama Google büyük bir değişiklik yaparsa bir kez
  öğretmen gerekebilir.
- **Referansı `@handle` olarak adlandırma ve Save Frame** adımları Flow'un
  kendi akışına bağlı olduğu için yarı otomatiktir: eklenti dener, olmazsa tam
  talimatı ve kopyalanabilir metni panelde verir.
- **Ses (voice) oluşturma** adımı bilinçli olarak manuel: panel voice
  performance metnini ve test repliğini hazır verir, oluşturmayı sen yaparsın.
- **Kredi harcaması sende.** Ajan ayarı "Her zaman onay" olduğu için hiçbir
  üretim senin onayın olmadan başlamaz (istersen panelden otomatik onayı açarsın).
- Eklenti ChatGPT ve Google hesaplarının **açık oturumlarını** kullanır; oturum
  kapalıysa ilgili sekmede giriş yapman istenir.
