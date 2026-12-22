'use client';

import { useState } from 'react';

// Oyundan görüntüler. Yüklenemeyen resim listeden çıkar.
export default function Screenshots({ title, images }) {
  const [failed, setFailed] = useState([]);
  const drop = (src) => setFailed((list) => (list.includes(src) ? list : [...list, src]));
  const shown = images.filter((src) => !failed.includes(src));
  if (!shown.length) return null;
  return (
    <section>
      <div className="section-head">
        <h2>Oyundan görüntüler</h2>
      </div>
      <ul className="shots">
        {shown.map((src, i) => (
          <li key={src}>
            <a href={src.replace('.600x338.', '.1920x1080.')} target="_blank" rel="noopener noreferrer">
              <img
                src={src}
                alt={`${title} ekran görüntüsü ${i + 1}`}
                width={600}
                height={338}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => drop(src)}
                ref={(img) => {
                  if (img?.complete && !img.naturalWidth) drop(src);
                }}
              />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
