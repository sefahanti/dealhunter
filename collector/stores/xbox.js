// Xbox ve Microsoft Store fiyatları TL cinsindendir. Bazı ürünler yalnızca konsolda çalışır, bazıları
// yalnızca PC'de; "Play Anywhere" oyunları tek alışverişle ikisinde de oynanır.
import { get, sleep } from '../http.js';
import { discount, sameEra, sameTitle, searchText } from '../match.js';

const API = 'https://displaycatalog.mp.microsoft.com/v7.0';
const REGION = 'market=TR&languages=en-US&MS-CV=DGU1mcuYo0WMMp.1';
const BATCH = 20;
const PAUSE_MS = 300;

export const id = 'xbox';
export const searches = true; // oyunlar tek tek aranır

// known: daha önce bulunan ürünler (oyun → kimlik), due: adıyla aranacak oyunlar.
// Arama tek tek yapıldığı için süre dolunca kalanlar bir sonraki tura bırakılır.
export async function collect({ games, known, due, until }) {
  const candidates = new Map(games.filter((game) => known.has(game.id)).map((game) => [game.id, [known.get(game.id)]]));
  const searched = [];
  for (const game of due) {
    if (Date.now() > until) break;
    const found = await findProducts(game.title);
    searched.push(game.id);
    if (found.length) candidates.set(game.id, [...new Set([...(candidates.get(game.id) ?? []), ...found])]);
  }

  const products = await fetchProducts([...new Set([...candidates.values()].flat())]);
  const offers = games.flatMap((game) => {
    const options = (candidates.get(game.id) ?? []).map((productId) => toOffer(game, products.get(productId))).filter(Boolean);
    // PC ve konsol sürümü ayrı ürün olabiliyor: önce PC'de oynanan, sonra ucuz olan alınır.
    return options.sort((a, b) => b.onPc - a.onPc || a.amountMinor - b.amountMinor).slice(0, 1);
  });
  return { offers, checked: [...new Set([...candidates.keys(), ...searched])], searched };
}

// Microsoft'un araması "DARK SOULS™ III" gibi adları ancak ™ işaretiyle buluyor, kimi adları da işaretsiz.
// "Borderlands 4" ise orada "Borderlands®4" olarak geçtiği için sondaki sayı atılarak da aranır.
async function findProducts(title) {
  const plain = searchText(title);
  for (const text of new Set([title.trim(), plain, plain.replace(/\s+(?:\d+|[IVX]+)$/, '')])) {
    const url = `${API}/productFamilies/autosuggest?productFamilyNames=Games&query=${encodeURIComponent(text)}&${REGION}`;
    const { Results = [] } = await (await get(url)).json();
    await sleep(PAUSE_MS);
    const matches = Results.flatMap((r) => r.Products).filter((p) => p.Type === 'Game' && sameTitle(p.Title, title));
    if (matches.length) return matches.map((p) => p.ProductId);
  }
  return [];
}

async function fetchProducts(ids) {
  const products = new Map();
  for (let i = 0; i < ids.length; i += BATCH) {
    const url = `${API}/products?bigIds=${ids.slice(i, i + BATCH).join(',')}&${REGION}`;
    const { Products = [] } = await (await get(url)).json();
    for (const product of Products) products.set(product.ProductId, product);
    await sleep(PAUSE_MS);
  }
  return products;
}

function toOffer(game, product) {
  const sale = publicSale(product);
  if (!sale || !sameEra(game.year, releaseYear(product))) return null; // şu an satışta değil ya da aynı adlı başka oyun
  const { Price } = sale.OrderManagementData;
  const amountMinor = Math.round(Price.ListPrice * 100);
  const listMinor = Math.round(Price.MSRP * 100);
  return {
    gameId: game.id,
    productId: product.ProductId,
    url: `https://www.xbox.com/tr-TR/games/store/${game.slug}/${product.ProductId}`,
    currency: Price.CurrencyCode,
    amountMinor,
    listMinor,
    discountPct: discount(amountMinor, listMinor),
    onPc: isPlayAnywhere(product) || isPcOnly(sale),
  };
}

const isPlayAnywhere = (product) => (product.Properties?.Attributes ?? []).some((a) => a.Name === 'XPA');

// "Grand Theft Auto V Enhanced (PC)" gibi yalnızca bilgisayar için satılanlar
function isPcOnly(sale) {
  const platforms = (sale.Conditions?.ClientConditions?.AllowedPlatforms ?? []).map((p) => p.PlatformName);
  return platforms.includes('Windows.Desktop') && !platforms.includes('Windows.Xbox');
}

const releaseYear = (product) => Number(product.MarketProperties?.[0]?.OriginalReleaseDate?.slice(0, 4));

// Bir ürünün aboneye özel, ücretsiz deneme ve yurt dışı fiyatları da listelenir;
// herkesin satın alabildiği en düşük TL fiyatı seçilir.
function publicSale(product) {
  return (product?.DisplaySkuAvailabilities ?? [])
    .flatMap((sku) => sku.Availabilities ?? [])
    .filter((a) => a.Actions?.includes('Purchase') && !a.RemediationRequired && !a.AffirmationId)
    .filter(({ OrderManagementData: data }) => data?.Price?.CurrencyCode === 'TRY' && data.Price.MSRP > 0)
    .sort((a, b) => a.OrderManagementData.Price.ListPrice - b.OrderManagementData.Price.ListPrice)[0];
}
