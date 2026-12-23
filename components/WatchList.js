'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { formatPrice } from '../lib/format.js';
import { LIST_CHUNK } from '../lib/shopping.js';
import Icon from './Icon.js';
import { addWatched, isWatched, notify, removeWatched, useWatchlist } from './saved.js';
import ShareButton from './ShareButton.js';
import ShoppingList, { ListSummary } from './ShoppingList.js';

const ORDERS = {
  eklenme: { label: 'Son eklenen' },
  fiyat: { label: 'En ucuz', by: (a, b) => (a.best?.try_minor ?? 1e12) - (b.best?.try_minor ?? 1e12) },
  indirim: { label: 'En yüksek indirim', by: (a, b) => (b.best?.discount_pct ?? -1) - (a.best?.discount_pct ?? -1) },
};

// shared: paylaşılan linkteki oyunlar. Boşsa kişinin kendi listesi gösterilir.
export default function WatchList({ shared }) {
  const watched = useWatchlist();
  const [prices, setPrices] = useState(new Map());
  const [failed, setFailed] = useState(false);
  const [order, setOrder] = useState('eklenme');
  const [ready, setReady] = useState(false); // liste tarayıcıdan okunana kadar "boş" yazılmasın
  useEffect(() => setReady(true), []);

  const slugs = useMemo(() => (shared.length ? shared : watched.map((item) => item.slug)), [shared, watched]);
  const wanted = slugs.join(',');

  useEffect(() => {
    if (!wanted) return;
    const control = new AbortController();
    const all = wanted.split(',');
    const chunks = [];
    for (let i = 0; i < all.length; i += LIST_CHUNK) chunks.push(all.slice(i, i + LIST_CHUNK));
    Promise.all(
      chunks.map(async (chunk) => {
        const res = await fetch(`/api/oyunlar?o=${chunk.join(',')}`, { signal: control.signal });
        if (!res.ok) throw new Error(res.status);
        return (await res.json()).games;
      }),
    )
      .then((games) => {
        setPrices(new Map(games.flat().map((game) => [game.slug, game])));
        setFailed(false);
      })
      .catch((err) => err.name !== 'AbortError' && setFailed(true));
    return () => control.abort();
  }, [wanted]);

  if (!ready) return <p className="loading">Listen açılıyor…</p>;
  if (!slugs.length) {
    return (
      <div className="empty">
        <p>Takip listen boş. Bir oyunun üstündeki kalbe basınca buraya gelir; fiyatlarını ve toplam tutarı buradan izlersin.</p>
        <Link href="/oyunlar" className="button">
          Oyunlara göz at
        </Link>
        <Link href="/steam-listesi" className="button quiet">
          Steam istek listemi getir
        </Link>
      </div>
    );
  }
  if (failed) return <p className="empty">Fiyatlar alınamadı. İnternet bağlantını kontrol edip sayfayı yenile.</p>;
  if (!prices.size) return <p className="loading">Fiyatlar alınıyor…</p>;

  const games = slugs.map((slug) => prices.get(slug)).filter(Boolean);
  if (ORDERS[order].by) games.sort(ORDERS[order].by);
  const added = new Map(watched.map((item) => [item.slug, item.price]));

  const since = (game) => {
    const before = added.get(game.slug);
    if (shared.length || !before || !game.best) return null;
    const diff = before - game.best.try_minor;
    if (Math.abs(diff) < 100) return null;
    return diff > 0 ? (
      <span className="good">Eklediğinden beri {formatPrice(diff)} ucuzladı</span>
    ) : (
      `Eklediğinden beri ${formatPrice(-diff)} pahalandı`
    );
  };

  const addAll = () => {
    const count = addWatched(games.filter((game) => game.best).map((game) => ({ slug: game.slug, price: game.best.try_minor })));
    notify(count ? `${count} oyun takip listene eklendi.` : 'Bu oyunların hepsi zaten listende.', { href: '/takip', label: 'Listemi aç' });
  };

  return (
    <>
      <ListSummary games={games} />
      <div className="list-tools">
        <label className="select">
          <span>Sırala</span>
          <select value={order} onChange={(event) => setOrder(event.target.value)}>
            {Object.entries(ORDERS).map(([id, { label }]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {shared.length ? (
          <button type="button" className="button" onClick={addAll}>
            Hepsini takip listeme ekle
          </button>
        ) : (
          <ShareButton title="Oyun listem" path={`/takip?o=${slugs.slice(0, LIST_CHUNK).join(',')}`} label="Listemi paylaş" />
        )}
      </div>
      <ShoppingList
        games={games}
        note={since}
        action={(game) =>
          !shared.length &&
          isWatched(watched, game.slug) && (
            <button type="button" className="icon-button" aria-label={`${game.title}: listeden çıkar`} onClick={() => removeWatched(game.slug)}>
              <Icon name="close" />
            </button>
          )
        }
      />
    </>
  );
}
