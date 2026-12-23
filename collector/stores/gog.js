// GOG fiyatları TL cinsinden gelir. Bütün katalog sayfa sayfa okunur, oyunlar adıyla eşleştirilir.
import { get, sleep } from '../http.js';
import { discount, groupBy, normalize, sameEra } from '../match.js';

const API = 'https://catalog.gog.com/v1/catalog';
const FILTERS =
  'limit=100&order=desc:trending&productType=in:game,pack&countryCode=TR&currencyCode=TRY&locale=en-US';
const PAUSE_MS = 500;

export const id = 'gog';

export async function collect({ games }) {
  const onSale = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    if (page > 1) await sleep(PAUSE_MS);
    const body = await (await get(`${API}?${FILTERS}&page=${page}`)).json();
    pages = body.pages;
    onSale.push(...(body.products ?? []).filter((product) => product.price?.finalMoney));
  }

  const products = groupBy(onSale, (product) => normalize(product.title));
  const offers = [];
  for (const game of games) {
    const match = products.get(normalize(game.title))?.find((product) => sameEra(game.year, releaseYear(product)));
    if (!match) continue;
    const amountMinor = toMinor(match.price.finalMoney.amount);
    const listMinor = toMinor(match.price.baseMoney.amount);
    offers.push({
      gameId: game.id,
      productId: String(match.id),
      url: match.storeLink,
      currency: match.price.finalMoney.currency,
      amountMinor,
      listMinor,
      discountPct: discount(amountMinor, listMinor),
    });
  }
  return { offers, checked: games.map((game) => game.id) };
}

const releaseYear = (product) => Number(product.releaseDate?.slice(0, 4));

const toMinor = (amount) => Math.round(Number(amount) * 100);
