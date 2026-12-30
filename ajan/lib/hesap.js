// Bir oyunun bugünkü fiyatını geçmiş indirimleriyle karşılaştırır. Bütün fiyatlar kuruş olarak tutulur.
import { summarize } from './gecmis.js';

const MONTH = 30 * 86_400_000;

// ™ ve ® işaretleri metinlerde yer kaplamasın
export const cleanTitle = (title) => title.replace(/[™®©]/g, '').replace(/\s+/g, ' ').trim();

// Karşılaştırılamayan oyun için { problem } döner; o oyun hakkında karar verilmez.
export function assess(game, records, now) {
  const { steam, best } = game;
  const history = summarize(records, now);
  if (!history) return { problem: 'arşivde kaydı yok' };
  if (now - history.since < MONTH) return { problem: 'yeni çıkmış, bir aylık geçmişi yok' };
  if (!history.recent.some((percent) => Math.abs(percent - steam.discount_pct) <= 2)) {
    return { problem: 'Türkiye indirimi arşivdekinden farklı' };
  }
  const normal = steam.list_try_minor; // "normal fiyat": Steam'in indirimsiz fiyatı
  const price = best.try_minor;
  const priceAtBest = Math.round((normal * (100 - history.best)) / 100);
  return {
    slug: game.slug,
    title: cleanTitle(game.title),
    cover: game.cover_url,
    store: best.store,
    price,
    normal,
    cut: Math.max(0, Math.round(100 * (1 - price / normal))),
    best: history.best,
    bestAt: history.bestAt,
    times: history.times,
    priceAtBest,
    // En iyi indirim tekrar gelirse bugünkü fiyat yüzde kaç düşer?
    gain: Math.max(0, Math.floor((100 * (price - priceAtBest)) / price)),
    saleEnds: best.sale_ends_at ?? null,
  };
}
