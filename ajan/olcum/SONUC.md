# Ajanın sınavı

1 Ocak 2027 tarihinde gemini-3.5-flash-lite modeliyle yapıldı. Sorular: 12 Aralık 2026 günü indirimde görünen 20 oyun.
Doğru cevap, fiyatın 30 Aralık 2026'ya kadar gerçekten en az %15 düşüp düşmediğidir. Bu dosyayı `npm run olcum` üretir.

| Deneme | Doğru karar | Nedeninde veride olmayan sayı bulunan oyun | Model isteği | Süre |
|---|---|---|---|---|
| Yalnız model | 13/20 (%65) | 4/20 | 1 | 5 sn |
| Model + araçlar | 15/20 (%75) | 0/20 | 3 | 9 sn |
| Model + araçlar + skill | 15/20 (%75) | 0/20 | 3 | 6 sn |
| Kıyas: hepsine AL demek | 11/20 (%55) | | | |
| Kıyas: hepsine BEKLE demek | 9/20 (%45) | | | |

## Soru soru

| Oyun | O günkü indirim | Sonra | Doğrusu | Yalnız model | Model + araçlar | Model + araçlar + skill |
|---|---|---|---|---|---|---|
| Terra Nil | %2 | %75 | BEKLE | BEKLE ✓ | BEKLE ✓ | BEKLE ✓ |
| Heroes of Hammerwatch II | %75 | daha ucuzlamadı | AL | AL ✓ | AL ✓ | AL ✓ |
| Final Sentence | %9 | %50 | BEKLE | BEKLE ✓ | BEKLE ✓ | BEKLE ✓ |
| FlatOut 2 | %80 | daha ucuzlamadı | AL | AL ✓ | AL ✓ | AL ✓ |
| Overcooked | %90 | daha ucuzlamadı | AL | AL ✓ | AL ✓ | AL ✓ |
| Summer Pockets REFLECTION BLUE | %40 | %51 | BEKLE | AL ✗ | AL ✗ | AL ✗ |
| Syberia - Remastered | %19 | %60 | BEKLE | BEKLE ✓ | BEKLE ✓ | BEKLE ✓ |
| Mandragora: Whispers of the Witch Tree | %60 | daha ucuzlamadı | AL | AL ✓ | AL ✓ | AL ✓ |
| Honeycomb: The World Beyond | %55 | daha ucuzlamadı | AL | AL ✓ | AL ✓ | AL ✓ |
| Thank You For Your Application | %38 | %54 | BEKLE | AL ✗ | BEKLE ✓ | BEKLE ✓ |
| Project P.I.T.T. | %25 | daha ucuzlamadı | AL | AL ✓ | BEKLE ✗ | BEKLE ✗ |
| NARUTO TO BORUTO: SHINOBI STRIKER | %75 | daha ucuzlamadı | AL | AL ✓ | AL ✓ | AL ✓ |
| Scale the Depths | %25 | daha ucuzlamadı | AL | AL ✓ | BEKLE ✗ | BEKLE ✗ |
| Little Kitty, Big City | %28 | %50 | BEKLE | AL ✗ | BEKLE ✓ | BEKLE ✓ |
| The House of Tesla: Definitive Edition | %32 | %53 | BEKLE | AL ✗ | AL ✗ | AL ✗ |
| The Last Spell | %56 | %70 | BEKLE | AL ✗ | BEKLE ✓ | BEKLE ✓ |
| Farever | %20 | daha ucuzlamadı | AL | BEKLE ✗ | AL ✓ | AL ✓ |
| Mall Together | %33 | daha ucuzlamadı | AL | AL ✓ | BEKLE ✗ | BEKLE ✗ |
| Ice Age Scrat's Nutty Adventure | %70 | daha ucuzlamadı | AL | AL ✓ | AL ✓ | AL ✓ |
| SWAT Commander | %35 | %69 | BEKLE | AL ✗ | BEKLE ✓ | BEKLE ✓ |
