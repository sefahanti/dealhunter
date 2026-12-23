'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { FEATURES } from '../lib/features.js';
import { FILTER_FEATURES, listUrl, SORTS } from '../lib/filters.js';
import { formatCount } from '../lib/format.js';
import { STORES } from '../lib/stores.js';
import Icon from './Icon.js';

const TYPING_MS = 450;
const BUDGETS = [100, 250, 500, 1000];
const CUTS = [25, 50, 75, 90];
const FIRST_GENRES = 10;

// Seçim değiştikçe adres ve liste kendiliğinden yenilenir.
export default function Filters({ filters, genres, count }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(filters);
  const [open, setOpen] = useState(false); // telefonda açılan panel
  const [allGenres, setAllGenres] = useState(false);
  const timer = useRef(null);

  // Adres başka bir yerden değiştiyse (etiketle filtre kaldırma, geri tuşu) panel ona uyar.
  const current = JSON.stringify(filters);
  useEffect(() => setDraft(JSON.parse(current)), [current]);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const close = (event) => event.key === 'Escape' && setOpen(false);
    document.body.classList.add('panel-open');
    addEventListener('keydown', close);
    return () => {
      document.body.classList.remove('panel-open');
      removeEventListener('keydown', close);
    };
  }, [open]);

  const change = (patch, wait = 0) => {
    const next = { ...draft, ...patch, sayfa: 1 };
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => startTransition(() => router.replace(listUrl(next), { scroll: false })), wait);
  };
  const toggle = (name, id) =>
    change({ [name]: draft[name].includes(id) ? draft[name].filter((item) => item !== id) : [...draft[name], id] });

  const check = (name, id, label, note) => (
    <label className="check" key={id}>
      <input type="checkbox" checked={draft[name].includes(id)} onChange={() => toggle(name, id)} />
      <span>{label}</span>
      {note && <small>{note}</small>}
    </label>
  );
  const flag = (name, label) => (
    <label className="check" key={name}>
      <input type="checkbox" checked={Boolean(draft[name])} onChange={(event) => change({ [name]: event.target.checked ? 1 : 0 })} />
      <span>{label}</span>
    </label>
  );
  const chip = (name, value, label) => (
    <button
      type="button"
      className="chip"
      key={value}
      aria-pressed={draft[name] === value}
      onClick={() => change({ [name]: draft[name] === value ? 0 : value })}
    >
      {label}
    </button>
  );
  const number = (name, label) => (
    <label className="field">
      {label}
      <input
        type="number"
        min="0"
        max="99999"
        inputMode="numeric"
        value={draft[name] || ''}
        onChange={(event) => change({ [name]: Math.max(0, Number.parseInt(event.target.value, 10) || 0) }, TYPING_MS)}
      />
    </label>
  );

  const shownGenres = allGenres ? genres : genres.filter((genre, i) => i < FIRST_GENRES || draft.tur.includes(genre.slug));
  return (
    <>
      <div className="list-tools" data-pending={pending || undefined}>
        <button type="button" className="button quiet filter-open" onClick={() => setOpen(true)}>
          <Icon name="filter" />
          Filtrele
        </button>
        <label className="select">
          <span>Sırala</span>
          <select value={draft.sirala || 'onerilen'} onChange={(event) => change({ sirala: event.target.value })}>
            {Object.entries(SORTS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <aside className="filters" data-open={open || undefined} aria-label="Filtreler">
        <div className="filters-head">
          <h2>Filtreler</h2>
          <button type="button" className="icon-button" aria-label="Filtreleri kapat" onClick={() => setOpen(false)}>
            <Icon name="close" />
          </button>
        </div>

        <fieldset>
          <legend>Fırsat</legend>
          {flag('ucuz', "Steam'den ucuz olanlar")}
          {flag('dip', 'En düşük fiyatında')}
          {flag('turkce', 'Türkçe destekli')}
        </fieldset>

        <fieldset>
          <legend>Fiyat</legend>
          <div className="chips">{BUDGETS.map((value) => chip('enfazla', value, `${formatCount(value)} TL altı`))}</div>
          <div className="field-pair">
            {number('enaz', 'En az (TL)')}
            {number('enfazla', 'En fazla (TL)')}
          </div>
        </fieldset>

        <fieldset>
          <legend>İndirim</legend>
          <div className="chips">{CUTS.map((value) => chip('indirim', value, `%${value}+`))}</div>
        </fieldset>

        <fieldset>
          <legend>Mağaza</legend>
          {Object.entries(STORES).map(([id, store]) => check('magaza', id, store.label))}
        </fieldset>

        <fieldset>
          <legend>Tür</legend>
          {shownGenres.map((genre) => check('tur', genre.slug, genre.name, genre.count))}
          {genres.length > FIRST_GENRES && (
            <button type="button" className="text-button" onClick={() => setAllGenres(!allGenres)}>
              {allGenres ? 'Daha az tür göster' : `Bütün türleri göster (${genres.length})`}
            </button>
          )}
        </fieldset>

        <fieldset>
          <legend>Oynanış</legend>
          {FILTER_FEATURES.map((id) => check('ozellik', id, FEATURES[id]))}
        </fieldset>

        <button type="button" className="button filters-done" onClick={() => setOpen(false)}>
          {count} oyunu göster
        </button>
      </aside>
    </>
  );
}
