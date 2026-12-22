import { SITE_URL } from '../lib/site.js';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/git/', '/alarm', '/api/', '/oyunlar?'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
