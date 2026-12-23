'use client';

import Icon from './Icon.js';
import { notify } from './saved.js';

// Telefonda paylaşım menüsünü açar, bilgisayarda linki kopyalar.
export default function ShareButton({ title, path, label = 'Paylaş' }) {
  const share = async () => {
    const url = new URL(path ?? location.href, location.href).href;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      navigator.share({ title, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      notify('Link kopyalandı.');
    } catch {
      notify(`Link: ${url}`);
    }
  };
  return (
    <button type="button" className="button quiet" onClick={share}>
      <Icon name="share" />
      {label}
    </button>
  );
}
