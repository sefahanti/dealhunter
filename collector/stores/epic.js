// Epic'in kendi sitesi dışarıdan gelen istekleri kabul etmiyor. Fiyatlar, Epic verisini
// belgeli bir API ile sunan egdata.app üzerinden alınır. Ücretsiz anahtar: https://devs.egdata.app
import { get, sleep } from '../http.js';
import { discount, sameTitle, searchText } from '../match.js';

const API = 'https://api.egdata.app/v1';
const PAUSE_MS = 1200; // ücretsiz planın sınırı dakikada 60 arama

export const id = 'epic';

export const skipReason = () => (process.env.EGDATA_API_KEY ? null : 'EGDATA_API_KEY tanımlı değil, atlandı');

export async function* offers(games) {
  const headers = { 'X-API-Key': process.env.EGDATA_API_KEY.trim() };
  for (const [i, game] of games.entries()) {
    if (i > 0) await sleep(PAUSE_MS);
    const query = new URLSearchParams({
      title: searchText(game.title),
      country: 'TR',
      offerType: 'BASE_GAME',
      isCodeRedemptionOnly: 'false', // yalnızca kodla açılan, satın alınamayan kayıtlar gelmesin
      fields: 'full',
      limit: '10',
    });
    const { data = [] } = await (await get(`${API}/search?${query}`, { headers })).json();
    const now = new Date().toISOString();
    const match = data.find((offer) => sameTitle(offer.title, game.title) && onSale(offer, now));
    if (!match) continue; // Epic'te yok ya da Türkiye'de satılmıyor
    const { currencyCode, precision = 2, discountPrice, originalPrice, appliedRules } = match.price;
    // egdata'daki fiyat birkaç gün önceden kalmış olabilir. İndirimin süresi dolduysa liste fiyatı geçerlidir.
    const ended = appliedRules?.some(({ endDate }) => endDate && endDate <= now);
    const toMinor = (amount) => Math.round(amount * 10 ** (2 - precision));
    const amountMinor = toMinor(ended ? originalPrice : discountPrice);
    const listMinor = toMinor(originalPrice);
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

// Aynı adla süresi dolmuş ön sipariş kayıtları da gelir, onların fiyatı eskidir.
const onSale = ({ price, effectiveDate, expiryDate }, now) =>
  price?.originalPrice > 0 && (effectiveDate ?? '') <= now && (expiryDate ?? '9999') > now;

// Epic sayfa adresini kayda göre farklı alanlarda tutuyor. Adı henüz açıklanmamış ürünlerde "[]" yazıyor.
export function pageSlug(offer) {
  return [offer.offerMappings?.[0]?.pageSlug, offer.catalogNs?.mappings?.[0]?.pageSlug, offer.productSlug, offer.urlSlug]
    .find((slug) => slug && slug !== '[]')
    ?.replace(/\/home$/, '');
}

// Sayfa adresi bilinmiyorsa Epic'in arama sayfasına gider.
export function productUrl(offer) {
  const slug = pageSlug(offer);
  return `https://store.epicgames.com/tr/${slug ? `p/${slug}` : `browse?q=${encodeURIComponent(searchText(offer.title))}`}`;
}
