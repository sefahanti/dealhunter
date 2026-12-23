// Steam: oyun kataloğu, oyun bilgileri ve Türkiye fiyatları (dolar).
// Tek istekte yüzlerce oyun geldiği için bütün liste her seferinde baştan okunur.
import { genreNames } from '../../lib/genres.js';
import { isListable, itemsUrl, priceOf, steamUrl } from '../../lib/steam-api.js';
import { get, sleep } from '../http.js';

const MEDIA = 'https://shared.fastly.steamstatic.com/store_item_assets/';
const TRAILERS = 'https://video.fastly.steamstatic.com/store_trailers/';
const PAGE = 1000;
const PRICE_BATCH = 100;
const DETAIL_BATCH = 50;
const PAUSE_MS = 1000;

const DETAILS = {
  include_assets: true,
  include_basic_info: true,
  include_platforms: true,
  include_release: true,
  include_reviews: true,
  include_screenshots: true,
  include_supported_languages: true,
  include_tag_count: 20,
  include_trailers: true,
};

export const id = 'steam';

async function fetchItems(url) {
  const { response } = await (await get(url, { timeoutMs: 60000 })).json();
  await sleep(PAUSE_MS);
  return response?.store_items ?? [];
}

// Türkiye'de en çok ilgi gören ücretli oyunların numaraları, sırasıyla
export async function popularGames(count) {
  const appids = [];
  for (let start = 0; start < count; start += PAGE) {
    const query = {
      start: String(start),
      count: String(Math.min(PAGE, count - start)),
      sort: 10, // popülerlik
      filters: { released_only: true, type_filters: { include_games: true }, price_filters: { exclude_free_items: true } },
    };
    const items = await fetchItems(steamUrl('IStoreQueryService/Query', 'english', { query, data_request: {} }));
    if (!items.length) throw new Error('Steam oyun listesi boş geldi');
    appids.push(...items.filter(isListable).map((item) => item.appid));
  }
  return appids;
}

// Numaralardan oyun bilgisi. Ad İngilizce istenir, çünkü Steam bazı adları çeviriyor
// ("DIRECTOR'S CUT" → "YÖNETMENİN SÜRÜMÜ") ve oyun diğer mağazalarda adıyla aranıyor.
export async function* fetchDetails(appids) {
  for (let i = 0; i < appids.length; i += DETAIL_BATCH) {
    const batch = appids.slice(i, i + DETAIL_BATCH);
    const names = new Map((await fetchItems(itemsUrl(batch, 'english'))).map((item) => [item.appid, item.name]));
    const items = await fetchItems(itemsUrl(batch, 'turkish', DETAILS));
    yield items.filter(isListable).map((item) => parseDetails(item, names.get(item.appid) ?? item.name));
  }
}

export function parseDetails(item, title) {
  const { assets = {}, basic_info: info = {}, reviews, release = {} } = item;
  const image = (name) => (name ? MEDIA + assets.asset_url_format.replace('${FILENAME}', name) : null);
  const trailer = item.trailers?.highlights?.[0]?.microtrailer?.find((video) => video.type === 'video/mp4');
  return {
    appid: item.appid,
    title: title.trim(),
    description: info.short_description ?? '',
    developer: info.developers?.[0]?.name ?? null,
    publisher: info.publishers?.[0]?.name ?? null,
    releaseDate: toDate(release.original_release_date || release.steam_release_date),
    genres: genreNames(item.tagids).slice(0, 8),
    features: featuresOf(item),
    turkish: turkishSupport(item.supported_languages),
    reviewPct: reviews?.summary_filtered?.percent_positive ?? null,
    reviewCount: reviews?.summary_filtered?.review_count ?? null,
    coverUrl: image(assets.header),
    posterUrl: image(assets.library_capsule),
    heroUrl: image(assets.library_hero),
    trailerUrl: trailer ? TRAILERS + trailer.filename : null,
    screenshots: (item.screenshots?.all_ages_screenshots ?? [])
      .slice(0, 8)
      .map((shot) => MEDIA + shot.filename.replace('.jpg', '.600x338.jpg')),
  };
}

// lib/features.js içindeki kimlikler ve Steam'deki numaraları
const FEATURES = {
  tek: [2],
  cok: [1, 27, 36, 37, 49],
  esli: [9, 38, 39, 48],
  'ayni-ekran': [24, 37, 39],
  kontrolcu: [28],
};

function featuresOf(item) {
  const marks = new Set(Object.values(item.categories ?? {}).flat());
  const features = Object.keys(FEATURES).filter((name) => FEATURES[name].some((mark) => marks.has(mark)));
  if (item.platforms?.steam_deck_compat_category === 3) features.push('steam-deck');
  if (item.is_early_access) features.push('erken-erisim');
  return features;
}

const TURKISH = 21;

// 0: Türkçe yok, 1: arayüz, 2: arayüz ve altyazı, 3: seslendirme de var
function turkishSupport(languages = []) {
  const turkish = languages.find((language) => language.elanguage === TURKISH && language.supported);
  if (!turkish) return 0;
  return turkish.full_audio ? 3 : turkish.subtitles ? 2 : 1;
}

const toDate = (seconds) => (seconds ? new Date(seconds * 1000).toISOString().slice(0, 10) : null);

export async function collect({ games }) {
  const offers = [];
  for (let i = 0; i < games.length; i += PRICE_BATCH) {
    const batch = new Map(games.slice(i, i + PRICE_BATCH).map((game) => [game.appid, game]));
    for (const item of await fetchItems(itemsUrl([...batch.keys()], 'english'))) {
      const price = priceOf(item);
      if (!price) continue;
      offers.push({
        gameId: batch.get(item.appid).id,
        productId: String(item.appid),
        url: `https://store.steampowered.com/app/${item.appid}/`,
        ...price,
      });
    }
  }
  return { offers, checked: games.map((game) => game.id) };
}
