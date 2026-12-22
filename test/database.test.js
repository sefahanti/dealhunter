// PGlite: kurulum gerektirmeden bellekte çalışan gerçek Postgres.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { findGames, knownProducts, markMissing, saveGame, saveGiveaways, saveOffer, saveRate } from '../collector/save.js';
import { storeLink } from '../lib/affiliate.js';
import { answer, sendDueAlerts, startCode } from '../lib/alerts.js';
import { databaseUrl } from '../lib/db.js';
import { formatMoney, searchWords } from '../lib/format.js';
import { biggestGap, currentGiveaways, gameOffers, gamesAtLowest, listGames, priceHistory } from '../lib/queries.js';
import { storeAt } from '../lib/stores.js';

let db;
let cyberpunk;
let hades;

const offer = (game, amountMinor, listMinor = 4499, currency = 'USD') => ({
  gameId: game.id, productId: `u${game.id}`, url: 'https://ornek.test/?a=1&b=2',
  currency, amountMinor, listMinor, discountPct: Math.round((1 - amountMinor / listMinor) * 100),
});

before(async () => {
  db = new PGlite();
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await db.exec(schema);
  await db.exec(schema); // ikinci kez çalıştırmak hata vermemeli
  const details = { coverUrl: null, screenshots: [], description: '', releaseDate: '2020-12-09' };
  cyberpunk = await saveGame(db, 'cyberpunk-2077', { ...details, title: 'Cyberpunk 2077', genres: ['RYO'] });
  hades = await saveGame(db, 'hades', { ...details, title: 'Hades', genres: ['Aksiyon'] });
  await saveRate(db, { currency: 'USD', date: '2026-12-21', rate: 51.4406 });
});
after(() => db.close());

test('oyun bilgileri ayda bir yenilenir', async () => {
  const fresh = async () => (await findGames(db, ['hades', 'yok'])).get('hades').fresh;
  assert.equal(await fresh(), true);
  await db.query("UPDATE games SET details_at = now() - interval '31 days' WHERE slug = 'hades'");
  assert.equal(await fresh(), false);
  const again = await saveGame(db, 'hades', { title: 'Hades', coverUrl: 'yeni', screenshots: ['a'], description: '', genres: ['Aksiyon'], releaseDate: null });
  assert.equal(again.id, hades.id);
  assert.equal(await fresh(), true);
});

test('fiyat geçmişine yalnızca değişiklikler yazılır', async () => {
  assert.equal(await saveOffer(db, 'steam', offer(cyberpunk, 4499)), true);
  assert.equal(await saveOffer(db, 'steam', offer(cyberpunk, 4499)), false);
  assert.equal(await saveOffer(db, 'steam', offer(cyberpunk, 1349)), true);
  const { rows } = await db.query('SELECT amount_minor FROM prices ORDER BY id');
  assert.deepEqual(rows.map((r) => r.amount_minor), [4499, 1349]);
  assert.deepEqual([...(await knownProducts(db, 'steam'))], [[cyberpunk.id, `u${cyberpunk.id}`]]);
});

const saveXbox = (onPc) => saveOffer(db, 'xbox', { ...offer(cyberpunk, 59970, 199900, 'TRY'), onPc });

test('dolar fiyatı TL ile kıyaslanır, konsol fiyatı PC kıyasına girmez', async () => {
  await saveOffer(db, 'gog', offer(cyberpunk, 61989, 206639, 'TRY'));
  await saveXbox(false);
  await saveOffer(db, 'steam', offer(hades, 206, 825));

  const offers = await gameOffers(db, cyberpunk.id);
  assert.deepEqual(offers.map((o) => [o.store, o.try_minor]), [['xbox', 59970], ['gog', 61989], ['steam', 69393]]);

  const gap = await biggestGap(db);
  assert.equal(gap.slug, 'cyberpunk-2077');
  assert.deepEqual(gap.offers.map((o) => o.store), ['gog', 'steam']);
});

test("PC'de de oynanan Xbox oyunu (Play Anywhere) PC kıyasına girer", async () => {
  await saveXbox(true);
  assert.deepEqual((await biggestGap(db)).offers.map((o) => o.store), ['xbox', 'gog', 'steam']);
  assert.equal((await listGames(db, { words: ['cyberpunk'] }))[0].store, 'xbox');
  assert.equal(storeAt((await gameOffers(db, cyberpunk.id))[0]), "Xbox'ta (PC'de de oynanır)");
  await saveXbox(false);
  assert.equal((await listGames(db, { words: ['cyberpunk'] }))[0].store, 'gog');
  assert.equal(storeAt((await gameOffers(db, cyberpunk.id))[0]), "Xbox'ta (konsol)");
});

test('eski tabloya PC bilgisi eklenince eski Xbox kayıtları konsol sayılır', async () => {
  const old = new PGlite();
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await old.exec(schema);
  await old.exec(`DROP VIEW current_prices; ALTER TABLE listings DROP COLUMN on_pc;
    INSERT INTO games (slug, title) VALUES ('a', 'A');
    INSERT INTO listings (game_id, store, store_product_id, url) VALUES (1, 'xbox', 'x', 'u'), (1, 'steam', 's', 'u')`);
  await old.exec(schema);
  const { rows } = await old.query('SELECT store, on_pc FROM listings ORDER BY store');
  assert.deepEqual(rows, [{ store: 'steam', on_pc: true }, { store: 'xbox', on_pc: false }]);
  await old.close();
});

test('liste: arama, tür, bütçe, mağaza ve sıralama', async () => {
  const slugs = async (options) => (await listGames(db, options)).map((g) => g.slug);
  assert.deepEqual(await slugs({}), ['hades', 'cyberpunk-2077']);
  assert.deepEqual(await slugs({ sort: 'ad' }), ['cyberpunk-2077', 'hades']);
  assert.deepEqual(await slugs({ words: searchWords('CYBER 2077') }), ['cyberpunk-2077']);
  assert.deepEqual(await slugs({ words: searchWords('100% indirim') }), []);
  assert.deepEqual(await slugs({ genre: 'Aksiyon' }), ['hades']);
  assert.deepEqual(await slugs({ maxTry: 20000 }), ['hades']);
  assert.deepEqual(await slugs({ store: 'xbox' }), ['cyberpunk-2077']);
  assert.equal((await listGames(db, { limit: 1 }))[0].total, 2);
  assert.equal((await listGames(db))[1].store, 'gog');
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
  assert.deepEqual((await gamesAtLowest(db)).map((g) => g.slug), ['cyberpunk-2077']);
});

test('satıştan kalkan ya da üç gündür kontrol edilemeyen fiyat gösterilmez', async () => {
  await markMissing(db, 'xbox', []);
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
