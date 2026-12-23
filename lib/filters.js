// Oyun listesinin filtreleri: adresteki değerler ↔ sorgu seçenekleri. Hem sayfa hem filtre paneli kullanır.
import { FEATURES } from './features.js';
import { formatCount, searchWords } from './format.js';
import { findGenre } from './genres.js';
import { STORES } from './stores.js';

export const PAGE_SIZE = 32;

export const SORTS = {
  onerilen: 'Önerilen',
  populer: 'En popüler',
  indirim: 'En yüksek indirim',
  fark: "Steam'e göre en ucuz",
  ucuz: 'En düşük fiyat',
  puan: 'En beğenilen',
  yeni: 'En yeni',
  ad: 'Ada göre',
};

export const FILTER_FEATURES = ['esli', 'cok', 'tek', 'ayni-ekran', 'kontrolcu', 'steam-deck'];

// Adresteki yazım hataları ve bilinmeyen değerler sessizce atılır.
export function readFilters(params) {
  const list = (name) => [params[name] ?? []].flat().map((value) => String(value).trim().slice(0, 80));
  const number = (name, max) => Math.min(max, Math.max(0, Number.parseInt(list(name)[0], 10) || 0));
  const known = (name, isKnown) => [...new Set(list(name))].filter(isKnown);
  return {
    q: list('q')[0] ?? '',
    magaza: known('magaza', (id) => id in STORES),
    tur: known('tur', findGenre),
    ozellik: known('ozellik', (id) => id in FEATURES),
    enaz: number('enaz', 99999),
    enfazla: number('enfazla', 99999),
    indirim: number('indirim', 100),
    turkce: number('turkce', 1),
    ucuz: number('ucuz', 1),
    dip: number('dip', 1),
    sirala: list('sirala')[0] in SORTS ? list('sirala')[0] : '',
    sayfa: Math.max(1, number('sayfa', 999)),
  };
}

export function listOptions(filters) {
  return {
    words: searchWords(filters.q),
    stores: filters.magaza,
    genres: filters.tur.map((slug) => findGenre(slug).name),
    features: filters.ozellik,
    minTry: filters.enaz * 100,
    maxTry: filters.enfazla * 100,
    discount: filters.indirim,
    turkish: Boolean(filters.turkce),
    cheaper: Boolean(filters.ucuz),
    lowest: Boolean(filters.dip),
    sort: filters.sirala,
    limit: PAGE_SIZE,
    offset: (filters.sayfa - 1) * PAGE_SIZE,
  };
}

// Boş değerler adrese yazılmaz: /oyunlar?tur=korku&enfazla=250
export function listUrl(filters) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (name === 'sayfa' && value <= 1) continue;
    for (const item of [value].flat()) if (item) params.append(name, item);
  }
  const query = params.toString();
  return query ? `/oyunlar?${query}` : '/oyunlar';
}

// Seçili filtreler, her biri kendisini kaldıran adresle
export function activeFilters(filters) {
  const base = { ...filters, sayfa: 1 };
  const chips = [];
  const single = (name, label) => filters[name] && chips.push({ label, href: listUrl({ ...base, [name]: '' }) });
  const many = (name, labelOf) =>
    filters[name].forEach((id) =>
      chips.push({ label: labelOf(id), href: listUrl({ ...base, [name]: filters[name].filter((item) => item !== id) }) }),
    );
  single('q', `“${filters.q}”`);
  many('magaza', (id) => STORES[id].label);
  many('tur', (slug) => findGenre(slug).name);
  single('enaz', `En az ${formatCount(filters.enaz)} TL`);
  single('enfazla', `En fazla ${formatCount(filters.enfazla)} TL`);
  single('indirim', `%${filters.indirim} ve üstü indirim`);
  single('ucuz', "Steam'den ucuz");
  single('dip', 'En düşük fiyatında');
  single('turkce', 'Türkçe destekli');
  many('ozellik', (id) => FEATURES[id]);
  return chips;
}
