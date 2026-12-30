// Ölçümün ortak verisi: dealhunter'da popülerlik sırası 1501-3000 olan oyunların 9 Kasım - 30 Aralık 2026 arasındaki
// gerçek fiyat geçmişi. Karar kuralı ilk 1.500 oyuna bakılarak kuruldu; bu oyunlara kural kurulurken bakılmadı.
// Belli bir güne geri dönülür, yalnızca o güne kadarki kayıtlarla karar verilir; sonra fiyatın gerçekten ne olduğuna bakılır.
import { readFile } from 'node:fs/promises';
import { assess } from '../lib/hesap.js';

const { games } = JSON.parse(await readFile(new URL('./fiyat-gecmisi.json', import.meta.url), 'utf8'));

export const GAMES = games.map(([appid, title, history]) => ({ appid, title, history }));
export const END = Date.parse('2026-12-30T12:00:00Z');
export const at = (day) => Date.parse(`${day}T12:00:00Z`);
const DROP = 0.85; // fiyat sonradan en az %15 düştüyse beklemek doğruydu

const ratio = ([, price, list]) => price / list;

// Oyunun o günkü hali, sitenin verdiği biçimde. normal: Steam'in indirimsiz fiyatı, kuruş.
// Kurala yalnızca oranlar girdiği için TL fiyatı bilinmeyen oyunda 1.000 TL sayılır.
export function snapshot({ appid, title, history }, now, normal = 100_000) {
  const known = history.filter(([time, price, list]) => time * 1000 <= now && price > 0 && list > 0);
  if (!known.length) return null;
  const today = ratio(known.at(-1));
  const steam = { try_minor: Math.round(normal * today), list_try_minor: normal, discount_pct: Math.round(100 * (1 - today)) };
  const game = { slug: String(appid), title, appid, cover_url: null, steam, best: { store: 'steam', ...steam, sale_ends_at: null } };
  return { game, known, ...assess(game, known, now) };
}

// Sonradan gerçekten ne oldu? Meksika'nın liste fiyatı değişmiş olabileceği için tutarlar değil,
// fiyatın liste fiyatına oranı karşılaştırılır (ajan da yalnızca indirim yüzdelerini kullanır).
export function outcome({ history }, now) {
  const valid = history.filter(([time, price, list]) => price > 0 && list > 0 && time * 1000 <= END);
  const then = valid.findLast(([time]) => time * 1000 <= now);
  const lowest = valid.filter(([time]) => time * 1000 > now).reduce((low, record) => (ratio(record) < ratio(low) ? record : low), then);
  return {
    answer: ratio(lowest) <= ratio(then) * DROP ? 'BEKLE' : 'AL',
    cutThen: Math.round(100 * (1 - ratio(then))),
    cutLater: Math.round(100 * (1 - ratio(lowest))),
    laterOn: lowest === then ? null : new Date(lowest[0] * 1000).toISOString().slice(0, 10),
  };
}

// Oyunun o günkü durumu. Dört durum da yalnızca o gün bilinenlere göre ayrılır.
export const SITUATIONS = [
  'İndirimde, ama eskiden en az %15 daha ucuzdu',
  'İndirimde ve gördüğü en iyi fiyatta',
  'İndirimsiz, eskiden indirime girmiş',
  'İndirimsiz, hiç indirime girmemiş',
];
export const situationOf = ({ cut, gain }) => (cut > 0 ? (gain >= 15 ? 0 : 1) : gain >= 15 ? 2 : 3);
