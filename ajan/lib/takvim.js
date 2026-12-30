// Steam'in yılda dört kez yaptığı büyük indirimler (Türkiye günüyle).
// Kaynak: https://partner.steamgames.com/doc/marketing/upcoming_events
// Valve yeni tarihleri açıkladığında buraya eklenmeli. 2027 sonbahar indiriminin tarihi henüz açıklanmadı.
export const SALES = [
  { name: 'Kış indirimi', start: '2026-12-17', end: '2027-01-04' },
  { name: 'Bahar indirimi', start: '2027-03-18', end: '2027-03-25' },
  { name: 'Yaz indirimi', start: '2027-06-24', end: '2027-07-08' },
];

const DAY = 86_400_000;
const localDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' });

// Verilen anın Türkiye'deki günü: "2026-12-30"
export const dayOf = (date) => localDay.format(new Date(date));

export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

// Süren ve sıradaki büyük indirim; yoksa null
export function saleCalendar(now) {
  const today = dayOf(now);
  const running = SALES.find((sale) => sale.start <= today && today <= sale.end) ?? null;
  const next = SALES.find((sale) => sale.start > today) ?? null;
  return {
    running: running && { ...running, daysLeft: daysBetween(today, running.end) },
    next: next && { ...next, daysTo: daysBetween(today, next.start) },
  };
}
