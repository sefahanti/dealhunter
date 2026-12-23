// Mağaza cevapları ve dolar kuru 21-23 Aralık 2026'da okunan gerçek değerlerdir.
// Epic'in Hades testi örnektir.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { parseUsdRate } from '../collector/fx.js';
import { parseGiveaways } from '../collector/giveaways.js';
import { get } from '../collector/http.js';
import { sameEra, sameTitle } from '../collector/match.js';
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

const price = (offer) => [offer.currency, offer.amountMinor, offer.listMinor, offer.discountPct];

// Mağazalara verilen bilgiler: izlenen oyunlar, kimliği bilinenler, aranacaklar, aramanın son anı
const round = (games, { known = [], due = games.filter((game) => !new Map(known).has(game.id)), until = Infinity } = {}) => ({
  games, known: new Map(known), due, until,
});

const steamItem = (appid, name, fields = {}) => ({
  appid, name, success: 1, visible: true, type: 0,
  best_purchase_option: { final_price_in_cents: '1349', original_price_in_cents: '4499', formatted_final_price: '$13.49', discount_pct: 70 },
  ...fields,
});
const steamReply = (...items) => ({ response: { store_items: items } });

test('Steam: popüler oyunları alır; ek paket, ücretsiz, fiyatsız ve yetişkin oyunlarını eler', async () => {
  const fetch = mockFetch(
    steamReply(
      steamItem(1091500, 'Cyberpunk 2077'),
      steamItem(1, 'Ek paket', { type: 4 }),
      steamItem(2, 'Ücretsiz', { is_free: true }),
      steamItem(3, 'Satışta değil', { best_purchase_option: undefined }),
      steamItem(4, 'Yetişkin', { content_descriptorids: [1, 3] }),
      steamItem(990080, 'Hogwarts Legacy', { content_descriptorids: [2, 5] }),
    ),
  );
  assert.deepEqual(await steam.popularGames(1000), [1091500, 990080]);
  const input = JSON.parse(new URL(fetch.mock.calls[0].arguments[0]).searchParams.get('input_json'));
  assert.equal(input.context.country_code, 'TR');
  assert.equal(input.query.count, '1000');
});

test('Steam: liste boş gelirse hata sayılır, oyunlar silinmiş sanılmaz', async () => {
  mockFetch(steamReply());
  await assert.rejects(steam.popularGames(1000), /boş geldi/);
});

test('Steam: oyun bilgisi Türkçe, adı İngilizce kaydedilir', async () => {
  mockFetch(
    steamReply(steamItem(2215430, "Ghost of Tsushima DIRECTOR'S CUT")),
    steamReply(
      steamItem(2215430, 'Ghost of Tsushima YÖNETMENİN SÜRÜMÜ', {
        tagids: [1695, 19, 1742, 4182, 21, 1687],
        categories: { supported_player_categoryids: [2, 1, 9, 38], controller_categoryids: [28] },
        platforms: { windows: true, steam_deck_compat_category: 3 },
        supported_languages: [{ elanguage: 22, supported: true }, { elanguage: 21, supported: true, full_audio: false, subtitles: true }],
        reviews: { summary_filtered: { review_count: 67870, percent_positive: 93 } },
        basic_info: { short_description: 'Açıklama', publishers: [{ name: 'PlayStation Publishing LLC' }], developers: [{ name: 'Sucker Punch Productions' }] },
        assets: { asset_url_format: 'steam/apps/2215430/${FILENAME}?t=1', header: 'ab/header.jpg', library_capsule: 'cd/library_capsule.jpg' },
        release: { steam_release_date: 1715871600, original_release_date: 0 },
        screenshots: { all_ages_screenshots: [{ filename: 'steam/apps/2215430/ss_1.jpg?t=1' }] },
        trailers: { highlights: [{ microtrailer: [{ filename: 'a.webm', type: 'video/webm' }, { filename: 'a.mp4', type: 'video/mp4' }] }] },
      }),
    ),
  );
  const [[game]] = await Array.fromAsync(steam.fetchDetails([2215430]));
  assert.equal(game.title, "Ghost of Tsushima DIRECTOR'S CUT");
  assert.equal(game.description, 'Açıklama');
  assert.deepEqual(game.genres, ['Açık Dünya', 'Aksiyon', 'Hikâye Odaklı', 'Macera', 'Gizlilik']);
  assert.deepEqual(game.features, ['tek', 'cok', 'esli', 'kontrolcu', 'steam-deck']);
  assert.deepEqual([game.turkish, game.reviewPct, game.releaseDate], [2, 93, '2024-05-16']);
  assert.equal(game.coverUrl, 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2215430/ab/header.jpg?t=1');
  assert.equal(game.heroUrl, null);
  assert.equal(game.trailerUrl, 'https://video.fastly.steamstatic.com/store_trailers/a.mp4');
  assert.match(game.screenshots[0], /ss_1\.600x338\.jpg\?t=1$/);
});

test('Steam: fiyatları toplu alır, satışta olmayanı atlar, indirimin bitişini kaydeder', async () => {
  const sale = steamItem(1091500, 'Cyberpunk 2077');
  sale.best_purchase_option.active_discounts = [{ discount_end_date: 1799085600 }];
  mockFetch(steamReply(sale, steamItem(570, 'Dota 2', { best_purchase_option: undefined })));
  const { offers, checked } = await steam.collect(round([{ id: 1, appid: 1091500 }, { id: 2, appid: 570 }]));
  assert.equal(offers.length, 1);
  assert.deepEqual(price(offers[0]), ['USD', 1349, 4499, 70]);
  assert.equal(offers[0].saleEndsAt, '2027-01-04T18:00:00.000Z');
  assert.deepEqual(checked, [1, 2]);
});

test('metinlerdeki HTML kodları çözülür', () => {
  assert.equal(decodeEntities('Kaç &amp; Kovala &quot;1&quot; &#39;a&#x27;'), 'Kaç & Kovala "1" \'a\'');
});

const money = (amount, base) => ({
  finalMoney: { amount, currency: 'TRY' },
  baseMoney: { amount: base, currency: 'TRY' },
});

test('GOG: bütün sayfaları okur, adı tutan oyunu alır, aynı adlı eski oyunu almaz', async () => {
  const fetch = mockFetch(
    {
      pages: 2,
      products: [
        { id: '1441199941', title: 'The Witcher 3 REDkit', storeLink: 'x', price: money('0.00', '0.00') },
        { id: '1640424747', title: 'The Witcher 3: Wild Hunt — Remastered', storeLink: 'y', releaseDate: '2015.05.18', price: money('642.85', '1607.09') },
        { id: '1179418179', title: 'The Witcher 3: Wild Hunt — Songs of the Past', storeLink: 'z', price: null },
      ],
    },
    { pages: 2, products: [{ id: '5', title: 'Resident Evil 2', storeLink: 'r', releaseDate: '1999.02.26', price: money('229.45', '458.85') }] },
  );
  const { offers, checked } = await gog.collect(
    round([
      { id: 7, title: 'The Witcher 3: Wild Hunt — Remastered', year: 2015 },
      { id: 8, title: 'Resident Evil 2', year: 2019 },
    ]),
  );
  assert.deepEqual(offers.map((o) => [o.gameId, o.productId]), [[7, '1640424747']]);
  assert.deepEqual(price(offers[0]), ['TRY', 64285, 160709, 60]);
  assert.deepEqual(checked, [7, 8]);
  assert.match(fetch.mock.calls[1].arguments[0], /countryCode=TR&currencyCode=TRY.*&page=2$/);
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
  const { offers } = await gmg.collect(
    round([
      { id: 1, appid: 489830, title: 'The Elder Scrolls V: Skyrim Special Edition' },
      { id: 2, appid: 1601580, title: 'Frostpunk 2' },
      { id: 3, appid: 1145360, title: 'Hades' },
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
          MarketProperties: [{ OriginalReleaseDate: '2020-12-10T00:00:00.0000000Z' }],
          DisplaySkuAvailabilities: [
            { Availabilities: [xboxPrice('TRY', 599.7, 1999), xboxPrice('TRY', 499.7, 1999, { RemediationRequired: true })] },
            { Availabilities: [xboxPrice('USD', 0, 0), xboxPrice('TRY', 0, 0, { Actions: ['Details', 'Redeem'] })] },
          ],
        },
      ],
    },
  );
  const { offers: [offer] } = await xbox.collect(round([{ id: 1, slug: 'cyberpunk-2077', title: 'Cyberpunk 2077', year: 2020 }]));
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
  const { offers } = await xbox.collect(round([{ id: 1, slug: 'x', title: 'Stardew Valley' }], { known: [[1, 'C3D891Z6TNQM']] }));
  assert.equal(offers[0].onPc, false);
});

test('Xbox: kimliği bilinen oyun yeniden aranmaz, satışta değilse bakılmış sayılır', async () => {
  const fetch = mockFetch({ Products: [] });
  const result = await xbox.collect(round([{ id: 1, slug: 'x', title: 'Cyberpunk 2077' }], { known: [[1, 'BX3M8L83BBRW']] }));
  assert.deepEqual(result, { offers: [], checked: [1], searched: [] });
  assert.equal(fetch.mock.callCount(), 1);
  assert.match(fetch.mock.calls[0].arguments[0], /bigIds=BX3M8L83BBRW&market=TR/);
});

test('Xbox: ™ işaretiyle ve sondaki sayı atılarak da arar', async () => {
  const fetch = mockFetch({ Results: [] }, { Results: [] }, {
    Results: [{ Products: [{ ProductId: 'A', Type: 'Game', Title: 'Titanfall™ 2: Ultimate Edition' }, { ProductId: 'B', Type: 'Game', Title: 'Titanfall™ 2' }] }],
  }, { Products: [] });
  await xbox.collect(round([{ id: 1, slug: 'x', title: 'Titanfall® 2' }]));
  const urls = fetch.mock.calls.map((call) => new URL(call.arguments[0]).searchParams);
  assert.deepEqual(urls.slice(0, 3).map((params) => params.get('query')), ['Titanfall® 2', 'Titanfall 2', 'Titanfall']);
  assert.equal(urls[3].get('bigIds'), 'B');
});

test('Xbox: PC ve konsol sürümü ayrı ürünse PC sürümünü, satışta olmayan kaydın yerine satılanı alır', async () => {
  const game = (ProductId, Title) => ({ ProductId, Type: 'Game', Title });
  const product = (ProductId, amount, platform) => ({
    ProductId,
    DisplaySkuAvailabilities: amount
      ? [{ Availabilities: [xboxPrice('TRY', amount, 1000, { Conditions: { ClientConditions: { AllowedPlatforms: [{ PlatformName: platform }] } } })] }]
      : [],
  });
  mockFetch(
    { Results: [{ Products: [game('BOS', 'DOOM Eternal'), game('KONSOL', 'DOOM Eternal Standard Edition'), game('PC', 'DOOM Eternal Standard Edition (PC)')] }] },
    { Products: [product('BOS'), product('KONSOL', 400, 'Windows.Xbox'), product('PC', 500, 'Windows.Desktop')] },
  );
  const { offers } = await xbox.collect(round([{ id: 1, slug: 'x', title: 'DOOM Eternal' }]));
  assert.deepEqual(offers.map((offer) => [offer.productId, offer.amountMinor, offer.onPc]), [['PC', 50000, true]]);
});

test('Xbox ve Epic: süre dolunca aranmayan oyunlar bakılmış sayılmaz', async () => {
  process.env.EGDATA_API_KEY = 'deneme';
  const fetch = mockFetch();
  const late = round([{ id: 1, slug: 'x', title: 'Hades' }], { until: 0 });
  assert.deepEqual(await xbox.collect(late), { offers: [], checked: [], searched: [] });
  assert.deepEqual(await epic.collect(late), { offers: [], checked: [], searched: [] });
  delete process.env.EGDATA_API_KEY;
  assert.equal(fetch.mock.callCount(), 0);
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
  const { offers: [offer] } = await epic.collect(round([{ id: 1, title: 'Hades' }]));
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
  const { offers: [offer] } = await epic.collect(round([{ id: 1, title: 'Hogwarts Legacy' }]));
  delete process.env.EGDATA_API_KEY;
  assert.equal(offer.productId, 'a319');
  assert.deepEqual(price(offer), ['TRY', 20990, 209900, 90]);
  assert.equal(offer.saleEndsAt, '2999-01-07T16:00:00.000Z');
});

test('Epic: indirimin süresi dolduysa liste fiyatını alır', async () => {
  process.env.EGDATA_API_KEY = 'deneme';
  mockFetch(hogwartsLegacy('2024-01-07T16:00:00.000Z'));
  const { offers: [offer] } = await epic.collect(round([{ id: 1, title: 'Hogwarts Legacy' }]));
  delete process.env.EGDATA_API_KEY;
  assert.deepEqual(price(offer), ['TRY', 209900, 209900, 0]);
  assert.equal(offer.saleEndsAt, null);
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
  assert.ok(!sameTitle('黑神话', '仙剑奇侠传')); // Latin harfi olmayan adlar da karışmaz
});

test('Aynı adlı eski ve yeni oyun yılıyla ayrılır, uydurma tarihlere bakılmaz', () => {
  assert.ok(!sameEra(2019, 1998));
  for (const year of [2017, 1753, 2799, 9998, NaN, undefined, null]) assert.ok(sameEra(2013, year), String(year));
});

test('Ad karşılaştırması mağazaların eklediği platform ve standart sürüm yazılarını atar', () => {
  const same = {
    'DOOM Eternal': ['DOOM Eternal Standard Edition (PC)'],
    'Battlefield™ 2042': ['Battlefield™ 2042 Xbox One & Xbox Series X|S', 'Battlefield 2042 - PC'],
    'NBA 2K27': ['NBA 2K27 (XBOX Series X|S)', 'NBA 2K27 Standard Edition'],
    'EA SPORTS FC™ 27': ['EA SPORTS FC™ 27 Standard Edition XBOX One & XBOX Series X|S'],
    'Cities: Skylines II': ['Cities: Skylines II - PC Edition'],
    'Black Desert': ['Black Desert: Standard Edition'],
    Phasmophobia: ['Phasmophobia (Game Preview)', 'Phasmophobia for Windows'],
    'Tomb Raider Game of the Year': ['Tomb Raider: GOTY Edition'],
    'Dying Light 2 Stay Human: Reloaded Edition': ['Dying Light 2: Stay Human - Reloaded Edition'],
  };
  for (const [title, others] of Object.entries(same)) for (const other of others) assert.ok(sameTitle(title, other), other);
  const different = [
    ['Dying Light', 'Dying Light Essentials Edition'], ['Titanfall® 2', 'Titanfall™ 2: Ultimate Edition'],
    ['Rust', 'Rust Console Edition X|S'], ['7 Days to Die', '7 Days to Die - Console Edition (Game Preview)'],
    ['N', 'NPC'], ['Little Nightmares II', 'Little Nightmares II Enhanced Edition'], ['Building Simulator', 'PC Building Simulator'],
  ];
  for (const [a, b] of different) assert.ok(!sameTitle(a, b), `${a} / ${b}`);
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
