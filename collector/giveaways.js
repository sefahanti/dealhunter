// Epic'in süreli ücretsiz oyunları: şu an açık olanlar ve adı açıklanmış sıradakiler.
import { get } from './http.js';
import { pageSlug, productUrl } from './stores/epic.js';

const URL_TR =
  'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=tr&country=TR&allowCountries=TR';

export async function fetchGiveaways() {
  return parseGiveaways(await (await get(URL_TR)).json());
}

export function parseGiveaways(body) {
  const list = [];
  for (const game of body.data.Catalog.searchStore.elements) {
    // Sürpriz oyunların adı ve sayfası, süresi başlayana kadar gizlidir.
    if (!pageSlug({ ...game, urlSlug: null })) continue;
    const { promotionalOffers = [], upcomingPromotionalOffers = [] } = game.promotions ?? {};
    for (const promo of [...promotionalOffers, ...upcomingPromotionalOffers].flatMap((p) => p.promotionalOffers)) {
      if (promo.discountSetting.discountPercentage !== 0) continue; // 0: fiyatın %0'ı, yani ücretsiz
      list.push({
        productId: game.id,
        title: game.title,
        url: productUrl(game),
        imageUrl: game.keyImages?.find((image) => image.type === 'OfferImageWide')?.url ?? null,
        startsAt: promo.startDate,
        endsAt: promo.endDate,
      });
    }
  }
  return list;
}
