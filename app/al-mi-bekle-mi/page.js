import Link from 'next/link';
import Cover from '../../components/Cover.js';
import PriceTag from '../../components/PriceTag.js';
import { advice, isStale } from '../../lib/advice.js';
import { getPool } from '../../lib/db.js';
import { formatDate, formatPrice } from '../../lib/format.js';
import { gamesWithOffers } from '../../lib/queries.js';
import { STORES, storeAt } from '../../lib/stores.js';

export const revalidate = 900;
export const metadata = {
  title: 'Al mı, bekle mi?',
  description: "Türkiye'de popüler oyunlar için haftalık değerlendirme: bugünkü fiyat iyi mi, yoksa beklemek daha mı kârlı?",
  alternates: { canonical: '/al-mi-bekle-mi' },
};

export default async function BuyOrWait() {
  if (!advice.items.length) {
    return (
      <div className="page-head">
        <h1>Al mı, bekle mi?</h1>
        <p>İlk haftalık değerlendirme hazırlanıyor. O zamana kadar güncel fiyatlara oyun sayfalarından bakabilirsin.</p>
      </div>
    );
  }

  const games = await gamesWithOffers(getPool(), { slugs: advice.items.map((item) => item.slug) });
  const offers = new Map(games.map((game) => [game.slug, game.offers.find((offer) => offer.on_pc)]));
  const pick = (verdict) => advice.items.filter((item) => item.verdict === verdict);
  return (
    <>
      <div className="page-head">
        <h1>Al mı, bekle mi?</h1>
        <p>
          {advice.headline} <span className="hint">Hazırlandığı gün: {formatDate(advice.date)}.</span>
        </p>
      </div>
      <Verdicts title="Şimdi al" kind="AL" note="Beklemek fazla bir şey kazandırmıyor" items={pick('AL')} offers={offers} />
      <Verdicts title="Bekle" kind="BEKLE" note="Daha ucuza alma ihtimalin yüksek" items={pick('BEKLE')} offers={offers} />

      <section className="prose">
        <h2>Bu kararlar nasıl veriliyor?</h2>
        <p>
          Her hafta bir yapay zekâ ajanı, Türkiye'de en popüler oyunların bugünkü en ucuz fiyatını{' '}
          {formatDate(advice.since)} tarihinden beri görülen en yüksek Steam indirimiyle ve sıradaki büyük indirimin tarihiyle
          karşılaştırıyor. Daha eski indirimler hesaba katılmıyor. Gelecekteki fiyatı kimse bilemez, karar bir tahmindir.
        </p>
        <p>
          Geçmiş indirimlerin kaynağı: <a href="https://github.com/aaoollaaooll/steam-price-history">steam-price-history</a>.
        </p>
      </section>
    </>
  );
}

function Verdicts({ title, kind, note, items, offers }) {
  if (!items.length) return null;
  return (
    <section>
      <div className="section-head">
        <h2 className="verdict" data-kind={kind}>
          {title}
        </h2>
        <p>{note}</p>
      </div>
      <ul className="verdicts">
        {items.map((item) => (
          <Verdict key={item.slug} item={item} offer={offers.get(item.slug)} />
        ))}
      </ul>
    </section>
  );
}

function Verdict({ item, offer }) {
  const stale = isStale(item, offer?.try_minor);
  return (
    <li>
      <Cover title={item.title} src={item.cover} />
      <div className="verdict-text">
        <h3>
          <Link href={`/oyun/${item.slug}`} className="card-link">
            {item.title}
          </Link>
        </h3>
        {stale ? (
          <p className="error">Fiyat değişti. Karar, oyun {formatPrice(item.price)} iken verilmişti; yenisi haftaya.</p>
        ) : (
          <p>{item.reason}</p>
        )}
      </div>
      {offer && (
        <div className="verdict-price">
          <span className="store" data-store={offer.store} title={storeAt(offer)}>
            {STORES[offer.store].label}
          </span>
          <PriceTag price={offer.try_minor} list={offer.list_try_minor} discount={offer.discount_pct} />
        </div>
      )}
    </li>
  );
}
