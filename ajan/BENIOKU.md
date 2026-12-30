# Al mı, bekle mi? ajanı

Her cuma Türkiye'de en popüler 100 oyuna bakar. 8 oyun seçip her biri için "şimdi al" ya da "bekle" der, nedenini yazar, sonucu dealhunter'a koyar, paylaşım görselini ve metnini hazırlar.

**Yerini aldığı iş:** popüler oyunların fiyatına tek tek bakmak, eski indirimlerini bulmak, karşılaştırmak, bir iki cümle yazmak ve görsel hazırlamak. Her hafta elle yapılıyordu.

## Yaptığı beş iş

| Araç | Ne yapar |
|---|---|
| `oyunlari_getir` | Popüler oyunları ve en ucuz fiyatlarını dealhunter'dan alır |
| `gecmisi_getir` | Her oyunun geçmişteki en yüksek indirimini ve sıradaki büyük Steam indirimini bulur |
| `kararlari_kaydet` | Kararları denetleyip kaydeder; site bu dosyayı gösterir |
| `gorsel_hazirla` | Kararlardan 1080×1350 paylaşım görseli çizer |
| `paylasim_metni_yaz` | Sosyal medya metnini denetleyip kaydeder |

## Parçalar

```mermaid
flowchart LR
  Z[Zamanlayıcı<br>her cuma 10:41] --> A[Agent<br>ajan.js]
  S[Skill<br>SKILL.md] --> A
  A <--> G[Gemini]
  A <-- MCP --> M[Araçlar<br>sunucu.js]
  M --> D[dealhunter<br>güncel fiyat]
  M --> H[Fiyat arşivi<br>geçmiş indirim]
  M --> C[cikti/<br>site, görsel, metin]
```

- **Agent** (`ajan.js`): hedefi, skill'i ve araç listesini Gemini'ye verir. Gemini hangi aracı çağıracağını söyler, ajan çalıştırıp sonucu geri verir. Beş iş bitene kadar döner.
- **Skill** (`skills/al-mi-bekle-mi/SKILL.md`): işin nasıl yapılacağını anlatan talimat. İş sırası, karar kuralı, oyun seçimi ve yazım kuralları burada.
- **Araçlar** (`sunucu.js`): fiyat okuyan, dosya yazan, görsel çizen işlevler.
- **MCP**: ajan ile araçların konuştuğu ortak dil. Araçlar ayrı bir programda durur; MCP bilen başka bir yapay zekâ uygulaması da onları kullanabilir.

## Karar kuralı

1. Oyun daha önce bugünkünden en az %15 ucuza satıldıysa: **BEKLE**
2. Şu an indirimsizse ve büyük Steam indirimine en çok 45 gün varsa: **BEKLE**
3. İkisi de değilse: **AL**

Oyunları Gemini seçer; nedenleri, başlığı ve paylaşım metnini de o yazar. `kararlari_kaydet` aracı şunlardan birini görürse yanıtı geri çevirir, Gemini düzeltir:

- veride olmayan bir sayı,
- kurala aykırı karar ya da eksik kalmış bir BEKLE uyarısı,
- popülerlikte ilk 50'ye girmeyen bir AL oyunu,
- "kayıtlarımızdaki en düşük fiyat" gibi doğru olmayan bir iddia,
- oyundan oyuna kopyalanmış cümle ya da yazım hatası.

## Çalıştırma

**GitHub'da:** depoya `GEMINI_API_KEY` adıyla bir secret ekle ([ücretsiz anahtar](https://aistudio.google.com/apikey)). Sonra **Actions > Al mı, bekle mi? ajanı > Run workflow**. Her cuma kendiliğinden de çalışır.

**Bilgisayarda** (Node.js 22.9 ya da üstü): bu klasörde `.env` dosyasına `GEMINI_API_KEY=anahtarın` yaz, sonra:

```
npm install
npm start
```

Sonuçlar `cikti/<gün>/` klasörüne yazılır.

## Ölçüm

| Komut | Ne ölçer | Sonuç |
|---|---|---|
| `node olcum/kural-testi.js` | Karar kuralını, kural kurulurken bakılmamış 1.500'e yakın oyunun gerçek fiyatlarında sınar | `olcum/KURAL-TESTI.md` |
| `npm run olcum` | Gemini'yi 20 soruluk sınava sokar: yalnız model, model + araçlar, model + araçlar + skill | `olcum/SONUC.md` |
| `npm test` | Bütün akışı sahte bir Gemini ile dener: yoğun model, dolan kota, uydurma sayı, yanlış karar | |

Sınavda 12 Aralık 2026 gününe dönülür. Ajan yalnızca o güne kadarki fiyatları görür, doğru cevabı sonradan gerçekten ne olduğu belirler.

## Sınırlar

- Geçmiş indirimler [steam-price-history](https://github.com/aaoollaaooll/steam-price-history) arşivinden gelir ve 9 Kasım 2026'da başlar. Daha eski indirimler bilinmez.
- Arşivde Türkiye yok, Meksika var. İndirim yüzdeleri aynı olduğu için yalnızca yüzdeler kullanılır. Yüzdesi Türkiye'dekine uymayan oyun hakkında karar verilmez.
- Steam'in indirim tarihleri `lib/takvim.js` içinde. Valve yeni tarih açıklayınca eklenmesi gerekir.
- Karar bir tahmindir, gelecekteki fiyatı kimse bilemez.
