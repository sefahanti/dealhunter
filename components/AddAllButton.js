'use client';

import { addWatched, notify } from './saved.js';

export default function AddAllButton({ items }) {
  const add = () => {
    const count = addWatched(items);
    notify(count ? `${count} oyun takip listene eklendi.` : 'Bu oyunların hepsi zaten takip listende.', { href: '/takip', label: 'Listeyi aç' });
  };
  return (
    <button type="button" className="button" onClick={add}>
      Hepsini takip listeme ekle
    </button>
  );
}
