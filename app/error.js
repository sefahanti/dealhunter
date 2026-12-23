'use client';

export default function ErrorPage({ reset }) {
  return (
    <div className="message">
      <h1>Fiyatlar yüklenemedi</h1>
      <p>Veritabanına ulaşılamıyor. Genellikle birkaç saniye içinde düzelir.</p>
      <button type="button" className="button" onClick={reset}>
        Tekrar dene
      </button>
    </div>
  );
}
