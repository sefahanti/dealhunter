import Link from 'next/link';
import { formatMoney } from '../lib/format.js';
import { STORES } from '../lib/stores.js';
import Cover from './Cover.js';
import Tag from './Tag.js';

// lead: ilk oyunu iki kat büyük gösterir
export default function GameGrid({ games, lead = false }) {
  return (
    <ul className={lead ? 'grid grid-lead' : 'grid'}>
      {games.map((game, i) => (
        <li key={game.slug}>
          <Link href={`/oyun/${game.slug}`} className="tile">
            <Cover title={game.title} src={game.cover_url} eager={i < 4} />
            <Tag offer={game} big={lead && i === 0} />
            <span className="tile-title">{game.title}</span>
            <span className="tile-note">
              {STORES[game.store].at}
              {game.discount_pct > 0 && `, liste fiyatı ${formatMoney(game.list_try_minor)}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
