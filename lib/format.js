const timeZone = 'Europe/Istanbul';

const decimal = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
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

// Kartlarda yer kaplamasın diye kuruşu olmayan fiyatta ",00" yazılmaz: "1.499 TL"
export const formatPrice = (minor) => (minor % 100 ? formatMoney(minor) : `${formatCount(minor / 100)} TL`);

export const formatCount = (value) => whole.format(value);

export const formatDate = (date) => longDate.format(new Date(date));

// "22 Aralık 14.30"
export function formatMoment(date) {
  const value = new Date(date);
  return `${dayMonth.format(value)} ${clock.format(value).replace(':', '.')}`;
}

// İndirimin bitmesine kalan süre: "3 gün", "5 saat"
export function timeLeft(date, now = Date.now()) {
  const hours = (new Date(date) - now) / 3_600_000;
  if (hours <= 0) return null;
  if (hours < 1) return 'bir saatten az';
  return hours < 48 ? `${Math.floor(hours)} saat` : `${Math.floor(hours / 24)} gün`;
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
