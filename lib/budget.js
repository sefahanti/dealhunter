// Bütçeye sığan oyun sepetini seçer. Tarayıcıda çalışır, kaydırıcı oynadıkça yeniden hesaplanır.

export const MODES = {
  dengeli: 'Dengeli',
  cok: 'Çok oyun',
  buyuk: 'Büyük oyun',
};

const MAX_ITEMS = { dengeli: 15, cok: 40, buyuk: 15 };
const MAX_STEPS = 1000;

// Beğenilme (0-1). Az yorumlu oyunun yüzdesine daha az güvenilir.
export const quality = (pct, count) => ((pct ?? 0) / 100) ** 3 * ((count ?? 0) / ((count ?? 0) + 2000));

// Aynı sayıdan hep aynı sırayı üretir: "Başka sepet öner" düğmesi sayıyı değiştirir.
function random(seed) {
  let state = seed + 0x6d2b79f5;
  return () => {
    state = Math.imul(state ^ (state >>> 15), state | 1);
    state ^= state + Math.imul(state ^ (state >>> 7), state | 61);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
}

// games: [{ slug, price, list, quality }] (kuruş). kept: sepette kalması istenenler, skipped: istenmeyenler
export function fillBasket(games, budget, { mode = 'dengeli', seed = 0, kept = [], skipped = [] } = {}) {
  const basket = games.filter((game) => kept.includes(game.slug));
  let left = budget - basket.reduce((sum, game) => sum + game.price, 0);
  const next = random(seed);
  const pool = games
    .map((game) => ({ game, value: worth(game, mode) * (seed ? 0.6 + 0.8 * next() : 1) }))
    .filter(({ game }) => game.price <= left && !kept.includes(game.slug) && !skipped.includes(game.slug));

  if (mode === 'cok') {
    for (const { game } of pool.sort(byDensity)) {
      if (basket.length >= MAX_ITEMS.cok) break;
      if (game.price > left) continue;
      basket.push(game);
      left -= game.price;
    }
    return basket;
  }
  return [...basket, ...knapsack(pool, left, MAX_ITEMS[mode] - basket.length)];
}

const byDensity = (a, b) => b.value / b.game.price - a.value / a.game.price;
const byValue = (a, b) => b.value - a.value;

// Çok oyun: ucuz ve beğenilen. Büyük oyun: liste fiyatı yüksek olan. Dengeli: ikisinin arası
const WEIGHT = { cok: 0.15, dengeli: 0.6, buyuk: 1.25 };
const worth = (game, mode) => game.quality * game.list ** WEIGHT[mode];

// Toplam değeri en yüksek seçim: en fazla `most` oyun, toplam fiyat bütçeyi aşmaz (0/1 sırt çantası).
// Büyük bütçede fiyatlar kaba birimle yukarı yuvarlanır, hesap her boyda hızlı kalır.
function knapsack(pool, budget, most) {
  const unit = Math.max(100, Math.ceil(budget / MAX_STEPS));
  const size = Math.floor(budget / unit);
  if (size < 1 || most < 1) return [];

  const sorted = pool.sort(byDensity);
  const items = [...sorted.slice(0, 110), ...sorted.slice(110).sort(byValue).slice(0, 50)].map((item) => ({
    ...item,
    cost: Math.max(1, Math.ceil(item.game.price / unit)),
  }));
  const width = size + 1;
  const best = new Float64Array((most + 1) * width); // best[adet][bütçe]
  const taken = items.map(({ cost, value }) => {
    const picks = new Uint8Array(best.length);
    for (let row = most * width; row > 0; row -= width) {
      for (let room = cost; room <= size; room++) {
        const total = best[row - width + room - cost] + value;
        if (total > best[row + room]) {
          best[row + room] = total;
          picks[row + room] = 1;
        }
      }
    }
    return picks;
  });

  const chosen = [];
  for (let i = items.length - 1, row = most * width, room = size; i >= 0; i--) {
    if (!taken[i][row + room]) continue;
    chosen.push(items[i]);
    row -= width;
    room -= items[i].cost;
  }
  return chosen.sort(byValue).map(({ game }) => game);
}
