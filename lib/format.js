const timeZone = 'Europe/Istanbul';

const decimal = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const longDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone });
const dayMonth = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone });
const shortDay = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone });
const clock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone });

// formatMoney(129900, 'TRY') → "1.299,00 TL"
export function formatMoney(minor, currency = 'TRY') {
  const amount = decimal.format(minor / 100);
  if (currency === 'TRY') return `${amount} TL`;
  if (currency === 'USD') return `$${amount}`;
  return `${amount} ${currency}`;
}

export const formatDate = (date) => longDate.format(new Date(date));

// "22 Aralık 14.30"
export function formatMoment(date) {
  const value = new Date(date);
  return `${dayMonth.format(value)} ${clock.format(value).replace(':', '.')}`;
}

// "2026-12-22" → "22 Ara"
export const formatDay = (day) => shortDay.format(new Date(`${day}T12:00:00Z`));

// "Elden RİNG!" → ["elden", "ring"]
export function searchWords(text = '') {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 6);
}
