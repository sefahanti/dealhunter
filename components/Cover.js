'use client';

import { useEffect, useRef, useState } from 'react';

// Kapak görseli. Görsel yoksa ya da yüklenemezse oyunun adı yazılır.
export default function Cover({ title, src, shape = 'wide', eager = false }) {
  const image = useRef(null);
  const [failed, setFailed] = useState(false);
  // Görsel, React sayfayı devralmadan önce hata verdiyse onError çalışmaz.
  useEffect(() => {
    const { complete, naturalWidth } = image.current ?? {};
    if (complete && !naturalWidth) setFailed(true);
  }, []);
  return (
    <span className="cover" data-shape={shape}>
      {src && !failed ? (
        <img
          ref={image}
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
