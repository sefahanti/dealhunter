'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon.js';
import { useWatchlist } from './saved.js';

const TABS = [
  ['/', 'Ana sayfa', 'home'],
  ['/oyunlar', 'Oyunlar', 'grid'],
  ['/turler', 'Türler', 'menu'],
  ['/takip', 'Takip', 'heart'],
  ['/karsilastir', 'Karşılaştır', 'compare'],
];

// Telefonda ekranın altında duran menü
export default function MobileBar() {
  const pathname = usePathname();
  const watched = useWatchlist().length;
  return (
    <nav className="mobile-bar" aria-label="Kısa yollar">
      {TABS.map(([href, label, icon]) => (
        <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
          <Icon name={icon} />
          {label}
          {href === '/takip' && watched > 0 && <span className="count">{watched}</span>}
        </Link>
      ))}
    </nav>
  );
}
