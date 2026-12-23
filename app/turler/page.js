import GenreTiles from '../../components/GenreTiles.js';
import { getPool } from '../../lib/db.js';
import { genreSummary } from '../../lib/queries.js';

export const revalidate = 900;
export const metadata = {
  title: 'Oyun türleri',
  description: 'Korku, strateji, RYO, yarış ve diğer türlerdeki oyunların mağazalardaki TL fiyatlarını karşılaştır.',
  alternates: { canonical: '/turler' },
};

export default async function Genres() {
  return (
    <>
      <div className="page-head">
        <h1>Oyun türleri</h1>
      </div>
      <GenreTiles genres={await genreSummary(getPool())} title={null} />
    </>
  );
}
