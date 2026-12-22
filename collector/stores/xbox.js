// Xbox fiyatları TL cinsindendir. Bazı oyunlar yalnızca konsolda çalışır; "Play Anywhere"
// oyunları ise tek alışverişle hem konsolda hem Windows PC'de oynanır.
import { get, sleep } from '../http.js';
import { discount, sameTitle, searchText } from '../match.js';

const API = 'https://displaycatalog.mp.microsoft.com/v7.0';
const REGION = 'market=TR&languages=tr-TR&MS-CV=DGU1mcuYo0WMMp.1';
const BATCH = 20;
const PAUSE_MS = 700;

export const id = 'xbox';

// known: daha önce bulunan ürün kimlikleri (oyun → kimlik); onlar yeniden aranmaz.
export async function* offers(games, known = new Map()) {
  const found = [];
  for (const game of games) {
    const productId = known.get(game.id) ?? (await findProduct(game.title));
    if (productId) found.push({ game, productId });
  }
  for (let i = 0; i < found.length; i += BATCH) {
    if (i > 0) await sleep(PAUSE_MS);
    const batch = found.slice(i, i + BATCH);
    const ids = batch.map((item) => item.productId).join(',');
    const { Products = [] } = await (await get(`${API}/products?bigIds=${ids}&${REGION}`)).json();
    for (const { game, productId } of batch) {
      const product = Products.find((p) => p.ProductId === productId);
      const price = publicPrice(product);
      if (!price) continue; // şu an satışta değil
      const amountMinor = Math.round(price.ListPrice * 100);
      const listMinor = Math.round(price.MSRP * 100);
      yield {
        gameId: game.id,
        productId,
        url: `https://www.xbox.com/tr-TR/games/store/${game.slug}/${productId}`,
        currency: price.CurrencyCode,
        amountMinor,
        listMinor,
        discountPct: discount(amountMinor, listMinor),
        onPc: isPlayAnywhere(product),
      };
    }
  }
}

const isPlayAnywhere = (product) => (product.Properties?.Attributes ?? []).some((a) => a.Name === 'XPA');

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
