// Modelin yazdığı metni denetler: içindeki her sayı araçlardan gelen veriyle eşleşmek zorunda.
import { tl } from './bicim.js';
import { ARCHIVE_START } from './gecmis.js';

const NUMBER = /\d+(?:\.\d{3})*(?:,\d+)?/g;
const toNumber = (text) => Number(text.replaceAll('.', '').replace(',', '.'));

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
      ...(game.title.match(NUMBER) ?? []).map(toNumber),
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

export const sentenceCount = (text) => text.trim().split(/(?<=[.!?])\s+(?=\p{Lu}|\d)/u).length;

// Modelin düzeltebilmesi için hatayı doğru değerlerle birlikte anlatır
export const explain = (game) =>
  `fiyat ${tl(game.price)} TL, normal fiyat ${tl(game.normal)} TL, indirim %${game.cut}, en yüksek indirim %${game.best}, o indirimde ${tl(game.priceAtBest)} TL, beklersen %${game.gain} ucuzlar`;
