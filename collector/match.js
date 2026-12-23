// Mağazalar arasında oyun eşleştirme: yalnızca adı birebir tutan sonuç kabul edilir.
// Böylece demo, ek paket ya da benzer isimli başka bir oyun karışmaz.

export const searchText = (title) => title.replace(/[™®©]/g, '').replace(/’/g, "'").trim();

// "God of War Ragnarök™" → "godofwarragnarok"
export const normalize = (title) =>
  title
    .replace(/[™®©]/g, '')
    .replace(/&/g, 'and')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

export const sameTitle = (a, b) => normalize(a) === normalize(b);

// Yeniden yapımlar eski oyunla aynı adı taşıyabiliyor: Resident Evil 2 (1998) ve (2019) gibi.
export const sameEra = (yearA, yearB) => !yearA || !yearB || Math.abs(yearA - yearB) < 8;

// Listeyi, anahtarı aynı olanlar bir arada duracak şekilde böler.
export function groupBy(list, keyOf) {
  const groups = new Map();
  for (const item of list) {
    const key = keyOf(item);
    if (groups.has(key)) groups.get(key).push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export const discount = (amount, list) => (list > amount ? Math.round((1 - amount / list) * 100) : 0);
