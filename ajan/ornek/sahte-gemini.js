// Testlerde Gemini'nin yerine geçen sunucu. Araç sonuçlarını okuyup kuralı uygular, istenen aksaklıkları taklit eder.
import { createServer } from 'node:http';
import { decide } from '../lib/kural.js';

const send = (response, status, body) => {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
};
const fail = (status, message, details = []) => ({ status, body: { error: { code: status, message, details } } });

const FAULTS = {
  busy: () => fail(503, 'The model is overloaded.'),
  missing: () => fail(404, 'model is not found'),
  badKey: () => fail(400, 'API key not valid. Please pass a valid API key.'),
  daily: () => fail(429, 'quota', [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }]),
  minute: () => fail(429, 'quota', [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel' }, { retryDelay: '2s' }]),
  empty: () => ({ status: 200, body: { candidates: [{ content: { role: 'model', parts: [{ text: 'Tamam.' }] }, finishReason: 'STOP' }] } }),
};

// faults: model adı → o modele gelen isteklerde sırayla yaşanacak aksaklıklar ('ok' sorunsuz yanıt, son değer sürer)
// slips: modelin ilk denemede yapacağı yanlışlar
export async function startFakeGemini({ faults = {}, slips = [] } = {}) {
  const requests = [];
  const pending = new Set(slips);
  const server = createServer((request, response) => {
    let text = '';
    request.on('data', (chunk) => (text += chunk));
    request.on('end', () => {
      const model = request.url.match(/\/([^/:]+):generateContent$/)[1];
      const body = JSON.parse(text);
      const nth = requests.filter((item) => item.model === model).length;
      requests.push({ model, body, key: request.headers['x-goog-api-key'] });
      const plan = faults[model] ?? ['ok'];
      const fault = FAULTS[plan[Math.min(nth, plan.length - 1)]];
      if (fault) {
        const { status, body: error } = fault();
        return send(response, status, error);
      }
      const calls = answer(body, pending);
      const parts = calls.map(([name, args], i) => ({ functionCall: { id: `c${requests.length}-${i}`, name, args }, ...(i === 0 && { thoughtSignature: `imza-${requests.length}` }) }));
      send(response, 200, { candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] });
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { address: `http://127.0.0.1:${server.address().port}`, requests, close: () => server.close() };
}

function answer({ contents, toolConfig }, pending) {
  const allowed = toolConfig.functionCallingConfig.allowedFunctionNames;
  const results = contents.flatMap(({ parts }) => parts).filter((part) => part.functionResponse && !part.functionResponse.response.hata);
  const resultOf = (name) => results.findLast((part) => part.functionResponse.name === name)?.functionResponse.response;
  const slip = (name) => pending.delete(name);
  const goal = contents[0].parts[0].text;

  if (allowed.includes('oyunlari_getir')) return [[slip('order') ? 'gecmisi_getir' : 'oyunlari_getir', {}]];
  if (allowed.includes('gecmisi_getir')) return [['gecmisi_getir', {}]];
  if (allowed.includes('kararlari_kaydet')) {
    const history = resultOf('gecmisi_getir');
    return [['kararlari_kaydet', history ? decisions(history, slip, /hepsini/.test(goal)) : guesses(goal)]];
  }
  return allowed.map((name) => [name, name === 'paylasim_metni_yaz' ? { metin: slip('address') ? 'Hemen bak: www.dealhunter.com.tr' : 'Kış indirimi bitmeden bu haftanın listesine göz at! #indirim' } : {}]);
}

function decisions({ oyunlar, siradaki_buyuk_indirim: next }, slip, everything) {
  const all = oyunlar.map((game) => ({
    kod: game.kod,
    karar: decide({ gain: game.beklersen_ucuzlar_yuzde, cut: game.indirim_yuzde, daysToSale: next?.kalan_gun ?? null }),
    neden: `Şu an ${game.fiyat_tl.toLocaleString('tr-TR')} TL, kayıtlarımızdaki en yüksek indirim %${game.steam_en_yuksek_indirim_yuzde}.`,
  }));
  const kararlar = everything ? all : [...all.filter(({ karar }) => karar === 'BEKLE').slice(0, 4), ...all.filter(({ karar }) => karar === 'AL')].slice(0, 8);
  if (slip('number')) kararlar[0].neden = 'Geçen ay %87 indirimle 99 TL olmuştu.';
  if (slip('claim')) kararlar[0].neden = 'Kayıtlarımızdaki en düşük fiyatında, hemen al.';
  if (slip('spelling')) kararlar[1].neden = 'Acelen yoksa bekleebilirsin.';
  if (slip('filler')) for (const item of kararlar.slice(-3)) item.neden = 'Beklemek daha iyisini getirmeyebilir.';
  if (slip('picks')) kararlar.splice(0, kararlar.length, ...all.filter(({ karar }) => karar === 'AL').slice(-8)); // BEKLE'leri atlar, en az popülerleri seçer
  if (slip('verdict')) kararlar[1].karar = kararlar[1].karar === 'AL' ? 'BEKLE' : 'AL';
  return { baslik: "Kış indirimi 4 Ocak'ta bitiyor, çoğu oyun en iyi fiyatında", kararlar };
}

// Ölçümde araçsız deneme: elinde yalnızca görev metnindeki liste var, geçmişi uydurur
const guesses = (goal) => ({
  baslik: 'Tahminler',
  kararlar: goal
    .split('\n')
    .filter((line) => line.split(' | ').length === 5 && !line.startsWith('Oyunlar'))
    .map((line) => ({ kod: line.split(' | ')[0], karar: 'AL', neden: 'Geçen yıl %83 indirime girmişti.' })),
});
