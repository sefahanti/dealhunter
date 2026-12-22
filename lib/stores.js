// Ekler elle yazıldı: "Steam'de" ama "GOG'da".
export const STORES = {
  steam: { label: 'Steam', at: "Steam'de", go: "Steam'e git", than: "Steam'e göre" },
  gog: { label: 'GOG', at: "GOG'da", go: "GOG'a git", than: "GOG'a göre" },
  epic: { label: 'Epic Games', at: "Epic'te", go: "Epic'e git", than: "Epic'e göre" },
  gmg: { label: 'Green Man Gaming', at: "Green Man Gaming'de", go: "GMG'ye git", than: "Green Man Gaming'e göre", kind: 'Steam anahtarı' },
  xbox: { label: 'Xbox', at: "Xbox'ta", go: "Xbox'a git", than: "Xbox'a göre" },
};

// Aynı oyunun PC ve konsol sürümü ayrı ürünlerdir, fiyatları birbiriyle kıyaslanmaz.
export const PC_STORES = ['steam', 'gog', 'epic', 'gmg'];
export const CONSOLE_STORES = ['xbox'];
