# Kurulum ve İlk Üretim

## 1. Eklentiyi yükle

1. ZIP'i bir klasöre çıkar (örn. `Masaüstü/centik-flow-ugc`).
2. Chrome'da adres çubuğuna `chrome://extensions` yaz.
3. Sağ üstteki **Geliştirici modu**'nu aç.
4. **Paketlenmemiş öğe yükle** → çıkardığın klasörü seç
   (içinde `manifest.json` olan klasör).
5. Araç çubuğunda Çentik simgesi belirir. Simgeye tıkla → sağda **yan panel** açılır.
   Simge görünmüyorsa uzantılar (puzzle) menüsünden sabitle.

> Chrome 116 ve üzeri gerekir.

## 2. Oturumları hazırla

Eklenti senin oturumlarını kullanır. Bir kez şunları aç ve giriş yaptığından emin ol:

- <https://labs.google/fx/tools/flow> — Google hesabınla
- <https://chatgpt.com/> — ChatGPT hesabınla
- Brief ve standart dokümanlarına erişebildiğin Google hesabı

## 3. Ayarları kontrol et

Panelde **Ayarlar** sekmesi. Varsayılanlar zaten istediğin gibi gelir:

| Ayar | Varsayılan |
|------|-----------|
| Üretmeden önce onay | **Her zaman** |
| Görüntü | **9:16** · x1 · **Nano Banana Pro** |
| Video | **9:16** · x1 · **Omni 1.1 Flash** |
| Replik dili | Türkçe |
| Prompt dili | İngilizce |
| Brief dokümanı | Çentik marka dokümanı |
| Standart dokümanı | Çentik Flow Prompt Standard |

Değiştirmek isteyebileceklerin:

- **Kampanya** — proje adına girer (örn. `Paper Card`).
- **Hedef kitle** — kahve müşterisi (B2C) veya kafe sahibi (B2B).
- **Klip sayısı / süresi** — varsayılan 4 × 8 sn.
- **Çalışma modu** — `Yarı otomatik` önerilir; `Otomatik` senaryo/plan onayı sormaz.
- **Görüntü/video adedi** — x1 kredi dostudur; varyasyonu klip kontrolündeki
  "Yeniden üret" ile alırsın (her denemede farklı performans ipucu eklenir).

Değişiklikten sonra **Ayarları kaydet**'e bas.

## 4. Dosyalarını ekle (bir kez)

**Dosyalar** sekmesi. Buraya eklediklerin kaydedilir ve **her yeni projede**
Flow'a otomatik yüklenir.

Önerilen set:

- `centik-stamp-on.jpg`, `centik-stamp-45.jpg`, `centik-stamp-yan.jpg` → rol: **Ürün**, handle: `@CentikStamp`
- `centik-logo.png` → rol: **Logo**, handle: `@CentikLogo`
- Kafe fotoğrafları → rol: **Mekan**, handle: `@CentikCafe01`
- Karakter referansın varsa → rol: **Karakter**, handle: `@EceUGC`

> Ürün fotoğraflarını sade/açık zeminde çek: ön, 45 derece, yan.
> Handle verirsen promptlar o handle ile yazılır.

Dosya başına sınır 24 MB.

## 5. Üretimi başlat

**Üretim** sekmesi → **Yeni üretim başlat**.

Bundan sonra panel sana adım adım eşlik eder:

1. İki dokümanı okur (birkaç saniye).
2. ChatGPT sekmesinde senaryoyu yazdırır → panelde **onayına** sunar.
3. Shot planını JSON olarak alır, doğrular → **onayına** sunar.
4. Flow'da yeni proje açar, ajan ayarlarını uygular, dosyalarını yükler.
5. Karakter görselini üretir → sen en iyisini seçip `@handle` ile kaydedersin.
6. Mekan ve ses adımları.
7. Her klip için: prompt gönderilir → **sen Flow'da üretimi onaylarsın** →
   klip çıkınca panelde kontrol listesi gelir:
   - **LOCK** → klip tamam, sıradaki kareye geç
   - **Yeniden üret** → aynı prompt, farklı performans varyasyonu
   - **Promptu ChatGPT ile düzelt** → "dudak senkronu bozuk" gibi bir not yaz,
     ChatGPT promptu standarda uygun şekilde yeniden yazar ve klip tekrar üretilir
8. LOCK'tan sonra **Save Frame**: eklenti dener, olmazsa sana adı verir
   (`@UGC01_Shot01_End`) ve sen kaydedersin. Sonraki klip bu kareden başlar.
9. B-roll → SceneBuilder sırası → **üretim paketi**.

## 6. Üretim paketi

Son adımda **Paketi indir**: içinde proje adı, referans handle'ları, her klibin
son hâlindeki Flow promptu, Türkçe replikler, SceneBuilder sırası, altyazılar,
hook varyasyonları ve final edit kontrol listesi bulunan bir Markdown dosyası.

Final marka doğruluğu (gerçek logo, gerçek `centik.app` UI, `#CEFB74` altyazı,
`Her geliş bir Çentik.` kartı) CapCut / Premiere / DaVinci tarafında yapılır —
eklenti bunu bilinçli olarak Flow'a bırakmaz.

## 7. Araya girme

- **Duraklat / Devam et / Durdur** — üstteki düğmeler.
- **Sıfırla** — durumu temizler (dosyalar ve ayarlar korunur).
- Panel kapansa bile üretim durumu kaybolmaz; sekmeyi yenilesen de devam eder.
