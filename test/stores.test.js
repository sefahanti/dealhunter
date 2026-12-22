// Mağaza cevapları ve dolar kuru 21-22 Aralık 2026'da okunan gerçek değerlerdir.
// Epic'in Hades testi örnektir.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { parseUsdRate } from '../collector/fx.js';
import { parseGiveaways } from '../collector/giveaways.js';
import { get } from '../collector/http.js';
import { sameTitle } from '../collector/match.js';
import * as epic from '../collector/stores/epic.js';
import * as gmg from '../collector/stores/gmg.js';
import * as gog from '../collector/stores/gog.js';
import * as steam from '../collector/stores/steam.js';
import * as xbox from '../collector/stores/xbox.js';
import { decodeEntities } from '../collector/text.js';

// Mağazalara gidecek istekleri keser, istekler arası beklemeleri atlar.
beforeEach(() => mock.method(globalThis, 'setTimeout', (run) => void queueMicrotask(run)));
afterEach(() => mock.restoreAll());

const mockFetch = (...replies) =>
  mock.method(globalThis, 'fetch', async () => {
    const reply = replies.shift();
    return reply instanceof Response ? reply : new Response(JSON.stringify(reply));
  });

const collect = async (offers) => {
  const list = [];
  for await (const offer of offers) list.push(offer);
  return list;
};

const price = (offer) => [offer.currency, offer.amountMinor, offer.listMinor, offer.discountPct];

test('Steam: fiyatları toplu alır, satışta olmayanı atlar', async () => {
  const fetch = mockFetch({
    1091500: {
      success: true,
      data: { price_overview: { currency: 'USD', initial: 4499, final: 1349, discount_percent: 70 } },
    },
    570: { success: true, data: [] },
    999: { success: false },
  });
  const offers = await collect(steam.offers([{ id: 1, steam: 1091500 }, { id: 2, steam: 570 }, { id: 3, steam: 999 }]));
  assert.equal(offers.length, 1);
  assert.deepEqual(price(offers[0]), ['USD', 1349, 4499, 70]);
  assert.equal(offers[0].url, 'https://store.steampowered.com/app/1091500/');
  assert.match(fetch.mock.calls[0].arguments[0], /appids=1091500,570,999&cc=tr/);
});

test('Steam: boş cevap hata sayılır, "satışta değil" sanılmaz', async () => {
  mockFetch(null);
  await assert.rejects(collect(steam.offers([{ id: 1, steam: 1 }])), /boş cevap/);
});

test('Steam: Türkçeye çevrilmiş oyun adının İngilizcesi alınır', async () => {
  const details = (name) => ({ 7: { success: true, data: { name, is_free: false } } });
  const fetch = mockFetch(details('Ghost of Tsushima YÖNETMENİN SÜRÜMÜ'), details("Ghost of Tsushima DIRECTOR'S CUT"));
  assert.equal((await steam.fetchDetails(7)).title, "Ghost of Tsushima DIRECTOR'S CUT");
  assert.match(fetch.mock.calls[1].arguments[0], /l=english/);

  const plain = mockFetch(details('Hades'));
  assert.equal((await steam.fetchDetails(7)).title, 'Hades');
  assert.equal(plain.mock.callCount(), 1);
});

test('Steam: tarih ve metin temizliği', () => {
  assert.equal(steam.parseDate('9 Ara 2020'), '2020-12-09');
  assert.equal(steam.parseDate('20 Eyl 2024'), '2024-09-20');
  assert.equal(steam.parseDate('24 Şub 2022'), '2022-02-24');
  assert.equal(steam.parseDate('9 Dec, 2020'), '2020-12-09');
  assert.equal(steam.parseDate('Yakında'), null);
  assert.equal(steam.parseDate(undefined), null);
  assert.equal(decodeEntities('Kaç &amp; Kovala &quot;1&quot; &#39;a&#x27;'), 'Kaç & Kovala "1" \'a\'');
});

const money = (amount, base) => ({
  finalMoney: { amount, currency: 'TRY' },
  baseMoney: { amount: base, currency: 'TRY' },
});
const WITCHER = {
  products: [
    { id: '1441199941', title: 'The Witcher 3 REDkit', storeLink: 'x', price: money('0.00', '0.00') },
    { id: '1640424747', title: 'The Witcher 3: Wild Hunt — Remastered', storeLink: 'y', price: money('642.85', '1607.09') },
    { id: '1179418179', title: 'The Witcher 3: Wild Hunt — Songs of the Past', storeLink: 'z', price: null },
  ],
};

test('GOG: ilk sıradaki ücretsiz aracı değil, adı tutan oyunu alır', async () => {
  mockFetch(WITCHER, WITCHER);
  const offers = await collect(
    gog.offers([{ id: 7, title: 'The Witcher 3: Wild Hunt — Remastered' }, { id: 8, title: 'ELDEN RING' }]),
  );
  assert.deepEqual(offers.map((o) => [o.gameId, o.productId]), [[7, '1640424747']]);
  assert.deepEqual(price(offers[0]), ['TRY', 64285, 160709, 60]);
});

const gmgProduct = (name, price, rrp, steamId, stock = 100) => `<product><product_id>${steamId}</product_id>
  <product_name>${name}</product_name><price>${price}</price><rrp_price>${rrp}</rrp_price><currency>USD</currency>
  <drm>steam</drm><stock_level>${stock}</stock_level><steamapp_id>${steamId}</steamapp_id>
  <deep_link>https://www.greenmangaming.com/games/x/?a=1&amp;b=2</deep_link>
  <description>Eski &lt;b&gt;fiyat&lt;/b&gt; <span>1</span></description></product>`;

test('Green Man Gaming: Steam numarası ve ad birlikte tutmalı, stokta olmalı', async () => {
  mockFetch(new Response(`<products>
    ${gmgProduct('The Elder Scrolls V: Skyrim Anniversary Edition', 13.7, 49.99, 489830)}
    ${gmgProduct('Frostpunk 2', 8.32, 20.99, 1601580)}
    ${gmgProduct('Hades', 1, 2, 1145360, 0)}</products>`));
  const offers = await collect(
    gmg.offers([
      { id: 1, steam: 489830, title: 'The Elder Scrolls V: Skyrim Special Edition' },
      { id: 2, steam: 1601580, title: 'Frostpunk 2' },
      { id: 3, steam: 1145360, title: 'Hades' },
    ]),
  );
  assert.equal(offers.length, 1);
  assert.deepEqual(price(offers[0]), ['USD', 832, 2099, 60]);
  assert.equal(offers[0].url, 'https://www.greenmangaming.com/games/x/?a=1&b=2');
});

const xboxPrice = (CurrencyCode, ListPrice, MSRP, extra) => ({
  Actions: ['Details', 'Purchase'],
  OrderManagementData: { Price: { CurrencyCode, ListPrice, MSRP } },
  ...extra,
});

test('Xbox: adıyla bulur, aboneye özel ve ücretsiz satırları değil herkese açık fiyatı alır', async () => {
  const fetch = mockFetch(
    {
      Results: [
        { Products: [{ ProductId: 'BX3M8L83BBRW', Type: 'Game', Title: 'Cyberpunk 2077' }] },
        { Products: [{ ProductId: '9NMJD11KCRL0', Type: 'Durable', Title: 'Cyberpunk 2077: Phantom Liberty' }] },
      ],
    },
    {
      Products: [
        {
          ProductId: 'BX3M8L83BBRW',
          Properties: { Attributes: [{ Name: 'SinglePlayer' }, { Name: 'XPA' }] },
          DisplaySkuAvailabilities: [
            { Availabilities: [xboxPrice('TRY', 599.7, 1999), xboxPrice('TRY', 499.7, 1999, { RemediationRequired: true })] },
            { Availabilities: [xboxPrice('USD', 0, 0), xboxPrice('TRY', 0, 0, { Actions: ['Details', 'Redeem'] })] },
          ],
        },
      ],
    },
  );
  const [offer] = await collect(xbox.offers([{ id: 1, slug: 'cyberpunk-2077', title: 'Cyberpunk 2077' }]));
  assert.deepEqual(price(offer), ['TRY', 59970, 199900, 70]);
  assert.equal(offer.url, 'https://www.xbox.com/tr-TR/games/store/cyberpunk-2077/BX3M8L83BBRW');
  assert.equal(offer.onPc, true);
  assert.equal(fetch.mock.callCount(), 2);
});

test('Xbox: Play Anywhere işareti yoksa oyun yalnızca konsolda sayılır', async () => {
  mockFetch({
    Products: [
      {
        ProductId: 'C3D891Z6TNQM',
        Properties: { Attributes: [{ Name: 'SinglePlayer' }] },
        DisplaySkuAvailabilities: [{ Availabilities: [xboxPrice('TRY', 39, 39)] }],
      },
    ],
  });
  const [offer] = await collect(xbox.offers([{ id: 1, slug: 'x', title: 'Stardew Valley' }], new Map([[1, 'C3D891Z6TNQM']])));
  assert.equal(offer.onPc, false);
});

test('Xbox: kimliği bilinen oyun yeniden aranmaz', async () => {
  const fetch = mockFetch({ Products: [] });
  await collect(xbox.offers([{ id: 1, slug: 'x', title: 'Cyberpunk 2077' }], new Map([[1, 'BX3M8L83BBRW']])));
  assert.equal(fetch.mock.callCount(), 1);
  assert.match(fetch.mock.calls[0].arguments[0], /bigIds=BX3M8L83BBRW&market=TR/);
});

test('Epic: anahtarı gönderir, adı tutan ana oyunun TL fiyatını alır', async () => {
  process.env.EGDATA_API_KEY = 'deneme\n'; // yapıştırırken satır sonu karışabilir
  const fetch = mockFetch({
    data: [
      { id: 'b', title: 'Hades II', productSlug: 'hades-ii', price: { currencyCode: 'TRY', precision: 2, originalPrice: 50000, discountPrice: 50000 } },
      { id: 'c', title: 'Hades', productSlug: 'eski-kayit', price: { currencyCode: 'TRY', precision: 2, originalPrice: 0, discountPrice: 0 } },
      { id: 'a', title: 'Hades', productSlug: 'hades/home', price: { currencyCode: 'TRY', precision: 2, originalPrice: 40000, discountPrice: 10000 } },
    ],
  });
  const [offer] = await collect(epic.offers([{ id: 1, title: 'Hades' }]));
  delete process.env.EGDATA_API_KEY;
  assert.deepEqual(price(offer), ['TRY', 10000, 40000, 75]);
  assert.equal(offer.url, 'https://store.epicgames.com/tr/p/hades');
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.match(url, /^https:\/\/api\.egdata\.app\/v1\/search\?title=Hades&country=TR&offerType=BASE_GAME/);
  assert.equal(options.headers['X-API-Key'], 'deneme');
});

// Hogwarts Legacy aramasında dönen iki kayıt: biten ön sipariş ve satıştaki oyun
const hogwartsLegacy = (saleEnds) => {
  const offer = { title: 'Hogwarts Legacy', productSlug: 'hogwarts-legacy' };
  const price = { currencyCode: 'TRY', precision: 2, originalPrice: 209900 };
  return {
    data: [
      {
        ...offer, id: '8d1c', effectiveDate: '2022-08-25T15:00:00.000Z', expiryDate: '2023-02-10T18:00:00.000Z',
        price: { ...price, discountPrice: 209900, appliedRules: [] },
      },
      {
        ...offer, id: 'a319', effectiveDate: '2023-02-10T18:00:00.000Z', expiryDate: null,
        price: { ...price, discountPrice: 20990, appliedRules: [{ endDate: saleEnds }] },
      },
    ],
  };
};

test('Epic: süresi dolmuş ön siparişin değil, satıştaki oyunun fiyatını alır', async () => {
  process.env.EGDATA_API_KEY = 'deneme';
  mockFetch(hogwartsLegacy('2999-01-07T16:00:00.000Z'));
  const [offer] = await collect(epic.offers([{ id: 1, title: 'Hogwarts Legacy' }]));
  delete process.env.EGDATA_API_KEY;
  assert.equal(offer.productId, 'a319');
  assert.deepEqual(price(offer), ['TRY', 20990, 209900, 90]);
});

test('Epic: indirimin süresi dolduysa liste fiyatını alır', async () => {
  process.env.EGDATA_API_KEY = 'deneme';
  mockFetch(hogwartsLegacy('2024-01-07T16:00:00.000Z'));
  const [offer] = await collect(epic.offers([{ id: 1, title: 'Hogwarts Legacy' }]));
  delete process.env.EGDATA_API_KEY;
  assert.deepEqual(price(offer), ['TRY', 209900, 209900, 0]);
});

test('Epic: sayfa adresi bilinmeyen oyunun linki aramaya gider', () => {
  assert.equal(epic.productUrl({ title: 'Hades', offerMappings: [{ pageSlug: 'hades' }] }), 'https://store.epicgames.com/tr/p/hades');
  assert.equal(epic.productUrl({ title: 'Black Myth: Wukong', productSlug: '[]' }), 'https://store.epicgames.com/tr/browse?q=Black%20Myth%3A%20Wukong');
});

test('Epic: anahtar yoksa mağaza atlanır', () => {
  assert.match(epic.skipReason(), /EGDATA_API_KEY/);
});

const promo = (startDate, endDate, discountPercentage = 0) => [
  { promotionalOffers: [{ startDate, endDate, discountSetting: { discountType: 'PERCENTAGE', discountPercentage } }] },
];
test('Epic ücretsiz oyunlar: adı açıklanmamış sürpriz oyunu ve yarı fiyatlıyı almaz', () => {
  const list = parseGiveaways({
    data: {
      Catalog: {
        searchStore: {
          elements: [
            {
              id: 'b247', title: 'Mystery Game 7 - Holiday Sale 2026', productSlug: '[]', urlSlug: 'holidaysale-mysterygame7-2026',
              offerMappings: [], catalogNs: { mappings: [] },
              promotions: { promotionalOffers: [], upcomingPromotionalOffers: promo('2026-12-22T16:00:00.000Z', '2026-12-23T16:00:00.000Z') },
            },
            {
              id: '74af', title: 'Demonic Mahjong', productSlug: 'demonic-mahjong-b2778d', urlSlug: 'holidaysale-mysterygame6-2026',
              offerMappings: [], catalogNs: { mappings: [] },
              keyImages: [{ type: 'OfferImageTall', url: 'dik' }, { type: 'OfferImageWide', url: 'yatay' }],
              promotions: { promotionalOffers: promo('2026-12-21T16:00:00.000Z', '2026-12-22T16:00:00.000Z'), upcomingPromotionalOffers: [] },
            },
            {
              id: 'yarı', title: 'Yarı fiyat', productSlug: 'yari', promotions: { promotionalOffers: promo('a', 'b', 50), upcomingPromotionalOffers: [] },
            },
            { id: 'yok', title: 'Kampanyasız', productSlug: 'kampanyasiz', promotions: null },
          ],
        },
      },
    },
  });
  assert.deepEqual(list, [
    {
      productId: '74af',
      title: 'Demonic Mahjong',
      url: 'https://store.epicgames.com/tr/p/demonic-mahjong-b2778d',
      imageUrl: 'yatay',
      startsAt: '2026-12-21T16:00:00.000Z',
      endsAt: '2026-12-22T16:00:00.000Z',
    },
  ]);
});

test('Ad karşılaştırması işaretlere ve aksanlara takılmaz, devam oyunlarını karıştırmaz', () => {
  assert.ok(sameTitle('God of War Ragnarök™', 'God of War: Ragnarok'));
  assert.ok(sameTitle('Mount & Blade: Warband', 'Mount and Blade - Warband'));
  assert.ok(!sameTitle('Hades', 'Hades II'));
});

test('TCMB: dolar satış kurunu okur', () => {
  const xml = `<Tarih_Date Tarih="21.12.2026" Date="12/21/2026"  Bulten_No="2026/240" >
    <Currency CrossOrder="1" Kod="AUD" CurrencyCode="AUD"><ForexSelling>30.1</ForexSelling></Currency>
    <Currency CrossOrder="0" Kod="USD" CurrencyCode="USD"><Unit>1</Unit>
      <ForexBuying>51.3481</ForexBuying><ForexSelling>51.4406</ForexSelling></Currency></Tarih_Date>`;
  assert.deepEqual(parseUsdRate(xml), { currency: 'USD', date: '2026-12-21', rate: 51.4406 });
  assert.throws(() => parseUsdRate('<html>bakım</html>'), /beklenen biçimde/);
});

test('HTTP: 429 gelince tekrar dener, 403 gelince vazgeçer', async () => {
  const fetch = mockFetch(new Response('', { status: 429 }), { ok: 1 }, new Response('', { status: 403 }));
  assert.equal((await get('https://ornek.test')).status, 200);
  assert.equal(fetch.mock.callCount(), 2);
  await assert.rejects(get('https://ornek.test'), /HTTP 403/);
  assert.equal(fetch.mock.callCount(), 3);
});
