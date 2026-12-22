// Ekler elle yazıldı: "Steam'de" ama "GOG'da".
export const STORES = {
  steam: { label: 'Steam', at: "Steam'de", go: "Steam'e git", than: "Steam'e göre" },
  gog: { label: 'GOG', at: "GOG'da", go: "GOG'a git", than: "GOG'a göre" },
  epic: { label: 'Epic Games', at: "Epic'te", go: "Epic'e git", than: "Epic'e göre" },
  gmg: { label: 'Green Man Gaming', at: "Green Man Gaming'de", go: "GMG'ye git", than: "Green Man Gaming'e göre", kind: 'Steam anahtarı' },
  xbox: { label: 'Xbox', at: "Xbox'ta", go: "Xbox'a git", than: "Xbox'a göre", kind: "PC'de ve konsolda oynanır (Play Anywhere)" },
};

// Xbox'ın hem PC'de hem konsolda ya da yalnızca konsolda çalışan oyunları var; hangisi olduğu yazılır.
export const storeAt = ({ store, on_pc }) =>
  STORES[store].at + (store === 'xbox' ? ` (${on_pc ? "PC'de de oynanır" : 'konsol'})` : '');
