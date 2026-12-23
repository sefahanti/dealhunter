'use client';

import { useEffect, useRef, useState } from 'react';
import Cover from './Cover.js';

const WAIT_MS = 350;

// Kapak. Fareyle kartın üzerinde durunca oyunun birkaç saniyelik sessiz videosu oynar.
export default function CardMedia({ title, cover, trailer, eager }) {
  const media = useRef(null);
  const [playing, setPlaying] = useState(false);

  // Kartın linki bütün kartı kapladığı için fare olayları kapağa değil karta gelir.
  useEffect(() => {
    if (!trailer || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = media.current.closest('.card');
    let timer;
    const start = (event) => {
      if (event.pointerType === 'mouse') timer = setTimeout(() => setPlaying(true), WAIT_MS);
    };
    const stop = () => {
      clearTimeout(timer);
      setPlaying(false);
    };
    card.addEventListener('pointerenter', start);
    card.addEventListener('pointerleave', stop);
    return () => {
      clearTimeout(timer);
      card.removeEventListener('pointerenter', start);
      card.removeEventListener('pointerleave', stop);
    };
  }, [trailer]);

  return (
    <span className="card-media" ref={media}>
      <Cover title={title} src={cover} eager={eager} />
      {playing && <video src={trailer} muted loop autoPlay playsInline onError={() => setPlaying(false)} />}
    </span>
  );
}
