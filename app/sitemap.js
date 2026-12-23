import { getPool } from '../lib/db.js';
import { GENRES } from '../lib/genres.js';
import { allSlugs } from '../lib/queries.js';
import { gameUrl, SITE_URL } from '../lib/site.js';

export const revalidate = 3600;

export default async function sitemap() {
  const slugs = await allSlugs(getPool());
  const pages = ['', '/oyunlar', '/turler', '/butce', '/steam-listesi', '/karsilastir', '/hakkinda'].map((path) => SITE_URL + path);
  const genres = GENRES.map((genre) => `${SITE_URL}/tur/${genre.slug}`);
  return [...pages, ...genres, ...slugs.map(gameUrl)].map((url) => ({ url }));
}
