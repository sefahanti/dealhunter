// Epic'in kendi sitesi dışarıdan gelen istekleri kabul etmiyor. Fiyatlar, Epic verisini
// belgeli bir API ile sunan egdata.app üzerinden alınır. Ücretsiz anahtar: https://devs.egdata.app
import { get, sleep } from '../http.js';
import { discount, sameTitle, searchText } from '../match.js';

const API = 'https://api.egdata.app/v1';
const EVERY_MS = 1050; // ücretsiz planın sınırı dakikada 60 istek

export const id = 'epic';
export const searches = true; // oyunlar tek tek aranır

export const skipReason = () => (process.env.EGDATA_API_KEY ? null : 'EGDATA_API_KEY tanımlı değil, atlandı');

// known: Epic'te satıldığı bilinen oyunlar, due: orada olup olmadığına bakılacaklar.
// İkisi de adıyla aranır; süre dolunca kalanlar bir sonraki tura bırakılır.
export async function collect({ games, known, due, until }) {
  const headers = { 'X-API-Key': process.env.EGDATA_API_KEY.trim() };
  const offers = [];
  const checked = [];
  for (const game of [...games.filter((g) => known.has(g.id)), ...due.filter((g) => !known.has(g.id))]) {
    if (Date.now() > until) break;
    const next = Date.now() + EVERY_MS;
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
    checked.push(game.id);
    if (match) offers.push({ gameId: game.id, productId: match.id, url: productUrl(match), ...priceOf(match, now) });
    await sleep(Math.max(0, next - Date.now()));
  }
  return { offers, checked, searched: checked };
}

// Aynı adla süresi dolmuş ön sipariş kayıtları da gelir, onların fiyatı eskidir.
const onSale = ({ price, effectiveDate, expiryDate }, now) =>
  price?.originalPrice > 0 && (effectiveDate ?? '') <= now && (expiryDate ?? '9999') > now;

function priceOf({ price }, now) {
  const { currencyCode, precision = 2, discountPrice, originalPrice, appliedRules } = price;
  // egdata'daki fiyat birkaç gün önceden kalmış olabilir. İndirimin süresi dolduysa liste fiyatı geçerlidir.
  const saleEndsAt = appliedRules?.map((rule) => rule.endDate).filter(Boolean).sort()[0] ?? null;
  const ended = saleEndsAt && saleEndsAt <= now;
  const toMinor = (amount) => Math.round(amount * 10 ** (2 - precision));
  const amountMinor = toMinor(ended ? originalPrice : discountPrice);
  const listMinor = toMinor(originalPrice);
  return {
    currency: currencyCode,
    amountMinor,
    listMinor,
    discountPct: discount(amountMinor, listMinor),
    saleEndsAt: amountMinor < listMinor ? saleEndsAt : null,
  };
}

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
