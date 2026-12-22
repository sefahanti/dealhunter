import './env.js';

// Vercel kendi adresini VERCEL_PROJECT_PRODUCTION_URL ile verir; başka yerde SITE_URL tanımla.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = (
  process.env.SITE_URL || (host ? `https://${host}` : 'http://localhost:3000')
).replace(/\/+$/, '');

export const gameUrl = (slug) => `${SITE_URL}/oyun/${slug}`;
