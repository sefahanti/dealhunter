// Haftalık görevi baştan sona çalıştırır. Gemini'nin yerine sahte sunucu, canlı fiyatların yerine örnek veri kullanılır.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { startFakeGemini } from '../ornek/sahte-gemini.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
// Sitenin testleri bu klasörün paketlerini kurmaz; o zaman bu testler atlanır.
const skip = !existsSync(join(ROOT, 'node_modules')) && 'ajan paketleri kurulu değil';
const SECRET = 'cok-gizli-anahtar';

async function run(options, env = {}, script = 'haftalik.js') {
  const gemini = await startFakeGemini(options);
  const output = await mkdtemp(join(tmpdir(), 'ajan-'));
  const result = await new Promise((resolve) => {
    execFile(process.execPath, [script], {
      cwd: ROOT,
      env: { ...process.env, GEMINI_API_KEY: SECRET, GEMINI_ADRES: gemini.address, AJAN_SANIYE: '20', AJAN_VERI: join(ROOT, 'ornek/veri.json'), AJAN_CIKTI: output, ...env },
    }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, text: stdout + stderr }));
  });
  gemini.close();
  assert.ok(!result.text.includes(SECRET), 'anahtar ekrana yazılmamalı');
  return { ...result, requests: gemini.requests, read: (name) => readFile(join(output, name)) };
}

test('beş işi bitirir, dosyaları yazar', { skip }, async () => {
  const { code, text, requests, read } = await run();
  assert.equal(code, 0, text);
  assert.match(text, /\[5\/5\]/);
  const { items, headline } = JSON.parse(await read('son.json'));
  assert.equal(items.length, 8);
  assert.match(headline, /Kış indirimi/);
  assert.deepEqual(items.filter(({ verdict }) => verdict === 'BEKLE').map(({ slug }) => slug), ['squad', 'construction-simulator']);
  assert.ok(!items.some(({ slug }) => slug === 'black-desert' || slug === 'defilade'), 'karşılaştırılamayan oyun elenmeli');
  const image = await read('2026-12-30/paylasim.png');
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1080, 1350]);
  assert.match((await read('2026-12-30/paylasim.txt')).toString(), /dealhunter\.com\.tr\/al-mi-bekle-mi/);
  assert.match((await read('2026-12-30/gunluk.txt')).toString(), /BİTTİ: 5 iş/);

  const { body } = requests[0];
  assert.match(body.systemInstruction.parts[0].text, /^# Al mı, bekle mi\?/);
  assert.equal(body.tools[0].functionDeclarations.length, 5);
  const save = body.tools[0].functionDeclarations.find(({ name }) => name === 'kararlari_kaydet').parameters;
  assert.equal(save.type, 'OBJECT');
  assert.deepEqual(save.properties.kararlar.items.properties.karar, { type: 'STRING', enum: ['AL', 'BEKLE'] });
  // Modelin mesajı düşünce imzasıyla birlikte aynen geri gönderilir
  assert.equal(requests[1].body.contents[1].parts[0].thoughtSignature, 'imza-1');
});

test('modelin yanlışlarını geri çevirir, düzeltilmiş hali yayınlanır', { skip }, async () => {
  const { code, text, read } = await run({ slips: ['order', 'number', 'address'] });
  assert.equal(code, 0, text);
  assert.match(text, /gecmisi_getir geri çevirdi/);
  assert.match(text, /nedendeki 87, 99 veride yok/);
  assert.match(text, /Metne adres yazma/);
  assert.match(text, /3 düzeltme/);
  assert.ok(!(await read('son.json')).toString().includes('%87'));
});

test('ilk gerçek çalışmada görülen yanlışlar siteye çıkmaz', { skip }, async () => {
  const { code, text, read } = await run({ slips: ['claim', 'spelling', 'filler'] });
  assert.equal(code, 0, text);
  assert.match(text, /squad: nedendeki iddia yanlış, bugünkü fiyat en düşüğü değil, kayıtlarda 517 TL var/);
  assert.match(text, /"bekleebilirsin" yanlış yazılmış/);
  assert.match(text, /cümlesi ikiden çok oyunda aynı/);
  assert.match(text, /1 düzeltme/);
  const saved = (await read('son.json')).toString();
  assert.ok(!/bekleebil|en düşük fiyatında|getirmeyebilir/.test(saved));
});

test('oyun seçimi skill\'e uymazsa geri çevrilir', { skip }, async () => {
  const { code, text, read } = await run({ slips: ['picks'] });
  assert.equal(code, 0, text);
  assert.match(text, /BEKLE çıkan şu oyunlar listede yok: squad, construction-simulator/);
  assert.match(text, /popülerlikte \d+\. sırada\. AL oyunlarını ilk 50 oyun arasından seç/);
  assert.ok(JSON.parse(await read('son.json')).items.every(({ verdict, rank }) => verdict === 'BEKLE' || rank <= 50));
});

test('kurala uymayan karar siteye çıkmaz', { skip }, async () => {
  const { code, text } = await run({ slips: ['verdict'] });
  assert.equal(code, 0, text);
  assert.match(text, /karar kuralına göre BEKLE olmalı/);
});

test('model yoğunsa ya da hakkı dolduysa sıradaki modele geçer', { skip }, async () => {
  const { code, text } = await run({ faults: { 'gemini-3.8-flash': ['ok', 'busy'], 'gemini-3.6-flash': ['daily'] } });
  assert.equal(code, 0, text);
  assert.match(text, /gemini-3\.8-flash yoğun \(503\), sıradaki modele geçiliyor/);
  assert.match(text, /gemini-3\.6-flash günlük ücretsiz hakkı doldu/);
  assert.match(text, /Model: gemini-3\.5-flash-lite/);
});

test('dakikalık sınırda bekler, boş yanıtta yeniden sorar', { skip }, async () => {
  const { code, text } = await run({ faults: { 'gemini-3.8-flash': ['minute', 'empty', 'ok'] } });
  assert.equal(code, 0, text);
  assert.match(text, /Dakikalık istek sınırı doldu, 3 saniye bekleniyor/);
  assert.ok(!text.includes('sıradaki modele'));
});

test('hiçbir model yanıt vermezse durur, son.json yazılmaz', { skip }, async () => {
  const busy = ['busy'];
  const { code, text, requests, read } = await run({ faults: { 'gemini-3.8-flash': busy, 'gemini-3.6-flash': ['missing'], 'gemini-3.5-flash-lite': busy } });
  assert.equal(code, 1);
  assert.match(text, /DURDU: Hiçbir Gemini modeli yanıt vermedi/);
  assert.equal(requests.filter(({ model }) => model === 'gemini-3.6-flash').length, 1); // olmayan model yeniden denenmez
  await assert.rejects(read('son.json'));
});

test('siteye ulaşılamazsa modeli yormadan durur', { skip }, async () => {
  const { code, text, requests } = await run({}, { AJAN_VERI: '', SITE_URL: 'http://127.0.0.1:9' });
  assert.equal(code, 1);
  assert.match(text, /DURDU: dealhunter okunamadı/);
  assert.equal(requests.length, 1);
});

test('anahtar yanlışsa ya da yoksa ne yapılacağını söyler', { skip }, async () => {
  const wrong = await run({ faults: { 'gemini-3.8-flash': ['badKey'] } });
  assert.equal(wrong.code, 1);
  assert.match(wrong.text, /Gemini anahtarı kabul edilmedi/);
  assert.equal(wrong.requests.length, 1);
  const none = await run({}, { GEMINI_API_KEY: '' });
  assert.equal(none.code, 1);
  assert.match(none.text, /GEMINI_API_KEY tanımlı değil/);
});

test('ölçüm: üç denemeyi puanlar, doğrulanamayan sayıları sayar', { skip }, async () => {
  const { code, text, requests, read } = await run({}, { AJAN_VERI: '' }, 'olcum/olc.js');
  assert.equal(code, 0, text);
  const { trials, total } = JSON.parse(await read('sonuc.json'));
  assert.equal(total, 20);
  // Sahte model araçsızken hepsine AL der, araçları olunca kuralı uygular
  assert.deepEqual(trials.map(({ right }) => right), [11, 15, 15]);
  assert.deepEqual(trials.map(({ unverified }) => unverified > 0), [true, false, false]);
  assert.match((await read('SONUC.md')).toString(), /\| Kıyas: hepsine AL demek \| 11\/20/);
  // Modele cevaplar ve 12 Aralık'tan sonraki fiyatlar gönderilmez
  const sent = JSON.stringify(requests.map(({ body }) => body));
  assert.ok(!/cheaper|cutLater|laterOn|"answer"/.test(sent));
  assert.ok(!/1[3-9] Aralık|2[0-9] Aralık|30 Aralık/.test(sent.replaceAll('17 Aralık 2026', '')));
});
