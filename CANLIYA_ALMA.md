# Canlıya alma

İki ücretsiz hesap yeter: GitHub (kod ve otomatik toplama) ve Vercel (site). Veritabanı Vercel'in içinden açılır.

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

[Vercel](https://vercel.com)'e GitHub hesabınla gir. **Storage > Neon > Create**: bölge Frankfurt, plan Free. "Managed Better Auth" gerekmez, kapat.

Açılan sayfadaki **Quickstart > psql** sekmesinde **Copy Snippet** adresi kopyalar. Başındaki `psql` yazısını silmene gerek yok. Adresin içinde şifre var; kimseyle paylaşma, ekran görüntüsünü alma. Sızarsa **Settings > Rotate Secrets** şifreyi yeniler, sonra 3. adımdaki değeri de güncelle.

## 3. Fiyatları toplamaya başla

GitHub deposunda **Settings > Secrets and variables > Actions > New repository secret**:

| Ad | Değer |
|---|---|
| `DATABASE_URL` | 2. adımda kopyaladığın adres |

Sonra **Actions > Fiyatları topla > Run workflow**. Tabloları kurar ve ilk fiyatları alır, yaklaşık 14 dakika sürer. Epic ve Xbox oyunları tek tek arandığı için ilk seferde hepsi yetişmez; iki üç toplamada tamamlanır.

Bundan sonra kendisi çalışır. Zamanlama günde dört kez, ama GitHub yoğun saatlerde çalışmaları geciktiriyor, bazen atlıyor. Hemen güncellemek istersen yine **Run workflow**'a bas.

## 4. Siteyi yayınla

1. [vercel.com/new](https://vercel.com/new) sayfasında GitHub deposunu seç ve **Deploy**'a bas. Veritabanı henüz bağlı olmadığı için bu ilk deneme hata verir, sorun değil.
2. **Storage**'da veritabanını aç, **Connect to Project** ile projeyi seç. `DATABASE_URL` Vercel'e kendiliğinden yazılır.
3. Projenin **Deployments** sayfasında son yayını aç, **Redeploy**'a bas. Site `proje-adin.vercel.app` adresinde açılır.

Bundan sonra GitHub'a gönderdiğin her değişiklik kendiliğinden yayınlanır.

Fiyatlar toplanmadan yayınlarsan ana sayfada "Fiyatlar toplanıyor" yazar, 15 dakika içinde kendiliğinden dolar.

## 5. İsteğe bağlı özellikler

**Epic Games fiyatları.** [devs.egdata.app](https://devs.egdata.app) adresinden ücretsiz anahtar al, GitHub'a `EGDATA_API_KEY` adıyla secret olarak ekle. Anahtara `search:read` izni yeter.

**"Al mı, bekle mi?" ajanı.** [aistudio.google.com/apikey](https://aistudio.google.com/apikey) adresinden ücretsiz anahtar al, GitHub'a `GEMINI_API_KEY` adıyla secret olarak ekle. **Actions > Al mı, bekle mi? ajanı > Run workflow** ilk değerlendirmeyi hazırlar; sonra her cuma kendisi çalışır.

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
