import { SITE_URL } from '../lib/site.js';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/git/', '/alarm', '/api/', '/oyunlar?', '/takip', '/giris', '/karsilastir?', '/steam-listesi?'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
