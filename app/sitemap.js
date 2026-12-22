import { getPool } from '../lib/db.js';
import { allSlugs } from '../lib/queries.js';
import { gameUrl, SITE_URL } from '../lib/site.js';

export const revalidate = 3600;

export default async function sitemap() {
  const slugs = await allSlugs(getPool());
  return [SITE_URL, `${SITE_URL}/oyunlar`, `${SITE_URL}/hakkinda`, ...slugs.map(gameUrl)].map((url) => ({ url }));
}
