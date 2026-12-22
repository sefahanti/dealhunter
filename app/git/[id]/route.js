// Mağazaya yönlendirir ve linkin o gün kaç kez açıldığını sayar.
import { after } from 'next/server';
import { storeLink } from '../../../lib/affiliate.js';
import { getPool } from '../../../lib/db.js';

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit/i;

export async function GET(request, { params }) {
  const { id } = await params;
  const db = getPool();
  const { rows } = /^\d{1,9}$/.test(id)
    ? await db.query('SELECT store, url FROM listings WHERE id = $1', [id])
    : { rows: [] };
  if (!rows.length) return go(new URL('/oyunlar', request.url));

  if (!BOT.test(request.headers.get('user-agent') ?? '')) {
    after(() =>
      db.query(
        `INSERT INTO clicks (listing_id, day, count) VALUES ($1, (now() AT TIME ZONE 'Europe/Istanbul')::date, 1)
         ON CONFLICT (listing_id, day) DO UPDATE SET count = clicks.count + 1`,
        [id],
      ),
    );
  }
  return go(storeLink(rows[0].store, rows[0].url));
}

const go = (url) =>
  new Response(null, {
    status: 302,
    headers: { Location: String(url), 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
