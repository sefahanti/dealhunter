// Takip listesindeki oyunların güncel fiyatları: /api/oyunlar?o=hades,elden-ring
import { getPool } from '../../../lib/db.js';
import { gamesWithOffers } from '../../../lib/queries.js';
import { readSlugs, toListGame } from '../../../lib/shopping.js';

export async function GET(request) {
  const slugs = readSlugs(new URL(request.url).searchParams.get('o'));
  const games = slugs.length ? await gamesWithOffers(getPool(), { slugs }) : [];
  return Response.json({ games: games.map(toListGame) }, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
}
