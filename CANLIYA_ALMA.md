# Canlıya alma

Üç ücretsiz hesap gerekir: GitHub (kod ve otomatik toplama), Neon (veritabanı), Vercel (site). Üçünün de ücretsiz planı bu iş için yeter.

## 1. Kodu GitHub'a yükle

GitHub'da boş bir depo aç, sonra proje klasöründe:

```
git init
git add .
git commit -m "dealhunter"
git branch -M main
git remote add origin https://github.com/KULLANICI/dealhunter.git
git push -u origin main
```

`.env` dosyası `.gitignore` içinde olduğu için yüklenmez. Şifreleri koda yazma.

## 2. Veritabanını aç

[Neon](https://neon.com)'da bir proje oluştur, bölge olarak Frankfurt'u seç. Verilen bağlantı adresini (`postgresql://...`) kopyala.

## 3. Fiyatları toplamaya başla

GitHub deposunda **Settings > Secrets and variables > Actions > New repository secret**:

| Ad | Değer |
|---|---|
| `DATABASE_URL` | Neon'dan kopyaladığın adres |

Sonra **Actions > Fiyatları topla > Run workflow**. Tabloları kurar ve ilk fiyatları alır, birkaç dakika sürer. Bundan sonra günde dört kez kendisi çalışır.

## 4. Siteyi yayınla

[Vercel](https://vercel.com/new)'de GitHub deposunu seç. **Environment Variables** bölümüne aynı `DATABASE_URL` değerini ekle ve **Deploy**'a bas. Site `proje-adin.vercel.app` adresinde açılır.

Fiyatlar toplanmadan yayınlarsan ana sayfada "Fiyatlar toplanıyor" yazar, 15 dakika içinde kendiliğinden dolar.

## 5. İsteğe bağlı özellikler

**Epic Games fiyatları.** [devs.egdata.app](https://devs.egdata.app) adresinden ücretsiz anahtar al, GitHub'a `EGDATA_API_KEY` adıyla secret olarak ekle.

**Telegram alarmı.** Telegram'da @BotFather'a `/newbot` yaz, verdiği anahtarı iki yere `TELEGRAM_BOT_TOKEN` adıyla ekle: GitHub secret ve Vercel environment variable. Ayrıca GitHub'da **Variables** sekmesine `SITE_URL` adıyla sitenin adresini yaz (`https://proje-adin.vercel.app`). Vercel'de yeniden yayınlayınca oyun sayfalarında alarm formu görünür.

**Gizlilik metni.** Alarmı açıyorsan Vercel'e `SITE_OWNER` ve `CONTACT_EMAIL` ekle. Hakkında sayfasında veri sorumlusu olarak görünür.

## 6. Para kazanmaya başlamadan önce

- Vercel'in ücretsiz planı yalnızca kişisel ve ticari olmayan kullanım içindir. Affiliate linki ya da reklam eklediğinde Pro plana geçmen veya siteyi başka yere taşıman gerekir.
- Affiliate programları genellikle yayında bir site ister. Önce bu haliyle yayınla, sonra başvur. Kabul edilince Vercel'e `AFFILIATE_GOG` gibi bir değişken eklemen yeter, linkler ve Hakkında sayfasındaki açıklama kendiliğinden değişir (`lib/affiliate.js`).
- Hangi mağazaya kaç tıklama gönderdiğini `clicks` tablosunda görürsün. Başvuruda işe yarar.
- Gelir düzenli hâle gelirse vergi tarafını bir mali müşavire sor.

## Bilmende fayda var

- GitHub, herkese açık bir depoda 60 gün hiç hareket olmazsa zamanlanmış işleri durdurur ve e-posta gönderir. **Actions** sekmesinden tek tıkla yeniden açılır.
- Bir mağaza toplanamazsa GitHub e-posta gönderir. Diğer mağazalar o sırada güncellenmeye devam eder.
- Mağazaların kullandığımız adreslerinin çoğu resmî olarak belgelenmemiştir, haber vermeden değişebilir. Değişirse yalnızca `collector/stores/` içindeki ilgili dosya düzeltilir.
