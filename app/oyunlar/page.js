import Form from 'next/form';
import Link from 'next/link';
import AutoSelect from '../../components/AutoSelect.js';
import GameGrid from '../../components/GameGrid.js';
import { getPool } from '../../lib/db.js';
import { searchWords } from '../../lib/format.js';
import { allGenres, listGames } from '../../lib/queries.js';
import { STORES } from '../../lib/stores.js';

export const metadata = {
  title: 'Tüm oyunlar',
  description: 'Oyunları mağaza, tür ve bütçeye göre filtrele, indirim oranına ya da fiyata göre sırala.',
  alternates: { canonical: '/oyunlar' },
};

const PAGE_SIZE = 24;
const SORTS = [
  ['indirim', 'En yüksek indirim'],
  ['ucuz', 'En ucuz'],
  ['ad', 'Ada göre'],
];

export default async function Games({ searchParams }) {
  const filters = readFilters(await searchParams);
  const db = getPool();
  const [games, genres] = await Promise.all([
    listGames(db, {
      stores: filters.magaza ? [filters.magaza] : undefined,
      words: searchWords(filters.q),
      genre: filters.tur,
      maxTry: filters.enfazla * 100,
      sort: filters.sirala,
      limit: PAGE_SIZE,
      offset: (filters.sayfa - 1) * PAGE_SIZE,
    }),
    allGenres(db),
  ]);
  const total = games[0]?.total ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  const filtered = filters.q || filters.magaza || filters.tur || filters.enfazla;

  return (
    <>
      <div className="page-head">
        <h1 className="poster">{filters.q ? `“${filters.q}”` : 'Tüm oyunlar'}</h1>
        {total > 0 && <p>{total} oyun</p>}
      </div>

      <Form action="/oyunlar" className="filters" key={JSON.stringify(filters)}>
        {filters.q && <input type="hidden" name="q" value={filters.q} />}
        <AutoSelect
          label="Mağaza"
          name="magaza"
          defaultValue={filters.magaza}
          options={[['', 'PC mağazaları'], ...Object.entries(STORES).map(([id, store]) => [id, store.label])]}
        />
        <AutoSelect
          label="Tür"
          name="tur"
          defaultValue={filters.tur}
          options={[['', 'Hepsi'], ...genres.map((name) => [name, name])]}
        />
        <label className="field">
          En fazla (TL)
          <input type="number" name="enfazla" min="1" max="99999" inputMode="numeric" defaultValue={filters.enfazla || ''} />
        </label>
        <AutoSelect label="Sıralama" name="sirala" defaultValue={filters.sirala} options={SORTS} />
        <button type="submit">Uygula</button>
      </Form>

      {total > 0 ? (
        <GameGrid games={games} />
      ) : (
        <p className="empty">Bu seçimlere uyan oyun yok. Bütçeyi artırabilir ya da filtreleri temizleyebilirsin.</p>
      )}

      <nav className="pages" aria-label="Sayfalar">
        {filters.sayfa > 1 && <Link href={pageLink(filters, filters.sayfa - 1)}>Önceki sayfa</Link>}
        {filters.sayfa < pages && <Link href={pageLink(filters, filters.sayfa + 1)}>Sonraki sayfa</Link>}
        {filtered && <Link href="/oyunlar">Filtreleri temizle</Link>}
      </nav>
    </>
  );
}

function readFilters(params) {
  const text = (name) => String([params[name] ?? ''].flat()[0]).trim().slice(0, 80);
  const number = (name, max) => Math.min(max, Math.max(0, Number.parseInt(text(name), 10) || 0));
  return {
    q: text('q'),
    magaza: text('magaza') in STORES ? text('magaza') : '',
    tur: text('tur'),
    enfazla: number('enfazla', 99999),
    sirala: SORTS.some(([id]) => id === text('sirala')) ? text('sirala') : 'indirim',
    sayfa: Math.max(1, number('sayfa', 9999)),
  };
}

function pageLink(filters, page) {
  const used = Object.entries({ ...filters, sayfa: page }).filter(([, value]) => value);
  return `/oyunlar?${new URLSearchParams(used)}`;
}
