import WatchList from '../../components/WatchList.js';
import { readSlugs } from '../../lib/shopping.js';

export const metadata = {
  title: 'Takip listem',
  description: 'Takip ettiğin oyunların en ucuz mağazası, toplam tutarı ve fiyat değişimi. Üyelik gerekmez.',
  robots: { index: false },
};

export default async function Watched({ searchParams }) {
  const shared = readSlugs((await searchParams).o);
  return (
    <>
      <div className="page-head">
        <h1>{shared.length ? 'Paylaşılan liste' : 'Takip listem'}</h1>
        <p>{shared.length ? 'Bu listeyi biri seninle paylaştı.' : 'Liste bu tarayıcıda durur, üyelik gerekmez.'}</p>
      </div>
      <WatchList shared={shared} />
    </>
  );
}
