import { SITE_URL } from '../lib/site.js';

// Mağazalar isteğin kimden geldiğini görebilsin
const contact = SITE_URL.startsWith('https') ? `+${SITE_URL}` : 'portfolio project';
const USER_AGENT = `dealhunter/1.0 (${contact})`;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// GET isteği. Zaman aşımı, 429 ve 5xx durumunda bekleyip tekrar dener;
// diğer hatalarda (403, 404...) hemen vazgeçer.
export async function get(url, { headers, retries = 3, waitMs = 5000, timeoutMs = 20000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let problem;
    let retryAfterMs = 0;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) return res;
      problem = new Error(`HTTP ${res.status}: ${url}`);
      if (res.status !== 429 && res.status < 500) problem.fatal = true;
      retryAfterMs = (Number(res.headers.get('retry-after')) || 0) * 1000;
    } catch (err) {
      problem = new Error(`${err.cause?.code ?? err.name}: ${url}`);
    }
    if (problem.fatal || attempt >= retries) throw problem;
    await sleep(Math.max(retryAfterMs, waitMs * 2 ** attempt));
  }
}
