// Telegram, bota gelen mesajları buraya gönderir. Cevap aynı istek içinde döner.
import { answer } from '../../../lib/alerts.js';
import { getPool } from '../../../lib/db.js';
import { telegramEnabled, webhookSecret } from '../../../lib/telegram.js';

export async function POST(request) {
  if (!telegramEnabled() || request.headers.get('x-telegram-bot-api-secret-token') !== webhookSecret()) {
    return new Response(null, { status: 401 });
  }
  const { message } = await request.json();
  if (!message?.text || message.chat?.type !== 'private') return Response.json({});
  const reply = await answer(getPool(), message.chat.id, message.text);
  return Response.json({ method: 'sendMessage', chat_id: message.chat.id, text: reply });
}
