// Sitedeki türler. Numaralar Steam'in etiket numaralarıdır; yakın etiketler tek türde toplanır.
import { slugify } from './slug.js';

export const GENRES = [
  ['Aksiyon', 19],
  ['Macera', 21],
  ['RYO', 122, 4231, 4474],
  ['Strateji', 9, 1741],
  ['Simülasyon', 599],
  ['Açık Dünya', 1695],
  ['Hayatta Kalma', 1662, 1100689],
  ['Korku', 1667, 1721, 3978],
  ['FPS', 1663],
  ['TPS', 3814],
  ['Yarış', 699, 1644],
  ['Spor', 701],
  ['Hikâye Odaklı', 1742],
  ['Souls-like', 29482],
  ['Roguelike', 1716, 3959, 42804],
  ['Bulmaca', 1664],
  ['Platform', 1625],
  ['Metroidvania', 1628],
  ['Dövüş', 1743],
  ['Gizlilik', 1687],
  ['Savaş', 1678, 4168, 4150],
  ['Zombi', 1659],
  ['Bilim Kurgu', 3942],
  ['Fantastik', 1684, 4604],
  ['Şehir Kurma', 4328],
  ['Yönetim', 12472],
  ['Çiftçilik', 87918],
  ['Sandbox', 3810],
  ['Üretim', 1702, 1643],
  ['Sıra Tabanlı', 1677, 4325],
  ['GZS', 1676],
  ['Büyük Strateji', 4364],
  ['Kart Oyunu', 1666, 32322],
  ['Kule Savunması', 1645],
  ['MMO', 128, 1754],
  ['Battle Royale', 176981],
  ['Anime', 4085],
  ['Görsel Roman', 3799],
  ['Piksel', 3964],
  ['Bağımsız', 492],
  ['Aile Dostu', 5350],
  ['Rahatlatıcı', 1654],
  ['VR', 21978],
].map(([name, ...tags]) => ({ name, slug: slugify(name), tags }));

const byTag = new Map(GENRES.flatMap((genre) => genre.tags.map((tag) => [tag, genre.name])));
const bySlug = new Map(GENRES.map((genre) => [genre.slug, genre]));

// Etiketler oyuna ne kadar uyduğuna göre sıralı gelir, sıra korunur.
export const genreNames = (tagIds = []) => [...new Set(tagIds.map((tag) => byTag.get(tag)).filter(Boolean))];

export const findGenre = (slug) => bySlug.get(slug) ?? null;
