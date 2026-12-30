// Modelin yazdığı metni denetler: içindeki her sayı araçlardan gelen veriyle eşleşmek, her iddia doğru olmak zorunda.
import { formatTl, tl } from './bicim.js';
import { ARCHIVE_START } from './gecmis.js';

const NUMBER = /\d+(?:\.\d{3})*(?:,\d+)?/g;
const toNumber = (text) => Number(text.replaceAll('.', '').replace(',', '.'));
const numbersIn = (text) => (text.match(NUMBER) ?? []).map(toNumber);

const partsOf = (date) => {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(date)).split('-');
  return [Number(year), Number(month), Number(day)];
};

// Bir oyun hakkında yazılabilecek sayılar
export function factsOf(game, calendar) {
  const { running, next } = calendar;
  const dates = [game.bestAt, game.saleEnds, running?.start, running?.end, next?.start, next?.end, ARCHIVE_START];
  return {
    title: game.title,
    money: [game.price, game.normal, game.priceAtBest, game.normal - game.price, game.price - game.priceAtBest].map((minor) => minor / 100),
    exact: [
      game.cut, game.best, game.gain, game.times, running?.daysLeft, next?.daysTo,
      ...dates.filter(Boolean).flatMap(partsOf),
      ...numbersIn(game.title),
    ],
  };
}

// Veride karşılığı olmayan sayılar. Kuruşu yuvarlamak serbest, bunun dışındaki her fark hatadır.
export function unknownNumbers(text, facts) {
  return (text.match(NUMBER) ?? []).filter((token) => {
    const value = toNumber(token);
    return !facts.some(({ money, exact }) => exact.includes(value) || money.some((amount) => amount >= 1 && Math.abs(amount - value) < 1));
  });
}

// Skill'in önerdiği kalıplar bu oyun için doğru mu? "En yüksek indirimi %65'ti" gibi, geçmişteki değeri
// sayısıyla anan cümlede sorun yoktur. Yanlışsa doğrusunu, değilse null döner.
export function falseClaim(text, game) {
  const lower = text.toLocaleLowerCase('tr-TR');
  const priceAtBest = tl(game.priceAtBest);
  const quoted = numbersIn(text).some((number) => number === game.best || number === priceAtBest);
  if (/en yüksek indirim/.test(lower) && game.cut < game.best && !quoted) return `bugünkü indirim en yükseği değil, kayıtlarda %${game.best} var`;
  if (/en düşük fiyat/.test(lower) && game.gain > 0 && !quoted) return `bugünkü fiyat en düşüğü değil, kayıtlarda ${formatTl(game.priceAtBest)} var`;
  if (/hiç indirime girme/.test(lower) && game.times > 0) return `oyun ${game.times} kez indirime girmiş`;
  return null;
}

// Ünlüyle biten fiil -ebil ekini "y" ile alır: "bekleebilirsin" değil "bekleyebilirsin"
export const misspelled = (text) => [...new Set(text.match(/\p{L}*[aeıioöuü][ae]bil\p{L}*/giu))];

export const sentencesOf = (text) => text.trim().split(/(?<=[.!?])\s+(?=\p{Lu}|\d)/u);

// Oyuna özgü bir şey söylemeyen (sayı içermeyen) bir cümle ikiden çok oyunda aynen geçiyorsa onu döner
export function filler(texts) {
  const plain = texts.flatMap(sentencesOf).filter((sentence) => !/\d/.test(sentence));
  return plain.find((sentence) => plain.filter((other) => other === sentence).length > 2);
}

// Modelin düzeltebilmesi için hatayı doğru değerlerle birlikte anlatır
export const explain = (game) =>
  `fiyat ${formatTl(game.price)}, indirimsiz fiyat ${formatTl(game.normal)}, indirim %${game.cut}, Steam'deki en yüksek indirim %${game.best}, o indirimle ${formatTl(game.priceAtBest)}, beklersen %${game.gain} ucuzlar`;
