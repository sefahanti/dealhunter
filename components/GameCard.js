import Link from 'next/link';
import { formatPrice, timeLeft } from '../lib/format.js';
import { STORES } from '../lib/stores.js';
import CardMedia from './CardMedia.js';
import Cover from './Cover.js';
import PriceTag from './PriceTag.js';
import SaveButtons from './SaveButtons.js';

export default function GameCard({ game, eager, showEnd }) {
  return (
    <article className="card">
      <CardMedia title={game.title} cover={game.cover_url} trailer={game.trailer_url} eager={eager} />
      <div className="card-body">
        <h3>
          <Link href={`/oyun/${game.slug}`} className="card-link">
            {game.title}
          </Link>
        </h3>
        <div className="card-price">
          <span className="store" data-store={game.store}>
            {STORES[game.store].label}
          </span>
          <PriceTag price={game.try_minor} list={game.list_try_minor} discount={game.discount_pct} />
        </div>
        <p className="card-note">{showEnd ? endNote(game) : priceNote(game)}</p>
      </div>
      <SaveButtons slug={game.slug} title={game.title} price={game.try_minor} />
    </article>
  );
}

// Türkiye'de oyuncuların çoğu önce Steam'e bakar, kıyas ona göre yapılır.
function priceNote(game) {
  if (game.on_pc === false) return 'Yalnızca konsolda oynanır';
  if (game.store_count === 1) return `Yalnızca ${STORES[game.store].at}`;
  if (game.store === 'steam') return `${game.store_count} mağaza içinde en ucuzu`;
  const saving = (game.steam_minor ?? 0) - game.try_minor;
  if (saving < 100) return `${game.store_count} mağaza içinde en ucuzu`;
  return <span className="good">Steam'den {formatPrice(Math.round(saving / 100) * 100)} ucuz</span>;
}

function endNote(game) {
  const left = game.sale_ends_at && timeLeft(game.sale_ends_at);
  return left ? `İndirim ${left} sonra bitiyor` : priceNote(game);
}

// Dik kapaklı, sıra numaralı kart
export function RankCard({ game, rank }) {
  return (
    <article className="rank-card">
      <span className="rank" aria-hidden="true">
        {rank}
      </span>
      <div className="rank-main">
        <Cover title={game.title} src={game.poster_url} shape="tall" />
        <h3>
          <Link href={`/oyun/${game.slug}`} className="card-link">
            <span className="sr-only">{rank}. </span>
            {game.title}
          </Link>
        </h3>
        <PriceTag price={game.try_minor} list={game.list_try_minor} discount={game.discount_pct} />
      </div>
    </article>
  );
}
