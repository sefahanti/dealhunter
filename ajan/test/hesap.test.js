import assert from 'node:assert/strict';
import { test } from 'node:test';
import { factsOf, sentenceCount, unknownNumbers } from '../lib/denetim.js';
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
  const game = assess({ ...GAME, best: { ...GAME.best, store: 'epic', try_minor: 30000 } }, RECORDS, NOW);
  assert.equal(game.cut, 70);
  assert.equal(game.gain, 0);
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
  assert.equal(sentenceCount('Şu an 1.343 TL. Acelen yoksa bekle.'), 2);
  assert.equal(sentenceCount("Red Dead Redemption 2 %75 ucuz."), 1);
});
