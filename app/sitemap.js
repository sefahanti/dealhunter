import { hasAdvice } from '../lib/advice.js';
import { getPool } from '../lib/db.js';
import { GENRES } from '../lib/genres.js';
import { allSlugs } from '../lib/queries.js';
import { gameUrl, SITE_URL } from '../lib/site.js';

export const revalidate = 3600;

export default async function sitemap() {
  const slugs = await allSlugs(getPool());
  const paths = ['', '/oyunlar', '/turler', '/butce', '/steam-listesi', '/karsilastir', '/hakkinda'];
  if (hasAdvice) paths.push('/al-mi-bekle-mi');
  const pages = paths.map((path) => SITE_URL + path);
  const genres = GENRES.map((genre) => `${SITE_URL}/tur/${genre.slug}`);
  return [...pages, ...genres, ...slugs.map(gameUrl)].map((url) => ({ url }));
}
