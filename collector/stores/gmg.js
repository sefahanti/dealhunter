// Green Man Gaming, fiyatlarını tek dosyada yayınlar. cc=tr Türkiye fiyatlarını verir (dolar).
// Satılan şey Steam anahtarıdır: oyun Steam kütüphanesine eklenir.
import { get } from '../http.js';
import { discount, groupBy, sameTitle } from '../match.js';
import { decodeEntities } from '../text.js';

const FEED = 'https://api.greenmangaming.com/api/productfeed/prices/current?cc=tr&cur=usd&lang=en';

export const id = 'gmg';

export async function collect({ games }) {
  const feed = parseFeed(await (await get(FEED, { timeoutMs: 60000 })).text());
  const inStock = feed.filter((product) => Number(product.stock_level) > 0);
  const products = groupBy(inStock, (product) => product.steamapp_id);
  const offers = [];
  for (const game of games) {
    // Aynı Steam numarası başka sürümlerde de geçiyor (Skyrim Special ve Anniversary Edition gibi),
    // bu yüzden numara tek başına yetmez, ad da tutmalı.
    const match = products.get(String(game.appid))?.find((product) => sameTitle(product.product_name, game.title));
    if (!match) continue;
    const amountMinor = toMinor(match.price);
    const listMinor = toMinor(match.rrp_price || match.price);
    offers.push({
      gameId: game.id,
      productId: match.product_id,
      url: match.deep_link,
      currency: match.currency,
      amountMinor,
      listMinor,
      discountPct: discount(amountMinor, listMinor),
    });
  }
  return { offers, checked: games.map((game) => game.id) };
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
