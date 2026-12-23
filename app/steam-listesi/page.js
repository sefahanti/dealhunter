import { Suspense } from 'react';
import AddAllButton from '../../components/AddAllButton.js';
import ShoppingList, { ListSummary } from '../../components/ShoppingList.js';
import SteamForm from '../../components/SteamForm.js';
import { getPool } from '../../lib/db.js';
import { gamesWithOffers } from '../../lib/queries.js';
import { dollarRate, requestGames } from '../../lib/requests.js';
import { toListGame } from '../../lib/shopping.js';
import { fetchSteamGames, fetchWishlist, WishlistError } from '../../lib/steam-wishlist.js';

export const metadata = {
  title: 'Steam istek listem',
  description: 'Steam istek listendeki oyunların en ucuz olduğu mağazaları ve toplam tutarı gör.',
  alternates: { canonical: '/steam-listesi' },
};

export default async function SteamList({ searchParams }) {
  const profile = String((await searchParams).profil ?? '').trim().slice(0, 200);
  return (
    <>
      <div className="page-head">
        <h1>Steam istek listen en ucuz nerede?</h1>
        <p>Profil linkini yapıştır; listendeki her oyunun en ucuz mağazasını ve toplam tutarı çıkaralım.</p>
      </div>
      <SteamForm value={profile} key={profile} />
      {profile ? (
        <Suspense key={profile} fallback={<p className="loading">Listen Steam'den okunuyor…</p>}>
          <Result profile={profile} />
        </Suspense>
      ) : (
        <ul className="hints">
          <li>Steam'e giriş yapman gerekmez, parola istemeyiz. Yalnızca herkese açık istek listeleri okunur.</li>
          <li>Profil linkini Steam'de profil sayfana sağ tıklayıp "Sayfa adresini kopyala" diyerek alabilirsin.</li>
          <li>Profil adresin kaydedilmez.</li>
        </ul>
      )}
    </>
  );
}

async function Result({ profile }) {
  let list;
  try {
    list = await loadList(profile);
  } catch (err) {
    if (!(err instanceof WishlistError)) console.error('Steam istek listesi:', err.message);
    return (
      <p className="empty">
        {err instanceof WishlistError ? err.message : 'Steam şu an cevap vermiyor. Birkaç dakika sonra yeniden dene.'}
      </p>
    );
  }
  const { games, others, hidden } = list;
  const watchable = games.filter((game) => game.best).map((game) => ({ slug: game.slug, price: game.best.try_minor }));
  return (
    <>
      <ListSummary games={[...games, ...others]} />
      {watchable.length > 0 && (
        <div className="list-tools">
          <AddAllButton items={watchable} />
        </div>
      )}
      <ShoppingList games={games} />
      {others.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Henüz karşılaştırmadıklarımız</h2>
            <p>Bu {others.length} oyunun şimdilik yalnızca Steam fiyatını biliyoruz. Bir sonraki güncellemede diğer mağazalara da bakacağız.</p>
          </div>
          <ShoppingList games={others} />
        </section>
      )}
      {hidden > 0 && (
        <p className="hint">Listende {hidden} oyun daha var: ücretsiz, henüz çıkmamış ya da Türkiye'de satışta değil.</p>
      )}
    </>
  );
}

async function loadList(profile) {
  const db = getPool();
  const appids = await fetchWishlist(profile);
  const found = await gamesWithOffers(db, { appids });
  const known = new Set(found.map((game) => game.appid));
  const missing = appids.filter((appid) => !known.has(appid));
  if (!missing.length) return { games: found.map(toListGame), others: [], hidden: 0 };

  const [steamGames, rate] = await Promise.all([fetchSteamGames(missing), dollarRate(db)]);
  if (steamGames.length) await requestGames(db, steamGames.map((game) => game.appid));
  const others = steamGames.map((game) => {
    const toTry = (minor) => Math.round(minor * (game.currency === 'TRY' ? 1 : rate));
    const url = `https://store.steampowered.com/app/${game.appid}/`;
    const price = { try_minor: toTry(game.amountMinor), list_try_minor: toTry(game.listMinor), discount_pct: game.discountPct };
    return { slug: null, title: game.title, cover_url: game.coverUrl, steam_minor: price.try_minor, best: { store: 'steam', on_pc: true, url, ...price } };
  });
  return { games: found.map(toListGame), others, hidden: missing.length - others.length };
}
