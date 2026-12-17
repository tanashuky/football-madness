// Arma ve forma cizimi (SVG). Kulubun iki rengi, arma bicimi/deseni ve forma deseninden uretilir; resim dosyasi yoktur.
// Bicim ya da desen secilmemis kuluplerde (botlar, eski kayitlar) kulup adindan degismez bir secim turetilir.
import { Raw, esc, raw } from './html.js';

export interface CrestSpec { shape: number; pat: number }
export interface KitSpec { pat: number }
export interface Badge { name: string; short?: string; color: string; color2: string; crest?: CrestSpec; kit?: KitSpec }

// kurulumdaki hazir palet
export const PALETTE: string[] = ['#d2433d', '#a3202c', '#e67e22', '#f2c230', '#2f8f4e', '#1c6a47', '#1fa7a0', '#6fa8ff', '#3b6fd6', '#1d3f8f', '#7d4bc2', '#d94f9c', '#8a5a2b', '#14181a', '#8d979c', '#f3efe4'];
const SHAPES: string[] = [
  'M50 4 L92 16 V50 C92 74 74 90 50 97 C26 90 8 74 8 50 V16 Z', // klasik kalkan
  'M50 4 A46 46 0 1 1 49.9 4 Z', // yuvarlak
  'M10 8 H90 V46 C90 72 70 88 50 97 C30 88 10 72 10 46 Z', // duz ustlu kalkan
  'M50 4 L90 26 V74 L50 96 L10 74 V26 Z', // altigen
  'M10 20 L30 8 L50 20 L70 8 L90 20 V52 C90 74 72 90 50 97 C28 90 10 74 10 52 Z', // tacli kalkan
  'M50 4 C74 4 88 22 88 50 C88 78 74 96 50 96 C26 96 12 78 12 50 C12 22 26 4 50 4 Z', // oval
  'M26 8 H74 A18 18 0 0 1 92 26 V74 A18 18 0 0 1 74 92 H26 A18 18 0 0 1 8 74 V26 A18 18 0 0 1 26 8 Z', // koseli rozet
  'M50 3 L95 50 L50 97 L5 50 Z', // baklava
];
export const CREST_SHAPES = SHAPES.length, CREST_PATS = 6, KIT_PATS = 5;
const HEX = /^#[0-9a-f]{6}$/i;
const safe = (c: string | undefined, d: string) => (c && HEX.test(c) ? c : c && /^#[0-9a-f]{3}$/i.test(c) ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : d);
const rgb = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const lum = (c: string) => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const near = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 70; };
export const inkOn = (c: string) => (lum(safe(c, '#888888')) > 0.6 ? '#14181a' : '#ffffff');
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function crestOf(b: Badge): CrestSpec {
  if (b.crest && Number.isFinite(b.crest.shape) && Number.isFinite(b.crest.pat)) return { shape: ((b.crest.shape % CREST_SHAPES) + CREST_SHAPES) % CREST_SHAPES, pat: ((b.crest.pat % CREST_PATS) + CREST_PATS) % CREST_PATS };
  const h = hash(b.name || 'x'); return { shape: h % CREST_SHAPES, pat: (h >>> 5) % CREST_PATS };
}
export function kitOf(b: Badge): KitSpec {
  if (b.kit && Number.isFinite(b.kit.pat)) return { pat: ((b.kit.pat % KIT_PATS) + KIT_PATS) % KIT_PATS };
  return { pat: (hash(b.name || 'x') >>> 9) % KIT_PATS };
}
let uid = 0;
function pattern(pat: number, c2: string): string {
  if (pat === 1) return `<rect x="50" y="0" width="50" height="100" fill="${c2}"/>`; // yarim
  if (pat === 2) return [8, 30, 52, 74].map((x) => `<rect x="${x + 10}" y="0" width="11" height="100" fill="${c2}"/>`).join(''); // cubuk
  if (pat === 3) return `<path d="M-10 8 L8 -10 L110 92 L92 110 Z" fill="${c2}"/>`; // kusak (capraz)
  if (pat === 4) return `<rect x="0" y="38" width="100" height="24" fill="${c2}"/>`; // yatay bant
  if (pat === 5) return `<path d="M0 22 L50 62 L100 22 V46 L50 86 L0 46 Z" fill="${c2}"/>`; // ok ucu
  return '';
}
// arma: size piksel; yazi (kisaltma) 34 pikselin altinda cizilmez
export function crestSvg(b: Badge, size: number, cls = ''): Raw {
  const c1 = safe(b.color, '#d2433d'); let c2 = safe(b.color2, '#ffffff'); const sp = crestOf(b); const id = 'cr' + (++uid);
  const edge = near(c1, c2) ? (lum(c1) > 0.5 ? '#14181a' : '#f3efe4') : c2; if (near(c1, c2)) c2 = edge;
  const txt = size >= 34 && b.short ? `<text x="50" y="${sp.shape === 7 ? 59 : 57}" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="${sp.shape === 7 ? 24 : 30}" letter-spacing="1" fill="${inkOn(c1)}" stroke="${c1}" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${esc(String(b.short).slice(0, 3).toLocaleUpperCase('tr'))}</text>` : '';
  return raw(`<svg class="crest ${cls}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}"><path d="${SHAPES[sp.shape]}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="100" height="100" fill="${c1}"/>${pattern(sp.pat, c2)}</g><path d="${SHAPES[sp.shape]}" fill="none" stroke="${edge}" stroke-width="${size < 34 ? 7 : 5}" stroke-linejoin="round"/>${size >= 34 ? `<path d="${SHAPES[sp.shape]}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.2" transform="translate(50 50) scale(.88) translate(-50 -50)"/>` : ''}${lum(edge) < 0.3 ? `<path d="${SHAPES[sp.shape]}" fill="none" stroke="rgba(232,238,232,.55)" stroke-width="${size < 34 ? 3 : 1.6}" stroke-linejoin="round" transform="translate(50 50) scale(1.04) translate(-50 -50)"/>` : ''}${txt}</svg>`);
}
const SHIRT = 'M30 8 L12 16 L2 36 L17 45 L24 34 V93 H76 V34 L83 45 L98 36 L88 16 L70 8 C66 16 58 20 50 20 C42 20 34 16 30 8 Z';
function kitPattern(pat: number, c2: string): string {
  if (pat === 1) return [6, 28, 50, 72].map((x) => `<rect x="${x + 6}" y="0" width="10" height="100" fill="${c2}"/>`).join(''); // cubuklu
  if (pat === 2) return `<rect x="50" y="0" width="50" height="100" fill="${c2}"/>`; // yarim
  if (pat === 3) return [26, 50, 74].map((y) => `<rect x="0" y="${y}" width="100" height="11" fill="${c2}"/>`).join(''); // yatay cizgili
  if (pat === 4) return `<path d="M14 100 L74 0 H92 L32 100 Z" fill="${c2}"/>`; // kusakli
  return '';
}
// forma: size piksel genislik; num verilirse gogus numarasi yazilir
export function kitSvg(b: Badge, size: number, num: number | string = '', cls = ''): Raw {
  const c1 = safe(b.color, '#d2433d'); let c2 = safe(b.color2, '#ffffff'); const sp = kitOf(b); const id = 'kt' + (++uid);
  const edge = near(c1, c2) ? (lum(c1) > 0.5 ? '#14181a' : '#f3efe4') : c2; if (near(c1, c2)) c2 = edge;
  const n = num !== '' ? `<text x="50" y="68" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="34" fill="${inkOn(c1)}" stroke="${c1}" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${esc(String(num))}</text>` : '';
  return raw(`<svg class="kit ${cls}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}"><path d="${SHIRT}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="100" height="100" fill="${c1}"/>${kitPattern(sp.pat, c2)}<path d="M30 8 C34 16 42 20 50 20 C58 20 66 16 70 8 L66 6 C62 12 57 15 50 15 C43 15 38 12 34 6 Z" fill="${edge}"/><path d="M2 36 L17 45 L20 40 L5 31 Z M98 36 L83 45 L80 40 L95 31 Z" fill="${edge}"/></g><path d="${SHIRT}" fill="none" stroke="${lum(c1) < 0.3 || lum(c2) < 0.3 ? 'rgba(232,238,232,.5)' : 'rgba(0,0,0,.35)'}" stroke-width="1.5" stroke-linejoin="round"/>${n}</svg>`);
}
// mac tuvalinde oyuncu diski icin desen: [ikinci renk, desen] (0 duz, 1 cubuk, 2 yarim, 3 yatay, 4 kusak)
export function kitPaint(b: Badge): { c1: string; c2: string; pat: number } { return { c1: safe(b.color, '#d2433d'), c2: safe(b.color2, '#ffffff'), pat: kitOf(b).pat }; }
