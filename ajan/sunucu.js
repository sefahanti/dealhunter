// MCP sunucusu: ajanın kullandığı beş araç. Her araç tek bir iş yapar.
// Ajan bu programı başlatır, araç listesini MCP ile sorar ve araçları adlarıyla çağırır.
// Araçlar modele yalnızca veri verir ve sonucunu denetler; hangi oyunu seçeceğine ve ne yazacağına model karar verir.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { longDate, STORES, tl } from './lib/bicim.js';
import { folderOf, LATEST } from './lib/cikti.js';
import { explain, factsOf, falseClaim, filler, misspelled, sentencesOf, unknownNumbers } from './lib/denetim.js';
import { ARCHIVE_START } from './lib/gecmis.js';
import { drawShareImage } from './lib/gorsel.js';
import { assess, cleanTitle } from './lib/hesap.js';
import { SourceError } from './lib/indir.js';
import { decide, PICKS } from './lib/kural.js';
import { saleCalendar } from './lib/takvim.js';
import { frozenSource, liveSource } from './lib/veri.js';

const ADDRESS = 'dealhunter.com.tr'; // paylaşımlarda yazan adres
const GAME_COUNT = 100; // kaç popüler oyuna bakılır
const SITE = (process.env.SITE_URL || 'https://dealhunter-gray.vercel.app').replace(/\/+$/, '');
const EXAM = Boolean(process.env.AJAN_SINAV); // ölçüm: kararlar denetlenmeden, olduğu gibi kaydedilir

const source = process.env.AJAN_VERI ? await frozenSource(process.env.AJAN_VERI) : liveSource(SITE);
const now = source.now();
const calendar = saleCalendar(now);
const folder = folderOf(now);

// Bu çalışmada toplananlar. Bir araç, kendinden öncekinin sonucuna buradan ulaşır.
let games = new Map(); // kod → dealhunter kaydı
let assessed = new Map(); // kod → geçmişle karşılaştırılmış oyun
let saved = null; // kaydedilen kararlar

const server = new McpServer({ name: 'dealhunter-araclari', version: '1.0.0' });

// Hata, modelin okuyup düzeltebileceği bir metin olarak döner. Veri kaynağına ulaşılamıyorsa
// modelin yapabileceği bir şey yoktur; "fatal" işareti ajanı durdurur.
function tool(name, description, inputSchema, run) {
  server.registerTool(name, { description, inputSchema }, async (input) => {
    try {
      return { content: [{ type: 'text', text: JSON.stringify(await run(input)) }] };
    } catch (error) {
      return { content: [{ type: 'text', text: error.message }], isError: true, _meta: { fatal: error instanceof SourceError } };
    }
  });
}

tool(
  'oyunlari_getir',
  "Türkiye'de bu hafta en popüler oyunları, PC'deki en ucuz fiyatlarını ve o fiyatı veren mağazayı dealhunter'dan getirir. indirim_yuzde, o mağazanın kendi indirimidir.",
  {},
  async () => {
    const list = await source.games(GAME_COUNT);
    games = new Map(list.map((game) => [game.slug, game]));
    assessed = new Map();
    const { running } = calendar;
    return {
      ozet: `${list.length} popüler oyun ve en ucuz fiyatları geldi`,
      bugun: longDate(now),
      suren_buyuk_indirim: running && { ad: running.name, son_gun: longDate(running.end), kalan_gun: running.daysLeft },
      oyunlar: list.map(({ slug, title, best }, i) => ({
        kod: slug,
        ad: cleanTitle(title),
        populerlik_sirasi: i + 1,
        magaza: STORES[best.store],
        fiyat_tl: tl(best.try_minor),
        indirimsiz_fiyat_tl: tl(best.list_try_minor),
        indirim_yuzde: best.discount_pct,
        ...(best.sale_ends_at && { indirim_son_gunu: longDate(best.sale_ends_at) }),
      })),
    };
  },
);

tool(
  'gecmisi_getir',
  "Listedeki oyunların kayıtlardaki en yüksek Steam indirimini ve sıradaki büyük Steam indirimini getirir. o_indirimle_steam_fiyati_tl: o indirim bugün tekrar gelse Steam'de ödenecek fiyat. beklersen_ucuzlar_yuzde: o zaman bugünkü fiyattan yüzde kaç az ödenir.",
  {},
  async () => {
    if (!games.size) throw new Error('Önce oyunlari_getir aracını çağır.');
    const list = [...games.values()];
    const histories = await source.histories(list.map((game) => game.appid));
    const skipped = [];
    for (const [i, game] of list.entries()) {
      const result = assess(game, histories.get(game.appid), now);
      if (result.problem) skipped.push({ ad: cleanTitle(game.title), sebep: result.problem });
      else assessed.set(game.slug, { ...result, rank: i + 1 });
    }
    const { next } = calendar;
    return {
      ozet: `${assessed.size} oyunun geçmiş indirimi bulundu${skipped.length ? `, ${skipped.length} oyun elendi` : ''}`,
      kayit_baslangici: longDate(ARCHIVE_START),
      siradaki_buyuk_indirim: next && { ad: next.name, ilk_gun: longDate(next.start), kalan_gun: next.daysTo },
      oyunlar: [...assessed.values()].map((game) => ({
        kod: game.slug,
        populerlik_sirasi: game.rank,
        fiyat_tl: tl(game.price),
        indirim_yuzde: game.cut,
        steam_en_yuksek_indirim_yuzde: game.best,
        steam_en_yuksek_indirim_tarihi: game.bestAt && longDate(game.bestAt),
        steam_kac_kez_indirime_girdi: game.times,
        o_indirimle_steam_fiyati_tl: tl(game.priceAtBest),
        beklersen_ucuzlar_yuzde: game.gain,
      })),
      karar_verilemeyen: skipped,
    };
  },
);

const verdictSchema = z.object({
  kod: z.string().describe('Oyunun kodu'),
  karar: z.enum(['AL', 'BEKLE']),
  neden: z.string().describe('Kararın nedeni: 1-2 kısa cümle, en çok 200 karakter'),
});

tool(
  'kararlari_kaydet',
  'AL / BEKLE kararlarını ve nedenlerini kaydeder; dealhunter bunları sitede gösterir. Verideki sayılarla uyuşmayan metni kabul etmez.',
  {
    baslik: z.string().describe('Haftanın özeti: tek cümle, en çok 110 karakter'),
    kararlar: z.array(verdictSchema).min(1).describe('Her oyun için bir karar'),
  },
  async ({ baslik, kararlar }) => {
    if (EXAM) await checkComplete(kararlar);
    else check(baslik, kararlar);
    saved = {
      date: new Date(now).toISOString(),
      headline: baslik,
      since: ARCHIVE_START,
      nextSale: calendar.next && { name: calendar.next.name, start: calendar.next.start },
      items: kararlar.map(({ kod, karar, neden }) => ({ ...(assessed.get(kod) ?? { slug: kod }), verdict: karar, reason: neden })),
    };
    const text = `${JSON.stringify(saved, null, 2)}\n`;
    await save('kararlar.json', text);
    await writeFile(LATEST, text); // sitenin okuduğu dosya
    const buys = kararlar.filter(({ karar }) => karar === 'AL').length;
    return { ozet: `${kararlar.length} karar kaydedildi: ${buys} AL, ${kararlar.length - buys} BEKLE` };
  },
);

const verdictOf = (game) => decide({ gain: game.gain, cut: game.cut, daysToSale: calendar.next?.daysTo ?? null });

// Siteye yanlış bilgi çıkmasın: oyun seçimi, karar kuralı, sayılar, iddialar ve yazım kontrol edilir.
function check(headline, verdicts) {
  if (!assessed.size) throw new Error('Önce gecmisi_getir aracını çağır.');
  const errors = [];
  if (verdicts.length < 6 || verdicts.length > 8) errors.push(`6 ile 8 arasında oyun seçmelisin, ${verdicts.length} oyun geldi.`);
  const chosen = new Set(verdicts.map(({ kod }) => kod));
  if (chosen.size < verdicts.length) errors.push('Aynı oyun iki kez yazılmış.');
  const waits = [...assessed.values()].filter((game) => verdictOf(game) === 'BEKLE').slice(0, PICKS.waits);
  const missing = waits.filter(({ slug }) => !chosen.has(slug)).map(({ slug }) => slug);
  if (missing.length) errors.push(`BEKLE çıkan şu oyunlar listede yok: ${missing.join(', ')}.`);
  if (verdicts.filter(({ karar }) => karar === 'BEKLE').length > PICKS.waits) errors.push(`En çok ${PICKS.waits} BEKLE oyunu seç.`);
  const facts = [];
  for (const { kod, karar, neden } of verdicts) {
    const game = assessed.get(kod);
    if (!game) {
      errors.push(`${kod}: geçmişi bilinmiyor, bu oyun hakkında karar verme.`);
      continue;
    }
    const own = factsOf(game, calendar);
    facts.push(own);
    const wrong = unknownNumbers(neden, [own]);
    if (wrong.length) errors.push(`${kod}: nedendeki ${wrong.join(', ')} veride yok. Doğrusu: ${explain(game)}.`);
    const claim = falseClaim(neden, game);
    if (claim) errors.push(`${kod}: nedendeki iddia yanlış, ${claim}.`);
    if (neden.length > 200 || sentencesOf(neden).length > 2) errors.push(`${kod}: neden en çok 2 cümle ve 200 karakter olmalı (${neden.length} karakter).`);
    const expected = verdictOf(game);
    if (karar !== expected) errors.push(`${kod}: karar kuralına göre ${expected} olmalı. ${explain(game)}.`);
    if (expected === 'AL' && game.rank > PICKS.top) errors.push(`${kod}: popülerlikte ${game.rank}. sırada. AL oyunlarını ilk ${PICKS.top} oyun arasından seç.`);
  }
  const same = filler(verdicts.map(({ neden }) => neden));
  if (same) errors.push(`"${same}" cümlesi ikiden çok oyunda aynı. Her oyunda ona özgü bir ayrıntı ver.`);
  errors.push(...spelling([headline, ...verdicts.map(({ neden }) => neden)].join(' ')));
  const wrong = unknownNumbers(headline, [...facts, countsOf(verdicts)]);
  if (wrong.length) errors.push(`Başlıktaki ${wrong.join(', ')} veride yok.`);
  if (headline.length > 110) errors.push(`Başlık en çok 110 karakter olmalı (${headline.length} karakter).`);
  if (errors.length) throw new Error(errors.join('\n'));
}

const spelling = (text) => misspelled(text).map((word) => `"${word}" yanlış yazılmış, araya "y" girer.`);

// Ölçümde modelin ham başarısı görülsün diye kararlar düzeltilmez, yalnızca eksik oyun kalmadığına bakılır.
async function checkComplete(verdicts) {
  const given = new Set(verdicts.map(({ kod }) => kod));
  const missing = (await source.games()).map(({ slug }) => slug).filter((slug) => !given.has(slug));
  if (missing.length) throw new Error(`Eksik oyun var: ${missing.join(', ')}`);
}

// "100 oyuna baktık, 8 oyundan 6'sı" gibi sayılar da yazılabilir
function countsOf(verdicts) {
  const buys = verdicts.filter(({ karar }) => karar === 'AL').length;
  return { money: [], exact: [games.size, verdicts.length, buys, verdicts.length - buys] };
}

tool('gorsel_hazirla', 'Kaydedilen kararlardan sosyal medya görseli (PNG) çizer.', {}, async () => {
  if (!saved) throw new Error('Önce kararlari_kaydet aracını çağır.');
  const { png, covers } = await drawShareImage({
    headline: saved.headline,
    date: longDate(now),
    games: saved.items,
    address: ADDRESS,
  });
  await save('paylasim.png', png);
  return { ozet: `Paylaşım görseli çizildi: ${saved.items.length} oyun, ${covers} kapak` };
});

tool(
  'paylasim_metni_yaz',
  'Görselle birlikte paylaşılacak metni kaydeder. Site adresini kendisi ekler.',
  { metin: z.string().describe('En çok 220 karakter, içinde adres yok') },
  async ({ metin }) => {
    if (!saved) throw new Error('Önce kararlari_kaydet aracını çağır.');
    const facts = saved.items.map((game) => factsOf(game, calendar));
    const errors = [];
    const wrong = unknownNumbers(metin, [...facts, countsOf(saved.items.map(({ verdict }) => ({ karar: verdict })))]);
    if (wrong.length) errors.push(`Metindeki ${wrong.join(', ')} veride yok.`);
    if (metin.length > 220) errors.push(`Metin en çok 220 karakter olmalı (${metin.length} karakter).`);
    errors.push(...spelling(metin));
    if (/https?:|www\.|\.com/i.test(metin)) errors.push('Metne adres yazma, araç kendisi ekliyor.');
    if (errors.length) throw new Error(errors.join('\n'));
    await save('paylasim.txt', `${metin.trim()}\n\n${ADDRESS}/al-mi-bekle-mi\n`);
    return { ozet: `Paylaşım metni yazıldı (${metin.length} karakter)` };
  },
);

async function save(name, content) {
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, name), content);
}

await server.connect(new StdioServerTransport());
