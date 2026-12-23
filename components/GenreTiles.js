import Link from 'next/link';
import { formatCount } from '../lib/format.js';
import { GENRES } from '../lib/genres.js';

// Her türün arkasında o türün popüler bir oyunu durur; aynı görsel iki kez kullanılmaz.
export default function GenreTiles({ genres, limit, title = 'Türlere göz at' }) {
  const slugs = new Map(GENRES.map((genre) => [genre.name, genre.slug]));
  const used = new Set();
  const tiles = genres
    .filter((genre) => slugs.has(genre.name))
    .slice(0, limit)
    .map((genre) => {
      const image = genre.images?.find((url) => !used.has(url)) ?? null;
      used.add(image);
      return { ...genre, slug: slugs.get(genre.name), image };
    });

  return (
    <section>
      <div className="section-head">
        {title && <h2>{title}</h2>}
        {limit && <Link href="/turler">Bütün türler</Link>}
      </div>
      <ul className="tiles">
        {tiles.map((tile) => (
          <li key={tile.slug}>
            <Link href={`/tur/${tile.slug}`} className="tile">
              {tile.image && <img src={tile.image} alt="" loading="lazy" width="480" height="155" />}
              <strong>{tile.name}</strong>
              <small>{formatCount(tile.count)} oyun</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
