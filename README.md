# dealhunter

Aynı oyunun mağazalardaki Türkiye fiyatlarını yan yana gösteren karşılaştırma sitesi.

**Canlı site: https://dealhunter-gray.vercel.app**

Mağazaların kimi Türkiye'ye dolarla, kimi TL ile satıyor. dealhunter fiyatları günde dört kez toplar, dolar fiyatlarını Merkez Bankası kuruyla TL'ye çevirir, en ucuz mağazayı ve fiyat geçmişini gösterir. İstenirse fiyat inince Telegram'dan haber verir.

## Özellikler

- Steam, GOG, Epic Games, Green Man Gaming ve Xbox için tek ekranda TL karşılaştırması
- Gün gün fiyat geçmişi grafiği (o günün dolar kuruyla)
- Arama; mağaza, tür ve bütçe filtresi
- Telegram fiyat alarmı: üyelik ve e-posta gerekmez
- Epic'in süreli ücretsiz oyunları
- Kapak ve oyun içi görüntüler (Steam'in sunucusundan gösterilir)

## Nasıl çalışıyor?

```mermaid
flowchart LR
  A[Steam, GOG, Epic,<br>Green Man Gaming, Xbox] --> C
  B[TCMB kuru] --> C
  C[Toplayıcı<br>GitHub Actions, günde 4 kez] --> D[(Postgres)]
  D --> E[Next.js site]
  C -- fiyat hedefe inince --> F[Telegram]
  F -- alarm kur / sil --> E
```

Öne çıkan kararlar:

- **Para tam sayı olarak tutulur** (kuruş/sent). `parseFloat("1.299,00")` gibi hatalar baştan engellenir.
- **Fiyat geçmişine yalnızca değişiklik yazılır.** Günlük seri, sorgu sırasında `generate_series` ile üretilir.
- **Oyunlar ancak adı birebir tutarsa eşleştirilir.** GOG'da "Witcher 3" araması ilk sırada 0 TL'lik mod aracını veriyor; en üstteki sonucu almak yanlış fiyat gösterirdi.
- **Mağazalar birbirinden bağımsızdır.** Biri hata verirse diğerleri güncellenir. Üç gündür kontrol edilemeyen fiyat siteden düşer.
- **Yalnızca konsolda çalışan sürümler PC fiyatlarıyla kıyaslanmaz.** Xbox Play Anywhere oyunları tek alışverişle PC'de de oynandığı için kıyaslamaya girer.

## Kendi bilgisayarında çalıştırma

Gerekenler: Node.js 20.12 veya üstü ve Postgres (Docker, kurulu Postgres ya da Neon).

```
npm install
docker compose up -d --wait
npm run setup
npm run collect
npm run dev
```

Site http://localhost:3000 adresinde açılır. İlk toplama yaklaşık 4 dakika sürer, çünkü mağazaları yormamak için istekler arasında beklenir.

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
- `collector/games.json`: takip edilen oyunlar
- `lib/`: sitenin ve toplayıcının ortak kodu
- `db/schema.sql`: tablolar

**Oyun eklemek:** Steam adresindeki sayıyı `games.json` dosyasına yaz. Örneğin `store.steampowered.com/app/1245620` için `{ "slug": "elden-ring", "steam": 1245620 }`. Diğer mağazalardaki karşılığı kendiliğinden bulunur.

## Belgeler

- [CANLIYA_ALMA.md](CANLIYA_ALMA.md): siteyi yayına alma adımları
- [YOL_HARITASI.md](YOL_HARITASI.md): yapılanlar, kararlar, sıradaki fikirler
