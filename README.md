# dealhunter

Türkiye'de popüler 1.500'den fazla oyunun mağaza fiyatlarını yan yana gösteren karşılaştırma sitesi.

**Canlı site: https://dealhunter-gray.vercel.app**

Mağazaların kimi Türkiye'ye dolarla, kimi TL ile satıyor. dealhunter fiyatları gün içinde birkaç kez toplar, dolar fiyatlarını Merkez Bankası kuruyla TL'ye çevirir, en ucuz mağazayı ve fiyat geçmişini gösterir.

## Özellikler

- **Fiyat karşılaştırması:** Steam, GOG, Epic Games, Green Man Gaming ve Xbox tek ekranda, TL olarak
- **Fiyat geçmişi:** gün gün grafik, o günün dolar kuruyla
- **Steam istek listesi:** profil linkini yapıştır, listendeki her oyunun en ucuz mağazasını ve toplam tutarı gör. Steam girişi gerekmez
- **Bütçe aracı:** parana sığan, en beğenilen oyunlardan sepet önerir (tarayıcıda çalışan sırt çantası algoritması)
- **Oyun karşılaştırma:** dört oyuna kadar fiyat, beğenilme, Türkçe desteği ve oynanış özellikleri yan yana
- **Al mı, bekle mi?:** her cuma bir yapay zekâ ajanı popüler oyunların fiyatını geçmiş indirimleriyle karşılaştırır, "al" ya da "bekle" der ([ajan/BENIOKU.md](ajan/BENIOKU.md))
- **Takip listesi:** üyelik gerekmez, tarayıcıda durur; ekledikten sonra ne kadar ucuzladığını gösterir
- **Arama ve filtreler:** yazarken öneri; mağaza, tür, fiyat, indirim, Türkçe desteği, oynanış
- 43 tür sayfası, benzer oyunlar, Epic'in süreli ücretsiz oyunları
- Telegram fiyat alarmı (kod hazır, bot anahtarı eklenince açılır)
- Giriş ve üyelik ekranları şimdilik yalnızca görünüm, sunucuya bağlı değil

## Nasıl çalışıyor?

```mermaid
flowchart LR
  A[Steam, GOG, Epic,<br>Green Man Gaming, Xbox] --> C
  B[TCMB kuru] --> C
  C[Toplayıcı<br>GitHub Actions] --> D[(Postgres)]
  D --> E[Next.js site]
  C -- fiyat hedefe inince --> F[Telegram]
  F -- alarm kur / sil --> E
```

Öne çıkan kararlar:

- **Oyun listesi elle tutulmaz.** Steam'in Türkiye popülerlik sırası her toplamada okunur, yeni oyunlar kendiliğinden eklenir. İstek listesinde olup sitede olmayan oyunlar da sonraki toplamada eklenir.
- **Para tam sayı olarak tutulur** (kuruş/sent). `parseFloat("1.299,00")` gibi hatalar baştan engellenir.
- **Fiyat geçmişine yalnızca değişiklik yazılır.** Günlük seri, sorgu sırasında `generate_series` ile üretilir.
- **Oyunlar ancak adı birebir tutarsa eşleştirilir.** GOG'da "Witcher 3" araması ilk sırada 0 TL'lik mod aracını veriyor; en üstteki sonucu almak yanlış fiyat gösterirdi. Aynı adlı eski ve yeni sürümler çıkış yılıyla ayrılır.
- **Mağazalar birbirinden bağımsızdır.** Biri hata verirse diğerleri güncellenir. Üç gündür kontrol edilemeyen fiyat siteden düşer.
- **Yalnızca konsolda çalışan sürümler PC fiyatlarıyla kıyaslanmaz.** Xbox mağazasındaki PC sürümleri ve Play Anywhere oyunları kıyaslamaya girer.

## Kendi bilgisayarında çalıştırma

Gerekenler: Node.js 22 veya üstü ve Postgres (Docker, kurulu Postgres ya da Neon).

```
npm install
docker compose up -d --wait
npm run setup
npm run collect
npm run dev
```

Site http://localhost:3000 adresinde açılır. İlk toplama yaklaşık 14 dakika sürer, çünkü mağazaları yormamak için istekler arasında beklenir. Epic ve Xbox'ta oyunlar tek tek aranır; süreye sığmayanlar sonraki toplamada tamamlanır. Epic için ayrıca ücretsiz bir anahtar gerekir (`CANLIYA_ALMA.md`, 5. bölüm).

Docker kullanmıyorsan ikinci satırı atla. `npm run setup` bir `.env` dosyası oluşturur; içindeki `DATABASE_URL` satırına kendi adresini yazıp komutu tekrar çalıştır.

| Komut | Ne yapar |
|---|---|
| `npm run setup` | `.env` dosyasını oluşturur, tabloları kurar ya da günceller |
| `npm run collect` | Fiyatları toplar, zamanı gelen alarmları gönderir |
| `npm run report` | Kayıtlı fiyatları terminalde karşılaştırır |
| `npm run dev` | Siteyi geliştirme modunda açar |
| `npm test` | Testler; veritabanı ve internet gerekmez |

## Klasörler

- `app/`, `components/`: site
- `collector/`: fiyat toplayıcı. Her mağaza `collector/stores/` içinde ayrı bir dosya
- `collector/games.json`: adresi sabit kalacak oyunlar. Listenin geri kalanı Steam'den kendiliğinden gelir
- `ajan/`: "Al mı, bekle mi?" ajanı. Kendi paketleri ve testleri vardır
- `lib/`: sitenin ve toplayıcının ortak kodu
- `db/schema.sql`: tablolar

**Listede olmayan bir oyunu eklemek:** Steam adresindeki sayıyı `games.json` dosyasına yaz. Örneğin `store.steampowered.com/app/1245620` için `{ "slug": "elden-ring", "steam": 1245620 }`. Diğer mağazalardaki karşılığı kendiliğinden bulunur.

## Belgeler

- [CANLIYA_ALMA.md](CANLIYA_ALMA.md): siteyi yayına alma adımları
- [YOL_HARITASI.md](YOL_HARITASI.md): yapılanlar, kararlar, sıradaki fikirler
