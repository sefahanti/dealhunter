// Mağazalar arasında oyun eşleştirme: yalnızca adı birebir tutan sonuç kabul edilir.
// Böylece demo, ek paket ya da benzer isimli başka bir oyun karışmaz.

export const searchText = (title) => title.replace(/[™®©]/g, '').replace(/’/g, "'").trim();

// "God of War Ragnarök™" → "godofwarragnarok"
export function normalize(title) {
  return title
    .replace(/[™®©]/g, '')
    .replace(/&/g, 'and')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export const sameTitle = (a, b) => normalize(a) === normalize(b);

export const discount = (amount, list) => (list > amount ? Math.round((1 - amount / list) * 100) : 0);
