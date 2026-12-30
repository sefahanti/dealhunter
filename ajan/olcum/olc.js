// Ajanın sınavı: 12 Aralık 2026'da indirimde görünen 20 oyun. Çalıştırma: npm run olcum (GEMINI_API_KEY gerekir)
// Aynı sorular üç kez sorulur: yalnız modele, araçları olan modele, araçları ve skill'i olan modele.
// Böylece her parçanın ne kazandırdığı görülür. Kararlar denetlenmeden kaydedilir, modelin ham başarısı ölçülür.
import { appendFile, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSkill, runAgent } from '../ajan.js';
import { formatTl, longDate } from '../lib/bicim.js';
import { factsOf, unknownNumbers } from '../lib/denetim.js';
import { assess, cleanTitle } from '../lib/hesap.js';
import { withModels } from '../lib/model.js';
import { saleCalendar } from '../lib/takvim.js';

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error('GEMINI_API_KEY tanımlı değil. https://aistudio.google.com/apikey adresinden ücretsiz anahtar al.');
  process.exit(1);
}

const QUESTIONS = fileURLToPath(new URL('./sorular.json', import.meta.url));
const RESULTS = process.env.AJAN_CIKTI || fileURLToPath(new URL('./', import.meta.url));
const { now: day, games, histories } = JSON.parse(await readFile(QUESTIONS, 'utf8'));
const answers = JSON.parse(await readFile(new URL('./cevaplar.json', import.meta.url), 'utf8'));
const now = Date.parse(day);
const total = games.length;

const TASK = `Bugün ${longDate(now)}. Türkiye'de satılan ve şu an indirimde olan ${total} oyun için karar ver.
BEKLE: fiyatın üç hafta içinde bugünkünden en az %15 daha ucuz olmasını bekliyorsun. AL: o kadar ucuzlamasını beklemiyorsun.
Seçim yapma: ${total} oyunun hepsini, kısa nedenleriyle birlikte kararlari_kaydet ile tek seferde kaydet. Görsel ve paylaşım metni istenmiyor.`;
const LIST = games
  .map(({ slug, title, best }) => `${slug} | ${cleanTitle(title)} | ${formatTl(best.try_minor)} | normal fiyatı ${formatTl(best.list_try_minor)} | %${best.discount_pct} indirimde`)
  .join('\n');

const TOOLS = ['oyunlari_getir', 'gecmisi_getir', 'kararlari_kaydet'];
const TRIALS = [
  { name: 'Yalnız model', goal: `${TASK}\n\nOyunlar (kod | ad | bugünkü fiyat | normal fiyat | indirim):\n${LIST}`, jobs: ['kararlari_kaydet'] },
  { name: 'Model + araçlar', goal: TASK, jobs: TOOLS },
  { name: 'Model + araçlar + skill', goal: TASK, jobs: TOOLS, skill: await readSkill('al-mi-bekle-mi') },
];

async function runTrial({ goal, jobs, skill }, ask) {
  const output = await mkdtemp(join(tmpdir(), 'olcum-'));
  const started = Date.now();
  const { turns } = await runAgent({ goal, skill, jobs, ask, log: console.log, settings: { AJAN_VERI: QUESTIONS, AJAN_SINAV: '1', AJAN_CIKTI: output } });
  const { items } = JSON.parse(await readFile(join(output, 'son.json'), 'utf8'));
  return { turns, seconds: Math.round((Date.now() - started) / 1000), decisions: Object.fromEntries(items.map((item) => [item.slug, item])) };
}

// Nedendeki sayılar, o gün bilinen gerçek verilerle karşılaştırılır
const calendar = saleCalendar(now);
const facts = Object.fromEntries(games.map((game) => [game.slug, factsOf(assess(game, histories[game.appid], now), calendar)]));

function grade({ decisions }) {
  const right = games.filter(({ slug }) => decisions[slug]?.verdict === answers[slug].answer).length;
  const unverified = games.filter(({ slug }) => unknownNumbers(decisions[slug]?.reason ?? '', [facts[slug]]).length).length;
  return { right, unverified };
}

try {
  const { model, trials } = await withModels(
    async (ask, name) => {
      console.log(`Model: ${name}`);
      const results = [];
      for (const trial of TRIALS) {
        console.log(`\n${trial.name}`);
        const result = await runTrial(trial, ask);
        results.push({ name: trial.name, ...grade(result), ...result });
        console.log(`      ${results.at(-1).right}/${total} doğru`);
      }
      return { model: name, trials: results };
    },
    { key, log: console.log },
  );
  const report = write(model, trials);
  await writeFile(join(RESULTS, 'sonuc.json'), `${JSON.stringify({ date: new Date().toISOString(), model, total, trials }, null, 1)}\n`);
  await writeFile(join(RESULTS, 'SONUC.md'), report);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report);
  console.log(`\n${report}`);
} catch (error) {
  console.error(`\nDURDU: ${error.message}`);
  process.exit(1);
}

function write(model, trials) {
  const buys = Object.values(answers).filter(({ answer }) => answer === 'AL').length;
  const score = (count) => `${count}/${total} (%${Math.round((100 * count) / total)})`;
  return `${[
    '# Ajanın sınavı',
    '',
    `${longDate(Date.now())} tarihinde ${model} modeliyle yapıldı. Sorular: ${longDate(now)} günü indirimde görünen ${total} oyun.`,
    'Doğru cevap, fiyatın 30 Aralık 2026\'ya kadar gerçekten en az %15 düşüp düşmediğidir. Bu dosyayı `npm run olcum` üretir.',
    '',
    '| Deneme | Doğru karar | Nedeninde veride olmayan sayı bulunan oyun | Model isteği | Süre |',
    '|---|---|---|---|---|',
    ...trials.map(({ name, right, unverified, turns, seconds }) => `| ${name} | ${score(right)} | ${unverified}/${total} | ${turns} | ${seconds} sn |`),
    `| Kıyas: hepsine AL demek | ${score(buys)} | | | |`,
    `| Kıyas: hepsine BEKLE demek | ${score(total - buys)} | | | |`,
    '',
    '## Soru soru',
    '',
    `| Oyun | O günkü indirim | Sonra | Doğrusu | ${trials.map(({ name }) => name).join(' | ')} |`,
    `|---|---|---|---|${trials.map(() => '---|').join('')}`,
    ...games.map(({ slug, title }) => {
      const { answer, cutThen, cutLater } = answers[slug];
      const cells = trials.map(({ decisions }) => {
        const verdict = decisions[slug]?.verdict ?? '-';
        return `${verdict} ${verdict === answer ? '✓' : '✗'}`;
      });
      return `| ${cleanTitle(title)} | %${cutThen} | ${cutLater > cutThen ? `%${cutLater}` : 'daha ucuzlamadı'} | ${answer} | ${cells.join(' | ')} |`;
    }),
  ].join('\n')}\n`;
}
