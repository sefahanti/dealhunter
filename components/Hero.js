'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatPrice } from '../lib/format.js';
import { STORES } from '../lib/stores.js';
import Cover from './Cover.js';
import Icon from './Icon.js';
import PriceTag from './PriceTag.js';

const TURN_MS = 7000;
const hide = (event) => (event.currentTarget.hidden = true); // görsel yüklenemezse zemin rengi kalır

// Vitrin: popüler oyunların mağazalar arasındaki fiyat farkı
export default function Hero({ games }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false); // fare ya da klavye vitrindeyken beklet
  const game = games[index];

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPaused(true);
  }, []);

  useEffect(() => {
    if (paused || held || games.length < 2) return;
    const timer = setTimeout(() => setIndex((now) => (now + 1) % games.length), TURN_MS);
    return () => clearTimeout(timer);
  }, [index, paused, held, games.length]);

  const cheapest = game.offers[0];
  // Görseller büyük: yalnızca görünen, bir önceki ve bir sonraki indirilir
  const near = (i) => [0, 1, games.length - 1].includes((i - index + games.length) % games.length);
  return (
    <section
      className="hero"
      aria-label="Öne çıkan fırsatlar"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="hero-stage">
        {games.map((item, i) => near(i) && <img key={item.slug} src={item.hero_url} alt="" data-shown={i === index} onError={hide} />)}
        <div className="hero-text">
          <h2>
            <Link href={`/oyun/${game.slug}`}>{game.title}</Link>
          </h2>
          <p className="hero-saving">
            {STORES[cheapest.store].at} {formatPrice(cheapest.try_minor)}.{' '}
            <b>Steam'den {formatPrice(Math.round((game.steam_minor - cheapest.try_minor) / 100) * 100)} ucuz.</b>
          </p>
          <ul className="hero-offers">
            {game.offers.slice(0, 4).map((offer) => (
              <li key={offer.store} data-best={offer === cheapest || undefined}>
                <span className="store" data-store={offer.store}>
                  {STORES[offer.store].label}
                </span>
                <b>{formatPrice(offer.try_minor)}</b>
              </li>
            ))}
          </ul>
          <Link href={`/oyun/${game.slug}`} className="button">
            Fiyatlara bak
          </Link>
        </div>
      </div>
      <ul className="hero-list">
        {games.map((item, i) => (
          <li key={item.slug}>
            <button type="button" aria-pressed={i === index} onClick={() => setIndex(i)} onPointerEnter={() => setIndex(i)}>
              <Cover title={item.title} src={item.cover_url} eager />
              <span className="hero-list-text">
                <span>{item.title}</span>
                <PriceTag price={item.try_minor} list={item.list_try_minor} discount={item.discount_pct} />
              </span>
              {i === index && !paused && !held && <i className="hero-progress" style={{ animationDuration: `${TURN_MS}ms` }} />}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="hero-pause" onClick={() => setPaused(!paused)}>
        <Icon name={paused ? 'play' : 'pause'} />
        <span className="sr-only">{paused ? 'Vitrini oynat' : 'Vitrini durdur'}</span>
      </button>
    </section>
  );
}
