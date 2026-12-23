'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import Icon from './Icon.js';
import { notify, signOut, useCompare, useSession, useWatchlist } from './saved.js';

const withCount = (label, count) => (count ? `${label}, ${count} oyun` : label);

export function SavedLinks() {
  const watched = useWatchlist().length;
  const compared = useCompare().length;
  return (
    <>
      <Link href="/karsilastir" className="header-link" aria-label={withCount('Karşılaştırma', compared)} data-hide-small>
        <Icon name="compare" />
        {compared > 0 && <span className="count">{compared}</span>}
      </Link>
      <Link href="/takip" className="header-link" aria-label={withCount('Takip listem', watched)} data-hide-small>
        <Icon name="heart" />
        <span>Takip listem</span>
        {watched > 0 && <span className="count">{watched}</span>}
      </Link>
    </>
  );
}

// Üyelik henüz sunucuya bağlı değil; oturum yalnızca bu tarayıcıda durur (components/AuthForm.js).
export function AccountMenu() {
  const session = useSession();
  const pathname = usePathname();
  const menu = useRef(null);

  // Sayfa değişince ve dışarı tıklanınca açık menüler kapanır.
  useEffect(() => {
    const closeAll = (except) =>
      document.querySelectorAll('.site-header details[open]').forEach((item) => item !== except && (item.open = false));
    closeAll();
    const onPointer = (event) => closeAll(event.target.closest?.('.site-header details'));
    const onKey = (event) => event.key === 'Escape' && closeAll();
    addEventListener('pointerdown', onPointer);
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('pointerdown', onPointer);
      removeEventListener('keydown', onKey);
    };
  }, [pathname]);

  if (!session) {
    return (
      <Link href="/giris" className="button small">
        Giriş yap
      </Link>
    );
  }
  return (
    <details className="account" ref={menu} name="menu">
      <summary aria-label="Hesap menüsü">
        <span className="avatar">{session.name.slice(0, 1).toLocaleUpperCase('tr')}</span>
        <span className="account-name">{session.name}</span>
        <Icon name="down" />
      </summary>
      <ul>
        <li>
          <Link href="/takip">Takip listem</Link>
        </li>
        <li>
          <Link href="/steam-listesi">Steam istek listem</Link>
        </li>
        <li>
          <button
            type="button"
            onClick={() => {
              signOut();
              notify('Çıkış yaptın.');
            }}
          >
            Çıkış yap
          </button>
        </li>
      </ul>
    </details>
  );
}
