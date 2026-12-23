import Link from 'next/link';
import { formatPrice } from '../lib/format.js';
import { summarize } from '../lib/shopping.js';
import { STORES } from '../lib/stores.js';
import Cover from './Cover.js';
import PriceTag from './PriceTag.js';

// Listenin toplamı: en ucuz mağazalardan alınca ne tutar, Steam'e göre ne kazandırır
export function ListSummary({ games }) {
  const { count, total, saving, stores } = summarize(games);
  if (!count) return null;
  return (
    <section className="summary" aria-label="Toplam">
      <dl>
        <div>
          <dt>En ucuz mağazalardan toplam</dt>
          <dd>{formatPrice(total)}</dd>
        </div>
        {saving >= 100 && (
          <div className="good">
            <dt>Hepsini Steam'den almaya göre kazancın</dt>
            <dd>{formatPrice(saving)}</dd>
          </div>
        )}
      </dl>
      <ul>
        {stores.map((item) => (
          <li key={item.store}>
            <span className="store" data-store={item.store}>
              {STORES[item.store].label}
            </span>
            {item.count} oyun, {formatPrice(item.total)}
          </li>
        ))}
      </ul>
    </section>
  );
}

// games: lib/shopping.js toListGame çıktısı. note ve action her satıra ek bilgi ve düğme koyar.
export default function ShoppingList({ games, note, action }) {
  return (
    <ul className="shopping">
      {games.map((game) => (
        <li key={game.slug ?? game.title}>
          <Cover title={game.title} src={game.cover_url} />
          <div className="shopping-title">
            {game.slug ? <Link href={`/oyun/${game.slug}`}>{game.title}</Link> : <strong>{game.title}</strong>}
            <small>{note?.(game) ?? gap(game)}</small>
          </div>
          {game.best ? (
            <>
              <span className="store" data-store={game.best.store}>
                {STORES[game.best.store].label}
              </span>
              <PriceTag price={game.best.try_minor} list={game.best.list_try_minor} discount={game.best.discount_pct} />
              <a
                className="button quiet"
                href={game.best.url ?? `/git/${game.best.listing_id}`}
                target="_blank"
                rel="nofollow noopener"
                aria-label={`${game.title}: ${STORES[game.best.store].go}`}
              >
                {STORES[game.best.store].go}
              </a>
            </>
          ) : (
            <span className="shopping-none">Şu an Türkiye'de satışta değil</span>
          )}
          {action?.(game)}
        </li>
      ))}
    </ul>
  );
}

function gap({ best, steam_minor }) {
  if (!best || !steam_minor || best.store === 'steam') return null;
  const saving = steam_minor - best.try_minor;
  return saving >= 100 ? <span className="good">Steam'den {formatPrice(Math.round(saving / 100) * 100)} ucuz</span> : null;
}
