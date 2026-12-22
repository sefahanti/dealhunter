// Steam Türkiye fiyatları dolar cinsindendir (cc=tr → USD).
// Resmî belgesi olmayan ama herkese açık appdetails adresi kullanılır.
// Sınırı kabaca 5 dakikada 200 istek; bu yüzden fiyatlar toplu istenir.
import { get, sleep } from '../http.js';
import { decodeEntities } from '../text.js';

const API = 'https://store.steampowered.com/api/appdetails';
const BATCH = 50;
const PAUSE_MS = 1500;

export const id = 'steam';

// Oyunun adı, kapağı, ekran görüntüleri, türü... Ayda bir yenilenir.
export async function fetchDetails(appid) {
  const body = await (await get(`${API}?appids=${appid}&cc=tr&l=turkish`)).json();
  await sleep(PAUSE_MS);
  const data = body?.[appid]?.success && body[appid].data;
  if (!data) return null;
  // Steam bazı adları çeviriyor: "DIRECTOR'S CUT" → "YÖNETMENİN SÜRÜMÜ".
  // Oyun diğer mağazalarda adıyla arandığı için İngilizcesi gerekir.
  const translated = /[çğıöşüÇĞİÖŞÜ]/.test(data.name);
  return {
    title: (translated && (await fetchEnglishName(appid))) || data.name,
    coverUrl: data.header_image ?? null,
    screenshots: (data.screenshots ?? []).slice(0, 4).map((shot) => shot.path_thumbnail),
    description: decodeEntities(data.short_description ?? ''),
    genres: (data.genres ?? []).map((g) => g.description),
    releaseDate: parseDate(data.release_date?.date),
    isFree: data.is_free,
  };
}

async function fetchEnglishName(appid) {
  const body = await (await get(`${API}?appids=${appid}&cc=tr&l=english&filters=basic`)).json();
  await sleep(PAUSE_MS);
  return body?.[appid]?.data?.name;
}

// games: [{ id, steam, title }] → satıştaki her oyun için bir teklif üretir.
export async function* offers(games) {
  for (let i = 0; i < games.length; i += BATCH) {
    if (i > 0) await sleep(PAUSE_MS);
    const batch = games.slice(i, i + BATCH);
    const appids = batch.map((g) => g.steam).join(',');
    const body = await (await get(`${API}?appids=${appids}&cc=tr&filters=price_overview`)).json();
    if (!body) throw new Error('Steam boş cevap döndü (istek sınırı dolmuş olabilir)');
    for (const game of batch) {
      const price = body[game.steam]?.data?.price_overview;
      if (!price) continue; // Türkiye'de satışta değil
      yield {
        gameId: game.id,
        productId: String(game.steam),
        url: `https://store.steampowered.com/app/${game.steam}/`,
        currency: price.currency,
        amountMinor: price.final,
        listMinor: price.initial,
        discountPct: price.discount_percent,
      };
    }
  }
}

const MONTHS = {
  oca: 1, şub: 2, mar: 3, nis: 4, may: 5, haz: 6, tem: 7, ağu: 8, eyl: 9, eki: 10, kas: 11, ara: 12,
  jan: 1, feb: 2, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

// "10 Ara 2020" → "2020-12-10". "Yakında" gibi metinlerde null döner.
export function parseDate(text) {
  const [, day, month, year] = /^(\d{1,2})\s+(\p{L}{3})\p{L}*[.,]*\s+(\d{4})$/u.exec(text?.trim() ?? '') ?? [];
  const m = MONTHS[month?.toLocaleLowerCase('tr')];
  return m ? `${year}-${String(m).padStart(2, '0')}-${day.padStart(2, '0')}` : null;
}
