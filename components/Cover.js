'use client';

import { useState } from 'react';

// Kapak görseli. Görsel yoksa ya da yüklenemezse oyunun adı yazılır.
export default function Cover({ title, src, shape = 'wide', eager = false }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="cover" data-shape={shape}>
      {src && !failed ? (
        <img
          src={src}
          alt=""
          width={shape === 'tall' ? 300 : 460}
          height={shape === 'tall' ? 450 : 215}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="cover-text">{title}</span>
      )}
    </span>
  );
}
