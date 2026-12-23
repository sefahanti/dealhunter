'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { notify, signIn, signOut, useSession } from './saved.js';

// Üyelik henüz sunucuya bağlı değil. Form hiçbir yere istek göndermez, parola saklanmaz;
// yalnızca görünen ad bu tarayıcıda tutulur. Gerçek üyelik eklenince submit sunucuya bağlanacak.
export default function AuthForm() {
  const router = useRouter();
  const session = useSession();
  const [mode, setMode] = useState('giris');
  const [error, setError] = useState('');
  const joining = mode === 'uye';

  const submit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (joining && data.get('parola') !== data.get('parola2')) {
      setError('İki parola birbirinden farklı.');
      return;
    }
    const name = String(data.get('ad') || data.get('eposta').split('@')[0]).trim().slice(0, 30) || 'Oyuncu';
    signIn(name);
    notify(joining ? `Hoş geldin, ${name}.` : `Giriş yaptın, ${name}.`);
    router.push('/takip');
  };

  if (session) {
    return (
      <div className="panel auth">
        <h1>Merhaba, {session.name}</h1>
        <p>Takip listen ve karşılaştırmaların bu tarayıcıda duruyor.</p>
        <Link href="/takip" className="button">
          Takip listemi aç
        </Link>
        <button type="button" className="button quiet" onClick={signOut}>
          Çıkış yap
        </button>
      </div>
    );
  }

  return (
    <div className="panel auth">
      <h1>{joining ? 'Üye ol' : 'Giriş yap'}</h1>
      <p className="notice">
        Üyelik henüz açılmadı, bu ekran şimdilik deneme. Yazdıkların hiçbir yere gönderilmez, parolan kaydedilmez. Lütfen
        gerçek bir parola yazma.
      </p>
      <div className="segments" role="group" aria-label="Giriş ya da üyelik">
        {[
          ['giris', 'Giriş yap'],
          ['uye', 'Üye ol'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => {
              setMode(id);
              setError('');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} key={mode} autoComplete="off">
        {joining && (
          <label className="field">
            Görünen ad
            <input name="ad" required minLength={2} maxLength={30} />
          </label>
        )}
        <label className="field">
          E-posta
          <input name="eposta" type="email" required maxLength={120} placeholder="ornek@eposta.com" />
        </label>
        <label className="field">
          Parola
          <input name="parola" type="password" required minLength={6} autoComplete="off" />
        </label>
        {joining && (
          <label className="field">
            Parola, yeniden
            <input name="parola2" type="password" required minLength={6} autoComplete="off" />
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button">
          {joining ? 'Üye ol' : 'Giriş yap'}
        </button>
      </form>
    </div>
  );
}
