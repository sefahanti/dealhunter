'use client';

import { useState } from 'react';
import Icon from './Icon.js';

const large = (src) => src.replace('.600x338.', '.1920x1080.');

// Tanıtım videosu ve ekran görüntüleri. Yüklenemeyen görsel listeden çıkar.
export default function Gallery({ title, trailer, images, cover }) {
  const [failed, setFailed] = useState([]);
  const items = [
    ...(trailer ? [{ video: trailer, thumb: images[0] ?? cover }] : []),
    ...images.map((image) => ({ image, thumb: image })),
    ...(!images.length && cover ? [{ image: cover, thumb: cover }] : []),
  ].filter((item) => !failed.includes(item.image ?? item.video));
  const [index, setIndex] = useState(0);
  const item = items[Math.min(index, items.length - 1)];
  if (!item) return null;

  const fail = () => setFailed((list) => [...list, item.image ?? item.video]);
  const move = (step) => setIndex((index + step + items.length) % items.length);
  return (
    <div>
      <div className="gallery-stage">
        {item.video ? (
          <video key={item.video} src={item.video} muted loop autoPlay playsInline controls aria-label={`${title} tanıtım videosu`} onError={fail} />
        ) : (
          <img key={item.image} src={large(item.image)} alt={`${title} ekran görüntüsü`} width="1280" height="720" onError={fail} />
        )}
        {items.length > 1 && (
          <>
            <button type="button" data-side="left" aria-label="Önceki görüntü" onClick={() => move(-1)}>
              <Icon name="left" />
            </button>
            <button type="button" data-side="right" aria-label="Sonraki görüntü" onClick={() => move(1)}>
              <Icon name="right" />
            </button>
          </>
        )}
      </div>
      {items.length > 1 && (
        <ul className="gallery-strip">
          {items.map((entry, i) => (
            <li key={entry.image ?? entry.video}>
              <button type="button" aria-pressed={entry === item} aria-label={entry.video ? 'Tanıtım videosu' : `${i + 1}. görüntü`} onClick={() => setIndex(i)}>
                {entry.thumb && <img src={entry.thumb} alt="" width="120" height="68" loading="lazy" />}
                {entry.video && <Icon name="play" filled />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
