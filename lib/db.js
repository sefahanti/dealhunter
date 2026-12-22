import './env.js';
import pg from 'pg';

let pool;

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL tanımlı değil. Önce "npm run setup" çalıştır.');
  }
  pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  return pool;
}

// Komut satırı script'leri için: bağlanır, işi yapar, hatayı anlaşılır yazar.
export async function withDb(task) {
  let db;
  try {
    db = getPool();
    await task(db);
  } catch (err) {
    console.error(explain(err));
    process.exitCode = 1;
  } finally {
    await db?.end();
  }
}

const HINTS = {
  ECONNREFUSED:
    'Postgres çalışmıyor. Docker kullanıyorsan "docker compose up -d --wait" çalıştır; kendi Postgres\'ini kullanıyorsan .env içindeki DATABASE_URL adresini kontrol et.',
  '28P01': 'Kullanıcı adı ya da şifre yanlış. .env içindeki DATABASE_URL satırını düzelt.',
  '3D000': 'Bu isimde bir veritabanı yok. .env içindeki DATABASE_URL satırını düzelt.',
  '42P01': 'Tablolar kurulmamış. Önce "npm run setup" çalıştır.',
};

function explain(err) {
  // Aynı adres hem IPv4 hem IPv6 ile denenince hata AggregateError içinde gelir.
  const code = err.code ?? err.errors?.[0]?.code;
  return HINTS[code] ?? (err.message || code);
}
