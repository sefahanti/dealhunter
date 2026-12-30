// Okuma sorguları: hem site hem komut satırı raporu bunları kullanır.
// Yalnızca konsolda çalışan sürümler PC fiyatlarıyla kıyaslanmaz (on_pc).

// Oyun başına en ucuz teklif. $1: seçilen mağazalar; boşsa PC'de oynanan her şey
const BEST = `best AS (
  SELECT DISTINCT ON (game_id) *, (count(*) OVER (PARTITION BY game_id))::integer AS store_count
  FROM current_prices
  WHERE available AND try_minor IS NOT NULL AND CASE WHEN $1::text[] IS NULL THEN on_pc ELSE store = ANY ($1) END
  ORDER BY game_id, try_minor, store
)`;

// Kartta gösterilen bilgiler ve "Steam'e göre ne kadar ucuz" kıyası için Steam fiyatı
const CARD = `g.id, g.slug, g.title, g.cover_url, g.poster_url, g.trailer_url, g.genres, g.review_pct, g.review_count,
  b.store, b.on_pc, b.try_minor, b.list_try_minor, b.discount_pct, b.sale_ends_at, b.store_count, s.try_minor AS steam_minor`;
const CARD_FROM = `best b JOIN games g ON g.id = b.game_id
  LEFT JOIN current_prices s ON s.game_id = b.game_id AND s.store = 'steam' AND s.available`;

const SORTS = {
  // İndirimi yüksek, çok yorum almış ve beğenilen oyunlar öne çıkar
  onerilen: `(b.discount_pct + 10) * coalesce(g.review_pct, 50) * ln(greatest(g.review_count, 10)) DESC`,
  populer: 'g.popularity NULLS LAST',
  indirim: 'b.discount_pct DESC, g.popularity NULLS LAST',
  ucuz: 'b.try_minor, g.popularity NULLS LAST',
  fark: '(s.try_minor - b.try_minor) DESC NULLS LAST, g.popularity NULLS LAST',
  puan: 'g.review_pct * g.review_count::float / (g.review_count + 500) DESC NULLS LAST',
  yeni: 'g.release_date DESC NULLS LAST, g.popularity NULLS LAST',
  bitiyor: 'b.sale_ends_at, g.popularity NULLS LAST',
  ad: 'g.title',
};

const SEARCH_TEXT = `translate(lower(g.title || ' ' || replace(g.slug, '-', ' ')), 'çğıöşüâîûéíó', 'cgiosuaiueio')`;

export async function listGames(db, options = {}) {
  const { stores, words = [], genres, features, minTry, maxTry, discount, turkish, cheaper, lowest, endingHours, popular } = options;
  const { sort, limit = 24, offset = 0 } = options;
  const params = [stores?.length ? stores : null];
  const where = [];
  const add = (sql, value) => where.push(sql.replace('?', `$${params.push(value)}`));

  for (const word of words) add(`${SEARCH_TEXT} LIKE ?`, `%${word}%`);
  if (genres?.length) add('g.genres @> ?::text[]', genres);
  if (features?.length) add('g.features @> ?::text[]', features);
  if (minTry) add('b.try_minor >= ?', minTry);
  if (maxTry) add('b.try_minor <= ?', maxTry);
  if (discount) add('b.discount_pct >= ?', discount);
  if (popular) add('g.popularity <= ?', popular);
  if (endingHours) add("b.discount_pct > 0 AND b.sale_ends_at < now() + ? * interval '1 hour'", endingHours);
  if (turkish) where.push('g.turkish > 0');
  if (cheaper) where.push('s.try_minor - b.try_minor >= 100'); // en az 1 TL
  if (lowest) where.push('b.price_count > 1 AND b.amount_minor = b.lowest_minor AND b.discount_pct > 0');

  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT ${CARD}, (count(*) OVER ())::integer AS total
     FROM ${CARD_FROM}
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY ${SORTS[sort] ?? (words.length ? SORTS.populer : SORTS.onerilen)}, g.id
     LIMIT $${params.push(limit)} OFFSET $${params.push(offset)}`,
    params,
  );
  return rows;
}

// "Al mı, bekle mi?" ajanı için: en popüler oyunların Steam fiyatı ve PC'deki en ucuz fiyatı
export async function popularOffers(db, limit = 100) {
  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT g.slug, g.title, g.appid, g.cover_url,
            jsonb_build_object('try_minor', s.try_minor, 'list_try_minor', s.list_try_minor, 'discount_pct', s.discount_pct) AS steam,
            jsonb_build_object('store', b.store, 'try_minor', b.try_minor, 'list_try_minor', b.list_try_minor,
                               'discount_pct', b.discount_pct, 'sale_ends_at', b.sale_ends_at) AS best
     FROM ${CARD_FROM}
     WHERE g.popularity IS NOT NULL AND s.list_try_minor > 0
     ORDER BY g.popularity, g.id
     LIMIT $2`,
    [null, limit],
  );
  return rows;
}

// Arama kutusunun önerileri: adı yazılanla başlayanlar önce
export async function suggestGames(db, words, limit = 7) {
  if (!words.length) return [];
  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT ${CARD} FROM ${CARD_FROM}
     WHERE ${SEARCH_TEXT} LIKE ALL ($2::text[])
     ORDER BY ${SEARCH_TEXT} LIKE $3 DESC, g.popularity NULLS LAST, g.title
     LIMIT $4`,
    [null, words.map((word) => `%${word}%`), `${words.join(' ')}%`, limit],
  );
  return rows;
}

// Ana sayfanın vitrini: popüler olup Steam dışında belirgin ucuza satılan oyunlar, bütün teklifleriyle
export async function heroGames(db, limit = 5) {
  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT ${CARD}, g.hero_url FROM ${CARD_FROM}
     WHERE g.hero_url IS NOT NULL AND s.try_minor > b.try_minor AND g.popularity <= 400
     ORDER BY (s.try_minor - b.try_minor) * coalesce(g.review_pct, 50) DESC, g.id
     LIMIT $2`,
    [null, limit],
  );
  const offers = await offersByGame(db, rows.map((game) => game.id));
  return rows.map((game) => ({ ...game, offers: (offers.get(game.id) ?? []).filter((offer) => offer.on_pc) }));
}

const GAME = `id, appid, slug, title, cover_url, poster_url, hero_url, trailer_url, screenshots, description, developer, publisher,
  genres, features, turkish, review_pct, review_count, popularity, to_char(release_date, 'YYYY-MM-DD') AS release_date`;

export async function getGame(db, slug) {
  const { rows } = await db.query(`SELECT ${GAME} FROM games WHERE slug = $1`, [slug]);
  return rows[0] ?? null;
}

// Oyunların satıştaki bütün teklifleri, ucuzdan pahalıya. Oyun numarası → teklifler
async function offersByGame(db, gameIds) {
  const { rows } = await db.query(
    `SELECT * FROM current_prices
     WHERE game_id = ANY ($1::int[]) AND available AND try_minor IS NOT NULL
     ORDER BY try_minor, store`,
    [gameIds],
  );
  return Map.groupBy(rows, (row) => row.game_id);
}

export const gameOffers = async (db, gameId) => (await offersByGame(db, [gameId])).get(gameId) ?? [];

// Takip listesi, karşılaştırma ve Steam istek listesi: istenen sırayla oyunlar ve teklifleri
export async function gamesWithOffers(db, { slugs, appids }) {
  const { rows } = await db.query(
    `SELECT ${GAME} FROM games
     WHERE slug = ANY ($1::text[]) OR appid = ANY ($2::int[])
     ORDER BY array_position($1::text[], slug), array_position($2::int[], appid)`,
    [slugs ?? [], appids ?? []],
  );
  const offers = await offersByGame(db, rows.map((game) => game.id));
  return rows.map((game) => ({ ...game, offers: offers.get(game.id) ?? [] }));
}

// Ortak türü en çok olan oyunlar
export async function similarGames(db, game, limit = 6) {
  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT ${CARD} FROM ${CARD_FROM}
     WHERE g.id <> $2 AND g.genres && $3::text[]
     ORDER BY (SELECT count(*) FROM unnest(g.genres) AS name WHERE name = ANY ($3::text[])) DESC,
              g.popularity NULLS LAST, g.id
     LIMIT $4`,
    [null, game.id, game.genres.slice(0, 5), limit],
  );
  return rows;
}

// Bütçe aracının seçim yaptığı oyunlar: beğenilen ve yeterince yorum almış olanlar
export async function budgetGames(db, limit = 500) {
  const { rows } = await db.query(
    `WITH ${BEST}
     SELECT ${CARD}, g.turkish FROM ${CARD_FROM}
     WHERE g.review_pct >= 75 AND g.review_count >= 500 AND b.try_minor BETWEEN 500 AND 400000
     ORDER BY ${SORTS.puan}, g.id
     LIMIT $2`,
    [null, limit],
  );
  return rows;
}

// Türler, oyun sayıları ve popüler oyunlarının geniş görselleri
export async function genreSummary(db) {
  const { rows } = await db.query(
    `SELECT genre.name, count(*)::integer AS count,
            (array_agg(g.hero_url ORDER BY g.popularity NULLS LAST) FILTER (WHERE genre.place <= 2 AND g.hero_url IS NOT NULL))[1:8] AS images
     FROM games g, unnest(g.genres) WITH ORDINALITY AS genre (name, place)
     WHERE EXISTS (SELECT 1 FROM listings l WHERE l.game_id = g.id AND l.available)
     GROUP BY genre.name
     ORDER BY count DESC, genre.name`,
  );
  return rows;
}

export async function siteStats(db) {
  const { rows } = await db.query(
    `SELECT (count(DISTINCT game_id) FILTER (WHERE available))::integer AS games,
            (count(*) FILTER (WHERE available))::integer AS prices,
            max(last_checked_at) AS checked_at
     FROM listings`,
  );
  return rows[0];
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
