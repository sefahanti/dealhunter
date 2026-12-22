// GOG fiyatları TL cinsinden gelir. Oyun her seferinde adıyla aranır.
import { get, sleep } from '../http.js';
import { discount, sameTitle, searchText } from '../match.js';

const API = 'https://catalog.gog.com/v1/catalog';
const FILTERS =
  'limit=10&order=desc:score&productType=in:game,pack&countryCode=TR&currencyCode=TRY&locale=en-US';
const PAUSE_MS = 1000;

export const id = 'gog';

export async function* offers(games) {
  for (const [i, game] of games.entries()) {
    if (i > 0) await sleep(PAUSE_MS);
    const query = encodeURIComponent(searchText(game.title));
    const { products = [] } = await (await get(`${API}?query=like:${query}&${FILTERS}`)).json();
    const match = products.find((p) => sameTitle(p.title, game.title));
    if (!match?.price?.finalMoney) continue; // GOG'da yok ya da henüz satışta değil
    const amountMinor = toMinor(match.price.finalMoney.amount);
    const listMinor = toMinor(match.price.baseMoney.amount);
    yield {
      gameId: game.id,
      productId: String(match.id),
      url: match.storeLink,
      currency: match.price.finalMoney.currency,
      amountMinor,
      listMinor,
      discountPct: discount(amountMinor, listMinor),
    };
  }
}

const toMinor = (amount) => Math.round(Number(amount) * 100);
