// Takip listesi ve Steam istek listesinin ortak hesapları.
export const LIST_CHUNK = 100;

// Adresteki "hades,elden-ring" metninden oyun adresleri
export const readSlugs = (text) =>
  [...new Set(String(text ?? '').split(','))].filter((slug) => /^[a-z0-9-]{1,120}$/.test(slug)).slice(0, LIST_CHUNK);

// Tarayıcıya yalnızca listede gösterilenler gönderilir.
export function toListGame({ slug, title, cover_url, offers }) {
  const best = offers.find((offer) => offer.on_pc) ?? offers[0] ?? null;
  const steam = offers.find((offer) => offer.store === 'steam');
  return {
    slug,
    title,
    cover_url,
    steam_minor: steam?.try_minor ?? null,
    best: best && {
      store: best.store,
      on_pc: best.on_pc,
      try_minor: best.try_minor,
      list_try_minor: best.list_try_minor,
      discount_pct: best.discount_pct,
      listing_id: best.listing_id ?? null,
      url: best.listing_id ? null : best.url,
    },
  };
}

// Hepsi en ucuz mağazadan alınırsa ne tutar, hangi mağazadan ne kadar, Steam'e göre ne kazandırır
export function summarize(games) {
  const priced = games.filter((game) => game.best);
  const stores = new Map();
  let total = 0;
  let saving = 0;
  for (const { best, steam_minor } of priced) {
    total += best.try_minor;
    if (steam_minor) saving += steam_minor - best.try_minor;
    const sum = stores.get(best.store) ?? { store: best.store, count: 0, total: 0 };
    sum.count += 1;
    sum.total += best.try_minor;
    stores.set(best.store, sum);
  }
  return { count: priced.length, total, saving: Math.max(0, saving), stores: [...stores.values()].sort((a, b) => b.total - a.total) };
}
