-- Tekrar tekrar çalıştırılabilir: "npm run setup"

CREATE TABLE IF NOT EXISTS games (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,          -- sitedeki adres: /oyun/elden-ring
  title        TEXT NOT NULL,
  cover_url    TEXT,
  description  TEXT,
  genres       TEXT[] NOT NULL DEFAULT '{}',
  release_date DATE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE games ADD COLUMN IF NOT EXISTS screenshots TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE games ADD COLUMN IF NOT EXISTS details_at TIMESTAMPTZ;  -- bilgiler Steam'den ne zaman alındı
-- Steam'in Türkçeye çevirdiği adla kaydedilmiş oyunun bilgisi, İngilizce adıyla yeniden alınır.
UPDATE games SET details_at = NULL WHERE title LIKE '%YÖNETMENİN SÜRÜMÜ%';

-- Bir oyunun bir mağazadaki karşılığı
CREATE TABLE IF NOT EXISTS listings (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  game_id          INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
  store            TEXT NOT NULL,             -- lib/stores.js içindeki kimlik
  store_product_id TEXT NOT NULL,
  url              TEXT NOT NULL,
  available        BOOLEAN NOT NULL DEFAULT true,
  last_checked_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (store, store_product_id),
  UNIQUE (game_id, store)
);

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

-- 22 Aralık 2026'daki ilk Epic toplaması bu oyunlara biten ön siparişin fiyatını yazmıştı.
-- Doğru fiyatlar aynı gün Epic'in sitesinden okundu.
UPDATE prices SET amount_minor = fix.amount, discount_pct = fix.pct
FROM listings l
JOIN games g ON g.id = l.game_id
JOIN (VALUES
  ('hogwarts-legacy', 209900, 20990, 90),
  ('split-fiction', 179999, 107999, 40),
  ('black-myth-wukong', 149900, 104930, 30),
  ('frostpunk-2', 62500, 28125, 55)
) AS fix (slug, wrong, amount, pct) ON fix.slug = g.slug
WHERE prices.listing_id = l.id AND l.store = 'epic' AND prices.amount_minor = fix.wrong
  AND prices.recorded_at < '2026-12-22 19:00+03';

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

-- Her mağaza kaydının son fiyatı, kendi en düşüğü ve TL karşılığı.
-- Üç gündür kontrol edilemeyen fiyat güncel sayılmaz.
DROP VIEW IF EXISTS current_prices;
CREATE VIEW current_prices AS
SELECT DISTINCT ON (l.id)
  l.id AS listing_id,
  l.game_id,
  g.slug,
  g.title,
  l.store,
  l.on_pc,
  l.url,
  l.available AND l.last_checked_at > now() - interval '3 days' AS available,
  l.last_checked_at,
  p.currency,
  p.amount_minor,
  p.list_minor,
  p.discount_pct,
  p.recorded_at,
  min(p.amount_minor) OVER same AS lowest_minor,
  (count(*) OVER same)::integer AS price_count,
  round(p.amount_minor * fx.rate)::integer AS try_minor,
  round(p.list_minor * fx.rate)::integer AS list_try_minor
FROM listings l
JOIN games g ON g.id = l.game_id
JOIN prices p ON p.listing_id = l.id
LEFT JOIN LATERAL (
  SELECT CASE WHEN p.currency = 'TRY' THEN 1 ELSE (
    SELECT try_rate FROM fx_rates WHERE fx_rates.currency = p.currency ORDER BY rate_date DESC LIMIT 1
  ) END AS rate
) fx ON true
WINDOW same AS (PARTITION BY p.listing_id, p.currency)
ORDER BY l.id, p.recorded_at DESC, p.id DESC;
