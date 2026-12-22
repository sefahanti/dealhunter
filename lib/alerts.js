// Fiyat alarmları: Telegram mesajlarına verilen cevaplar ve bildirimler.
import { formatMoney } from './format.js';
import { gameUrl, SITE_URL } from './site.js';
import { PC_STORES, STORES } from './stores.js';

const MAX_ALERTS = 20;
const HELP = `Oyun fiyatı istediğin seviyeye inince haber veririm. Alarm kurmak için sitede bir oyun aç: ${SITE_URL}/oyunlar\n\nAlarmların: /liste`;

// Sitedeki form, Telegram'ı bu kodla açar: t.me/bot?start=a12_50000
export const startCode = (gameId, targetMinor) => `a${gameId}_${targetMinor}`;

export async function answer(db, chatId, text) {
  const [word = '', code = ''] = text.trim().split(/\s+/);
  const command = word.replace(/@\w+$/, '');

  const start = command === '/start' && /^a(\d{1,9})_(\d{3,9})$/.exec(code);
  if (start) return createAlert(db, chatId, Number(start[1]), Number(start[2]));

  const remove = /^\/sil_(\d{1,9})$/.exec(command);
  if (remove) return removeAlert(db, chatId, Number(remove[1]));

  return command === '/liste' ? listAlerts(db, chatId) : HELP;
}

async function createAlert(db, chatId, gameId, targetMinor) {
  const { rows } = await db.query('SELECT slug, title FROM games WHERE id = $1', [gameId]);
  if (!rows.length) return 'Bu oyun artık listede yok.';
  const { slug, title } = rows[0];

  const [best] = await bestPrices(db, 'c.game_id = $2', [gameId]);
  if (best && best.try_minor <= targetMinor) {
    return `${title} zaten hedefinin altında: ${STORES[best.store].at} ${formatMoney(best.try_minor)}.\n${gameUrl(slug)}`;
  }

  const saved = await db.query(
    `INSERT INTO alerts (chat_id, game_id, target_minor)
     SELECT $1::bigint, $2::int, $3::int
     WHERE (SELECT count(*) FROM alerts WHERE chat_id = $1::bigint AND game_id <> $2::int) < $4::int
     ON CONFLICT (chat_id, game_id) DO UPDATE SET target_minor = EXCLUDED.target_minor
     RETURNING id`,
    [chatId, gameId, targetMinor, MAX_ALERTS],
  );
  if (!saved.rows.length) return `En fazla ${MAX_ALERTS} alarm kurabilirsin. Birini silmek için: /liste`;
  return `Alarm kuruldu: ${title} ${formatMoney(targetMinor)} veya altına inince haber vereceğim.\n\nAlarmların: /liste`;
}

async function listAlerts(db, chatId) {
  const { rows } = await db.query(
    `SELECT a.id, a.target_minor, g.title FROM alerts a JOIN games g ON g.id = a.game_id
     WHERE a.chat_id = $1 ORDER BY g.title`,
    [chatId],
  );
  if (!rows.length) return `Kurulu alarmın yok. Oyunlar: ${SITE_URL}/oyunlar`;
  return rows.map((a) => `${a.title}: ${formatMoney(a.target_minor)}\nSilmek için /sil_${a.id}`).join('\n\n');
}

async function removeAlert(db, chatId, id) {
  const { rows } = await db.query('DELETE FROM alerts WHERE id = $1 AND chat_id = $2 RETURNING id', [id, chatId]);
  return rows.length ? 'Alarm silindi.' : 'Böyle bir alarmın yok. Alarmların: /liste';
}

// Fiyatı hedefe inen alarmları gönderir. send: (chatId, text) → 'sent' | 'blocked' | 'failed'
export async function sendDueAlerts(db, send) {
  const due = await bestPrices(db, 'a.target_minor >= c.try_minor', [], 'JOIN alerts a ON a.game_id = c.game_id');
  let sent = 0;
  for (const alert of due) {
    const result = await send(
      alert.chat_id,
      `${alert.title} ${STORES[alert.store].at} ${formatMoney(alert.try_minor)}. Hedefin ${formatMoney(alert.target_minor)} idi.\n${gameUrl(alert.slug)}\n\nBu alarm tamamlandı ve silindi.`,
    );
    if (result === 'failed') continue; // bir sonraki toplamada yeniden denenir
    await db.query('DELETE FROM alerts WHERE id = $1', [alert.id]);
    if (result === 'sent') sent++;
  }
  return sent;
}

// Oyun başına en ucuz PC fiyatı; alarmlarla birleştirilirse alarm başına bir satır
async function bestPrices(db, where, params, join = '') {
  const key = join ? 'a.id' : 'c.game_id';
  const { rows } = await db.query(
    `SELECT DISTINCT ON (${key}) ${join ? 'a.id, a.chat_id, a.target_minor,' : ''}
            c.slug, c.title, c.store, c.try_minor
     FROM current_prices c ${join}
     WHERE c.available AND c.try_minor IS NOT NULL AND c.store = ANY ($1::text[]) AND ${where}
     ORDER BY ${key}, c.try_minor, c.store`,
    [PC_STORES, ...params],
  );
  return rows;
}
