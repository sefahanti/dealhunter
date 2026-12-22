// TCMB'nin günlük kur dosyası. Hafta sonu ve tatilde son iş gününün kuru gelir.
import { get } from './http.js';

export async function fetchUsdRate() {
  return parseUsdRate(await (await get('https://www.tcmb.gov.tr/kurlar/today.xml')).text());
}

export function parseUsdRate(xml) {
  const date = /\bDate="(\d{2})\/(\d{2})\/(\d{4})"/.exec(xml);
  const usd = /<Currency\b[^>]*CurrencyCode="USD"[\s\S]*?<\/Currency>/.exec(xml);
  const rate = Number(/<ForexSelling>([\d.]+)<\/ForexSelling>/.exec(usd?.[0])?.[1]);
  if (!date || !rate) throw new Error('TCMB kur dosyası beklenen biçimde değil');
  return { currency: 'USD', date: `${date[3]}-${date[1]}-${date[2]}`, rate };
}
