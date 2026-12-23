import Link from 'next/link';
import Filters from '../../components/Filters.js';
import GameCard from '../../components/GameCard.js';
import { getPool } from '../../lib/db.js';
import { activeFilters, listOptions, listUrl, PAGE_SIZE, readFilters } from '../../lib/filters.js';
import { formatCount } from '../../lib/format.js';
import { findGenre, GENRES } from '../../lib/genres.js';
import { genreSummary, listGames } from '../../lib/queries.js';

export const metadata = {
  title: 'Tüm oyunlar',
  description: 'Oyunları mağaza, tür, bütçe, indirim ve Türkçe desteğine göre filtrele; mağazaların TL fiyatlarını karşılaştır.',
  alternates: { canonical: '/oyunlar' },
};

export default async function Games({ searchParams }) {
  const filters = readFilters(await searchParams);
  const db = getPool();
  const [games, summary] = await Promise.all([listGames(db, listOptions(filters)), genreSummary(db)]);

  const counts = new Map(summary.map((genre) => [genre.name, genre.count]));
  const genres = GENRES.map(({ name, slug }) => ({ name, slug, count: counts.get(name) ?? 0 }))
    .filter((genre) => genre.count > 0 || filters.tur.includes(genre.slug))
    .sort((a, b) => b.count - a.count);
  const total = games[0]?.total ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  const chips = activeFilters(filters);

  return (
    <div className="list-page">
      <div className="page-head">
        <h1>{heading(filters)}</h1>
        <p>{total > 0 ? `${formatCount(total)} oyun` : 'Oyun bulunamadı'}</p>
      </div>

      <Filters filters={filters} genres={genres} count={formatCount(total)} />

      <div className="results">
        {chips.length > 0 && (
          <ul className="active-filters" aria-label="Seçili filtreler">
            {chips.map((chip) => (
              <li key={chip.href + chip.label}>
                <Link href={chip.href} scroll={false} className="chip removable" aria-label={`${chip.label} filtresini kaldır`}>
                  {chip.label}
                </Link>
              </li>
            ))}
            {chips.length > 1 && (
              <li>
                <Link href="/oyunlar" className="text-button">
                  Hepsini temizle
                </Link>
              </li>
            )}
          </ul>
        )}

        {games.length > 0 ? (
          <div className="grid">
            {games.map((game, i) => (
              <GameCard key={game.slug} game={game} eager={i < 8} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <p>Bu seçimlere uyan oyun yok. Bütçeyi artırabilir ya da bir filtreyi kaldırabilirsin.</p>
            <Link href="/oyunlar" className="button">
              Filtreleri temizle
            </Link>
          </div>
        )}

        {pages > 1 && <Pages filters={filters} pages={pages} />}
      </div>
    </div>
  );
}

function heading({ q, tur }) {
  if (q) return `“${q}” sonuçları`;
  return tur.length === 1 ? `${findGenre(tur[0]).name} oyunları` : 'Tüm oyunlar';
}

function Pages({ filters, pages }) {
  const now = filters.sayfa;
  const near = [...new Set([1, now - 1, now, now + 1, pages])].filter((page) => page >= 1 && page <= pages);
  return (
    <nav className="pages" aria-label="Sayfalar">
      {now > 1 && <Link href={listUrl({ ...filters, sayfa: now - 1 })}>Önceki</Link>}
      {near.map((page, i) => (
        <span key={page}>
          {i > 0 && page - near[i - 1] > 1 && <span className="gap">…</span>}
          <Link href={listUrl({ ...filters, sayfa: page })} aria-current={page === now ? 'page' : undefined}>
            {page}
          </Link>
        </span>
      ))}
      {now < pages && <Link href={listUrl({ ...filters, sayfa: now + 1 })}>Sonraki</Link>}
    </nav>
  );
}
