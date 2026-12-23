// Arama kutusunun önerileri: /api/ara?q=witc
import { getPool } from '../../../lib/db.js';
import { searchWords } from '../../../lib/format.js';
import { suggestGames } from '../../../lib/queries.js';

export async function GET(request) {
  const words = searchWords(new URL(request.url).searchParams.get('q') ?? '');
  const rows = await suggestGames(getPool(), words);
  const games = rows.map(({ slug, title, cover_url, store, try_minor }) => ({ slug, title, cover_url, store, try_minor }));
  return Response.json({ games }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
}
