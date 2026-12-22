# Yol haritası

Yeni bir Claude sohbetinde devam etmek için: GitHub adresini ver ve "YOL_HARITASI.md dosyasını oku, oradan devam et" de.

## Yapılanlar

- [x] Veri hattı: Steam, GOG, Epic, Green Man Gaming, Xbox fiyatları, dolar kuru, fiyat geçmişi
- [x] Site: ana sayfa, oyun listesi ve filtreler, oyun sayfası, fiyat grafiği, kapak ve ekran görüntüleri, hakkında ve gizlilik
- [x] Telegram fiyat alarmı
- [x] Affiliate altyapısı ve tıklama sayımı
- [x] Otomatik toplama, testler, yayın rehberi
- [x] Yayında: https://dealhunter-gray.vercel.app (22 Aralık 2026). 43 oyunun fiyatı alınıyor: Steam 43, Xbox 28, Epic 25, GOG 20, Green Man Gaming 16

## Sıradaki fikirler

- Oyun listesini büyütmek: `collector/games.json`
- Telegram botunu açmak (`CANLIYA_ALMA.md`, 5. bölüm)
- README'ye ekran görüntüsü
- PlayStation (aşağıya bak)
- Steam istek listesini içe aktarma

## Kararlar

- JavaScript (ESM), Next.js, Postgres. Redis yok; sayfalar 15 dakika önbellekte kaldığı için gerekmiyor.
- Para tam sayı olarak kuruş/sent tutulur. Geçmişe yalnızca değişiklik yazılır.
- Oyunlar elle seçilen listeden gelir. Mağaza eşleşmesi yalnızca ad birebir tutarsa kabul edilir (`collector/match.js`).
- Yalnızca konsolda çalışan sürümler PC fiyatlarıyla kıyaslanmaz. Xbox Play Anywhere oyunları PC'de de oynandığı için kıyaslanır (`listings.on_pc`).
- Tablo değişikliği `db/schema.sql` dosyasına yazılır. Vercel her yayından önce `npm run setup` çalıştırır (`vercel-build`), böylece kod ile tablolar uyumlu kalır.
- Yeni mağaza: `collector/stores/` içine `id` ve `offers(games, known)` veren bir dosya, `lib/stores.js` içine bir satır, `collector/index.js` içindeki `stores` dizisine ekleme, `app/globals.css` içine renk.
- Tasarım: beyaz zemin, siyah yazı. Renk yalnızca fiyat etiketinde ve grafikte kullanılır, mağazayı söyler.
- Engel koyan mağazanın engeli aşılmaz, başka yol aranır.

## Kaynaklar (21-22 Aralık 2026'da denendi)

Steam'in robots.txt dosyası kullanılan adresi yasaklamıyor; GOG ve Xbox adreslerinde böyle bir dosya yok.

| Kaynak | Durum | Not |
|---|---|---|
| Steam | Çalışıyor | Türkiye fiyatı dolar. Tek istekte bütün oyunlar. Çevrilmiş oyun adlarının İngilizcesi ayrıca alınır |
| GOG | Çalışıyor | TL. Adla aranır |
| Xbox | Çalışıyor | TL. Ürün adla bulunur, kimliği saklanır. `XPA` işareti olan oyun PC'de de oynanır |
| Green Man Gaming | Çalışıyor | Dolar, Türkiye fiyatı. Bütün oyunlar tek dosyada, Steam numarasıyla |
| TCMB | Çalışıyor | Günlük dolar kuru |
| Epic ücretsiz oyunlar | Çalışıyor | Epic'in herkese açık adresi |
| Epic fiyatları | Çalışıyor | TL. Epic'in sitesi dış isteklere kapalı, fiyatlar egdata.app API'sinden adla aranır; şartları ticari projelere de izin veriyor. Biten ön sipariş kayıtları aynı adla geldiği için elenir. egdata'daki fiyat birkaç günlük olabilir (`updatedAt`) |
| PlayStation | Eklenmedi | Sitede fiyat sonradan yükleniyor. Eski açık adresi (`chihiro`) çalışıyor ama indirimleri içermiyor: Cyberpunk'a 2.799 TL diyor, mağazada 1.119,60 TL |
| Eneba, G2A, Kinguin | Eklenmedi | Anahtar pazaryerleri. Anahtarların bölge kilidi var, yanlış eşleşme kullanıcıya çalışmayan anahtar aldırır. Ürün listesi için ortaklık onayı gerekiyor |
| Durmaplay gibi Türk siteleri | Eklenmedi | Sayfalarında TL fiyat var, hazır ürün listesi bulunamadı. Siteyle görüşüp liste istemek en sağlamı |
| IndieGala | Eklenmedi | Listesi açık ama 19 sayfa, sayfası 3 MB; Steam numarası yok |
| Gamesplanet | Eklenmedi | Listesi açık, bakılan ürün Türkiye'ye satılmıyor |
| GamersGate | Kullanılamaz | Ürün listesi robots.txt ile kapalı |
| IsThereAnyDeal API | Kullanılamaz | Şartları rakip siteye izin vermiyor |
| CheapShark API | Uygun değil | Kendi affiliate linkinle birlikte kullanılamıyor, fiyatlar ABD doları |
