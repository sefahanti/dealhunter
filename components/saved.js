'use client';

// Tarayıcıda saklanan bilgiler: takip listesi, karşılaştırma ve deneme oturumu. Sunucuya gönderilmez.
// Depolama kapalıysa (bazı gizli sekmelerde olduğu gibi) bilgi sayfa kapanana kadar bellekte kalır.
import { useSyncExternalStore } from 'react';

function saved(key, empty) {
  const listeners = new Set();
  let text = null;
  let value = empty;

  const read = () => {
    let stored = text;
    try {
      stored = localStorage.getItem(key);
    } catch {
      // depolama kapalı: bellekteki değer geçerli
    }
    if (stored !== text) {
      text = stored;
      value = parse(stored) ?? empty;
    }
    return value;
  };
  const write = (next) => {
    value = next;
    text = JSON.stringify(next);
    try {
      localStorage.setItem(key, text);
    } catch {
      // depolama kapalı ya da dolu
    }
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener) => {
    listeners.add(listener);
    addEventListener('storage', listener); // başka sekmede yapılan değişiklik
    return () => {
      listeners.delete(listener);
      removeEventListener('storage', listener);
    };
  };
  return { read, write, use: () => useSyncExternalStore(subscribe, read, () => empty) };
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const watch = saved('dealhunter:takip', []); // [{ slug, price }] price: eklendiği andaki fiyat (kuruş)
const compare = saved('dealhunter:karsilastir', []); // [slug]
const session = saved('dealhunter:oturum', null); // { name }

export const MAX_WATCH = 300;
export const MAX_COMPARE = 4;

export const useWatchlist = watch.use;
export const useCompare = compare.use;
export const useSession = session.use;

export const isWatched = (list, slug) => list.some((item) => item.slug === slug);

export function addWatched(items) {
  const list = watch.read();
  const fresh = items.filter((item) => !isWatched(list, item.slug));
  watch.write([...fresh, ...list].slice(0, MAX_WATCH));
  return fresh.length;
}
export const removeWatched = (slug) => watch.write(watch.read().filter((item) => item.slug !== slug));

export const setCompare = (slugs) => compare.write(slugs.slice(0, MAX_COMPARE));
export const removeCompare = (slug) => compare.write(compare.read().filter((item) => item !== slug));
export function addCompare(slug) {
  const list = compare.read();
  if (list.length >= MAX_COMPARE) return false;
  if (!list.includes(slug)) compare.write([...list, slug]);
  return true;
}

export const signIn = (name) => session.write({ name });
export const signOut = () => session.write(null);

// Ekranın altında kısa bir bilgi gösterir (components/Toast.js).
export const notify = (message, link) => dispatchEvent(new CustomEvent('dealhunter:bilgi', { detail: { message, link } }));
