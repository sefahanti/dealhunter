import assert from 'node:assert/strict';
import { test } from 'node:test';
import { factsOf, falseClaim, filler, misspelled, sentencesOf, unknownNumbers } from '../lib/denetim.js';
import { summarize } from '../lib/gecmis.js';
import { assess } from '../lib/hesap.js';
import { saleCalendar } from '../lib/takvim.js';

const at = (day) => Date.parse(`2026-${day}T12:00:00Z`) / 1000;
const NOW = Date.parse('2026-12-30T12:00:00Z');
// 9 Kasım'da indirimsiz, 8 Aralık'ta %40, 14 Aralık'ta indirimsiz, 17 Aralık'tan beri %33
const RECORDS = [[at('11-09'), 10000, 10000], [at('12-08'), 6000, 10000], [at('12-14'), 10000, 10000], [at('12-17'), 6700, 10000]];
const GAME = {
  slug: 'ornek', title: 'Örnek Oyun™ 2', cover_url: null, appid: 1,
  steam: { try_minor: 67000, list_try_minor: 100000, discount_pct: 33 },
  best: { store: 'steam', try_minor: 67000, list_try_minor: 100000, discount_pct: 33, sale_ends_at: null },
};

test('geçmiş özeti: en yüksek indirim, tarihi ve sayısı', () => {
  const history = summarize(RECORDS, NOW);
  assert.equal(history.best, 40);
  assert.equal(history.bestAt, at('12-08') * 1000);
  assert.equal(history.times, 2);
  assert.equal(history.current, 33);
  assert.deepEqual(history.recent, [33]);
});

test('geçmiş özeti yalnızca verilen güne kadarki kayıtlara bakar', () => {
  const history = summarize(RECORDS, Date.parse('2026-12-01T12:00:00Z'));
  assert.equal(history.best, 0);
  assert.equal(history.bestAt, null);
  assert.equal(history.times, 0);
  assert.equal(summarize(RECORDS, Date.parse('2026-11-01T12:00:00Z')), null);
  assert.equal(summarize(null, NOW), null);
});

test('bedava dağıtım indirim sayılmaz', () => {
  const history = summarize([...RECORDS.slice(0, 1), [at('11-20'), 0, 10000], ...RECORDS.slice(1)], NOW);
  assert.equal(history.best, 40);
  assert.equal(history.times, 2);
});

test('beklemenin getirisi en iyi indirimden hesaplanır', () => {
  const game = assess(GAME, RECORDS, NOW);
  assert.equal(game.title, 'Örnek Oyun 2');
  assert.equal(game.cut, 33);
  assert.equal(game.priceAtBest, 60000);
  assert.equal(game.gain, 10); // 670 TL'den 600 TL'ye
});

test('başka mağaza geçmişteki en iyi Steam fiyatından ucuzsa beklemek kazandırmaz', () => {
  const epic = { store: 'epic', try_minor: 30000, list_try_minor: 60000, discount_pct: 50, sale_ends_at: null };
  const game = assess({ ...GAME, best: epic }, RECORDS, NOW);
  assert.equal(game.gain, 0);
  // Metinde ve görselde mağazanın kendi indirimi yazar, Steam'in fiyatına göre fark (%70) değil
  assert.deepEqual([game.cut, game.normal, game.priceAtBest], [50, 60000, 60000]);
});

test('karşılaştırılamayan oyunlar elenir', () => {
  assert.match(assess(GAME, null, NOW).problem, /kaydı yok/);
  assert.match(assess(GAME, RECORDS.slice(3), NOW).problem, /yeni çıkmış/);
  assert.match(assess({ ...GAME, steam: { ...GAME.steam, discount_pct: 65 } }, RECORDS, NOW).problem, /farklı/);
});

test('indirim takvimi', () => {
  const winter = saleCalendar(NOW);
  assert.equal(winter.running.name, 'Kış indirimi');
  assert.equal(winter.running.daysLeft, 5);
  assert.deepEqual([winter.next.name, winter.next.daysTo], ['Bahar indirimi', 78]);
  const before = saleCalendar(Date.parse('2026-12-12T12:00:00Z'));
  assert.equal(before.running, null);
  assert.equal(before.next.daysTo, 5);
  assert.equal(saleCalendar(Date.parse('2027-12-01T12:00:00Z')).next, null);
});

test('metindeki sayılar veriyle karşılaştırılır', () => {
  const facts = [factsOf(assess(GAME, RECORDS, NOW), saleCalendar(NOW))];
  const wrong = (text) => unknownNumbers(text, facts);
  assert.deepEqual(wrong("Şu an 670 TL ama 8 Aralık'ta %40 indirimle 600 TL'ye inmişti."), []);
  assert.deepEqual(wrong("Bahar indirimi 18 Mart 2027'de, 78 gün var."), []);
  assert.deepEqual(wrong('Beklersen 70 TL kazanabilirsin, yani %10.'), []);
  assert.deepEqual(wrong('Örnek Oyun 2 normalde 1.000,00 TL.'), []);
  assert.deepEqual(wrong('Geçen yıl %75 indirimle 250 TL olmuştu.'), ['75', '250']);
  assert.deepEqual(wrong('Şu an 1.670 TL.'), ['1.670']);
});

test('cümle sayımı kısaltma ve ondalık noktalarında yanılmaz', () => {
  assert.equal(sentencesOf('Şu an 1.343 TL. Acelen yoksa bekle.').length, 2);
  assert.equal(sentencesOf("Red Dead Redemption 2 %75 ucuz.").length, 1);
});

test('bugünkü fiyat hakkında yanlış iddia yakalanır', () => {
  const now = assess(GAME, RECORDS, NOW); // bugün %33, kayıtlarda %40 ve 600 TL
  assert.match(falseClaim('%33 indirimle 670 TL, kayıtlarımızdaki en yüksek indirim.', now), /%40 var/);
  assert.match(falseClaim('670 TL, kayıtlarımızdaki en düşük fiyat.', now), /600 TL var/);
  assert.match(falseClaim("9 Kasım'dan beri hiç indirime girmedi.", now), /2 kez/);
  // Geçmişteki değeri anan cümleler doğrudur
  assert.equal(falseClaim("670 TL. En yüksek indirimi %40'tı, beklemek fiyatı en çok %10 düşürebilir.", now), null);
  assert.equal(falseClaim("Epic Games'te 670 TL. Steam'deki en yüksek indirimle 600 TL ederdi.", now), null);
  const best = { ...now, cut: 40, gain: 0 };
  assert.equal(falseClaim('%40 indirimle kayıtlarımızdaki en düşük fiyat, en yüksek indirim.', best), null);
});

test('yazım: ünlüyle biten fiile -ebil "y" ile eklenir', () => {
  assert.deepEqual(misspelled('Acelen yoksa bekleebilirsin.'), ['bekleebilirsin']);
  assert.deepEqual(misspelled('Bekleyebilirsin, daha ucuza bulabilirsin, fiyat düşebilir, alabilirsin.'), []);
});

test('oyuna özgü olmayan cümle ikiden çok oyunda tekrarlanamaz', () => {
  const same = 'Beklemek daha iyisini getirmeyebilir.';
  assert.equal(filler([`100 TL. ${same}`, `200 TL. ${same}`, `300 TL. ${same}`]), same);
  assert.equal(filler([`100 TL. ${same}`, `200 TL. ${same}`, '300 TL.']), undefined);
  // Sayı içeren cümle bilgi verir, tekrarı sorun değildir
  assert.equal(filler(["İndirim 7 Ocak'ta bitiyor.", "İndirim 7 Ocak'ta bitiyor.", "İndirim 7 Ocak'ta bitiyor."]), undefined);
});
