# Yol haritası

Yeni bir Claude sohbetinde devam etmek için: GitHub adresini ver ve "YOL_HARITASI.md dosyasını oku, oradan devam et" de.

## Yapılanlar

- [x] Veri hattı: Steam, GOG, Epic, Green Man Gaming, Xbox fiyatları, dolar kuru, fiyat geçmişi
- [x] Site: ana sayfa, oyun listesi ve filtreler, oyun sayfası, fiyat grafiği, tür sayfaları, hakkında ve gizlilik
- [x] Takip listesi, Steam istek listesi, bütçe aracı, oyun karşılaştırma, yazarken arama önerisi (23 Aralık 2026)
- [x] Giriş ve üyelik ekranları: yalnızca görünüm. Form istek göndermez, parola saklamaz (`components/AuthForm.js`)
- [x] Telegram fiyat alarmı
- [x] Affiliate altyapısı ve tıklama sayımı
- [x] Otomatik toplama, testler, yayın rehberi
- [x] Yayında: https://dealhunter-gray.vercel.app (22 Aralık 2026)
- [x] Oyun listesi 43'ten 1.550'ye çıktı ve artık kendiliğinden büyüyor (23 Aralık 2026). Fiyatı bulunan oyun: Steam 1.550, Xbox 804, Epic 430, Green Man Gaming 365, GOG 357

## Sıradaki fikirler

- Telegram botunu açmak: fiyat alarmı çalışmaya başlar (`CANLIYA_ALMA.md`, 5. bölüm)
- Gerçek üyelik: takip listesi hesaba kaydedilir, başka cihazda da görünür. Şimdilik `components/saved.js` her şeyi tarayıcıda tutuyor
- Daha akılda kalan bir adres
- README'ye ekran görüntüsü
- PlayStation (aşağıya bak)

## Kararlar

- JavaScript (ESM), Next.js, Postgres. Redis yok; sayfalar 15 dakika önbellekte kaldığı için gerekmiyor.
- Para tam sayı olarak kuruş/sent tutulur. Geçmişe yalnızca değişiklik yazılır.
- Oyun listesi Steam'in Türkiye popülerlik sırasından gelir (`collector/index.js`: ilk 1.500 kayıt okunur, sitede en çok 3.000 oyun durur). `collector/games.json` yalnızca ilk 43 oyunun adresini sabitler.
- Mağaza eşleşmesi yalnızca ad birebir tutarsa kabul edilir; "(PC)" ve "Standard Edition" gibi ekler sayılmaz. GOG ve Xbox'ta çıkış yılı 8 yıldan fazla ayrıysa eşleşmez, yoksa Resident Evil 2'nin 1998 sürümü yenisiyle karışır (`collector/match.js`). Bu kural değişirse `SEARCH_VERSION` artırılır, bütün oyunlar yeniden aranır.
- Toplama 20 dakikaya sığmak zorunda (`topla.yml`). Epic ve Xbox oyunları tek tek arar, 13 dakikada kalanı sonraki tura bırakır. Bulunamayan oyun 14 gün sonra yeniden aranır (`lookups` tablosu).
- Takip listesi, karşılaştırma ve görünen ad tarayıcıda durur (`localStorage`), sunucuya gitmez.
- Yalnızca konsolda çalışan sürümler PC fiyatlarıyla kıyaslanmaz. Xbox mağazasındaki PC sürümleri ve Play Anywhere oyunları kıyaslanır (`listings.on_pc`).
- Tablo değişikliği `db/schema.sql` dosyasına yazılır. Vercel her yayından önce `npm run setup` çalıştırır (`vercel-build`), böylece kod ile tablolar uyumlu kalır.
- Yeni mağaza: `collector/stores/` içine `id` ve `collect({ games, known, due, until })` veren bir dosya, `lib/stores.js` içine bir satır, `collector/index.js` içindeki `stores` dizisine ekleme, `app/globals.css` içine renk.
- Tasarım: koyu, oyun mağazası havasında (23 Aralık'ta beyaz tasarımın yerine geçti). Turuncu düğmelerde, yeşil tonları indirimde kullanılır; indirim büyüdükçe etiket parlaklaşır. Her mağazanın bir rengi var; renk körleri de ayırt edebilsin diye ölçülerek seçildi. Renkler `app/globals.css` dosyasının başında.
- Engel koyan mağazanın engeli aşılmaz, başka yol aranır.

## Kaynaklar (21-22 Aralık 2026'da denendi)

Steam'in robots.txt dosyası kullanılan adresi yasaklamıyor; GOG ve Xbox adreslerinde böyle bir dosya yok.

| Kaynak | Durum | Not |
|---|---|---|
| Steam | Çalışıyor | Türkiye fiyatı dolar. Popülerlik sırası, fiyat, etiket, yorum, görsel ve istek listesi anahtarsız alınıyor (`lib/steam-api.js`). İstek listesi yalnızca herkese açıksa okunur |
| GOG | Çalışıyor | TL. Bütün katalog 87 sayfada okunur |
| Xbox | Çalışıyor | TL. Ürün adla bulunur, kimliği saklanır; fiyatlar 20'şer alınır. Arama ™ işaretine takılıyor, o yüzden ad işaretli ve işaretsiz denenir. `XPA` işareti olan oyun PC'de de oynanır; PC sürümü ayrı ürün de olabilir |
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
