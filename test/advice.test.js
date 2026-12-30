// "Al mı, bekle mi?" ajanının okuduğu liste ve sayfadaki kararın geçerliliği
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { loadGames, saveGames, saveOffers, savePopularity, saveRate } from '../collector/save.js';
import { isStale } from '../lib/advice.js';
import { popularOffers } from '../lib/queries.js';

let db;
const game = (appid, slug) => ({
  appid, slug, title: slug, description: '', developer: null, publisher: null, releaseDate: '2020-01-01', genres: [], features: [],
  turkish: 0, reviewPct: 90, reviewCount: 1000, coverUrl: null, posterUrl: null, heroUrl: null, trailerUrl: null, screenshots: [],
});

before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  await saveGames(db, [game(1, 'ucuz-epic'), game(2, 'yalniz-steam'), game(3, 'yalniz-gog'), game(4, 'sirasiz')]);
  await saveRate(db, { currency: 'USD', date: new Date().toISOString().slice(0, 10), rate: 50 });
  const games = await loadGames(db);
  const offer = (appid, amountMinor, listMinor, currency) => ({
    gameId: games.get(appid).id, productId: `u${appid}`, url: 'https://ornek.test/', currency, amountMinor, listMinor,
    discountPct: Math.round((1 - amountMinor / listMinor) * 100),
  });
  await saveOffers(db, 'steam', [offer(1, 1000, 2000, 'USD'), offer(2, 900, 900, 'USD'), offer(4, 100, 100, 'USD')]);
  await saveOffers(db, 'epic', [offer(1, 30000, 60000, 'TRY')]);
  await saveOffers(db, 'gog', [offer(3, 10000, 10000, 'TRY')]);
  await savePopularity(db, [2, 3, 1]); // en popüler başta
});
after(() => db.close());

test('ajanın listesi: popülerlik sırası, Steam fiyatı ve en ucuz mağaza', async () => {
  const list = await popularOffers(db, 10);
  // Steam'de satılmayan ve popülerlik sırası olmayan oyunlar karşılaştırılamaz
  assert.deepEqual(list.map(({ slug }) => slug), ['yalniz-steam', 'ucuz-epic']);
  const [, epic] = list;
  assert.equal(epic.appid, 1);
  assert.deepEqual(epic.steam, { try_minor: 50000, list_try_minor: 100000, discount_pct: 50 });
  assert.deepEqual(epic.best, { store: 'epic', try_minor: 30000, list_try_minor: 60000, discount_pct: 50, sale_ends_at: null });
  assert.equal((await popularOffers(db, 1)).length, 1);
});

test('fiyat %2 oynayana kadar karar geçerli kalır', () => {
  assert.equal(isStale({ price: 10000 }, 10200), false);
  assert.equal(isStale({ price: 10000 }, 10201), true);
  assert.equal(isStale({ price: 10000 }, 9000), true);
  assert.equal(isStale({ price: 10000 }, undefined), true); // oyun artık satılmıyor
});
