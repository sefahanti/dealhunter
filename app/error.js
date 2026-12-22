'use client';

export default function ErrorPage({ reset }) {
  return (
    <div className="prose">
      <h1 className="poster">Fiyatlar yüklenemedi</h1>
      <p className="lede">Veritabanına ulaşılamıyor. Genellikle birkaç saniye içinde düzelir.</p>
      <button type="button" onClick={reset}>
        Tekrar dene
      </button>
    </div>
  );
}
