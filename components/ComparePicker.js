'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { MAX_COMPARE, setCompare, useCompare } from './saved.js';
import SearchBox from './SearchBox.js';

const compareUrl = (slugs) => (slugs.length ? `/karsilastir?o=${slugs.join(',')}` : '/karsilastir');

// Adresteki oyunlar ile tarayıcıda saklanan karşılaştırmayı aynı tutar, arama kutusuyla oyun ekler.
export default function ComparePicker({ slugs }) {
  const router = useRouter();
  const saved = useCompare();
  const shown = slugs.join(',');
  const stored = saved.join(',');

  useEffect(() => {
    if (shown) setCompare(shown.split(','));
    else if (stored) router.replace(compareUrl(stored.split(',')));
    // yalnızca adres değişince çalışır; stored burada başlangıç değeridir
  }, [shown]);

  if (slugs.length >= MAX_COMPARE) return <p className="hint">En fazla {MAX_COMPARE} oyun yan yana gelir. Yenisini eklemek için birini çıkar.</p>;
  return (
    <SearchBox
      label="Karşılaştırmaya oyun ekle"
      placeholder="Eklemek istediğin oyunu yaz"
      onPick={(game) => !slugs.includes(game.slug) && router.push(compareUrl([...slugs, game.slug]))}
    />
  );
}

export function RemoveCompare({ slugs, slug, title }) {
  const router = useRouter();
  const remove = () => {
    const rest = slugs.filter((item) => item !== slug);
    setCompare(rest);
    router.push(compareUrl(rest));
  };
  return (
    <button type="button" className="text-button" onClick={remove} aria-label={`${title}: karşılaştırmadan çıkar`}>
      Çıkar
    </button>
  );
}
