// SKILL.md'deki karar kuralının koddaki karşılığı. İki yerde kullanılır:
// kararlari_kaydet aracı siteye yanlış karar çıkmasını bununla engeller, olcum/kural-testi.js kuralı bununla sınar.
// Sayılar değişirse SKILL.md'de de değişmeli (test/kural.test.js ikisini karşılaştırır).
export const LIMITS = { gain: 15, days: 45 };

// gain: beklersen fiyat yüzde kaç düşebilir, cut: şu an normal fiyatın yüzde kaç altında (0: indirimsiz),
// daysToSale: sıradaki büyük indirime kaç gün var (bilinmiyorsa null)
export function decide({ gain, cut, daysToSale }) {
  if (gain >= LIMITS.gain) return 'BEKLE';
  if (cut === 0 && daysToSale !== null && daysToSale <= LIMITS.days) return 'BEKLE';
  return 'AL';
}
