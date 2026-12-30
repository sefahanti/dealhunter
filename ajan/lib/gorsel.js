// Paylaşım görseli: kararları 1080×1350 PNG'ye çizer (Instagram gönderi boyutu).
// satori yerleşimi SVG'ye, resvg de SVG'yi PNG'ye çevirir; tarayıcı gerekmez.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { formatTl, STORES } from './bicim.js';

const require = createRequire(import.meta.url);
const WIDTH = 1080;
const HEIGHT = 1350;

const COLORS = {
  text: '#ebf1f7', soft: '#aebdcd', muted: '#8a9db2', panel: '#1a2532', raised: '#243344', accent: '#ff7a2f',
  AL: { back: '#7fe3a9', text: '#04160b' },
  BEKLE: { back: '#ff7a2f', text: '#200d02' },
};

// Türkçe harfler latin-ext dosyasında olduğu için her kalınlık iki dosyadan okunur
const loadFonts = () =>
  Promise.all(
    [500, 700, 800].flatMap((weight) =>
      ['latin', 'latin-ext'].map(async (part) => ({
        name: part === 'latin' ? 'Archivo' : 'Archivo Ek',
        weight,
        style: 'normal',
        data: await readFile(require.resolve(`@fontsource/archivo/files/archivo-${part}-${weight}-normal.woff`)),
      })),
    ),
  );

// Kapak indirilemezse yerine düz kutu çizilir, görsel yine de çıkar
async function loadCover(address) {
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(15_000) });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    return `data:${type.split(';')[0]};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

// satori kenar boşluğunu genişliğe ekler; border-box olmadan görsel taşar
const box = (style, ...children) => ({
  type: 'div',
  props: { style: { display: 'flex', boxSizing: 'border-box', ...style }, children: children.filter(Boolean) },
});
const text = (style, value) => ({ type: 'div', props: { style: { display: 'block', ...style }, children: value } });
const oneLine = { overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' };

const logo = (size) => ({
  type: 'svg',
  props: {
    width: size, height: size, viewBox: '0 0 32 32', fill: 'none', stroke: COLORS.accent, strokeWidth: 3, strokeLinecap: 'round',
    children: [
      { type: 'circle', props: { cx: 16, cy: 16, r: 9.5 } },
      { type: 'path', props: { d: 'M16 2v7M16 23v7M2 16h7M23 16h7' } },
      { type: 'circle', props: { cx: 16, cy: 16, r: 2.6, fill: COLORS.accent, stroke: 'none' } },
    ],
  },
});

function row({ title, verdict, price, store, cut, cover }, height) {
  const badge = COLORS[verdict];
  const coverHeight = height - 20;
  const coverWidth = Math.round((coverHeight * 460) / 215);
  return box(
    { height, alignItems: 'center', gap: 22, padding: 10, borderRadius: 10, background: COLORS.panel },
    cover
      ? { type: 'img', props: { src: cover, width: coverWidth, height: coverHeight, style: { borderRadius: 5, objectFit: 'cover' } } }
      : box({ width: coverWidth, height: coverHeight, borderRadius: 5, background: COLORS.raised }),
    box(
      { flexDirection: 'column', flex: 1, minWidth: 0 },
      text({ fontSize: 31, fontWeight: 700, lineHeight: 1.35, ...oneLine }, title), // daha dar satırda ş ve ç'nin kuyruğu kesiliyor
      box(
        { alignItems: 'baseline', gap: 12, fontSize: 24, lineHeight: 1.3, color: COLORS.soft },
        text({ flexShrink: 0, whiteSpace: 'nowrap', fontWeight: 700, color: COLORS.text }, formatTl(price)),
        text({ ...oneLine }, STORES[store] + (cut > 0 ? ` · normalden %${cut} ucuz` : '')),
      ),
    ),
    box(
      { width: 140, height: 58, marginRight: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 8, background: badge.back },
      text({ fontSize: 30, fontWeight: 800, color: badge.text }, verdict),
    ),
  );
}

export async function drawShareImage({ headline, date, games, address }) {
  const [fonts, covers] = await Promise.all([loadFonts(), Promise.all(games.map((game) => loadCover(game.cover)))]);
  const rowHeight = Math.min(124, Math.floor((900 - (games.length - 1) * 12) / games.length));
  const page = box(
    {
      width: WIDTH, height: HEIGHT, flexDirection: 'column', padding: '56px 56px 48px',
      background: 'linear-gradient(#1b2939, #121a24 60%)', color: COLORS.text, fontFamily: 'Archivo, "Archivo Ek"', fontWeight: 500,
    },
    box(
      { alignItems: 'center', justifyContent: 'space-between' },
      box({ alignItems: 'center', gap: 14 }, logo(44), text({ fontSize: 34, fontWeight: 800 }, 'dealhunter')),
      text({ fontSize: 26, color: COLORS.muted }, date),
    ),
    text({ marginTop: 34, fontSize: 82, fontWeight: 800, lineHeight: 1, letterSpacing: -2 }, 'Al mı, bekle mi?'),
    text({ marginTop: 16, fontSize: 31, lineHeight: 1.3, color: COLORS.soft }, headline),
    box({ flexDirection: 'column', gap: 12, marginTop: 30 }, ...games.map((game, i) => row({ ...game, cover: covers[i] }, rowHeight))),
    box(
      { marginTop: 'auto', justifyContent: 'space-between', alignItems: 'center', fontSize: 25, color: COLORS.muted },
      text({ fontWeight: 700, color: COLORS.accent }, address),
      text({}, 'Türkiye fiyatları, 5 mağaza'),
    ),
  );
  const svg = await satori(page, { width: WIDTH, height: HEIGHT, fonts });
  return { png: new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng(), covers: covers.filter(Boolean).length };
}
