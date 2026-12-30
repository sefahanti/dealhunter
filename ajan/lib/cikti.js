// Sonuçların yazıldığı yer: cikti/son.json sitenin okuduğu dosya, cikti/<gün>/ o günün bütün dosyaları
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dayOf } from './takvim.js';

export const OUTPUT = process.env.AJAN_CIKTI || fileURLToPath(new URL('../cikti/', import.meta.url));
export const LATEST = join(OUTPUT, 'son.json');
export const folderOf = (date) => join(OUTPUT, dayOf(date));
