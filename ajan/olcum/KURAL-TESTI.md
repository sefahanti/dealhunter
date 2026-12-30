# Kural testi

Her gün için yalnızca o güne kadarki fiyatlarla karar verildi. Doğru cevap, fiyatın 30 Aralık 2026'ya kadar en az %15 düşüp düşmediğidir.
Bu dosyayı `node olcum/kural-testi.js` üretir.

## 12 Aralık 2026: 1364 oyun

| Yöntem | Doğru karar |
|---|---|
| Ajanın kuralı | 1229/1364 (%90) |
| İndirimliyse al, değilse bekle | 1217/1364 (%89) |
| Hep al | 368/1364 (%27) |
| Hep bekle | 996/1364 (%73) |

| Oyunun o günkü durumu | Sonradan ucuzlayan | Ajanın kuralı doğru | "İndirimliyse al" doğru |
|---|---|---|---|
| İndirimde, ama eskiden en az %15 daha ucuzdu | 18/24 (%75) | 18/24 (%75) | 6/24 (%25) |
| İndirimde ve gördüğü en iyi fiyatta | 38/309 (%12) | 271/309 (%88) | 271/309 (%88) |
| İndirimsiz, eskiden indirime girmiş | 628/636 (%99) | 628/636 (%99) | 628/636 (%99) |
| İndirimsiz, hiç indirime girmemiş | 312/395 (%79) | 312/395 (%79) | 312/395 (%79) |

## 21 Aralık 2026: 1394 oyun

| Yöntem | Doğru karar |
|---|---|
| Ajanın kuralı | 1339/1394 (%96) |
| İndirimliyse al, değilse bekle | 1310/1394 (%94) |
| Hep al | 1385/1394 (%99) |
| Hep bekle | 9/1394 (%1) |

| Oyunun o günkü durumu | Sonradan ucuzlayan | Ajanın kuralı doğru | "İndirimliyse al" doğru |
|---|---|---|---|
| İndirimde, ama eskiden en az %15 daha ucuzdu | 0/40 (%0) | 0/40 (%0) | 40/40 (%100) |
| İndirimde ve gördüğü en iyi fiyatta | 1/1263 (%0) | 1262/1263 (%100) | 1262/1263 (%100) |
| İndirimsiz, eskiden indirime girmiş | 4/14 (%29) | 4/14 (%29) | 4/14 (%29) |
| İndirimsiz, hiç indirime girmemiş | 4/77 (%5) | 73/77 (%95) | 4/77 (%5) |
