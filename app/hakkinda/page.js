import '../../lib/env.js';
import { hasAffiliates } from '../../lib/affiliate.js';

export const metadata = {
  title: 'Hakkında',
  description: 'Fiyatların kaynağı, dolar fiyatlarının TL karşılığı, gelir modeli ve gizlilik.',
  alternates: { canonical: '/hakkinda' },
};

export default function About() {
  const owner = process.env.SITE_OWNER;
  const contact = process.env.CONTACT_EMAIL;
  return (
    <div className="prose">
      <h1>Hakkında</h1>
      <p className="lead">dealhunter, aynı oyunun mağazalardaki Türkiye fiyatlarını yan yana gösterir.</p>

      <h2>Fiyatlar nereden geliyor?</h2>
      <p>
        Steam, GOG, Epic Games, Green Man Gaming ve Xbox fiyatları gün içinde birkaç kez otomatik olarak alınır. Bir oyun farklı
        mağazalarda ancak adı birebir aynıysa eşleştirilir. Fiyatlar değişebilir; satın almadan önce mağazadaki fiyatı kontrol et.
      </p>
      <p>
        Oyun listesi Steam'in Türkiye popülerlik sıralamasından kendiliğinden güncellenir. Oyun bilgileri, görseller ve
        beğenilme oranları Steam'den gelir.
      </p>
      <p>
        Xbox'taki bazı oyunlar tek alışverişle hem konsolda hem Windows PC'de oynanır (Xbox Play Anywhere). Bunlar PC
        fiyatlarıyla birlikte karşılaştırılır. Yalnızca konsolda çalışanlar ayrı gösterilir.
      </p>
      <p>
        Epic Games Store verileri <a href="https://store.epicgames.com/">Epic Games</a> kaynaklıdır ve{' '}
        <a href="https://egdata.app/">egdata.app</a> tarafından derlenir. Epic'teki bir fiyat değişikliği buraya gecikmeli
        yansıyabilir.
      </p>

      <h2>Dolar fiyatları TL'ye nasıl çevriliyor?</h2>
      <p>
        Steam ve Green Man Gaming, Türkiye'ye dolarla satış yapıyor. TL karşılığı, Merkez Bankası'nın günlük döviz satış kuruyla hesaplanır.
        Bankan farklı bir kur uygulayabileceği için kartından çekilen tutar biraz farklı olabilir.
      </p>

      <h2>Site nasıl para kazanıyor?</h2>
      {hasAffiliates() ? (
        <p>
          Bazı mağaza linkleri ortaklık linkidir. Bu linklerden alışveriş yaparsan mağaza siteye komisyon öder, senin
          ödediğin fiyat değişmez. Komisyon, fiyatların sırasını etkilemez.
        </p>
      ) : (
        <p>Şu an kazanmıyor. Mağaza linkleri doğrudan mağazanın sayfasına gider.</p>
      )}

      <h2 id="gizlilik">Gizlilik</h2>
      <p>
        Çerez kullanılmıyor. Takip listen ve karşılaştırmaların yalnızca kendi tarayıcında durur, bize gönderilmez. Üyelik
        henüz açılmadı; giriş ekranına yazılanlar hiçbir yere gönderilmez. Sunucuda saklanan bilgiler şunlar:
      </p>
      <ul>
        <li>Mağaza linklerinin günde kaç kez açıldığı. Kimin açtığı kaydedilmez.</li>
        <li>
          Steam istek listeni getirirsen profil adresin yalnızca o an Steam'e sorulur, kaydedilmez. Listende olup sitede
          bulunmayan oyunların numarası, kimin listesinden geldiği yazılmadan, eklenecek oyunlara not edilir.
        </li>
        <li>
          Telegram'da alarm kurarsan sohbet numaran, seçtiğin oyun ve hedef fiyat. Yalnızca sana haber vermek için
          kullanılır; alarm gönderilince ya da sen silince kayıt da silinir.
        </li>
      </ul>
      <p>
        Siteyi barındıran hizmet, güvenlik için IP adresi gibi teknik kayıtlar tutabilir. 6698 sayılı Kişisel Verilerin
        Korunması Kanunu kapsamında hangi verinin tutulduğunu öğrenebilir, düzeltilmesini ya da silinmesini isteyebilirsin.
      </p>
      {(owner || contact) && (
        <p>
          Veri sorumlusu: {[owner, contact].filter(Boolean).join(', ')}
        </p>
      )}

      <h2>Markalar</h2>
      <p>
        Oyun ve mağaza adları ile kapak görselleri sahiplerine aittir. dealhunter bu şirketlerle bağlantılı değildir ve
        onlar tarafından desteklenmez.
      </p>
    </div>
  );
}
