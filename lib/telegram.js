// Telegram Bot API. TELEGRAM_BOT_TOKEN yoksa alarm özelliği sitede görünmez.
import './env.js';
import { createHash } from 'node:crypto';
import { SITE_URL } from './site.js';

const token = () => process.env.TELEGRAM_BOT_TOKEN;

export const telegramEnabled = () => Boolean(token());

// Mesajların gerçekten Telegram'dan geldiğini doğrular. Bot anahtarından türetildiği için ayrıca saklanmaz.
export const webhookSecret = () => createHash('sha256').update(`webhook:${token()}`).digest('hex');

async function call(method, body = {}) {
  const res = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  return res.json();
}

let username;

// Botun adını öğrenir ve mesajları bu siteye yönlendirir. Sunucu başına bir kez çalışır.
export async function connectBot() {
  if (username) return username;
  const me = await call('getMe');
  if (!me.ok) throw new Error(`Telegram bot anahtarı kabul edilmedi: ${me.description}`);
  const hook = await call('setWebhook', {
    url: `${SITE_URL}/api/telegram`,
    secret_token: webhookSecret(),
    allowed_updates: ['message'],
  });
  if (!hook.ok) throw new Error(`Telegram bu siteye bağlanamadı: ${hook.description}`);
  username = me.result.username;
  return username;
}

export async function sendMessage(chatId, text) {
  try {
    const res = await call('sendMessage', { chat_id: chatId, text });
    if (res.ok) return 'sent';
    return res.error_code === 403 ? 'blocked' : 'failed'; // 403: kullanıcı botu engellemiş
  } catch {
    return 'failed';
  }
}
