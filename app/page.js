import Link from 'next/link';
import Cover from '../components/Cover.js';
import GameGrid from '../components/GameGrid.js';
import Rails from '../components/Rails.js';
import { getPool } from '../lib/db.js';
import { formatMoment, formatMoney } from '../lib/format.js';
import { biggestGap, currentGiveaways, gamesAtLowest, lastCheckedAt, listGames } from '../lib/queries.js';
import { STORES } from '../lib/stores.js';

export const revalidate = 900; // sayfa en fazla 15 dakikada bir yenilenir
export const metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  const db = getPool();
  const [gap, deals, lowest, giveaways, checkedAt] = await Promise.all([
    biggestGap(db),
    listGames(db, { limit: 10 }),
    gamesAtLowest(db),
    currentGiveaways(db),
    lastCheckedAt(db),
  ]);

  if (!deals.length) {
    return (
      <section className="hero">
        <div>
          <h1 className="poster">Fiyatlar toplanıyor</h1>
          <p className="lede">İlk fiyatlar birazdan burada olacak. Birkaç dakika sonra sayfayı yenile.</p>
        </div>
      </section>
    );
  }

  return (
    <>
      <Hero gap={gap} />

      <section>
        <div className="section-head">
          <h2>En yüksek indirimler</h2>
          <p>Son kontrol: {formatMoment(checkedAt)}</p>
        </div>
        <GameGrid games={deals.filter((game) => game.slug !== gap?.slug).slice(0, 9)} lead />
        <p className="more">
          <Link href="/oyunlar" className="button">
            Tüm oyunları gör
          </Link>
        </p>
      </section>

      {giveaways.length > 0 && <Giveaways list={giveaways} />}

      {lowest.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Takip ettiğimizden beri en ucuz</h2>
          </div>
          <GameGrid games={lowest} />
        </section>
      )}
    </>
  );
}

// En büyük fiyat farkı: sitenin ne işe yaradığını tek örnekle anlatır.
function Hero({ gap }) {
  if (!gap) {
    return (
      <section className="hero">
        <div>
          <h1 className="poster">Oyunun en ucuz olduğu mağaza</h1>
          <p className="lede">Mağazaların Türkiye fiyatlarını TL olarak karşılaştır.</p>
        </div>
      </section>
    );
  }
  const cheap = gap.offers[0];
  const dear = gap.offers.at(-1);
  return (
    <section className="hero">
      <div>
        <h1 className="poster">Aynı oyun, {formatMoney(dear.try_minor - cheap.try_minor)} fark</h1>
        <p className="lede">
          {gap.title} bugün {STORES[cheap.store].at} {formatMoney(cheap.try_minor)}, {STORES[dear.store].at}{' '}
          {formatMoney(dear.try_minor)}.
        </p>
        <Link href={`/oyun/${gap.slug}`} className="button">
          Fiyat geçmişine bak
        </Link>
      </div>
      <div className="hero-shelf">
        <Cover title={gap.title} src={gap.cover_url} eager />
        <Rails offers={gap.offers} links={false} />
      </div>
    </section>
  );
}

function Giveaways({ list }) {
  const now = new Date();
  return (
    <section>
      <div className="section-head">
        <h2>Epic'te ücretsiz</h2>
      </div>
      <ul className="gifts">
        {list.map((gift) => (
          <li key={gift.product_id + gift.starts_at}>
            <a className="tile" href={gift.url} target="_blank" rel="noopener">
              <Cover title={gift.title} src={gift.image_url} />
              <span className="tile-title">{gift.title}</span>
              <span className="tile-note">
                {gift.starts_at > now
                  ? `Başlangıç: ${formatMoment(gift.starts_at)}`
                  : `Bitiş: ${formatMoment(gift.ends_at)}`}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
