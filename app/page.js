import Link from 'next/link';
import Cover from '../components/Cover.js';
import GameCard, { RankCard } from '../components/GameCard.js';
import GenreTiles from '../components/GenreTiles.js';
import Hero from '../components/Hero.js';
import Row from '../components/Row.js';
import SteamForm from '../components/SteamForm.js';
import { fillBasket, quality } from '../lib/budget.js';
import { getPool } from '../lib/db.js';
import { formatCount, formatMoment, formatPrice } from '../lib/format.js';
import { budgetGames, currentGiveaways, genreSummary, heroGames, listGames, siteStats } from '../lib/queries.js';
import { STORES } from '../lib/stores.js';

export const revalidate = 900; // sayfa en fazla 15 dakikada bir yenilenir
export const metadata = { alternates: { canonical: '/' } };

const SAMPLE_BUDGET = 50000; // 500 TL

export default async function Home() {
  const db = getPool();
  const [stats, hero, deals, popular, cheaper, fresh, small, ending, lowest, genres, gifts, pool] = await Promise.all([
    siteStats(db),
    heroGames(db),
    listGames(db, { discount: 40, limit: 12 }),
    listGames(db, { sort: 'populer', limit: 10 }),
    listGames(db, { sort: 'fark', cheaper: true, popular: 700, limit: 12 }),
    listGames(db, { sort: 'yeni', popular: 500, limit: 12 }),
    listGames(db, { maxTry: 10000, limit: 12 }),
    listGames(db, { sort: 'bitiyor', endingHours: 72, popular: 600, limit: 12 }),
    listGames(db, { lowest: true, limit: 12 }),
    genreSummary(db),
    currentGiveaways(db),
    budgetGames(db, 250),
  ]);

  if (!deals.length) {
    return (
      <section className="page-head">
        <h1>Fiyatlar toplanıyor</h1>
        <p>İlk fiyatlar birazdan burada olacak. Birkaç dakika sonra sayfayı yenile.</p>
      </section>
    );
  }

  const shown = new Set(hero.map((game) => game.slug));
  return (
    <>
      <section className="intro">
        <h1>Oyunu almadan önce en ucuz mağazasını bul</h1>
        <p>
          {formatCount(stats.games)} oyunun fiyatını {Object.keys(STORES).length} mağazada TL olarak karşılaştırıyoruz. Son
          kontrol: {formatMoment(stats.checked_at)}.
        </p>
      </section>

      {hero.length > 0 && <Hero games={hero} />}

      {gifts.length > 0 && <Giveaways list={gifts} />}

      <Row title="Bugünün fırsatları" href="/oyunlar">
        {deals.filter((game) => !shown.has(game.slug)).map((game) => (
          <GameCard key={game.slug} game={game} />
        ))}
      </Row>

      <Row title="Türkiye'de en popülerler" note="Steam'in Türkiye sıralamasına göre" href="/oyunlar?sirala=populer" wide>
        {popular.map((game, i) => (
          <RankCard key={game.slug} game={game} rank={i + 1} />
        ))}
      </Row>

      <GenreTiles genres={genres} limit={8} />

      {cheaper.length > 0 && (
        <Row title="Steam'den çok daha ucuz" href="/oyunlar?ucuz=1&sirala=fark">
          {cheaper.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </Row>
      )}

      <div className="duo">
        <BudgetTeaser pool={pool} />
        <section className="panel">
          <h2>Steam istek listen kaça gelir?</h2>
          <p>Profil linkini yapıştır, listendeki her oyunun en ucuz olduğu mağazayı ve toplam tutarı gör.</p>
          <SteamForm />
        </section>
      </div>

      <Row title="Yeni çıkanlar" href="/oyunlar?sirala=yeni">
        {fresh.map((game) => (
          <GameCard key={game.slug} game={game} />
        ))}
      </Row>

      {small.length > 0 && (
        <Row title="100 TL altı" href="/oyunlar?enfazla=100">
          {small.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </Row>
      )}

      {ending.length > 0 && (
        <Row title="İndirimi bitmek üzere">
          {ending.map((game) => (
            <GameCard key={game.slug} game={game} showEnd />
          ))}
        </Row>
      )}

      {lowest.length > 0 && (
        <Row title="Gördüğümüz en düşük fiyatta" href="/oyunlar?dip=1">
          {lowest.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </Row>
      )}
    </>
  );
}

function BudgetTeaser({ pool }) {
  const games = pool.map((game) => ({
    ...game,
    price: game.try_minor,
    list: game.list_try_minor,
    quality: quality(game.review_pct, game.review_count),
  }));
  const basket = fillBasket(games, SAMPLE_BUDGET);
  const total = basket.reduce((sum, game) => sum + game.price, 0);
  return (
    <section className="panel">
      <h2>500 TL ile ne alınır?</h2>
      {basket.length > 0 && (
        <>
          <ul className="basket-preview">
            {basket.slice(0, 4).map((game) => (
              <li key={game.slug}>
                <Link href={`/oyun/${game.slug}`} aria-label={game.title}>
                  <Cover title={game.title} src={game.cover_url} />
                </Link>
              </li>
            ))}
          </ul>
          <p>
            Bugün bu bütçeyle beğenilen {basket.length} oyun sığıyor, toplam {formatPrice(total)}.
          </p>
        </>
      )}
      <Link href="/butce" className="button">
        Kendi bütçeni dene
      </Link>
    </section>
  );
}

function Giveaways({ list }) {
  const now = new Date();
  return (
    <section className="gifts">
      <h2>Epic'te ücretsiz</h2>
      <ul>
        {list.map((gift) => (
          <li key={gift.product_id + gift.starts_at}>
            <a href={gift.url} target="_blank" rel="noopener">
              <Cover title={gift.title} src={gift.image_url} />
              <span>
                <strong>{gift.title}</strong>
                <small>
                  {gift.starts_at > now ? `${formatMoment(gift.starts_at)} itibarıyla` : `${formatMoment(gift.ends_at)} tarihine kadar`}
                </small>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
