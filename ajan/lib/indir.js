// İnternetten JSON okur. Geçici hatalarda iki kez daha dener.
const AGENT = 'dealhunter-ajan (+https://github.com/sefahanti/dealhunter)';
const PAUSE = Number(process.env.AJAN_SANIYE || 1000) * 3;

// Veri kaynağına ulaşılamıyor: modelin düzeltebileceği bir hata değildir, ajan durur.
export class SourceError extends Error {}

export async function fetchJson(address, name) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(address, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`durum kodu ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === 3) throw new SourceError(`${name} okunamadı: ${error.message} (${address})`);
      await new Promise((resolve) => setTimeout(resolve, PAUSE * attempt));
    }
  }
}
