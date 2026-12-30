// "Al mı, bekle mi?" kararları. Dosyayı ajan/ klasöründeki ajan her hafta yeniler.
import latest from '../ajan/cikti/son.json' with { type: 'json' };

export const advice = latest;
export const hasAdvice = latest.items.length > 0; // ajan ilk kez çalışana kadar menüde bağlantı görünmez

// Fiyat, karar verildiğinden beri %2'den fazla değiştiyse karar artık geçerli sayılmaz.
export const isStale = (item, price) => price == null || Math.abs(price - item.price) > item.price * 0.02;
