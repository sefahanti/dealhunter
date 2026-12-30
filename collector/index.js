// npm run collect — oyun listesini günceller, bütün mağazalardan fiyatları toplar, zamanı gelen alarmları gönderir.
import { readFile } from 'node:fs/promises';
import { sendDueAlerts } from '../lib/alerts.js';
import { withDb } from '../lib/db.js';
import { slugify } from '../lib/slug.js';
import { STORES } from '../lib/stores.js';
import { sendMessage, telegramEnabled } from '../lib/telegram.js';
import { printReport } from '../scripts/report.js';
import { fetchUsdRate } from './fx.js';
import { fetchGiveaways } from './giveaways.js';
import { SEARCH_VERSION } from './match.js';
import * as save from './save.js';
import * as epic from './stores/epic.js';
import * as gmg from './stores/gmg.js';
import * as gog from './stores/gog.js';
import * as steam from './stores/steam.js';
import * as xbox from './stores/xbox.js';

const stores = [steam, gog, epic, gmg, xbox];

const POPULAR = 1500; // Steam Türkiye listesinin ilk kaç oyunu izlensin
const MAX_GAMES = 3000; // Epic'in dakikada 60 istek sınırı daha fazlasına izin vermiyor
const SEARCH_MINUTES = 13; // GitHub işi 20 dakikada kesiyor, tek tek aramalar ondan önce durur
const until = Date.now() + SEARCH_MINUTES * 60_000;

// Popüler oyunları ve istek listelerinden gelenleri ekler, bilgileri eskiyenleri yeniler.
async function syncCatalog(db) {
  const pins = JSON.parse(await readFile(new URL('./games.json', import.meta.url), 'utf8'));
  await save.pinGames(db, pins);
  const known = await save.loadGames(db);
  const popular = await steam.popularGames(POPULAR);

  const candidates = new Set([...pins.map((pin) => pin.steam), ...popular, ...(await save.takeRequests(db, 200))]);
  const added = [...candidates].filter((appid) => !known.has(appid)).slice(0, Math.max(0, MAX_GAMES - known.size));
  const stale = [...known.values()].filter((game) => !game.fresh).map((game) => game.appid);

  const slugs = new Set([...known.values()].map((game) => game.slug));
  const pinned = new Map(pins.map((pin) => [pin.steam, pin.slug]));
  for await (const games of steam.fetchDetails([...added, ...stale])) {
    for (const game of games) game.slug = known.get(game.appid)?.slug ?? newSlug(game, pinned, slugs);
    await save.saveGames(db, games);
  }
  await save.savePopularity(db, popular);
  const total = (await save.loadGames(db)).size;
  return `${total} oyun, ${total - known.size} yeni, ${stale.length} oyunun bilgisi yenilendi`;
}

function newSlug(game, pinned, taken) {
  const base = pinned.get(game.appid) ?? (slugify(game.title) || `oyun-${game.appid}`);
  const slug = taken.has(base) ? `${base}-${game.appid}` : base;
  taken.add(slug);
  return slug;
}

async function collectStore(db, store, games) {
  const known = await save.knownProducts(db, store.id);
  const settled = store.searches ? await save.settledGames(db, store.id, SEARCH_VERSION) : new Set();
  const due = games.filter((game) => !settled.has(game.id));
  const { offers, checked, searched = [] } = await store.collect({ games, known, due, until });
  // Hiç fiyat gelmediyse mağaza boşalmamış, cevabın biçimi değişmiştir.
  if (!offers.length) throw new Error('hiç fiyat gelmedi, cevabın biçimi değişmiş olabilir');

  // Aynı adı taşıyan iki oyun aynı ürünü gösteremez; daha popüler olan alır.
  const products = new Set();
  const unique = offers.filter(({ productId }) => !products.has(productId) && products.add(productId));
  const changed = await save.saveOffers(db, store.id, unique);

  const found = new Set(unique.map((offer) => offer.gameId));
  const missing = checked.filter((gameId) => !found.has(gameId));
  await save.markMissing(db, store.id, missing);
  await save.saveLookups(db, store.id, searched, SEARCH_VERSION);
  const done = new Set(searched);
  const waiting = store.searches ? due.filter((game) => !done.has(game.id)).length : 0;
  return `${unique.length} oyun, ${changed} yeni fiyat${waiting ? `, ${waiting} oyun sonraki turda aranacak` : ''}`;
}

// Adımlar birbirinden bağımsızdır: biri hata verirse diğerleri devam eder.
async function step(label, task) {
  const start = Date.now();
  try {
    console.log(`${label}: ${await task()} (${Math.round((Date.now() - start) / 1000)} sn)`);
  } catch (err) {
    console.error(`${label}: HATA, ${err.message}`);
    process.exitCode = 1;
  }
}

await withDb(async (db) => {
  await step('Oyun listesi', () => syncCatalog(db));
  const games = [...(await save.loadGames(db)).values()];

  // Merkez Bankası'nın sitesi ara sıra okunamıyor. Elde yeni bir kur varsa iş başarısız sayılmaz.
  await step('Dolar kuru', async () => {
    try {
      const usd = await fetchUsdRate();
      await save.saveRate(db, usd);
      return `${usd.rate} TL (${usd.date})`;
    } catch (err) {
      const last = await save.recentRate(db, 'USD');
      if (!last) throw err;
      return `${last.rate} TL (${last.date}), yenisi okunamadı: ${err.message}`;
    }
  });

  await Promise.all(
    stores.map((store) => step(STORES[store.id].label, () => store.skipReason?.() ?? collectStore(db, store, games))),
  );

  await step('Ücretsiz oyunlar', async () => {
    const giveaways = await fetchGiveaways();
    await save.saveGiveaways(db, 'epic', giveaways);
    return `${giveaways.length} oyun`;
  });

  if (telegramEnabled()) {
    await step('Alarmlar', async () => `${await sendDueAlerts(db, sendMessage)} bildirim gönderildi`);
  }

  await printReport(db, 40);
});
