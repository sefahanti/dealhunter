'use client';

import { useState } from 'react';

// Resim yoksa ya da yüklenemezse yerine oyunun adı yazılır.
export default function Cover({ title, src, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="cover">
        <span className="cover-title" aria-hidden="true">
          {title}
        </span>
      </span>
    );
  }
  return (
    <span className="cover">
      <img
        src={src}
        alt=""
        width={460}
        height={215}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        // Sayfa hazır olmadan önce hata vermiş resimler için
        ref={(img) => {
          if (img?.complete && !img.naturalWidth) setFailed(true);
        }}
      />
    </span>
  );
}
