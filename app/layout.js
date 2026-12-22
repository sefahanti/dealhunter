import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './globals.css';
import Form from 'next/form';
import Link from 'next/link';
import { SITE_URL } from '../lib/site.js';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'dealhunter: oyunun en ucuz olduğu mağaza', template: '%s | dealhunter' },
  description:
    "Steam, GOG, Epic Games, Green Man Gaming ve Xbox'ın Türkiye fiyatlarını TL olarak karşılaştır, fiyat geçmişine bak, fiyat inince haber al.",
  openGraph: { siteName: 'dealhunter', locale: 'tr_TR', type: 'website' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <body>
        <a className="skip" href="#icerik">
          İçeriğe geç
        </a>
        <header className="masthead wrap">
          <Link href="/" className="wordmark">
            dealhunter
          </Link>
          <Form action="/oyunlar" className="search" role="search">
            <label className="sr-only" htmlFor="ara">
              Oyun ara
            </label>
            <input id="ara" name="q" type="search" placeholder="Oyun ara" autoComplete="off" maxLength={80} />
            <button type="submit">Ara</button>
          </Form>
          <nav aria-label="Ana menü">
            <Link href="/oyunlar">Tüm oyunlar</Link>
            <Link href="/hakkinda">Hakkında</Link>
          </nav>
        </header>
        <main id="icerik" className="wrap">
          {children}
        </main>
        <footer className="footer">
          <div className="wrap">
            <p>
              Fiyatlar günde dört kez güncellenir. Satın almadan önce mağazadaki son fiyatı kontrol et. dealhunter bu
              mağazaların hiçbiriyle bağlantılı değildir.
            </p>
            <Link href="/hakkinda">Fiyatlar nereden geliyor?</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
