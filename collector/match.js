// Mağazalar arasında oyun eşleştirme: yalnızca adı birebir tutan sonuç kabul edilir.
// Böylece demo, ek paket ya da benzer isimli başka bir oyun karışmaz.

// Arama ya da eşleştirme kuralı değişince artırılır: bütün oyunlar yeni kuralla bir kez daha aranır.
export const SEARCH_VERSION = 2;

export const searchText = (title) => title.replace(/[™®©]/g, '').replace(/’/g, "'").trim();

// Mağazaların ada eklediği ama oyunu değiştirmeyen ekler: "(PC)", "Standard Edition", "Xbox One & Xbox Series X|S"
const XBOX = String.raw`xbox(?: one| series x ?[|/] ?s)?`;
const PLATFORM = String.raw`(?:pc|windows(?: 1[01])?|${XBOX})`;
const PLATFORMS = String.raw`${PLATFORM}(?:(?: ?[&,+/] ?| and )${PLATFORM})*(?: edition| version)?`;
const EXTRAS = [
  String.raw`\s*[([](?:for )?${PLATFORMS}[)\]]`,
  String.raw`\s*(?:[-–:]|\bfor)\s+${PLATFORMS}`,
  String.raw`\s+(?:pc|windows(?: 1[01])?) edition`,
  String.raw`\s+${XBOX}(?:(?: ?[&,+/] ?| and )${XBOX})*`,
  String.raw`\s*\((?:game preview|early access)\)`,
  String.raw`[\s:–-]+(?:standard|steam) edition`,
  String.raw`\s+edition`,
].map((pattern) => new RegExp(`${pattern}$`, 'i'));

function withoutExtras(title) {
  let name = title.replace(/[™®©]/g, '').trim();
  for (let before; before !== name; ) {
    before = name;
    for (const extra of EXTRAS) name = name.replace(extra, '') || name;
  }
  return name;
}

// "God of War Ragnarök™" → "godofwarragnarok"
export const normalize = (title) =>
  withoutExtras(title)
    .replace(/\bgoty\b/gi, 'game of the year')
    .replace(/&/g, 'and')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

export const sameTitle = (a, b) => normalize(a) === normalize(b);

// Yeniden yapımlar eski oyunla aynı adı taşıyabiliyor: Resident Evil 2 (1998) ve (2019) gibi.
// Tarihi girilmemiş ürünlerde 1753, 2799 ya da 9998 yazıyor, onlara bakılmaz.
export const sameEra = (yearA, yearB) => !isReal(yearA) || !isReal(yearB) || Math.abs(yearA - yearB) < 8;
const isReal = (year) => year > 1970 && year < 2100;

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
