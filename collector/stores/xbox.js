// Xbox fiyatları TL cinsindendir. Bazı oyunlar yalnızca konsolda çalışır; "Play Anywhere"
// oyunları ise tek alışverişle hem konsolda hem Windows PC'de oynanır.
import { get, sleep } from '../http.js';
import { discount, sameEra, sameTitle, searchText } from '../match.js';

const API = 'https://displaycatalog.mp.microsoft.com/v7.0';
const REGION = 'market=TR&languages=tr-TR&MS-CV=DGU1mcuYo0WMMp.1';
const BATCH = 20;
const PAUSE_MS = 500;

export const id = 'xbox';
export const searches = true; // oyunlar tek tek aranır

// known: daha önce bulunan ürün kimlikleri (oyun → kimlik), due: adıyla aranacak oyunlar.
// Arama tek tek yapıldığı için süre dolunca kalanlar bir sonraki tura bırakılır.
export async function collect({ games, known, due, until }) {
  const found = games.filter((game) => known.has(game.id)).map((game) => ({ game, productId: known.get(game.id) }));
  const checked = found.map(({ game }) => game.id);
  for (const game of due) {
    if (Date.now() > until) break;
    const productId = await findProduct(game.title);
    checked.push(game.id);
    if (productId) found.push({ game, productId });
  }

  const offers = [];
  for (let i = 0; i < found.length; i += BATCH) {
    const batch = found.slice(i, i + BATCH);
    const ids = batch.map((item) => item.productId).join(',');
    const { Products = [] } = await (await get(`${API}/products?bigIds=${ids}&${REGION}`)).json();
    await sleep(PAUSE_MS);
    for (const { game, productId } of batch) {
      const product = Products.find((p) => p.ProductId === productId);
      const price = publicPrice(product);
      if (!price || !sameEra(game.year, releaseYear(product))) continue; // şu an satışta değil ya da başka oyun
      const amountMinor = Math.round(price.ListPrice * 100);
      const listMinor = Math.round(price.MSRP * 100);
      offers.push({
        gameId: game.id,
        productId,
        url: `https://www.xbox.com/tr-TR/games/store/${game.slug}/${productId}`,
        currency: price.CurrencyCode,
        amountMinor,
        listMinor,
        discountPct: discount(amountMinor, listMinor),
        onPc: isPlayAnywhere(product),
      });
    }
  }
  return { offers, checked };
}

const isPlayAnywhere = (product) => (product.Properties?.Attributes ?? []).some((a) => a.Name === 'XPA');

// Tarihi girilmemiş ürünlerde 1753 yazıyor.
function releaseYear(product) {
  const year = Number(product.MarketProperties?.[0]?.OriginalReleaseDate?.slice(0, 4));
  return year > 1970 ? year : null;
}

async function findProduct(title) {
  const query = encodeURIComponent(searchText(title));
  const url = `${API}/productFamilies/autosuggest?productFamilyNames=Games&query=${query}&${REGION}`;
  const { Results = [] } = await (await get(url)).json();
  await sleep(PAUSE_MS);
  return Results.flatMap((r) => r.Products).find((p) => p.Type === 'Game' && sameTitle(p.Title, title))?.ProductId;
}

// Bir ürünün aboneye özel, ücretsiz deneme ve yurt dışı fiyatları da listelenir;
// herkesin satın alabildiği TL fiyatı seçilir.
export function publicPrice(product) {
  return (product?.DisplaySkuAvailabilities ?? [])
    .flatMap((sku) => sku.Availabilities ?? [])
    .filter((a) => a.Actions?.includes('Purchase') && !a.RemediationRequired && !a.AffirmationId)
    .map((a) => a.OrderManagementData?.Price)
    .filter((price) => price?.CurrencyCode === 'TRY' && price.MSRP > 0)
    .sort((a, b) => a.ListPrice - b.ListPrice)[0];
}
