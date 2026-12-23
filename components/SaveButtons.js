'use client';

import Icon from './Icon.js';
import {
  addCompare, addWatched, isWatched, MAX_COMPARE, notify, removeCompare, removeWatched, useCompare, useWatchlist,
} from './saved.js';

// Takip et ve karşılaştır. Kartlarda yalnızca simge, oyun sayfasında yazılı düğme olarak görünür.
export default function SaveButtons({ slug, title, price, labels = false }) {
  const watched = isWatched(useWatchlist(), slug);
  const compared = useCompare().includes(slug);

  const toggleWatch = () => {
    if (watched) {
      removeWatched(slug);
      notify(`${title} takip listenden çıktı.`);
    } else {
      addWatched([{ slug, price }]);
      notify(`${title} takip listende.`, { href: '/takip', label: 'Listeyi aç' });
    }
  };
  const toggleCompare = () => {
    if (compared) {
      removeCompare(slug);
      notify(`${title} karşılaştırmadan çıktı.`);
    } else if (addCompare(slug)) {
      notify(`${title} karşılaştırmaya eklendi.`, { href: '/karsilastir', label: 'Karşılaştır' });
    } else {
      notify(`En fazla ${MAX_COMPARE} oyun karşılaştırabilirsin.`, { href: '/karsilastir', label: 'Karşılaştırmayı aç' });
    }
  };

  const watchLabel = watched ? 'Takipten çıkar' : 'Takip et';
  const compareLabel = compared ? 'Karşılaştırmadan çıkar' : 'Karşılaştır';
  return (
    <div className={labels ? 'save-buttons labelled' : 'save-buttons'}>
      <button type="button" aria-pressed={watched} onClick={toggleWatch} title={labels ? undefined : watchLabel}>
        <Icon name="heart" filled={watched} />
        <span className={labels ? undefined : 'sr-only'}>{labels ? watchLabel : `${title}: ${watchLabel}`}</span>
      </button>
      <button type="button" aria-pressed={compared} onClick={toggleCompare} title={labels ? undefined : compareLabel}>
        <Icon name="compare" />
        <span className={labels ? undefined : 'sr-only'}>{labels ? compareLabel : `${title}: ${compareLabel}`}</span>
      </button>
    </div>
  );
}
