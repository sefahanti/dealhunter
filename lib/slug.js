// "Baldur's Gate 3" → "baldurs-gate-3", "Açık Dünya" → "acik-dunya"
export const slugify = (text) =>
  text
    .replace(/[™®©'’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
