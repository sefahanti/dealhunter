// Green Man Gaming, fiyatlarını tek dosyada yayınlar. cc=tr Türkiye fiyatlarını verir (dolar).
// Satılan şey Steam anahtarıdır: oyun Steam kütüphanesine eklenir.
import { get } from '../http.js';
import { discount, sameTitle } from '../match.js';
import { decodeEntities } from '../text.js';

const FEED = 'https://api.greenmangaming.com/api/productfeed/prices/current?cc=tr&cur=usd&lang=en';

export const id = 'gmg';

export async function* offers(games) {
  const products = parseFeed(await (await get(FEED, { timeoutMs: 60000 })).text());
  for (const game of games) {
    // Aynı Steam numarası başka sürümlerde de geçiyor (Skyrim Special ve Anniversary Edition gibi),
    // bu yüzden numara tek başına yetmez, ad da tutmalı.
    const match = products.find(
      (p) => p.steamapp_id === String(game.steam) && Number(p.stock_level) > 0 && sameTitle(p.product_name, game.title),
    );
    if (!match) continue;
    const amountMinor = toMinor(match.price);
    const listMinor = toMinor(match.rrp_price || match.price);
    yield {
      gameId: game.id,
      productId: match.product_id,
      url: match.deep_link,
      currency: match.currency,
      amountMinor,
      listMinor,
      discountPct: discount(amountMinor, listMinor),
    };
  }
}

const FIELDS = ['product_id', 'product_name', 'price', 'rrp_price', 'currency', 'stock_level', 'steamapp_id', 'deep_link'];

export function parseFeed(xml) {
  return [...xml.matchAll(/<product>([\s\S]*?)<\/product>/g)].map(([, product]) =>
    Object.fromEntries(
      FIELDS.map((name) => {
        const value = new RegExp(`<${name}>([^<]*)</${name}>`).exec(product)?.[1] ?? '';
        return [name, decodeEntities(value).trim()];
      }),
    ),
  );
}

const toMinor = (amount) => Math.round(Number(amount) * 100);
