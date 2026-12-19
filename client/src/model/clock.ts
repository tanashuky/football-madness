// Oyun saati: butun sayaclar (insaat, antrenman, scout, gunluk sinirlar, gorevler) cihaz saatini degil bu saati kullanir (karar 19 Aralik 2026).
// Varsayilan cihaz saatidir; istemci acilista core/clock.ts'teki sunucuya esitlenen saati baglar, boylece cihaz saati degistirilerek sayaclar oynanamaz.
let src: () => number = () => Date.now();
export const gameNow = (): number => src();
export const setGameClock = (f: () => number) => { src = f; };
// Oyun gunu cihazin saat dilimine bakmaz: herkes icin 00:00 TSI'de (UTC+3) doner. Hafta pazartesi baslar.
const TZ = 3 * 3600e3;
export function gameDate(now = gameNow()): { y: number; m: number; d: number; iso: string; week: string } {
  const g = new Date(now + TZ); const y = g.getUTCFullYear(), m = g.getUTCMonth() + 1, d = g.getUTCDate();
  const mon = new Date(Date.UTC(y, m - 1, d - ((g.getUTCDay() + 6) % 7)));
  return { y, m, d, iso: g.toISOString().slice(0, 10), week: `${mon.getUTCFullYear()}-${mon.getUTCMonth() + 1}-${mon.getUTCDate()}` };
}
export const gameDayKey = (now = gameNow()) => { const g = gameDate(now); return `${g.y}-${g.m}-${g.d}`; };
// Sure yazimi. Birimler dile gore baglanir (gun, saat, dakika, saniye). live: geri sayim, saniyesine kadar (2g 03:14:08 · 3:14:08 · 14:08).
let U = ['g', 's', 'dk', 'sn'];
export const setDurUnits = (u: string[]) => { if (u.length === 4) U = u; };
const p2 = (n: number) => String(n).padStart(2, '0');
export function fmtLeft(ms: number, live = false): string {
  const s = Math.max(0, Math.ceil(ms / 1000)); const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  if (live) return d ? `${d}${U[0]} ${p2(h)}:${p2(m)}:${p2(x)}` : h ? `${h}:${p2(m)}:${p2(x)}` : `${m}:${p2(x)}`;
  return d ? `${d}${U[0]} ${h}${U[1]}` : h ? `${h}${U[1]} ${m}${U[2]}` : m ? `${m}${U[2]}` : `${s}${U[3]}`;
}
