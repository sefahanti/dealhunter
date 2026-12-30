// Haftalık görev: "Al mı, bekle mi?" değerlendirmesini baştan sona hazırlar.
// Çalıştırma: npm start. Zamanlanmış hali: .github/workflows/al-mi-bekle-mi.yml
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readSkill, runAgent } from './ajan.js';
import { formatTl, longDate, STORES } from './lib/bicim.js';
import { folderOf, LATEST } from './lib/cikti.js';
import { withModels } from './lib/model.js';

const JOBS = ['oyunlari_getir', 'gecmisi_getir', 'kararlari_kaydet', 'gorsel_hazirla', 'paylasim_metni_yaz'];
const GOAL = 'dealhunter için bu haftanın "Al mı, bekle mi?" değerlendirmesini hazırla. Kararlar siteye kaydedilsin, paylaşım görseli ve metni hazır olsun.';

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error('GEMINI_API_KEY tanımlı değil. https://aistudio.google.com/apikey adresinden ücretsiz anahtar al.');
  process.exit(1);
}

const lines = [];
const log = (line) => {
  console.log(line);
  lines.push(line);
};

const started = Date.now();
log(`AL MI, BEKLE Mİ? AJANI · ${longDate(started)}`);

try {
  const skill = await readSkill('al-mi-bekle-mi');
  const result = await withModels(
    (ask, model) => {
      log(`Model: ${model} · Skill: al-mi-bekle-mi · MCP sunucusu: dealhunter-araclari`);
      return runAgent({ goal: GOAL, skill, jobs: JOBS, ask, log });
    },
    { key, log },
  );
  const seconds = Math.round((Date.now() - started) / 1000);
  log(`BİTTİ: ${JOBS.length} iş, ${seconds} saniye, ${result.turns} model isteği, ${result.fixes} düzeltme`);

  const decisions = JSON.parse(await readFile(LATEST, 'utf8'));
  const folder = folderOf(decisions.date);
  await writeFile(join(folder, 'gunluk.txt'), `${lines.join('\n')}\n`);
  await report(decisions, await readFile(join(folder, 'paylasim.txt'), 'utf8'));
} catch (error) {
  console.error(`\nDURDU: ${error.message}`);
  process.exit(1);
}

// GitHub Actions'ta sonuç, çalışmanın özet sayfasında tablo olarak görünür
async function report({ headline, items }, post) {
  const summary = process.env.GITHUB_STEP_SUMMARY;
  console.log(`\n${headline}\n${items.map((item) => `  ${item.verdict.padEnd(6)} ${item.title} (${formatTl(item.price)}): ${item.reason}`).join('\n')}`);
  if (!summary) return;
  const rows = items.map((item) => `| **${item.verdict}** | ${item.title} | ${formatTl(item.price)} | ${STORES[item.store]} | ${item.reason} |`);
  await appendFile(
    summary,
    `## ${headline}\n\n| Karar | Oyun | Fiyat | Mağaza | Neden |\n|---|---|---|---|---|\n${rows.join('\n')}\n\n### Paylaşım metni\n\n${post}\n`,
  );
}
