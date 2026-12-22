// npm run collect — bütün mağazalardan fiyatları toplar, zamanı gelen alarmları gönderir.
import { readFile } from 'node:fs/promises';
import { sendDueAlerts } from '../lib/alerts.js';
import { withDb } from '../lib/db.js';
import { STORES } from '../lib/stores.js';
import { sendMessage, telegramEnabled } from '../lib/telegram.js';
import { printReport } from '../scripts/report.js';
import { fetchUsdRate } from './fx.js';
import { fetchGiveaways } from './giveaways.js';
import { findGames, knownProducts, markMissing, saveGame, saveGiveaways, saveOffer, saveRate } from './save.js';
import * as epic from './stores/epic.js';
import * as gmg from './stores/gmg.js';
import * as gog from './stores/gog.js';
import * as steam from './stores/steam.js';
import * as xbox from './stores/xbox.js';

const stores = [steam, gog, epic, gmg, xbox];

// games.json listesindeki yeni oyunları ekler, bilgileri eskiyenleri Steam'den yeniler.
async function syncGames(db, list) {
  const known = await findGames(db, list.map((g) => g.slug));
  for (const { slug, steam: appid } of list) {
    if (known.get(slug)?.fresh) continue;
    let details;
    try {
      details = await steam.fetchDetails(appid);
    } catch (err) {
      console.warn(`  ! ${err.message}. Kalan oyun bilgileri bir sonraki çalıştırmada alınacak.`);
      break;
    }
    if (!details || details.isFree) {
      console.warn(`  ! ${slug}: ${details ? 'ücretsiz oyun' : "Steam'de bulunamadı"}`);
      continue;
    }
    if (!known.has(slug)) console.log(`  + ${details.title}`);
    known.set(slug, await saveGame(db, slug, details));
  }
  return list.filter((g) => known.has(g.slug)).map((g) => ({ ...g, ...known.get(g.slug) }));
}

async function collectStore(db, store, games) {
  const seen = [];
  let changed = 0;
  for await (const offer of store.offers(games, await knownProducts(db, store.id))) {
    if (await saveOffer(db, store.id, offer)) changed++;
    seen.push(offer.gameId);
  }
  // Hiç fiyat gelmediyse mağaza boşalmamış, cevabın biçimi değişmiştir.
  if (!seen.length) throw new Error('hiç fiyat gelmedi, cevabın biçimi değişmiş olabilir');
  await markMissing(db, store.id, seen);
  return `${seen.length} oyun, ${changed} yeni fiyat`;
}

// Adımlar birbirinden bağımsızdır: biri hata verirse diğerleri devam eder.
async function step(label, task) {
  try {
    console.log(`${label}: ${await task()}`);
  } catch (err) {
    console.error(`${label}: HATA, ${err.message}`);
    process.exitCode = 1;
  }
}

await withDb(async (db) => {
  const list = JSON.parse(await readFile(new URL('./games.json', import.meta.url), 'utf8'));
  console.log(`Oyun listesi: ${list.length} oyun`);
  const games = await syncGames(db, list);

  await step('Dolar kuru', async () => {
    const usd = await fetchUsdRate();
    await saveRate(db, usd);
    return `${usd.rate} TL (${usd.date})`;
  });

  for (const store of stores) {
    await step(STORES[store.id].label, () => store.skipReason?.() ?? collectStore(db, store, games));
  }

  await step('Ücretsiz oyunlar', async () => {
    const giveaways = await fetchGiveaways();
    await saveGiveaways(db, 'epic', giveaways);
    return `${giveaways.length} oyun`;
  });

  if (telegramEnabled()) {
    await step('Alarmlar', async () => `${await sendDueAlerts(db, sendMessage)} bildirim gönderildi`);
  }

  await printReport(db);
});
