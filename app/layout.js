import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import Link from 'next/link';
import Header from '../components/Header.js';
import Logo from '../components/Logo.js';
import MobileBar from '../components/MobileBar.js';
import Toast from '../components/Toast.js';
import { SITE_URL } from '../lib/site.js';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'dealhunter: oyunun en ucuz olduğu mağaza', template: '%s | dealhunter' },
  description:
    "Steam, GOG, Epic Games, Green Man Gaming ve Xbox'ın Türkiye fiyatlarını TL olarak karşılaştır. Takip listesi yap, Steam istek listeni getir, bütçene göre oyun seç.",
  openGraph: { siteName: 'dealhunter', locale: 'tr_TR', type: 'website' },
};

export const viewport = { themeColor: '#121a24', colorScheme: 'dark' };

const FOOTER = [
  ['Keşfet', [['/oyunlar', 'Tüm oyunlar'], ['/turler', 'Türler'], ['/oyunlar?sirala=yeni', 'Yeni çıkanlar'], ['/oyunlar?ucuz=1&sirala=fark', "Steam'den ucuz olanlar"]]],
  ['Araçlar', [['/takip', 'Takip listem'], ['/steam-listesi', 'Steam istek listem'], ['/butce', 'Bütçene göre seç'], ['/karsilastir', 'Oyun karşılaştır']]],
  ['Site', [['/hakkinda', 'Fiyatlar nereden geliyor?'], ['/hakkinda#gizlilik', 'Gizlilik'], ['/giris', 'Giriş yap']]],
];

export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <body>
        <a className="skip" href="#icerik">
          İçeriğe geç
        </a>
        <Header />
        <main id="icerik" className="wrap">
          {children}
        </main>
        <footer className="footer">
          <div className="wrap footer-grid">
            <div>
              <Logo />
              <p>
                Fiyatlar gün içinde birkaç kez güncellenir. Satın almadan önce mağazadaki son fiyatı kontrol et.
                dealhunter bu mağazaların hiçbiriyle bağlantılı değildir.
              </p>
            </div>
            {FOOTER.map(([title, links]) => (
              <nav key={title} aria-label={title}>
                <h2>{title}</h2>
                <ul>
                  {links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href}>{label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </footer>
        <MobileBar />
        <Toast />
      </body>
    </html>
  );
}
