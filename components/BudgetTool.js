'use client';

import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';
import { fillBasket, MODES } from '../lib/budget.js';
import { formatPrice } from '../lib/format.js';
import { STORES } from '../lib/stores.js';
import Cover from './Cover.js';
import Icon from './Icon.js';
import PriceTag from './PriceTag.js';
import { addWatched, notify } from './saved.js';

const MAX = 4000;
const clamp = (value) => Math.min(MAX, Math.max(0, value || 0));

export default function BudgetTool({ games, genres }) {
  const [budget, setBudget] = useState(500);
  const [mode, setMode] = useState('dengeli');
  const [genre, setGenre] = useState('');
  const [turkish, setTurkish] = useState(false);
  const [seed, setSeed] = useState(0);
  const [kept, setKept] = useState([]);
  const [skipped, setSkipped] = useState([]);
  const amount = useDeferredValue(budget); // kaydırıcı oynarken sayı hemen, sepet hemen ardından değişir

  const pool = useMemo(
    () => games.filter((game) => (!genre || game.genres.includes(genre)) && (!turkish || game.turkish > 0)),
    [games, genre, turkish],
  );
  const basket = useMemo(
    () => fillBasket(pool, amount * 100, { mode, seed, kept, skipped }),
    [pool, amount, mode, seed, kept, skipped],
  );
  const total = basket.reduce((sum, game) => sum + game.price, 0);
  const list = basket.reduce((sum, game) => sum + game.list, 0);

  const restart = (change) => {
    change();
    setKept([]);
    setSkipped([]);
  };
  const keep = (slug) => setKept((now) => (now.includes(slug) ? now.filter((item) => item !== slug) : [...now, slug]));
  const swap = (slug) => {
    setKept(basket.map((game) => game.slug).filter((item) => item !== slug)); // diğerleri yerinde kalsın
    setSkipped((now) => [...now, slug]);
  };
  const saveAll = () => {
    const count = addWatched(basket.map((game) => ({ slug: game.slug, price: game.price })));
    notify(count ? `${count} oyun takip listene eklendi.` : 'Bu oyunların hepsi zaten takip listende.', { href: '/takip', label: 'Listeyi aç' });
  };

  return (
    <div className="budget">
      <section className="panel budget-form" aria-label="Bütçe ayarları">
        <label className="budget-amount">
          <span>Bütçen</span>
          <span className="budget-input">
            <input
              type="number"
              min="0"
              max={MAX}
              inputMode="numeric"
              value={budget || ''}
              onChange={(event) => setBudget(clamp(Number.parseInt(event.target.value, 10)))}
            />
            TL
          </span>
        </label>
        <input
          type="range"
          aria-label="Bütçe"
          min="50"
          max={MAX}
          step="50"
          value={budget}
          style={{ '--fill': `${(100 * (Math.max(50, budget) - 50)) / (MAX - 50)}%` }}
          onChange={(event) => setBudget(Number(event.target.value))}
        />

        <fieldset className="segments">
          <legend>Nasıl olsun?</legend>
          {Object.entries(MODES).map(([id, label]) => (
            <label key={id}>
              <input type="radio" name="mod" checked={mode === id} onChange={() => restart(() => setMode(id))} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>

        <label className="select">
          <span>Tür</span>
          <select value={genre} onChange={(event) => restart(() => setGenre(event.target.value))}>
            <option value="">Hepsi</option>
            {genres.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>

        <label className="check">
          <input type="checkbox" checked={turkish} onChange={(event) => restart(() => setTurkish(event.target.checked))} />
          <span>Yalnızca Türkçe destekliler</span>
        </label>
      </section>

      <section aria-label="Önerilen sepet">
        <div className="budget-total" aria-live="polite">
          <p>
            <strong>{basket.length} oyun</strong>, toplam <strong>{formatPrice(total)}</strong>
            {amount * 100 - total >= 100 && `, cebinde ${formatPrice(amount * 100 - total)} kalıyor`}
          </p>
          {list - total >= 100 && <p className="good">İndirimler olmasa {formatPrice(list)} tutacaktı.</p>}
        </div>
        {basket.length ? (
          <>
            <ul className="basket">
              {basket.map((game) => (
                <li key={game.slug}>
                  <Cover title={game.title} src={game.cover_url} />
                  <div>
                    <Link href={`/oyun/${game.slug}`}>{game.title}</Link>
                    <small>
                      Beğenilme %{game.review_pct}, en ucuzu {STORES[game.store].at}
                    </small>
                  </div>
                  <PriceTag price={game.price} list={game.list} discount={game.discount_pct} />
                  <button type="button" className="icon-button" aria-pressed={kept.includes(game.slug)} title="Sepette tut" onClick={() => keep(game.slug)}>
                    <Icon name="pin" filled={kept.includes(game.slug)} />
                    <span className="sr-only">{game.title}: sepette tut</span>
                  </button>
                  <button type="button" className="icon-button" title="Başkasını öner" onClick={() => swap(game.slug)}>
                    <Icon name="shuffle" />
                    <span className="sr-only">{game.title}: başkasını öner</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="list-tools">
              <button type="button" className="button" onClick={() => setSeed((now) => now + 1)}>
                <Icon name="shuffle" />
                Başka sepet öner
              </button>
              <button type="button" className="button quiet" onClick={saveAll}>
                <Icon name="heart" />
                Hepsini takip et
              </button>
            </div>
          </>
        ) : (
          <p className="empty">Bu bütçeye ve seçimlere uyan oyun bulamadım. Bütçeyi biraz artır ya da türü değiştir.</p>
        )}
      </section>
    </div>
  );
}
