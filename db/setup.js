// npm run setup — .env dosyasını (yoksa) oluşturur ve tabloları kurar ya da günceller.
import { existsSync } from 'node:fs';
import { copyFile, readFile } from 'node:fs/promises';

// GitHub ve Vercel'de adres ortam değişkeninden gelir, dosya gerekmez.
if (!process.env.DATABASE_URL && !existsSync('.env')) {
  await copyFile('.env.example', '.env');
  console.log('.env oluşturuldu.');
}

// lib/db.js .env dosyasını okur; dosya oluştuktan sonra yüklenmeli.
const { withDb } = await import('../lib/db.js');

await withDb(async (db) => {
  await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  console.log('Veritabanı hazır. Sıradaki komut: npm run collect');
});
