import Link from 'next/link';

export const metadata = { title: 'Sayfa bulunamadı' };

export default function NotFound() {
  return (
    <div className="message">
      <h1>Bu sayfa yok</h1>
      <p>Adres yanlış yazılmış ya da oyun listeden çıkmış olabilir. Yukarıdan oyunu arayabilirsin.</p>
      <Link href="/oyunlar" className="button">
        Tüm oyunları gör
      </Link>
    </div>
  );
}
