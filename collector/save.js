// Toplayıcının veritabanına yazdığı bütün sorgular burada. Veritabanı uzakta olduğu için
// satırlar tek tek değil, JSON listesi olarak topluca gönderilir.

// appid → oyun. fresh: bilgileri son bir haftada alınmış
export async function loadGames(db) {
  const { rows } = await db.query(
    `SELECT id, appid, slug, title, extract(year FROM release_date)::int AS year,
            coalesce(details_at > now() - interval '7 days', false) AS fresh
     FROM games WHERE appid IS NOT NULL
     ORDER BY popularity NULLS LAST, id`,
  );
  return new Map(rows.map((row) => [row.appid, row]));
}

// Sabit adresli oyunların Steam numarasını yazar (collector/games.json).
export async function pinGames(db, pins) {
  await db.query(
    `UPDATE games SET appid = pin.steam
     FROM jsonb_to_recordset($1::jsonb) AS pin (slug text, steam int)
     WHERE games.slug = pin.slug AND games.appid IS DISTINCT FROM pin.steam
       AND NOT EXISTS (SELECT 1 FROM games other WHERE other.appid = pin.steam)`,
    [JSON.stringify(pins)],
  );
}

export async function saveGames(db, games) {
  await db.query(
    `INSERT INTO games (appid, slug, title, description, developer, publisher, release_date, genres, features, turkish,
                        review_pct, review_count, cover_url, poster_url, hero_url, trailer_url, screenshots, details_at)
     SELECT appid, slug, title, description, developer, publisher, "releaseDate", genres, features, turkish,
            "reviewPct", "reviewCount", "coverUrl", "posterUrl", "heroUrl", "trailerUrl", screenshots, now()
     FROM jsonb_to_recordset($1::jsonb) AS game (
       appid int, slug text, title text, description text, developer text, publisher text, "releaseDate" date,
       genres text[], features text[], turkish int, "reviewPct" int, "reviewCount" int,
       "coverUrl" text, "posterUrl" text, "heroUrl" text, "trailerUrl" text, screenshots text[]
     )
     ON CONFLICT (appid) DO UPDATE SET
       title = EXCLUDED.title, description = EXCLUDED.description, developer = EXCLUDED.developer,
       publisher = EXCLUDED.publisher, release_date = EXCLUDED.release_date, genres = EXCLUDED.genres,
       features = EXCLUDED.features, turkish = EXCLUDED.turkish, review_pct = EXCLUDED.review_pct,
       review_count = EXCLUDED.review_count, cover_url = EXCLUDED.cover_url, poster_url = EXCLUDED.poster_url,
       hero_url = EXCLUDED.hero_url, trailer_url = EXCLUDED.trailer_url, screenshots = EXCLUDED.screenshots,
       details_at = EXCLUDED.details_at`,
    [JSON.stringify(games)],
  );
}

// appids: en popülerden başlayan sıralı liste. Listede olmayanların sırası silinir.
export async function savePopularity(db, appids) {
  await db.query(
    `UPDATE games SET popularity = place.rank
     FROM games g LEFT JOIN unnest($1::int[]) WITH ORDINALITY AS place (appid, rank) ON place.appid = g.appid
     WHERE games.id = g.id AND games.popularity IS DISTINCT FROM place.rank`,
    [appids],
  );
}

// Steam istek listelerinden gelen, sitede olmayan oyunlar. Alınan istek silinir.
export async function takeRequests(db, limit) {
  const { rows } = await db.query(
    `DELETE FROM game_requests
     WHERE appid IN (SELECT appid FROM game_requests ORDER BY created_at LIMIT $1)
     RETURNING appid`,
    [limit],
  );
  return rows.map((row) => row.appid);
}

export async function saveRate(db, { currency, date, rate }) {
  await db.query(
    `INSERT INTO fx_rates (currency, rate_date, try_rate) VALUES ($1, $2, $3)
     ON CONFLICT (currency, rate_date) DO UPDATE SET try_rate = EXCLUDED.try_rate`,
    [currency, date, rate],
  );
}

// Son günlerde kaydedilmiş en yeni kur. En uzun bayram tatili 9 gün sürdüğü için 10 gün geriye bakılır.
export async function recentRate(db, currency, days = 10) {
  const { rows } = await db.query(
    `SELECT rate_date::text AS date, try_rate::float AS rate FROM fx_rates
     WHERE currency = $1 AND rate_date >= current_date - $2::int ORDER BY rate_date DESC LIMIT 1`,
    [currency, days],
  );
  return rows[0] ?? null;
}

// Oyun → mağazadaki ürün kimliği
export async function knownProducts(db, store) {
  const { rows } = await db.query('SELECT game_id, store_product_id FROM listings WHERE store = $1', [store]);
  return new Map(rows.map((row) => [row.game_id, row.store_product_id]));
}

// Bu mağazada adıyla yeniden aranması gerekmeyenler: satışta olanlar ve bulunamadığı son iki haftada görülenler.
// Arama kuralı (version) değiştiyse hepsi bir kez daha aranır.
export async function settledGames(db, store, version) {
  const { rows } = await db.query(
    `SELECT k.game_id FROM lookups k
     LEFT JOIN listings l ON l.game_id = k.game_id AND l.store = k.store AND l.available
     WHERE k.store = $1 AND k.version = $2 AND (l.id IS NOT NULL OR k.searched_at > now() - interval '14 days')`,
    [store, version],
  );
  return new Set(rows.map((row) => row.game_id));
}

// Teklifleri kaydeder, fiyatı değişenleri geçmişe ekler ve kaç fiyatın değiştiğini döner.
// "before" kaydın bu sorgudan önceki hâlini görür, değişiklik ona göre anlaşılır.
export async function saveOffers(db, store, offers) {
  if (!offers.length) return 0;
  const { rows } = await db.query(
    `WITH offer AS (
       SELECT * FROM jsonb_to_recordset($2::jsonb) AS o (
         "gameId" int, "productId" text, url text, currency text, "amountMinor" int, "listMinor" int,
         "discountPct" int, "onPc" boolean, "saleEndsAt" timestamptz
       )
     ), before AS (
       SELECT game_id, currency, amount_minor, list_minor FROM listings WHERE store = $1
     ), saved AS (
       INSERT INTO listings AS l (game_id, store, store_product_id, url, on_pc, currency, amount_minor, list_minor,
                                  discount_pct, sale_ends_at, lowest_minor, price_count, priced_at)
       SELECT "gameId", $1, "productId", url, coalesce("onPc", true), currency, "amountMinor",
              greatest("listMinor", "amountMinor"), "discountPct", "saleEndsAt", "amountMinor", 1, now()
       FROM offer
       ON CONFLICT (game_id, store) DO UPDATE SET
         store_product_id = EXCLUDED.store_product_id, url = EXCLUDED.url, on_pc = EXCLUDED.on_pc,
         available = true, last_checked_at = now(), sale_ends_at = EXCLUDED.sale_ends_at,
         currency = EXCLUDED.currency, amount_minor = EXCLUDED.amount_minor, list_minor = EXCLUDED.list_minor,
         discount_pct = EXCLUDED.discount_pct,
         lowest_minor = CASE WHEN l.currency = EXCLUDED.currency
                             THEN least(l.lowest_minor, EXCLUDED.amount_minor) ELSE EXCLUDED.amount_minor END,
         price_count = CASE WHEN l.currency IS DISTINCT FROM EXCLUDED.currency THEN 1
                            WHEN (l.amount_minor, l.list_minor) = (EXCLUDED.amount_minor, EXCLUDED.list_minor)
                            THEN l.price_count ELSE l.price_count + 1 END,
         priced_at = CASE WHEN (l.currency, l.amount_minor, l.list_minor) IS NOT DISTINCT FROM
                               (EXCLUDED.currency, EXCLUDED.amount_minor, EXCLUDED.list_minor)
                          THEN l.priced_at ELSE now() END
       RETURNING id, game_id, currency, amount_minor, list_minor, discount_pct
     )
     INSERT INTO prices (listing_id, currency, amount_minor, list_minor, discount_pct)
     SELECT s.id, s.currency, s.amount_minor, s.list_minor, s.discount_pct
     FROM saved s LEFT JOIN before b ON b.game_id = s.game_id
     WHERE (b.currency, b.amount_minor, b.list_minor) IS DISTINCT FROM (s.currency, s.amount_minor, s.list_minor)
     RETURNING id`,
    [store, JSON.stringify(offers)],
  );
  return rows.length;
}

// Bakıldığı hâlde bulunamayan oyunlar bu mağazada artık satışta değildir.
export async function markMissing(db, store, gameIds) {
  await db.query('UPDATE listings SET available = false WHERE store = $1 AND game_id = ANY ($2::int[])', [store, gameIds]);
}

export async function saveLookups(db, store, gameIds, version) {
  await db.query(
    `INSERT INTO lookups (game_id, store, version) SELECT unnest($2::int[]), $1, $3
     ON CONFLICT (game_id, store) DO UPDATE SET searched_at = now(), version = EXCLUDED.version`,
    [store, gameIds, version],
  );
}

export async function saveGiveaways(db, store, list) {
  await db.query('DELETE FROM giveaways WHERE store = $1', [store]);
  for (const g of list) {
    await db.query(
      `INSERT INTO giveaways (store, product_id, title, url, image_url, starts_at, ends_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING`,
      [store, g.productId, g.title, g.url, g.imageUrl, g.startsAt, g.endsAt],
    );
  }
}
