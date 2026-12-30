import Link from 'next/link';
import { hasAdvice } from '../lib/advice.js';
import { GENRES } from '../lib/genres.js';
import { AccountMenu, SavedLinks } from './HeaderActions.js';
import Icon from './Icon.js';
import Logo from './Logo.js';
import SearchBox from './SearchBox.js';

const LINKS = [
  ['/oyunlar', 'Tüm oyunlar'],
  ['/oyunlar?sirala=yeni', 'Yeni çıkanlar'],
  ...(hasAdvice ? [['/al-mi-bekle-mi', 'Al mı, bekle mi?']] : []),
  ['/butce', 'Bütçene göre seç'],
  ['/steam-listesi', 'Steam istek listen'],
  ['/karsilastir', 'Karşılaştır'],
];

export default function Header() {
  return (
    <header className="site-header">
      <div className="wrap header-main">
        <Logo />
        <SearchBox />
        <div className="header-actions">
          <SavedLinks />
          <AccountMenu />
        </div>
      </div>
      <nav className="wrap header-nav" aria-label="Ana menü">
        <details className="genre-menu" name="menu">
          <summary>
            Türler <Icon name="down" />
          </summary>
          <div className="genre-panel">
            <ul>
              {GENRES.map((genre) => (
                <li key={genre.slug}>
                  <Link href={`/tur/${genre.slug}`}>{genre.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        </details>
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href}>
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
