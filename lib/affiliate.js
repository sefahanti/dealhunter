// Bir ortaklık programına kabul edilince ilgili değişkeni tanımla, linkler kendiliğinden değişir:
//   AFFILIATE_GOG=https://ortaklik-agi.example/?hedef={url}
//   AFFILIATE_EPIC={hamUrl}?epic_creator_id=KODUN
// {url}: adresin kodlanmış hâli, {hamUrl}: adresin kendisi
import './env.js';
import { STORES } from './stores.js';

const template = (store) => process.env[`AFFILIATE_${store.toUpperCase()}`];

export const isAffiliate = (store) => Boolean(template(store));
export const hasAffiliates = () => Object.keys(STORES).some(isAffiliate);

export function storeLink(store, url) {
  if (!isAffiliate(store)) return url;
  return template(store)
    .replace('{url}', () => encodeURIComponent(url))
    .replace('{hamUrl}', () => url);
}
