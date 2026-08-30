# Sorun Giderme

## "Flow arayüzünde bulunamadı: …"

Google, Flow arayüzünü güncellediğinde bir düğmenin etiketi değişmiş olabilir.
Çözüm 30 saniye sürer:

1. Flow sekmesini aç, o düğmenin göründüğü ekranda kal.
2. Panelde **Seçiciler** sekmesi → ilgili satırda **Öğret**.
3. Flow sekmesine geç; imleç üzerinde lime bir çerçeve göreceksin.
4. Doğru öğeyi tıkla. "Öğrenildi" bildirimi çıkar.
5. Panele dön → **Tekrar dene**.

Öğretilen seçici kalıcıdır ve otomatik aramadan önce denenir.
Yanlış öğe öğrettiysen aynı satırdaki **Sil** ile temizle.

**Flow arayüzünü tara** düğmesi hangi hedeflerin bulunup bulunmadığını listeler —
önce bunu çalıştır, hangi satırın kırmızı olduğunu gör.

## "Ajan ayarları paneli açılamadı"

- Flow'da bir **proje içinde** olduğundan emin ol; ajan ayarları ana ekranda
  görünmeyebilir.
- Paneli elle açıp bırakmayı dene, sonra **Tekrar dene**.
- Ayarları elle yaptıysan **Elle ayarladım, devam** de: Her zaman onay · 9:16 ·
  Nano Banana Pro · 9:16 · Omni 1.1 Flash.

## Bazı ayarlar uygulanamadı

Panelde hangi ayarın uygulandığı, hangisinin uygulanamadığı listelenir.
Uygulanamayanları Flow'da elle seç, sonra **Elle ayarladım, devam**.
Sık sebep: model adının arayüzde farklı yazılması (örn. "Omni 1.1 Flash" yerine
başka bir sürüm). Ayarlar sekmesindeki model adını arayüzdekiyle birebir yaz.

## Dosya yükleme alanı bulunamadı

Eklenti önce gizli `input[type=file]`, sonra sürükle-bırak, en son "ekle"
düğmesini dener (işletim sisteminin dosya penceresini açmamak için bu sırayla).

- Flow'da referans/ingredient panelini **elle aç**, sonra Dosyalar sekmesinden
  **Şimdi Flow'a yükle**.
- İşletim sisteminin dosya seçme penceresi açılırsa Esc ile kapat; eklenti
  sürükle-bırak yoluna düşer.

## ChatGPT yanıt vermiyor / oturum kapalı

- `chatgpt.com` sekmesinde giriş yaptığından emin ol.
- Uzun yanıtlarda eklenti akış bitene kadar bekler; **Log** sekmesinden
  "ChatGPT yanıtı alındı" satırını görebilirsin.
- Sohbet uzadıysa **Ayarlar → Her üretimde yeni ChatGPT sohbeti aç** işaretli
  olsun.
- Yanıt kısmi geldiyse: panelde **Yeniden yazdır** / **Planı yeniden kurdur**.

## Doküman okunamadı

- Doküman bağlantısını Ayarlar'da kontrol et (tam `docs.google.com/document/d/…` adresi).
- Birden fazla Google hesabın varsa dokümana erişimi olan hesapta olduğundan
  emin ol; eklenti dokümanı bir sekmede açıp oturum çerezleriyle okur.
- Erişim yoksa adımı **Atla** de: eklenti yerleşik marka özeti ve prompt
  standardı ile devam eder (kalite biraz düşer ama üretim durmaz).

## "ChatGPT geçerli bir JSON shot planı üretemedi"

ChatGPT şemayı bozduysa eklenti 2 kez düzelttirir. Yine olmazsa:

- **Planı yeniden kurdur** → nota "sadece JSON döndür, açıklama yazma" yaz.
- Ya da senaryoyu kısalt (klip sayısını 4'e, süreyi 8 saniyeye çek).

## Üretim beklenen sürede tamamlanmadı

- Flow'da üretim hâlâ sürüyorsa **Tekrar dene** demeden bekle; eklenti aynı
  promptu ikinci kez göndermez, bekleyen üretime devam eder.
- Video zaman aşımını Ayarlar'dan artır (varsayılan 15 dk).

## Üretim onayı takılıyor

Ajan ayarı "Her zaman" olduğu için Flow her üretim öncesi onay ister.
Panelde **Onayı eklenti versin** düğmesi tek seferlik onay verir; her seferinde
otomatik olmasını istersen **Ayarlar → Flow'un üretim onayını eklenti versin**.

## Panel boş / yanıt vermiyor

1. `chrome://extensions` → eklentide **Yeniden yükle** (dairesel ok).
2. Flow ve ChatGPT sekmelerini yenile.
3. Panelde **Log** sekmesine bak; son hata orada yazar.

## Her şeyi sıfırlamak

**Üretim → Sıfırla**: çalışma durumu ve log temizlenir. Dosyalar, ayarlar ve
öğretilmiş seçiciler korunur. Onları da silmek için Seçiciler sekmesinde
**Öğrenilenleri sil**, Dosyalar sekmesinde tek tek **Sil**.

## Takıldığında ChatGPT'ye sordurmak

Üretim sekmesindeki **Takıldım, ChatGPT'ye sor** düğmesi: bulunduğun adımı, hata
mesajını ve Flow sayfasındaki tıklanabilir öğelerin etiket listesini ChatGPT'ye
gönderir, gelen teşhisi panelde gösterir. Hata durumlarında bu zaten otomatik
çalışır (Ayarlar → "Takılınca ChatGPT ile konuş").
