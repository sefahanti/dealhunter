// Türkçe tarih ve fiyat yazımı
const zone = { timeZone: 'Europe/Istanbul' };
const whole = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const long = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', ...zone });
const short = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', ...zone });

export const tl = (minor) => Math.round(minor / 100);
export const formatTl = (minor) => `${whole.format(tl(minor))} TL`;
export const longDate = (date) => long.format(new Date(date));
export const shortDate = (date) => short.format(new Date(date));

export const STORES = { steam: 'Steam', gog: 'GOG', epic: 'Epic Games', gmg: 'Green Man Gaming', xbox: 'Xbox (PC)' };
