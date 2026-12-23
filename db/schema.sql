-- Tekrar tekrar çalıştırılabilir: "npm run setup"

CREATE TABLE IF NOT EXISTS games (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,          -- sitedeki adres: /oyun/elden-ring
  title        TEXT NOT NULL,
  cover_url    TEXT,                          -- yatay kapak
  description  TEXT,
  genres       TEXT[] NOT NULL DEFAULT '{}',  -- lib/genres.js içindeki adlar, en uygunu başta
  release_date DATE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE games
  ADD COLUMN IF NOT EXISTS screenshots  TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS details_at   TIMESTAMPTZ,                  -- bilgiler Steam'den ne zaman alındı
  ADD COLUMN IF NOT EXISTS poster_url   TEXT,                         -- dik kapak
  ADD COLUMN IF NOT EXISTS hero_url     TEXT,                         -- geniş arka plan görseli
  ADD COLUMN IF NOT EXISTS trailer_url  TEXT,                         -- birkaç saniyelik sessiz video
  ADD COLUMN IF NOT EXISTS developer    TEXT,
  ADD COLUMN IF NOT EXISTS publisher    TEXT,
  ADD COLUMN IF NOT EXISTS features     TEXT[] NOT NULL DEFAULT '{}', -- lib/features.js içindeki kimlikler
  ADD COLUMN IF NOT EXISTS turkish      SMALLINT NOT NULL DEFAULT 0,  -- 0 yok, 1 arayüz, 2 altyazı, 3 seslendirme
  ADD COLUMN IF NOT EXISTS review_pct   SMALLINT,                     -- Steam'de olumlu yorum yüzdesi
  ADD COLUMN IF NOT EXISTS review_count INTEGER,
  ADD COLUMN IF NOT EXISTS popularity   INTEGER;                      -- Steam Türkiye sırası, 1 en popüler

-- Steam numarası sonradan eklendi: sütun ilk geldiğinde bütün oyunların bilgisi yeniden alınır.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'games' AND column_name = 'appid'
  ) THEN
    ALTER TABLE games ADD COLUMN appid INTEGER UNIQUE;
    UPDATE games SET details_at = NULL;
  END IF;
END $$;

-- Bir oyunun bir mağazadaki karşılığı
CREATE TABLE IF NOT EXISTS listings (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  game_id          INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
  store            TEXT NOT NULL,             -- lib/stores.js içindeki kimlik
  store_product_id TEXT NOT NULL,
  url              TEXT NOT NULL,
  available        BOOLEAN NOT NULL DEFAULT true,
  last_checked_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (game_id, store)
);
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_store_store_product_id_key;
-- Güncel fiyat. Geçmişi prices tablosunda; burada durması listelerin hızlı açılmasını sağlar.
ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS currency     TEXT,
  ADD COLUMN IF NOT EXISTS amount_minor INTEGER,
  ADD COLUMN IF NOT EXISTS list_minor   INTEGER,
  ADD COLUMN IF NOT EXISTS discount_pct INTEGER,
  ADD COLUMN IF NOT EXISTS lowest_minor INTEGER,                      -- aynı para biriminde gördüğümüz en düşük
  ADD COLUMN IF NOT EXISTS price_count  INTEGER NOT NULL DEFAULT 0,   -- kaç farklı fiyat gördük
  ADD COLUMN IF NOT EXISTS priced_at    TIMESTAMPTZ,                  -- fiyat en son ne zaman değişti
  ADD COLUMN IF NOT EXISTS sale_ends_at TIMESTAMPTZ;

-- PC'de oynanabiliyor mu? Xbox'ta yalnızca "Play Anywhere" oyunları PC'de de çalışır.
-- Sütun ilk eklendiğinde eski Xbox kayıtları, bir sonraki toplamaya kadar konsol sayılır.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'listings' AND column_name = 'on_pc'
  ) THEN
    ALTER TABLE listings ADD COLUMN on_pc BOOLEAN NOT NULL DEFAULT true;
    UPDATE listings SET on_pc = false WHERE store = 'xbox';
  END IF;
END $$;

-- Fiyat geçmişi: yalnızca fiyat DEĞİŞTİĞİNDE yeni satır eklenir.
-- Tutarlar tam sayı olarak kuruş/sent cinsinden tutulur (1.299,00 TL = 129900).
CREATE TABLE IF NOT EXISTS prices (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id   INTEGER NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  currency     TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  list_minor   INTEGER NOT NULL CHECK (list_minor >= amount_minor),
  discount_pct INTEGER NOT NULL CHECK (discount_pct BETWEEN 0 AND 100),
  recorded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS prices_listing_time ON prices (listing_id, recorded_at DESC, id DESC);

-- Güncel fiyat sütunları eklenmeden önceki kayıtlar geçmişten doldurulur.
UPDATE listings SET
  currency = last.currency, amount_minor = last.amount_minor, list_minor = last.list_minor,
  discount_pct = last.discount_pct, lowest_minor = last.lowest, price_count = last.count, priced_at = last.recorded_at
FROM (
  SELECT DISTINCT ON (listing_id) listing_id, currency, amount_minor, list_minor, discount_pct, recorded_at,
         min(amount_minor) OVER same AS lowest, count(*) OVER same AS count
  FROM prices
  WINDOW same AS (PARTITION BY listing_id, currency)
  ORDER BY listing_id, recorded_at DESC, id DESC
) last
WHERE last.listing_id = listings.id AND listings.currency IS NULL;

-- Epic ve Xbox'ta oyunlar tek tek aranır; hangi oyunun ne zaman, hangi arama kuralıyla arandığı
CREATE TABLE IF NOT EXISTS lookups (
  game_id     INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
  store       TEXT NOT NULL,
  searched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, store)
);
ALTER TABLE lookups ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- Steam istek listelerinde görülüp sitede olmayan oyunlar. Bir sonraki toplamada eklenir.
CREATE TABLE IF NOT EXISTS game_requests (
  appid      INTEGER PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1 birim döviz kaç TL (TCMB döviz satış)
CREATE TABLE IF NOT EXISTS fx_rates (
  currency  TEXT NOT NULL,
  rate_date DATE NOT NULL,
  try_rate  NUMERIC(12, 4) NOT NULL CHECK (try_rate > 0),
  PRIMARY KEY (currency, rate_date)
);

-- Süreli ücretsiz oyunlar
CREATE TABLE IF NOT EXISTS giveaways (
  store      TEXT NOT NULL,
  product_id TEXT NOT NULL,
  title      TEXT NOT NULL,
  url        TEXT NOT NULL,
  image_url  TEXT,
  starts_at  TIMESTAMPTZ NOT NULL,
  ends_at    TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (store, product_id, starts_at)
);

-- Telegram fiyat alarmları. Bildirim gidince satır silinir.
CREATE TABLE IF NOT EXISTS alerts (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chat_id      BIGINT NOT NULL,
  game_id      INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
  target_minor INTEGER NOT NULL CHECK (target_minor > 0),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chat_id, game_id)
);

-- Mağaza linkleri günde kaç kez açıldı. Kimin açtığı tutulmaz.
CREATE TABLE IF NOT EXISTS clicks (
  listing_id INTEGER NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  day        DATE NOT NULL,
  count      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (listing_id, day)
);

-- Her mağaza kaydının güncel fiyatı ve TL karşılığı.
-- Üç gündür kontrol edilemeyen fiyat güncel sayılmaz.
DROP VIEW IF EXISTS current_prices;
CREATE VIEW current_prices AS
SELECT
  l.id AS listing_id,
  l.game_id,
  g.slug,
  g.title,
  l.store,
  l.on_pc,
  l.url,
  l.available AND l.last_checked_at > now() - interval '3 days' AS available,
  l.last_checked_at,
  l.currency,
  l.amount_minor,
  l.list_minor,
  l.discount_pct,
  l.priced_at,
  CASE WHEN l.sale_ends_at > now() THEN l.sale_ends_at END AS sale_ends_at,
  l.lowest_minor,
  l.price_count,
  round(l.amount_minor * fx.rate)::integer AS try_minor,
  round(l.list_minor * fx.rate)::integer AS list_try_minor
FROM listings l
JOIN games g ON g.id = l.game_id
LEFT JOIN (
  SELECT DISTINCT ON (currency) currency, try_rate AS rate FROM fx_rates ORDER BY currency, rate_date DESC
) usd ON usd.currency = l.currency
CROSS JOIN LATERAL (SELECT CASE WHEN l.currency = 'TRY' THEN 1 ELSE usd.rate END AS rate) fx
WHERE l.currency IS NOT NULL;
