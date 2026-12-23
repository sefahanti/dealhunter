'use client';

import { useEffect, useRef, useState } from 'react';
import Cover from './Cover.js';

const WAIT_MS = 350;

// Kapak. Fareyle üzerinde durunca oyunun birkaç saniyelik sessiz videosu oynar.
export default function CardMedia({ title, cover, trailer, eager }) {
  const timer = useRef(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const start = (event) => {
    if (!trailer || event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer.current = setTimeout(() => setPlaying(true), WAIT_MS);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setPlaying(false);
  };

  return (
    <span className="card-media" onPointerEnter={start} onPointerLeave={stop}>
      <Cover title={title} src={cover} eager={eager} />
      {playing && <video src={trailer} muted loop autoPlay playsInline onError={stop} />}
    </span>
  );
}
