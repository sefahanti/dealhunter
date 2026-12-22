// Epic'in kendi sitesi dışarıdan gelen istekleri kabul etmiyor. Fiyatlar, Epic verisini
// belgeli bir API ile sunan egdata.app üzerinden alınır. Ücretsiz anahtar: https://devs.egdata.app
import { get, sleep } from '../http.js';
import { discount, sameTitle, searchText } from '../match.js';

const API = process.env.EGDATA_API_URL || 'https://devs.egdata.app/proxy/v1';
const PAUSE_MS = 1200; // ücretsiz planın sınırı dakikada 60 arama

export const id = 'epic';

export const skipReason = () => (process.env.EGDATA_API_KEY ? null : 'EGDATA_API_KEY tanımlı değil, atlandı');

export async function* offers(games) {
  const headers = { 'X-API-Key': process.env.EGDATA_API_KEY };
  for (const [i, game] of games.entries()) {
    if (i > 0) await sleep(PAUSE_MS);
    const query = new URLSearchParams({
      title: searchText(game.title),
      country: 'TR',
      offerType: 'BASE_GAME',
      fields: 'full',
      limit: '10',
    });
    const { data = [] } = await (await get(`${API}/search?${query}`, { headers })).json();
    const match = data.find((offer) => sameTitle(offer.title, game.title) && offer.price?.discountPrice != null);
    if (!match) continue; // Epic'te yok ya da Türkiye fiyatı yok
    const { currencyCode, precision = 2, discountPrice, originalPrice } = match.price;
    const toMinor = (amount) => Math.round(amount * 10 ** (2 - precision));
    const amountMinor = toMinor(discountPrice);
    const listMinor = toMinor(originalPrice ?? discountPrice);
    yield {
      gameId: game.id,
      productId: match.id,
      url: productUrl(match),
      currency: currencyCode,
      amountMinor,
      listMinor,
      discountPct: discount(amountMinor, listMinor),
    };
  }
}

// Epic sayfa adresini kayda göre farklı alanlarda tutuyor. Adı henüz açıklanmamış ürünlerde "[]" yazıyor.
export function pageSlug(offer) {
  return [offer.offerMappings?.[0]?.pageSlug, offer.catalogNs?.mappings?.[0]?.pageSlug, offer.productSlug, offer.urlSlug]
    .find((slug) => slug && slug !== '[]')
    ?.replace(/\/home$/, '');
}

export const productUrl = (offer) => `https://store.epicgames.com/tr/p/${pageSlug(offer)}`;
