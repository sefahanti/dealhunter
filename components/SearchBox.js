'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { formatPrice } from '../lib/format.js';
import { STORES } from '../lib/stores.js';
import Cover from './Cover.js';
import Icon from './Icon.js';

const WAIT_MS = 160;

// Yazdıkça oyun önerir. onPick verilirse seçilen oyunu döner, verilmezse oyunun sayfasına gider.
export default function SearchBox({ onPick, label = 'Oyun ara', placeholder = 'Oyun ara' }) {
  const router = useRouter();
  const pathname = usePathname();
  const listId = useId();
  const input = useRef(null);
  const [text, setText] = useState('');
  const [games, setGames] = useState(null); // null: henüz aranmadı
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const query = text.trim();
    if (query.length < 2) {
      setGames(null);
      return;
    }
    const control = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/ara?q=${encodeURIComponent(query)}`, { signal: control.signal });
        if (!res.ok) return;
        setGames((await res.json()).games);
        setActive(-1);
      } catch {
        // yeni harf yazıldı ya da bağlantı koptu; Enter ile arama yine çalışır
      }
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [text]);

  useEffect(() => {
    setOpen(false);
    setText('');
  }, [pathname]);

  // "/" tuşu sayfanın her yerinden arama kutusuna götürür.
  useEffect(() => {
    if (onPick) return;
    const focus = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
      event.preventDefault();
      input.current?.focus();
    };
    addEventListener('keydown', focus);
    return () => removeEventListener('keydown', focus);
  }, [onPick]);

  const pick = (game) => {
    setOpen(false);
    setText('');
    if (onPick) onPick(game);
    else router.push(`/oyun/${game.slug}`);
  };

  const submit = (event) => {
    event.preventDefault();
    if (games?.[active]) return pick(games[active]);
    if (onPick) return games?.[0] && pick(games[0]);
    if (text.trim()) router.push(`/oyunlar?q=${encodeURIComponent(text.trim())}`);
    setOpen(false);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') setOpen(false);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !games?.length) return;
    event.preventDefault();
    setOpen(true);
    setActive((now) => {
      const next = now + step;
      if (next < -1) return games.length - 1;
      return next < games.length ? next : -1;
    });
  };

  const shown = open && games !== null;
  return (
    <form
      className="search"
      role="search"
      action="/oyunlar"
      onSubmit={submit}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <Icon name="search" />
      <input
        ref={input}
        name="q"
        type="search"
        role="combobox"
        aria-label={label}
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        placeholder={placeholder}
        autoComplete="off"
        maxLength={80}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <ul className="suggestions" id={listId} role="listbox" aria-label="Öneriler" hidden={!shown}>
        {games?.map((game, i) => (
          <li
            key={game.slug}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => pick(game)}
          >
            <Cover title={game.title} src={game.cover_url} />
            <span className="suggestion-title">{game.title}</span>
            <span className="suggestion-price">
              <b>{formatPrice(game.try_minor)}</b>
              <small>{STORES[game.store].at}</small>
            </span>
          </li>
        ))}
        {games?.length === 0 && <li className="no-result">Bu adla bir oyun bulamadım.</li>}
      </ul>
    </form>
  );
}
