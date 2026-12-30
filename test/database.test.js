// PGlite: kurulum gerektirmeden bellekte çalışan gerçek Postgres.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import {
  knownProducts, loadGames, markMissing, pinGames, recentRate, saveGames, saveGiveaways, saveLookups, saveOffers,
  savePopularity, saveRate, settledGames, takeRequests,
} from '../collector/save.js';
import { storeLink } from '../lib/affiliate.js';
import { answer, sendDueAlerts, startCode } from '../lib/alerts.js';
import { databaseUrl } from '../lib/db.js';
import { formatMoney, searchWords } from '../lib/format.js';
import {
  budgetGames, currentGiveaways, gameOffers, gamesWithOffers, genreSummary, getGame, heroGames, listGames, priceHistory,
  similarGames, siteStats, suggestGames,
} from '../lib/queries.js';
import { requestGames } from '../lib/requests.js';
import { storeAt } from '../lib/stores.js';

let db;
let cyberpunk;
let hades;

const offer = (game, amountMinor, listMinor = 4499, currency = 'USD') => ({
  gameId: game.id, productId: `u${game.id}`, url: 'https://ornek.test/?a=1&b=2',
  currency, amountMinor, listMinor, discountPct: Math.round((1 - amountMinor / listMinor) * 100),
});

const saveOffer = (db, store, one) => saveOffers(db, store, [one]);

const details = (appid, slug, title, fields = {}) => ({
  appid, slug, title, description: '', developer: 'D', publisher: 'P', releaseDate: '2020-12-09', genres: [], features: [],
  turkish: 0, reviewPct: 90, reviewCount: 1000, coverUrl: null, posterUrl: null, heroUrl: null, trailerUrl: null, screenshots: [],
  ...fields,
});

before(async () => {
  db = new PGlite();
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await db.exec(schema);
  await db.exec(schema); // ikinci kez çalıştırmak hata vermemeli
  await saveGames(db, [
    details(1091500, 'cyberpunk-2077', 'Cyberpunk 2077', { genres: ['RYO', 'FPS'], features: ['tek'], turkish: 2 }),
    details(1145360, 'hades', 'Hades', { genres: ['Aksiyon'] }),
  ]);
  const games = await loadGames(db);
  cyberpunk = games.get(1091500);
  hades = games.get(1145360);
  await saveRate(db, { currency: 'USD', date: '2026-12-21', rate: 51.4406 });
});
after(() => db.close());

test('oyun bilgileri haftada bir yenilenir, adresi ve kaydı değişmez', async () => {
  const load = async () => (await loadGames(db)).get(1145360);
  assert.deepEqual([(await load()).fresh, (await load()).year], [true, 2020]);
  await db.query("UPDATE games SET details_at = now() - interval '8 days' WHERE slug = 'hades'");
  assert.equal((await load()).fresh, false);
  await saveGames(db, [details(1145360, 'baska-adres', 'Hades', { genres: ['Aksiyon'], screenshots: ['a', 'b'] })]);
  const again = await load();
  assert.deepEqual([again.id, again.slug, again.fresh], [hades.id, 'hades', true]);
  const { rows } = await db.query("SELECT screenshots, genres FROM games WHERE slug = 'hades'");
  assert.deepEqual(rows[0], { screenshots: ['a', 'b'], genres: ['Aksiyon'] });
});

test('popülerlik sırası her seferinde baştan yazılır', async () => {
  const ranks = async () => (await db.query('SELECT popularity FROM games ORDER BY id')).rows.map((r) => r.popularity);
  await savePopularity(db, [1145360, 99, 1091500]);
  assert.deepEqual(await ranks(), [3, 1]);
  assert.deepEqual([...(await loadGames(db)).keys()], [1145360, 1091500]);
  await savePopularity(db, [1091500]);
  assert.deepEqual(await ranks(), [1, null]);
});

test('istek listesinden gelen oyunlar bir kez alınır', async () => {
  await db.query('INSERT INTO game_requests (appid) VALUES (10), (20)');
  assert.deepEqual((await takeRequests(db, 5)).sort(), [10, 20]);
  assert.deepEqual(await takeRequests(db, 5), []);
});

test('mağazada bulunamayan oyun iki hafta yeniden aranmaz', async () => {
  await saveLookups(db, 'epic', [hades.id], 2);
  assert.deepEqual([...(await settledGames(db, 'epic', 2))], [hades.id]);
  assert.equal((await settledGames(db, 'epic', 3)).size, 0); // arama kuralı değişince yeniden aranır
  await db.query("UPDATE lookups SET searched_at = now() - interval '15 days'");
  assert.equal((await settledGames(db, 'epic', 2)).size, 0);
});

test('mağazada bulunan oyun satışta kaldıkça yeniden aranmaz', async () => {
  await db.query('BEGIN');
  await saveOffer(db, 'xbox', offer(hades, 1000));
  await saveLookups(db, 'xbox', [hades.id], 2);
  await db.query("UPDATE lookups SET searched_at = now() - interval '15 days'");
  assert.deepEqual([...(await settledGames(db, 'xbox', 2))], [hades.id]);
  await markMissing(db, 'xbox', [hades.id]);
  assert.equal((await settledGames(db, 'xbox', 2)).size, 0);
  await db.query('ROLLBACK');
});

test('fiyat geçmişine yalnızca değişiklikler yazılır', async () => {
  assert.equal(await saveOffer(db, 'steam', offer(cyberpunk, 4499)), 1);
  assert.equal(await saveOffer(db, 'steam', offer(cyberpunk, 4499)), 0);
  assert.equal(await saveOffer(db, 'steam', offer(cyberpunk, 1349)), 1);
  const { rows } = await db.query('SELECT amount_minor FROM prices ORDER BY id');
  assert.deepEqual(rows.map((r) => r.amount_minor), [4499, 1349]);
  assert.deepEqual([...(await knownProducts(db, 'steam'))], [[cyberpunk.id, `u${cyberpunk.id}`]]);

  const [current] = (await db.query('SELECT amount_minor, lowest_minor, price_count FROM listings')).rows;
  assert.deepEqual(current, { amount_minor: 1349, lowest_minor: 1349, price_count: 2 });
});

const saveXbox = (onPc) => saveOffer(db, 'xbox', { ...offer(cyberpunk, 59970, 199900, 'TRY'), onPc });

test('dolar fiyatı TL ile kıyaslanır, konsol fiyatı PC kıyasına girmez', async () => {
  await saveOffer(db, 'gog', offer(cyberpunk, 61989, 206639, 'TRY'));
  await saveXbox(false);
  await saveOffer(db, 'steam', offer(hades, 206, 825));

  const offers = await gameOffers(db, cyberpunk.id);
  assert.deepEqual(offers.map((o) => [o.store, o.try_minor]), [['xbox', 59970], ['gog', 61989], ['steam', 69393]]);

  const [card] = await listGames(db, { words: ['cyberpunk'] });
  assert.deepEqual([card.store, card.try_minor, card.steam_minor, card.store_count], ['gog', 61989, 69393, 2]);
});

test("PC'de de oynanan Xbox oyunu (Play Anywhere) PC kıyasına girer", async () => {
  await saveXbox(true);
  assert.equal((await listGames(db, { words: ['cyberpunk'] }))[0].store_count, 3);
  assert.equal((await listGames(db, { words: ['cyberpunk'] }))[0].store, 'xbox');
  assert.equal(storeAt((await gameOffers(db, cyberpunk.id))[0]), "Xbox'ta (PC'de oynanır)");
  await saveXbox(false);
  assert.equal((await listGames(db, { words: ['cyberpunk'] }))[0].store, 'gog');
  assert.equal(storeAt((await gameOffers(db, cyberpunk.id))[0]), "Xbox'ta (konsol)");
});

test('eski veritabanı güncellenir: PC bilgisi, Steam numarası, güncel fiyat', async () => {
  const old = new PGlite();
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await old.exec(schema);
  await old.exec(`DROP VIEW current_prices;
    ALTER TABLE listings DROP COLUMN on_pc, DROP COLUMN currency, DROP COLUMN amount_minor, DROP COLUMN lowest_minor, DROP COLUMN price_count;
    ALTER TABLE games DROP COLUMN appid;
    INSERT INTO games (slug, title, details_at) VALUES ('a', 'A', now());
    INSERT INTO listings (game_id, store, store_product_id, url) VALUES (1, 'xbox', 'x', 'u'), (1, 'steam', 's', 'u');
    INSERT INTO prices (listing_id, currency, amount_minor, list_minor, discount_pct, recorded_at) VALUES
      (2, 'USD', 500, 1000, 50, now() - interval '2 days'), (2, 'USD', 1000, 1000, 0, now())`);
  await old.exec(schema);
  const { rows } = await old.query('SELECT store, on_pc, amount_minor, lowest_minor, price_count FROM listings ORDER BY store');
  assert.deepEqual(rows, [
    { store: 'steam', on_pc: true, amount_minor: 1000, lowest_minor: 500, price_count: 2 },
    { store: 'xbox', on_pc: false, amount_minor: null, lowest_minor: null, price_count: 0 },
  ]);
  await pinGames(old, [{ slug: 'a', steam: 42 }]);
  assert.equal((await loadGames(old)).get(42).fresh, false); // bilgisi yeni sütunlar için baştan alınacak
  await old.close();
});

test('liste: arama, tür, bütçe, mağaza ve sıralama', async () => {
  const slugs = async (options) => (await listGames(db, options)).map((g) => g.slug);
  assert.deepEqual(await slugs({ sort: 'indirim' }), ['hades', 'cyberpunk-2077']);
  assert.deepEqual(await slugs({ sort: 'populer' }), ['cyberpunk-2077', 'hades']);
  assert.deepEqual(await slugs({ sort: 'ad' }), ['cyberpunk-2077', 'hades']);
  assert.deepEqual(await slugs({ words: searchWords('CYBER 2077') }), ['cyberpunk-2077']);
  assert.deepEqual(await slugs({ words: searchWords('100% indirim') }), []);
  assert.deepEqual(await slugs({ genres: ['Aksiyon'] }), ['hades']);
  assert.deepEqual(await slugs({ genres: ['RYO', 'FPS'] }), ['cyberpunk-2077']);
  assert.deepEqual(await slugs({ genres: ['RYO', 'Aksiyon'] }), []);
  assert.deepEqual(await slugs({ maxTry: 20000 }), ['hades']);
  assert.deepEqual(await slugs({ minTry: 20000 }), ['cyberpunk-2077']);
  assert.deepEqual(await slugs({ stores: ['xbox'] }), ['cyberpunk-2077']);
  assert.deepEqual((await slugs({ stores: ['xbox', 'steam'], sort: 'ad' })), ['cyberpunk-2077', 'hades']);
  assert.deepEqual(await slugs({ features: ['tek'] }), ['cyberpunk-2077']);
  assert.deepEqual(await slugs({ turkish: true }), ['cyberpunk-2077']);
  assert.deepEqual(await slugs({ cheaper: true }), ['cyberpunk-2077']); // GOG'da Steam'den ucuz
  assert.deepEqual(await slugs({ discount: 71 }), ['hades']);
  assert.equal((await listGames(db, { limit: 1 }))[0].total, 2);
});

test('oyun kartları: öneri, vitrin, benzerler, bütçe, türler, takip listesi', async () => {
  assert.deepEqual((await suggestGames(db, ['cyb'])).map((g) => g.slug), ['cyberpunk-2077']);
  assert.deepEqual(await suggestGames(db, []), []);

  assert.deepEqual(await heroGames(db), []); // geniş görseli olmayan oyun vitrine çıkmaz
  await db.query("UPDATE games SET hero_url = 'h', popularity = 5 WHERE slug = 'cyberpunk-2077'");
  const [hero] = await heroGames(db);
  assert.deepEqual([hero.slug, hero.offers.map((o) => o.store)], ['cyberpunk-2077', ['gog', 'steam']]);

  await db.query("UPDATE games SET genres = '{Aksiyon,FPS}' WHERE slug = 'hades'");
  assert.deepEqual((await similarGames(db, await getGame(db, 'cyberpunk-2077'))).map((g) => g.slug), ['hades']);
  assert.deepEqual((await budgetGames(db)).map((g) => g.slug).sort(), ['cyberpunk-2077', 'hades']);
  assert.deepEqual((await genreSummary(db)).map((g) => [g.name, g.count]), [['FPS', 2], ['Aksiyon', 1], ['RYO', 1]]);
  assert.equal((await siteStats(db)).games, 2);

  const list = await gamesWithOffers(db, { slugs: ['hades', 'yok', 'cyberpunk-2077'] });
  assert.deepEqual(list.map((g) => [g.slug, g.offers.length]), [['hades', 1], ['cyberpunk-2077', 3]]);
  assert.deepEqual((await gamesWithOffers(db, { appids: [1091500, 5] })).map((g) => g.slug), ['cyberpunk-2077']);

  await requestGames(db, [77, 78, 77]);
  assert.deepEqual((await takeRequests(db, 10)).sort(), [77, 78]);
});

test('fiyat geçmişi gün gün doldurulur, dolar o günün kuruyla çevrilir', async () => {
  await db.query("UPDATE prices SET recorded_at = now() - interval '3 days' WHERE amount_minor = 4499");
  await db.query("UPDATE prices SET recorded_at = now() - interval '1 day' WHERE amount_minor = 1349");
  await db.query("INSERT INTO fx_rates VALUES ('USD', (now() AT TIME ZONE 'Europe/Istanbul')::date, 60)");
  await db.query("UPDATE fx_rates SET rate_date = (now() AT TIME ZONE 'Europe/Istanbul')::date - 5, try_rate = 50 WHERE try_rate < 60");
  const steam = (await priceHistory(db, cyberpunk.id)).filter((r) => r.store === 'steam').map((r) => r.try_minor);
  assert.deepEqual(steam, [224950, 224950, 67450, 80940]);
  await db.query('DELETE FROM fx_rates WHERE try_rate = 60');
});

test('en düşük fiyat listesi, fiyatı hiç değişmemiş oyunu göstermez', async () => {
  await db.query("DELETE FROM listings WHERE store = 'gog'");
  assert.deepEqual((await listGames(db, { lowest: true })).map((g) => g.slug), ['cyberpunk-2077']);
});

test('satıştan kalkan ya da üç gündür kontrol edilemeyen fiyat gösterilmez', async () => {
  await markMissing(db, 'xbox', [cyberpunk.id]);
  assert.deepEqual((await gameOffers(db, cyberpunk.id)).map((o) => o.store), ['steam']);
  await db.query("UPDATE listings SET last_checked_at = now() - interval '4 days' WHERE store = 'steam'");
  assert.deepEqual(await gameOffers(db, cyberpunk.id), []);
  await saveOffer(db, 'steam', offer(cyberpunk, 1349));
  assert.deepEqual((await gameOffers(db, cyberpunk.id)).map((o) => o.store), ['steam']);
});

test('ücretsiz oyunlar: süresi biten gösterilmez, liste her seferinde yenilenir', async () => {
  const gift = (title, startsAt, endsAt) => ({ productId: title, title, url: 'u', imageUrl: null, startsAt, endsAt });
  await saveGiveaways(db, 'epic', [gift('Eski', '2020-01-01', '2020-01-08'), gift('Yeni', '2020-01-01', '2999-01-01')]);
  assert.deepEqual((await currentGiveaways(db)).map((g) => g.title), ['Yeni']);
  await saveGiveaways(db, 'epic', []);
  assert.deepEqual(await currentGiveaways(db), []);
});

test('kur okunamazsa son 10 günün kuru kullanılır, daha eskisi kullanılmaz', async () => {
  const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  assert.equal(await recentRate(db, 'EUR'), null);
  await saveRate(db, { currency: 'EUR', date: daysAgo(15), rate: 58 });
  assert.equal(await recentRate(db, 'EUR'), null);
  await saveRate(db, { currency: 'EUR', date: daysAgo(3), rate: 60.5 });
  assert.deepEqual(await recentRate(db, 'EUR'), { date: daysAgo(3), rate: 60.5 });
});

test('Telegram: alarm kurma, listeleme, güncelleme, silme', async () => {
  const say = (text, chat = 100) => answer(db, chat, text);
  assert.match(await say('merhaba'), /Alarm kurmak için/);
  assert.match(await say('/liste'), /Kurulu alarmın yok/);
  assert.match(await say(`/start ${startCode(cyberpunk.id, 99999900)}`), /zaten hedefinin altında: Steam'de 674,50 TL/);
  assert.match(await say(`/start ${startCode(999, 50000)}`), /artık listede yok/);
  assert.match(await say(`/start ${startCode(cyberpunk.id, 50000)}`), /Alarm kuruldu: Cyberpunk 2077 500,00 TL/);
  await say(`/start ${startCode(cyberpunk.id, 60000)}`);

  const list = await say('/liste@dealhunter_bot');
  assert.match(list, /^Cyberpunk 2077: 600,00 TL\nSilmek için \/sil_\d+$/);
  const remove = /\/sil_\d+/.exec(list)[0];
  assert.match(await say(remove, 200), /Böyle bir alarmın yok/); // başkasının alarmı silinemez
  assert.equal(await say(remove), 'Alarm silindi.');
});

test('Telegram: hedefe inen alarm bir kez gönderilir, gönderilemeyen sonraya kalır', async () => {
  await answer(db, 100, `/start ${startCode(cyberpunk.id, 60000)}`);
  await answer(db, 200, `/start ${startCode(cyberpunk.id, 40000)}`);
  const sent = [];
  const send = (result) => async (chat, text) => (sent.push([Number(chat), text]), result);

  assert.equal(await sendDueAlerts(db, send('sent')), 0);
  await saveOffer(db, 'steam', offer(cyberpunk, 999)); // 499,50 TL
  assert.equal(await sendDueAlerts(db, send('failed')), 0);
  assert.equal(await sendDueAlerts(db, send('sent')), 1);
  assert.equal(await sendDueAlerts(db, send('sent')), 0);
  assert.deepEqual(sent.map(([chat]) => chat), [100, 100]);
  assert.match(sent[1][1], /^Cyberpunk 2077 Steam'de 499,50 TL\. Hedefin 600,00 TL idi\./);
});

test('Telegram: kişi başına en fazla 20 alarm', async () => {
  await db.query("INSERT INTO games (slug, title) SELECT 'g' || n, 'G' || n FROM generate_series(1, 21) n");
  const { rows } = await db.query("SELECT id FROM games WHERE slug LIKE 'g_%' ORDER BY id");
  const replies = [];
  for (const { id } of rows) replies.push(await answer(db, 300, `/start ${startCode(id, 1000)}`));
  assert.match(replies[19], /Alarm kuruldu/);
  assert.match(replies[20], /En fazla 20 alarm/);
});

test('affiliate şablonu yoksa link aynen kalır, varsa ona göre kurulur', () => {
  const url = 'https://ornek.test/?a=1&b=2';
  assert.equal(storeLink('gog', url), url);
  process.env.AFFILIATE_GOG = 'https://ag.test/?hedef={url}';
  process.env.AFFILIATE_EPIC = '{hamUrl}&kod=ben';
  assert.equal(storeLink('gog', url), `https://ag.test/?hedef=${encodeURIComponent(url)}`);
  assert.equal(storeLink('epic', url), `${url}&kod=ben`);
  delete process.env.AFFILIATE_GOG;
  delete process.env.AFFILIATE_EPIC;
});

test('para ve arama metni', () => {
  assert.equal(formatMoney(129900), '1.299,00 TL');
  assert.equal(formatMoney(1349, 'USD'), '$13,49');
  assert.deepEqual(searchWords('  ELDEN RİNG’i Şöyle %_ '), ['elden', 'ring', 'i', 'soyle']);
  assert.deepEqual(searchWords(undefined), []);
});

test('veritabanı adresi kopyalandığı biçimde yapıştırılabilir', () => {
  const url = 'postgresql://sahip:sifre@ornek-pooler.neon.tech/neondb?sslmode=require';
  const clean = 'postgresql://sahip:sifre@ornek-pooler.neon.tech/neondb?sslmode=verify-full';
  for (const text of [url, `psql "${url}"`, `# Not\nDATABASE_URL=${url}\nPGHOST=ornek`]) {
    assert.equal(databaseUrl(text), clean);
  }
  assert.equal(databaseUrl('postgres://a:b@127.0.0.1:5433/c'), 'postgres://a:b@127.0.0.1:5433/c');
  assert.equal(databaseUrl(''), undefined);
});
