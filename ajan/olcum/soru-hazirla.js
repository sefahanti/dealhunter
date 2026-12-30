// Ajanın sınavını hazırlar: 12 Aralık 2026'da indirimde görünen 20 oyun, rastgele seçilir.
// 10'u eskiden en az %15 daha ucuza satılmıştı, 10'u o güne kadarki en iyi fiyatındaydı. Bu ayrım cevap değildir:
// doğru cevabı, fiyatın sonradan gerçekten düşüp düşmediği belirler.
// sorular.json ajana verilir ve 12 Aralık'tan sonrasını içermez; cevaplar.json yalnızca puanlamada okunur.
// Çalıştırma: node olcum/soru-hazirla.js (aynı tohumla hep aynı sorular çıkar)
import { readFile, writeFile } from 'node:fs/promises';
import { at, GAMES, outcome, situationOf, snapshot } from './veri.js';

const NOW = at('2026-12-12');
const SEED = 240610036; // okul numarası: sorular elle seçilmesin diye önceden belirlendi

// Tohumlu rastgele sayı üretici (mulberry32)
let state = SEED;
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}

function shuffle(list) {
  const items = [...list];
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Steam numarası → sitedeki adresi, adı ve Türkiye'deki normal fiyatı (dealhunter, 30 Aralık 2026)
const store = JSON.parse(await readFile(new URL('./magaza.json', import.meta.url), 'utf8').catch(() => '{}'));

const pool = GAMES.map((item) => ({ item, past: snapshot(item, NOW) })).filter(({ past }) => past && !past.problem);
const pick = (situation) => shuffle(pool.filter(({ past }) => situationOf(past) === situation)).slice(0, 10);
const chosen = shuffle([...pick(0), ...pick(1)]);

const games = [];
const histories = {};
const answers = {};
for (const { item, past } of chosen) {
  const { slug = String(item.appid), title = item.title, normal } = store[item.appid] ?? {};
  if (!normal) console.log(`magaza.json içinde yok: ${item.appid} ${item.title}`);
  const { game, known } = snapshot(item, NOW, normal);
  games.push({ ...game, slug, title });
  histories[item.appid] = known;
  answers[slug] = { ...outcome(item, NOW), wasCheaper: situationOf(past) === 0 };
}

const save = (name, data) => writeFile(new URL(name, import.meta.url), `${JSON.stringify(data, null, 1)}\n`);
await save('./sorular.json', { now: new Date(NOW).toISOString(), games, histories });
await save('./cevaplar.json', answers);
const waits = Object.values(answers).filter(({ answer }) => answer === 'BEKLE').length;
console.log(`${pool.length} oyundan ${games.length} soru seçildi: doğru cevap ${waits} oyunda BEKLE, ${games.length - waits} oyunda AL`);
