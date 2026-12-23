// Sitenin veritabanı istemeyen hesapları: bütçe sepeti, filtre adresleri, Steam profili, liste toplamı.
import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { fillBasket, quality } from '../lib/budget.js';
import { activeFilters, listOptions, listUrl, readFilters } from '../lib/filters.js';
import { formatPrice, timeLeft } from '../lib/format.js';
import { findGenre, genreNames, GENRES } from '../lib/genres.js';
import { readSlugs, summarize, toListGame } from '../lib/shopping.js';
import { slugify } from '../lib/slug.js';
import { fetchSteamGames, fetchWishlist, parseProfile, WishlistError } from '../lib/steam-wishlist.js';

afterEach(() => mock.restoreAll());

const game = (slug, price, list = price, pct = 90) => ({ slug, price: price * 100, list: list * 100, quality: quality(pct, 50000) });
const POOL = [
  game('buyuk', 450, 2000, 95), game('orta', 200, 900), game('kucuk', 60, 300), game('ucuz', 25, 100), game('kotu', 20, 100, 40),
  ...Array.from({ length: 40 }, (_, i) => game(`dolgu-${i}`, 30 + i * 7, 60 + i * 20, 70 + (i % 25))),
];
const total = (basket) => basket.reduce((sum, item) => sum + item.price, 0);

test('bütçe: sepet hiçbir ayarda bütçeyi aşmaz, aynı oyunu iki kez önermez', () => {
  for (const mode of ['dengeli', 'cok', 'buyuk']) {
    for (const budget of [0, 4900, 50000, 123456]) {
      for (const seed of [0, 1, 2]) {
        const basket = fillBasket(POOL, budget, { mode, seed });
        assert.ok(total(basket) <= budget, `${mode} ${budget} ${seed}`);
        assert.equal(new Set(basket.map((item) => item.slug)).size, basket.length);
      }
    }
  }
});

test('bütçe: "çok oyun" daha çok oyun, "büyük oyun" daha pahalı oyunlar seçer', () => {
  const pick = (mode) => fillBasket(POOL, 50000, { mode });
  const average = (basket) => total(basket.map((item) => ({ price: item.list }))) / basket.length;
  assert.ok(pick('cok').length > pick('buyuk').length);
  assert.ok(average(pick('buyuk')) > average(pick('cok')));
  assert.ok(pick('buyuk').some((item) => item.slug === 'buyuk'));
});

test('bütçe: büyük bütçede para boşa kalmaz', () => {
  for (const budget of [200000, 500000]) {
    const basket = fillBasket([...POOL, ...Array.from({ length: 60 }, (_, i) => game(`pahali-${i}`, 150 + i * 9, 400 + i * 20))], budget);
    assert.ok(basket.length <= 15);
    assert.ok(total(basket) > budget * 0.9, `${budget}: ${total(basket)}`);
  }
});

test('bütçe: tutulan oyun sepette kalır, istenmeyen gelmez, karıştırınca sepet değişir', () => {
  const basket = fillBasket(POOL, 50000, { kept: ['kotu'], skipped: ['kucuk'] });
  const slugs = basket.map((item) => item.slug);
  assert.ok(slugs.includes('kotu') && !slugs.includes('kucuk'));
  const first = fillBasket(POOL, 50000).map((item) => item.slug).join();
  assert.equal(fillBasket(POOL, 50000).map((item) => item.slug).join(), first);
  assert.ok([1, 2, 3].some((seed) => fillBasket(POOL, 50000, { seed }).map((item) => item.slug).join() !== first));
});

test('filtreler: adres okunur, bilinmeyen değer atılır, geri aynı adres yazılır', () => {
  const filters = readFilters({ tur: ['korku', 'yok'], magaza: 'epic', enfazla: '250', ucuz: '1', ozellik: 'esli', sirala: 'olmayan', sayfa: '-3' });
  assert.deepEqual([filters.tur, filters.magaza, filters.sirala, filters.sayfa], [['korku'], ['epic'], '', 1]);
  assert.equal(listUrl(filters), '/oyunlar?magaza=epic&tur=korku&ozellik=esli&enfazla=250&ucuz=1');
  assert.equal(listUrl(readFilters({})), '/oyunlar');
  const options = listOptions({ ...filters, sayfa: 3 });
  assert.deepEqual([options.genres, options.maxTry, options.cheaper, options.offset], [['Korku'], 25000, true, 64]);
});

test('filtreler: seçili etiket yalnızca kendi filtresini kaldırır', () => {
  const chips = activeFilters(readFilters({ tur: ['korku', 'fps'], turkce: '1', sayfa: '4' }));
  assert.deepEqual(chips, [
    { label: 'Korku', href: '/oyunlar?tur=fps&turkce=1' },
    { label: 'FPS', href: '/oyunlar?tur=korku&turkce=1' },
    { label: 'Türkçe destekli', href: '/oyunlar?tur=korku&tur=fps' },
  ]);
});

test('türler: adresleri benzersiz, Steam etiketleri sırasını korur', () => {
  assert.equal(new Set(GENRES.map((genre) => genre.slug)).size, GENRES.length);
  assert.equal(findGenre('acik-dunya').name, 'Açık Dünya');
  assert.equal(findGenre('olmayan'), null);
  assert.deepEqual(genreNames([29482, 4182, 3959, 1716]), ['Souls-like', 'Roguelike']);
  assert.equal(slugify("Baldur's Gate™ 3 & Şükrü Işık"), 'baldurs-gate-3-and-sukru-isik');
});

test('Steam profili: link, istek listesi linki, numara ve özel ad okunur', () => {
  const id = { steamid: '76561197960287930' };
  assert.deepEqual(parseProfile('https://steamcommunity.com/profiles/76561197960287930/'), id);
  assert.deepEqual(parseProfile('https://store.steampowered.com/wishlist/profiles/76561197960287930/#sort=order'), id);
  assert.deepEqual(parseProfile(' 76561197960287930 '), id);
  assert.deepEqual(parseProfile('steamcommunity.com/id/Oyuncu_42?l=turkish'), { name: 'Oyuncu_42' });
  assert.deepEqual(parseProfile('Oyuncu_42'), { name: 'Oyuncu_42' });
  for (const text of ['', 'https://ornek.test/', 'iki kelime', '../../etc', undefined]) assert.equal(parseProfile(text), null);
});

const reply = (body) => new Response(typeof body === 'string' ? body : JSON.stringify(body));

test('Steam istek listesi: ad numaraya çevrilir, oyunlar kişinin sırasıyla gelir', async () => {
  const replies = [
    reply('<profile><steamID64>76561197960287930</steamID64></profile>'),
    reply({ response: { items: [{ appid: 1, priority: 0 }, { appid: 2, priority: 2 }, { appid: 3, priority: 1 }] } }),
  ];
  const fetch = mock.method(globalThis, 'fetch', async () => replies.shift());
  assert.deepEqual(await fetchWishlist('steamcommunity.com/id/oyuncu'), [3, 2, 1]);
  assert.match(fetch.mock.calls[0].arguments[0], /^https:\/\/steamcommunity\.com\/id\/oyuncu\/\?xml=1$/);
  assert.match(fetch.mock.calls[1].arguments[0], /steamid=76561197960287930$/);
});

test('Steam istek listesi: gizli liste, olmayan profil ve anlaşılmayan yazı açıkça söylenir', async () => {
  mock.method(globalThis, 'fetch', async (url) => reply(url.includes('steamcommunity') ? '<response><error>yok</error></response>' : { response: {} }));
  await assert.rejects(fetchWishlist('76561197960287930'), (err) => err instanceof WishlistError && /gizli/.test(err.message));
  await assert.rejects(fetchWishlist('olmayan-ad'), (err) => err instanceof WishlistError && /bulamadım/.test(err.message));
  await assert.rejects(fetchWishlist('???'), WishlistError);
});

test('sitede olmayan oyunların Steam fiyatı alınır, ücretsiz olanlar atlanır', async () => {
  const assets = { asset_url_format: 'apps/1/${FILENAME}', header: 'k.jpg' };
  const item = { success: 1, visible: true, type: 0, assets, best_purchase_option: { final_price_in_cents: '500', original_price_in_cents: '1000', formatted_final_price: '$5.00', discount_pct: 50 } };
  mock.method(globalThis, 'fetch', async () => reply({ response: { store_items: [{ ...item, appid: 1, name: 'A' }, { ...item, appid: 2, name: 'B', is_free: true }] } }));
  assert.deepEqual(await fetchSteamGames([1, 2]), [
    { appid: 1, title: 'A', coverUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/apps/1/k.jpg', currency: 'USD', amountMinor: 500, listMinor: 1000, discountPct: 50, saleEndsAt: null },
  ]);
});

test('liste toplamı: PC fiyatı esas alınır, Steam\'e göre kazanç hesaplanır', () => {
  const offer = (store, price, on_pc = true) => ({ store, on_pc, try_minor: price, list_try_minor: price, discount_pct: 0, listing_id: 1 });
  const games = [
    { slug: 'a', title: 'A', offers: [offer('xbox', 100, false), offer('epic', 5000), offer('steam', 8000)] },
    { slug: 'b', title: 'B', offers: [offer('steam', 2000)] },
    { slug: 'c', title: 'C', offers: [] },
  ].map(toListGame);
  assert.equal(games[0].best.store, 'epic');
  const { count, total: sum, saving, stores } = summarize(games);
  assert.deepEqual([count, sum, saving], [2, 7000, 3000]);
  assert.deepEqual(stores.map((item) => [item.store, item.total]), [['epic', 5000], ['steam', 2000]]);
  assert.deepEqual(readSlugs('a,b-2,,a,KÖTÜ,../x'), ['a', 'b-2']);
});

test('fiyat ve kalan süre yazımı', () => {
  assert.equal(formatPrice(149900), '1.499 TL');
  assert.equal(formatPrice(20990), '209,90 TL');
  const now = Date.parse('2026-12-23T18:00:00Z');
  const left = (hours) => timeLeft(new Date(now + hours * 3_600_000), now);
  assert.deepEqual([left(-1), left(0.5), left(5.5), left(47), left(100)], [null, 'bir saatten az', '5 saat', '47 saat', '4 gün']);
});
