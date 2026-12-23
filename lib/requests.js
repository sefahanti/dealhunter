// Steam istek listelerinde görülüp sitede olmayan oyunlar. Yalnızca oyun numarası yazılır, kimin listesinde
// olduğu tutulmaz. Toplayıcı bir sonraki turda ekler (collector/index.js).
const MAX_WAITING = 1000;

export async function requestGames(db, appids) {
  await db.query(
    `INSERT INTO game_requests (appid)
     SELECT unnest($1::int[]) WHERE (SELECT count(*) FROM game_requests) < $2
     ON CONFLICT DO NOTHING`,
    [appids, MAX_WAITING],
  );
}

export async function dollarRate(db) {
  const { rows } = await db.query("SELECT try_rate::float AS rate FROM fx_rates WHERE currency = 'USD' ORDER BY rate_date DESC LIMIT 1");
  return rows[0]?.rate ?? null;
}
