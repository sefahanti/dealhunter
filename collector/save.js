// Toplayıcının veritabanına yazdığı bütün sorgular burada.

export async function findGames(db, slugs) {
  const { rows } = await db.query(
    `SELECT id, slug, title, details_at > now() - interval '30 days' AS fresh
     FROM games WHERE slug = ANY ($1::text[])`,
    [slugs],
  );
  return new Map(rows.map((row) => [row.slug, row]));
}

export async function saveGame(db, slug, d) {
  const { rows } = await db.query(
    `INSERT INTO games (slug, title, cover_url, screenshots, description, genres, release_date, details_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now())
     ON CONFLICT (slug) DO UPDATE SET
       title = EXCLUDED.title, cover_url = EXCLUDED.cover_url, screenshots = EXCLUDED.screenshots,
       description = EXCLUDED.description, genres = EXCLUDED.genres,
       release_date = EXCLUDED.release_date, details_at = EXCLUDED.details_at
     RETURNING id, slug, title`,
    [slug, d.title, d.coverUrl, d.screenshots, d.description, d.genres, d.releaseDate],
  );
  return rows[0];
}

export async function saveRate(db, { currency, date, rate }) {
  await db.query(
    `INSERT INTO fx_rates (currency, rate_date, try_rate) VALUES ($1, $2, $3)
     ON CONFLICT (currency, rate_date) DO UPDATE SET try_rate = EXCLUDED.try_rate`,
    [currency, date, rate],
  );
}

// Oyun → mağazadaki ürün kimliği
export async function knownProducts(db, store) {
  const { rows } = await db.query('SELECT game_id, store_product_id FROM listings WHERE store = $1', [store]);
  return new Map(rows.map((row) => [row.game_id, row.store_product_id]));
}

// Teklifi kaydeder. Fiyat bir öncekiyle aynıysa geçmişe satır eklemez.
// Yeni bir fiyat eklendiyse true döner.
export async function saveOffer(db, store, offer) {
  const listMinor = Math.max(offer.listMinor, offer.amountMinor);
  const listing = await db.query(
    `INSERT INTO listings (game_id, store, store_product_id, url, on_pc)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (game_id, store) DO UPDATE
       SET store_product_id = EXCLUDED.store_product_id, url = EXCLUDED.url, on_pc = EXCLUDED.on_pc,
           available = true, last_checked_at = now()
     RETURNING id`,
    [offer.gameId, store, offer.productId, offer.url, offer.onPc ?? true],
  );
  const { rows } = await db.query(
    `INSERT INTO prices (listing_id, currency, amount_minor, list_minor, discount_pct)
     SELECT $1::int, $2::text, $3::int, $4::int, $5::int
     WHERE NOT EXISTS (
       SELECT 1 FROM (
         SELECT currency, amount_minor, list_minor FROM prices
         WHERE listing_id = $1::int
         ORDER BY recorded_at DESC, id DESC
         LIMIT 1
       ) last
       WHERE last.currency = $2::text AND last.amount_minor = $3::int AND last.list_minor = $4::int
     )
     RETURNING id`,
    [listing.rows[0].id, offer.currency, offer.amountMinor, listMinor, offer.discountPct],
  );
  return rows.length > 0;
}

// Bu turda karşımıza çıkmayan kayıtlar artık satışta değildir.
export async function markMissing(db, store, seenGameIds) {
  await db.query(
    'UPDATE listings SET available = false WHERE store = $1 AND NOT (game_id = ANY ($2::int[]))',
    [store, seenGameIds],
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
