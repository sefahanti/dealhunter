// Steam istek listesini okur. Yalnızca herkese açık listeler gelir, giriş ya da anahtar gerekmez.
import { imageUrl, isListable, itemsUrl, priceOf } from './steam-api.js';

const MAX_GAMES = 300;
const BATCH = 100;

export class WishlistError extends Error {}

// Profil linki, istek listesi linki, 17 haneli numara ya da özel ad kabul edilir.
export function parseProfile(text = '') {
  const input = text.trim();
  const id = /(?:^|\/profiles\/)(7656\d{13})(?:\/|$|\?)/.exec(input)?.[1];
  if (id) return { steamid: id };
  const name = /\/id\/([\w-]{2,32})(?:\/|$|\?)/.exec(input)?.[1] ?? /^[\w-]{2,32}$/.exec(input)?.[0];
  return name ? { name } : null;
}

async function read(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

async function findSteamId(profile) {
  if (profile.steamid) return profile.steamid;
  const xml = await (await read(`https://steamcommunity.com/id/${profile.name}/?xml=1`)).text();
  const steamid = /<steamID64>(\d{17})<\/steamID64>/.exec(xml)?.[1];
  if (!steamid) throw new WishlistError('Bu adda bir Steam profili bulamadım. Profil linkini kopyalayıp yapıştırmayı dene.');
  return steamid;
}

// İstek listesindeki oyunların Steam numaraları, listedeki sırasıyla
export async function fetchWishlist(text) {
  const profile = parseProfile(text);
  if (!profile) throw new WishlistError('Bunu Steam profili olarak okuyamadım. Örnek: steamcommunity.com/id/kullaniciadin');
  const steamid = await findSteamId(profile);
  const url = `https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=${steamid}`;
  const { response } = await (await read(url)).json();
  const items = response?.items ?? [];
  if (!items.length) {
    throw new WishlistError(
      "İstek listen boş ya da gizli görünüyor. Steam'de Profil > Profili Düzenle > Gizlilik Ayarları'ndan oyun ayrıntılarını herkese açık yapıp yeniden dene.",
    );
  }
  // priority 0: sırası belirlenmemiş, sona kalır
  items.sort((a, b) => (a.priority || 1e9) - (b.priority || 1e9));
  return items.slice(0, MAX_GAMES).map((item) => item.appid);
}

// Sitede olmayan oyunların adı, kapağı ve Steam fiyatı
export async function fetchSteamGames(appids) {
  const batches = [];
  for (let i = 0; i < appids.length; i += BATCH) batches.push(appids.slice(i, i + BATCH));
  const fields = { include_assets: true };
  const replies = await Promise.all(batches.map(async (batch) => (await read(itemsUrl(batch, 'english', fields))).json()));
  return replies
    .flatMap(({ response }) => response?.store_items ?? [])
    .filter(isListable)
    .map((item) => ({ appid: item.appid, title: item.name, coverUrl: imageUrl(item.assets, 'header'), ...priceOf(item) }));
}
