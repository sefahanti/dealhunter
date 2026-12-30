// Ajanın veri kaynağı. Haftalık çalışmada canlı, ölçümde dondurulmuş dosyadır; araçlar aradaki farkı bilmez.
import { readFile } from 'node:fs/promises';
import { fetchHistories } from './gecmis.js';
import { fetchJson, SourceError } from './indir.js';

// Fiyatlar dealhunter'dan, geçmiş indirimler açık arşivden
export function liveSource(site) {
  return {
    now: () => Date.now(),
    async games(count) {
      const { games } = await fetchJson(`${site}/api/populer?adet=${count}`, 'dealhunter');
      if (!games?.length) throw new SourceError('dealhunter boş liste verdi, fiyatlar toplanmamış olabilir');
      return games;
    },
    histories: fetchHistories,
  };
}

// Belli bir güne ait, değişmeyen veri
export async function frozenSource(path) {
  const { now, games, histories } = JSON.parse(await readFile(path, 'utf8'));
  return {
    now: () => Date.parse(now),
    games: async () => games,
    histories: async (appids) => new Map(appids.map((appid) => [appid, histories[appid] ?? null])),
  };
}
