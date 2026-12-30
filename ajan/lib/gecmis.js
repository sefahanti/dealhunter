// Oyunların geçmiş indirimleri. dealhunter 22 Aralık 2026'dan beri kayıt tuttuğu için geçmiş,
// Steam fiyatlarını 9 Kasım 2026'dan beri kaydeden açık arşivden okunur:
// https://github.com/aaoollaaooll/steam-price-history
// Arşivde Türkiye yok, Meksika var. Fiyatlar farklı ama indirim yüzdeleri aynı; yalnızca yüzdeler kullanılır.
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { fetchJson } from './indir.js';

const ARCHIVE = process.env.AJAN_ARSIV || 'https://raw.githubusercontent.com/aaoollaaooll/steam-price-history/main/data/MX';
const CACHE = fileURLToPath(new URL('../.onbellek/', import.meta.url));
const SIX_HOURS = 6 * 3_600_000; // arşiv altı saatte bir güncellenir
const DAY = 86_400_000;

export const ARCHIVE_START = '2026-11-09';

const percentOf = ([, price, list]) => Math.round(100 * (1 - price / list));

// Kayıtlar: [saniye olarak zaman, fiyat, liste fiyatı]. Yalnızca fiyat değiştiğinde yeni kayıt eklenir.
// Kısa süreli bedava dağıtımlar indirim sayılmaz; yoksa ajan "bekle, bedava olabilir" derdi.
export function summarize(records, now) {
  const past = (records ?? []).filter(([time, price, list]) => time * 1000 <= now && price > 0 && list > 0);
  if (!past.length) return null;
  const cuts = past.map((record) => ({ at: record[0] * 1000, percent: percentOf(record) }));
  const best = cuts.reduce((top, cut) => (cut.percent >= top.percent ? cut : top)); // eşitse en yenisi
  return {
    best: best.percent,
    bestAt: best.percent > 0 ? best.at : null,
    // İndirimsizken indirime geçiş sayısı
    times: cuts.filter((cut, i) => cut.percent > 0 && !(cuts[i - 1]?.percent > 0)).length,
    current: cuts.at(-1).percent,
    // Son üç günde geçerli olan indirimler: iki kaynağın saat farkı yüzünden tek değere bakılmaz
    recent: cuts.filter((cut, i) => (cuts[i + 1]?.at ?? now) >= now - 3 * DAY).map((cut) => cut.percent),
    since: cuts[0].at,
  };
}

// Arşiv, oyunları Steam numarasının 256'ya bölümünden kalana göre dosyalara ayırır.
const fileOf = (appid) => `${String(appid % 256).padStart(3, '0')}.json`;

async function readArchive(name) {
  const local = CACHE + name;
  const saved = await stat(local).catch(() => null);
  if (saved && Date.now() - saved.mtimeMs < SIX_HOURS) return JSON.parse(await readFile(local, 'utf8'));
  const data = await fetchJson(`${ARCHIVE}/${name}`, 'Fiyat arşivi');
  await mkdir(CACHE, { recursive: true });
  await writeFile(local, JSON.stringify(data));
  return data;
}

// Steam numarası → fiyat kayıtları. Aynı dosya bir kez indirilir, en çok altısı aynı anda.
export async function fetchHistories(appids) {
  const names = [...new Set(appids.map(fileOf))];
  const files = new Map();
  const worker = async () => {
    for (let name = names.pop(); name; name = names.pop()) files.set(name, await readArchive(name));
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return new Map(appids.map((appid) => [appid, files.get(fileOf(appid))?.[appid]?.h ?? null]));
}
