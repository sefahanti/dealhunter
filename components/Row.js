'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon.js';

// Yana kayan oyun sırası
export default function Row({ title, note, href, linkLabel = 'Hepsini gör', wide = false, children }) {
  const track = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    if (!track.current) return; // sayfa değişirken son bir kaydırma olayı gelebiliyor
    const { scrollLeft, clientWidth, scrollWidth } = track.current;
    setEdge({ start: scrollLeft < 8, end: scrollLeft + clientWidth > scrollWidth - 8 });
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [measure]);

  const scroll = (direction) =>
    track.current.scrollBy({ left: direction * track.current.clientWidth * 0.85, behavior: 'smooth' });

  return (
    <section>
      <div className="section-head">
        <h2>{title}</h2>
        {note && <p>{note}</p>}
        {href && <Link href={href}>{linkLabel}</Link>}
      </div>
      <div className="row-frame">
        <button type="button" className="row-arrow" data-side="left" aria-label="Sola kaydır" hidden={edge.start} onClick={() => scroll(-1)}>
          <Icon name="left" />
        </button>
        <div className={wide ? 'row-track wide' : 'row-track'} ref={track} onScroll={measure}>
          {children}
        </div>
        <button type="button" className="row-arrow" data-side="right" aria-label="Sağa kaydır" hidden={edge.end} onClick={() => scroll(1)}>
          <Icon name="right" />
        </button>
      </div>
    </section>
  );
}
