// npm run setup — .env dosyasını (yoksa) oluşturur ve tabloları kurar.
import { constants } from 'node:fs';
import { copyFile, readFile } from 'node:fs/promises';

try {
  await copyFile('.env.example', '.env', constants.COPYFILE_EXCL);
  console.log('.env oluşturuldu.');
} catch (err) {
  if (err.code !== 'EEXIST') throw err;
}

// lib/db.js .env dosyasını okur; dosya oluştuktan sonra yüklenmeli.
const { withDb } = await import('../lib/db.js');

await withDb(async (db) => {
  await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  console.log('Veritabanı hazır. Sıradaki komut: npm run collect');
});
