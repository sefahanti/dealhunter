import Link from 'next/link';
import ComparePicker, { RemoveCompare } from '../../components/ComparePicker.js';
import Cover from '../../components/Cover.js';
import PriceTag from '../../components/PriceTag.js';
import ShareButton from '../../components/ShareButton.js';
import { getPool } from '../../lib/db.js';
import { FEATURES, TURKISH } from '../../lib/features.js';
import { formatCount, formatDate, formatPrice } from '../../lib/format.js';
import { gamesWithOffers } from '../../lib/queries.js';
import { readSlugs } from '../../lib/shopping.js';
import { STORES } from '../../lib/stores.js';

export const metadata = {
  title: 'Oyun karşılaştır',
  description: 'Oyunları yan yana koy: mağaza fiyatları, beğenilme oranı, Türkçe desteği ve oynanış özellikleri.',
  alternates: { canonical: '/karsilastir' },
};

export default async function Compare({ searchParams }) {
  const wanted = readSlugs((await searchParams).o).slice(0, 4);
  const games = wanted.length ? await gamesWithOffers(getPool(), { slugs: wanted }) : [];
  const slugs = games.map((game) => game.slug);
  return (
    <>
      <div className="page-head">
        <h1>Oyunları karşılaştır</h1>
        <p>En fazla dört oyunu yan yana koy, fiyatına ve özelliklerine birlikte bak.</p>
      </div>
      <div className="compare-tools">
        <ComparePicker slugs={slugs} key={slugs.join(',')} />
        {slugs.length > 1 && <ShareButton title="Oyun karşılaştırması" />}
      </div>
      {games.length ? (
        <CompareTable games={games} slugs={slugs} />
      ) : (
        <p className="empty">Yukarıdan oyun ekle ya da oyun kartlarındaki karşılaştır düğmesini kullan.</p>
      )}
    </>
  );
}

function CompareTable({ games, slugs }) {
  const best = new Map(games.map((game) => [game.slug, game.offers.find((offer) => offer.on_pc) ?? game.offers[0]]));
  const lowest = Math.min(...[...best.values()].filter(Boolean).map((offer) => offer.try_minor));
  const favourite = Math.max(...games.map((game) => game.review_pct ?? 0));
  const stores = Object.keys(STORES).filter((store) => games.some((game) => game.offers.some((offer) => offer.store === store)));

  const row = (label, cell, key = label) => (
    <tr key={key}>
      <th scope="row">{label}</th>
      {games.map((game) => (
        <td key={game.slug}>{cell(game) ?? <span className="none">Yok</span>}</td>
      ))}
    </tr>
  );
  return (
    <div className="table-scroll">
      <table className="compare" style={{ '--games': games.length }}>
        <thead>
          <tr>
            <td />
            {games.map((game) => (
              <th scope="col" key={game.slug}>
                <Cover title={game.title} src={game.cover_url} eager />
                <Link href={`/oyun/${game.slug}`}>{game.title}</Link>
                <RemoveCompare slugs={slugs} slug={game.slug} title={game.title} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row('En ucuz', (game) => {
            const offer = best.get(game.slug);
            return (
              offer && (
                <span className={offer.try_minor === lowest && games.length > 1 ? 'winner' : undefined}>
                  <PriceTag price={offer.try_minor} list={offer.list_try_minor} discount={offer.discount_pct} />
                  <small>{STORES[offer.store].at}</small>
                </span>
              )
            );
          })}
          {stores.map((store) =>
            row(
              <span className="store" data-store={store}>
                {STORES[store].label}
              </span>,
              (game) => {
                const offer = game.offers.find((item) => item.store === store);
                return offer && formatPrice(offer.try_minor) + (offer.on_pc ? '' : ' (konsol)');
              },
              store,
            ),
          )}
          {row('Beğenilme', (game) =>
            game.review_pct ? (
              <span className={game.review_pct === favourite && games.length > 1 ? 'winner' : undefined}>
                %{game.review_pct}
                <small>{formatCount(game.review_count)} yorum</small>
              </span>
            ) : null,
          )}
          {row('Türkçe', (game) => TURKISH[game.turkish])}
          {row('Oynanış', (game) => game.features.map((id) => FEATURES[id]).filter(Boolean).join(', ') || null)}
          {row('Türler', (game) => game.genres.slice(0, 5).join(', ') || null)}
          {row('Çıkış', (game) => game.release_date && formatDate(game.release_date))}
          {row('Geliştirici', (game) => game.developer)}
        </tbody>
      </table>
    </div>
  );
}
