// Alarm formu buraya gelir; Telegram'daki bot, seçilen oyun ve hedef fiyatla açılır.
import { startCode } from '../../lib/alerts.js';
import { getPool } from '../../lib/db.js';
import { getGame } from '../../lib/queries.js';
import { connectBot, telegramEnabled } from '../../lib/telegram.js';

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const target = Number.parseInt(params.get('hedef'), 10);
  const game = await getGame(getPool(), params.get('oyun') ?? '');
  if (!telegramEnabled() || !game || !(target >= 1 && target <= 99999)) {
    return text('Alarm bilgisi eksik. Oyun sayfasına dönüp hedef fiyatı yeniden gir.', 400);
  }
  try {
    const bot = await connectBot();
    return Response.redirect(`https://t.me/${bot}?start=${startCode(game.id, target * 100)}`, 302);
  } catch (err) {
    console.error(err.message);
    return text("Telegram'a şu an bağlanılamıyor. Birkaç dakika sonra tekrar dene.", 503);
  }
}

const text = (message, status) =>
  new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
