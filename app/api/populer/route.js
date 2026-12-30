// "Al mı, bekle mi?" ajanının (ajan/) okuduğu liste: /api/populer?adet=100
import { getPool } from '../../../lib/db.js';
import { popularOffers } from '../../../lib/queries.js';

export async function GET(request) {
  const wanted = Number.parseInt(new URL(request.url).searchParams.get('adet'), 10) || 100;
  const games = await popularOffers(getPool(), Math.min(100, Math.max(1, wanted)));
  return Response.json({ games }, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
}
