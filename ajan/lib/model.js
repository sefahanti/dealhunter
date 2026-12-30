// Gemini'ye istek atar. Ücretsiz katmanda iki aksaklık sık görülür: model o an yoğundur (503) ya da
// dakikalık istek sınırı dolmuştur (429). İlkinde sıradaki modele geçilir, ikincisinde istenen süre beklenir.
const ADDRESS = process.env.GEMINI_ADRES || 'https://generativelanguage.googleapis.com/v1beta/models';
export const MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];

const seconds = Number(process.env.AJAN_SANIYE || 1000); // testlerde beklemeler kısaltılır
const wait = (count) => new Promise((resolve) => setTimeout(resolve, count * seconds));

// Bu modelle devam edilemiyor. permanent: bu çalışmada bir daha denenmez.
export class ModelError extends Error {
  constructor(message, permanent = false) {
    super(message);
    this.permanent = permanent;
  }
}

// Bir modele bağlı istek işlevi döner: ask({ system, contents, tools, allowed }) → modelin mesajı
export function connectModel(model, { key, timeout, log }) {
  return async function ask({ system, contents, tools, allowed }) {
    const body = JSON.stringify({
      ...(system && { systemInstruction: { parts: [{ text: system }] } }),
      contents,
      tools: [{ functionDeclarations: tools.map(toDeclaration) }],
      // ANY: model her seferinde bir araç çağırmak zorunda, yalnızca kalan işler arasından
      toolConfig: { functionCallingConfig: { mode: 'ANY', allowedFunctionNames: allowed } },
    });
    for (let attempt = 1; ; attempt += 1) {
      const { status, data } = await send(model, body, key, timeout * seconds);
      if (status === 200) {
        const content = data.candidates?.[0]?.content;
        if (content?.parts?.some((part) => part.functionCall)) return content;
        if (attempt < 3) continue;
        throw new ModelError(`boş yanıt verdi (${data.candidates?.[0]?.finishReason ?? 'neden belirtilmedi'})`);
      }
      const message = data.error?.message ?? '';
      if (status === 429) {
        const details = JSON.stringify(data.error?.details ?? []);
        if (/PerDay/i.test(details)) throw new ModelError('günlük ücretsiz hakkı doldu', true);
        const delay = Math.ceil(Number(details.match(/"retryDelay":"([\d.]+)s"/)?.[1] ?? 30)) + 1;
        if (attempt >= 4 || delay > 90) throw new ModelError('istek sınırı doldu');
        log(`Dakikalık istek sınırı doldu, ${delay} saniye bekleniyor`);
        await wait(delay);
        continue;
      }
      if (status === 404) throw new ModelError('bu anahtarla kullanılamıyor', true);
      if (status === 0 || status >= 500) throw new ModelError(status ? `yoğun (${status})` : 'zamanında yanıt vermedi');
      if (/API key|API_KEY/i.test(message) || status === 401 || status === 403) {
        throw new Error(`Gemini anahtarı kabul edilmedi. GEMINI_API_KEY değerini kontrol et. (${message})`);
      }
      throw new Error(`Gemini isteği reddetti (${status}): ${message}`);
    }
  };
}

async function send(model, body, key, timeout) {
  try {
    const response = await fetch(`${ADDRESS}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body,
      signal: AbortSignal.timeout(timeout),
    });
    return { status: response.status, data: await response.json().catch(() => ({})) };
  } catch {
    return { status: 0, data: {} };
  }
}

// Modelleri sırayla dener. Hepsi yoğunsa biraz bekleyip baştan başlar, en çok üç tur.
export async function withModels(run, { key, models = MODELS, log }) {
  const dropped = new Set();
  let last;
  for (const [timeout, pause] of [[90, 20], [120, 45], [180, 0]]) {
    for (const model of models.filter((name) => !dropped.has(name))) {
      try {
        return await run(connectModel(model, { key, timeout, log }), model);
      } catch (error) {
        if (!(error instanceof ModelError)) throw error;
        log(`${model} ${error.message}, sıradaki modele geçiliyor`);
        if (error.permanent) dropped.add(model);
        last = error;
      }
    }
    if (dropped.size === models.length) break;
    await wait(pause);
  }
  throw new Error(`Hiçbir Gemini modeli yanıt vermedi (son hata: ${last.message}). Biraz sonra yeniden dene.`);
}

// MCP araç tanımını Gemini'nin beklediği biçime çevirir
export const toDeclaration = ({ name, description, inputSchema }) => ({
  name,
  description,
  ...(Object.keys(inputSchema.properties ?? {}).length && { parameters: toSchema(inputSchema) }),
});

const KEPT = ['description', 'enum', 'required']; // sınırları zaten araçlar denetliyor

function toSchema(schema) {
  const result = { type: schema.type.toUpperCase() };
  for (const key of KEPT) if (schema[key] !== undefined) result[key] = schema[key];
  if (schema.items) result.items = toSchema(schema.items);
  if (schema.properties) result.properties = Object.fromEntries(Object.entries(schema.properties).map(([name, value]) => [name, toSchema(value)]));
  return result;
}
