// Okuma sorguları: hem site hem komut satırı raporu bunları kullanır.
// Yalnızca konsolda çalışan sürümler PC fiyatlarıyla kıyaslanmaz (on_pc).

// Oyun başına en ucuz teklif. $1: tek bir mağaza; boşsa PC'de oynanan her şey
const BEST = `best AS (
  SELECT DISTINCT ON (game_id) *
  FROM current_prices
  WHERE available AND try_minor IS NOT NULL AND CASE WHEN $1::text IS NULL THEN on_pc ELSE store = $1 END
  ORDER BY game_id, try_minor, store
)`;

const CARD = `g.slug, g.title, g.cover_url, b.store, b.on_pc, b.try_minor, b.list_try_minor, b.discount_pct`;

const SORTS = {
  indirim: 'b.discount_pct DESC, b.try_minor',
  ucuz: 'b.try_minor, g.title',
  ad: 'g.title',
};

export async function listGames(db, options = {}) {
  const { store, words = [], genre, maxTry, sort, limit = 24, offset = 0 } = options;
  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT ${CARD}, (count(*) OVER ())::integer AS total
     FROM best b JOIN games g ON g.id = b.game_id
     WHERE translate(lower(g.title || ' ' || replace(g.slug, '-', ' ')), 'çğıöşüâîûéíó', 'cgiosuaiueio') LIKE ALL ($2::text[])
       AND ($3::text IS NULL OR $3 = ANY (g.genres))
       AND ($4::int IS NULL OR b.try_minor <= $4)
     ORDER BY ${SORTS[sort] ?? SORTS.indirim}, g.id
     LIMIT $5 OFFSET $6`,
    [store || null, words.map((word) => `%${word}%`), genre || null, maxTry || null, limit, offset],
  );
  return rows;
}

// Fiyatı en az bir kez değişmiş ve şu an kaydettiğimiz en düşük seviyede olanlar
export async function gamesAtLowest(db, limit = 8) {
  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT ${CARD}
     FROM best b JOIN games g ON g.id = b.game_id
     WHERE b.price_count > 1 AND b.amount_minor = b.lowest_minor AND b.discount_pct > 0
     ORDER BY b.discount_pct DESC, g.id
     LIMIT $2`,
    [null, limit],
  );
  return rows;
}

// PC'de fiyat farkı en büyük olan oyun
export async function biggestGap(db) {
  const { rows } = await db.query(
    `SELECT g.id, g.slug, g.title, g.cover_url
     FROM current_prices c JOIN games g ON g.id = c.game_id
     WHERE c.available AND c.try_minor IS NOT NULL AND c.on_pc
     GROUP BY g.id
     HAVING max(c.try_minor) > min(c.try_minor)
     ORDER BY max(c.try_minor) - min(c.try_minor) DESC
     LIMIT 1`,
  );
  if (!rows.length) return null;
  const offers = await gameOffers(db, rows[0].id);
  return { ...rows[0], offers: offers.filter((offer) => offer.on_pc) };
}

export async function getGame(db, slug) {
  const { rows } = await db.query(
    `SELECT id, slug, title, cover_url, screenshots, description, genres, to_char(release_date, 'YYYY-MM-DD') AS release_date
     FROM games WHERE slug = $1`,
    [slug],
  );
  return rows[0] ?? null;
}

// Oyunun satıştaki bütün teklifleri, ucuzdan pahalıya
export async function gameOffers(db, gameId) {
  const { rows } = await db.query(
    `SELECT * FROM current_prices
     WHERE game_id = $1 AND available AND try_minor IS NOT NULL
     ORDER BY try_minor, store`,
    [gameId],
  );
  return rows;
}

const LOCAL = (column) => `(${column} AT TIME ZONE 'Europe/Istanbul')::date`;

// Gün gün TL fiyatı. Dolar fiyatları o günün kuruyla çevrilir.
export async function priceHistory(db, gameId, days = 365) {
  const { rows } = await db.query(
    `WITH span AS (
       SELECT greatest(min(${LOCAL('p.recorded_at')}), ${LOCAL('now()')} - $2::int) AS first
       FROM prices p JOIN listings l ON l.id = p.listing_id
       WHERE l.game_id = $1
     ), days AS (
       SELECT generate_series(first, ${LOCAL('now()')}, interval '1 day')::date AS day FROM span
     )
     SELECT to_char(d.day, 'YYYY-MM-DD') AS day, l.store, l.on_pc,
            round(p.amount_minor * CASE WHEN p.currency = 'TRY' THEN 1 ELSE fx.try_rate END)::integer AS try_minor
     FROM days d
     JOIN listings l ON l.game_id = $1 AND (l.available OR d.day <= ${LOCAL('l.last_checked_at')})
     JOIN LATERAL (
       SELECT currency, amount_minor FROM prices
       WHERE listing_id = l.id AND ${LOCAL('recorded_at')} <= d.day
       ORDER BY recorded_at DESC, id DESC LIMIT 1
     ) p ON true
     LEFT JOIN LATERAL (
       SELECT try_rate FROM fx_rates WHERE currency = p.currency
       ORDER BY rate_date > d.day, abs(rate_date - d.day) LIMIT 1
     ) fx ON true
     ORDER BY d.day`,
    [gameId, days],
  );
  return rows;
}

export async function priceChanges(db, gameId, limit = 40) {
  const { rows } = await db.query(
    `SELECT l.store, p.recorded_at, p.currency, p.amount_minor, p.discount_pct
     FROM prices p JOIN listings l ON l.id = p.listing_id
     WHERE l.game_id = $1
     ORDER BY p.recorded_at DESC, p.id DESC
     LIMIT $2`,
    [gameId, limit],
  );
  return rows;
}

export async function currentGiveaways(db) {
  const { rows } = await db.query('SELECT * FROM giveaways WHERE ends_at > now() ORDER BY starts_at, title');
  return rows;
}

export async function allGenres(db) {
  const { rows } = await db.query('SELECT DISTINCT unnest(genres) AS name FROM games ORDER BY name');
  return rows.map((row) => row.name);
}

export async function lastCheckedAt(db) {
  const { rows } = await db.query('SELECT max(last_checked_at) AS at FROM listings');
  return rows[0].at;
}

export async function allSlugs(db) {
  const { rows } = await db.query('SELECT slug FROM games ORDER BY slug');
  return rows.map((row) => row.slug);
}

// Komut satırı raporu için. limit: en popüler kaç oyun
export async function currentPrices(db, limit = null) {
  const { rows } = await db.query(
    `SELECT c.* FROM current_prices c
     JOIN (SELECT id, popularity FROM games ORDER BY popularity NULLS LAST, title LIMIT $1) g ON g.id = c.game_id
     WHERE c.available
     ORDER BY g.popularity NULLS LAST, c.title, c.game_id, c.try_minor`,
    [limit],
  );
  return rows;
}
