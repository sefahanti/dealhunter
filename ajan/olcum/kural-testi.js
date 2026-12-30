// Karar kuralını geçmişe dönük sınar; yapay zekâ kullanmaz. Çalıştırma: node olcum/kural-testi.js
import { writeFile } from 'node:fs/promises';
import { longDate } from '../lib/bicim.js';
import { decide } from '../lib/kural.js';
import { saleCalendar } from '../lib/takvim.js';
import { at, GAMES, outcome, SITUATIONS, situationOf, snapshot } from './veri.js';

const METHODS = {
  'Ajanın kuralı': (game, daysToSale) => decide({ gain: game.gain, cut: game.cut, daysToSale }),
  'İndirimliyse al, değilse bekle': (game) => (game.cut > 0 ? 'AL' : 'BEKLE'),
  'Hep al': () => 'AL',
  'Hep bekle': () => 'BEKLE',
};

function testDay(day) {
  const now = at(day);
  const { daysTo } = saleCalendar(now).next;
  const score = Object.fromEntries(Object.keys(METHODS).map((name) => [name, 0]));
  const situations = SITUATIONS.map(() => ({ games: 0, cheaper: 0, rule: 0, simple: 0 }));
  let games = 0;
  for (const item of GAMES) {
    const game = snapshot(item, now);
    if (!game || game.problem) continue;
    const { answer } = outcome(item, now);
    const right = Object.fromEntries(Object.entries(METHODS).map(([name, method]) => [name, method(game, daysTo) === answer]));
    for (const name of Object.keys(METHODS)) score[name] += right[name];
    const row = situations[situationOf(game)];
    row.games += 1;
    row.cheaper += answer === 'BEKLE';
    row.rule += right['Ajanın kuralı'];
    row.simple += right['İndirimliyse al, değilse bekle'];
    games += 1;
  }
  return { day, games, score, situations };
}

const share = (count, total) => (total ? `${count}/${total} (%${Math.round((100 * count) / total)})` : '-');
const lines = [
  '# Kural testi',
  '',
  'Her gün için yalnızca o güne kadarki fiyatlarla karar verildi. Doğru cevap, fiyatın 30 Aralık 2026\'ya kadar en az %15 düşüp düşmediğidir.',
  'Bu dosyayı `node olcum/kural-testi.js` üretir.',
];
for (const day of ['2026-12-12', '2026-12-21']) {
  const { games, score, situations } = testDay(day);
  lines.push('', `## ${longDate(at(day))}: ${games} oyun`, '', '| Yöntem | Doğru karar |', '|---|---|');
  for (const [name, count] of Object.entries(score)) lines.push(`| ${name} | ${share(count, games)} |`);
  lines.push('', '| Oyunun o günkü durumu | Sonradan ucuzlayan | Ajanın kuralı doğru | "İndirimliyse al" doğru |', '|---|---|---|---|');
  situations.forEach((row, i) => lines.push(`| ${SITUATIONS[i]} | ${share(row.cheaper, row.games)} | ${share(row.rule, row.games)} | ${share(row.simple, row.games)} |`));
}
const report = `${lines.join('\n')}\n`;
await writeFile(new URL('./KURAL-TESTI.md', import.meta.url), report);
console.log(report);
