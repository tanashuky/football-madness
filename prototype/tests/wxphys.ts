// Hava durumunun top fizigine etkisi, kullanicinin gordugu vurus onizlemesi (previewKick) uzerinden: ayni vurus, farkli hava.
import { createMatch, makeTeam, NAMES_B, P, setControl, previewKick, step, type Weather } from '../src/engine.ts';
P.dt = 0.05; P.clockRate = 90 / (10 * 1.3); (P as any).playSpeed = 1.3;
const SEED = Number(process.argv[2] || 4242);
function prev(w: Weather, act: any, power: number, ax: number, ay: number, curve: number) {
  const st = createMatch(makeTeam('A', 'AAA', 60), makeTeam('B', 'BBB', 60, {}, NAMES_B), SEED, { weather: w });
  setControl(st, 0, 'team', 1, 1, { autoSwitch: true });
  let g = 0; while ((!st.owner || st.owner !== st.control[0]!.player) && g++ < 600) step(st);
  if (!st.owner || st.owner !== st.control[0]!.player) return null;
  const r = previewKick(st, 0, act, power, ax, ay, curve);
  if (!r) return null;
  const e = r.pts[r.pts.length - 1] as any, o = st.owner;
  let apex = 0; for (const q of r.pts as any[]) apex = Math.max(apex, q.z ?? 0);
  return { ex: e.x - o.x, ey: e.y - o.y, t: e.t ?? r.pts.length, apex, steps: g, wind: st.wx.wind };
}
const f = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(1);
let fail = 0; const ok = (n: string, c: boolean, x = '') => { if (!c) fail++; console.log(c ? '  ✓' : '  ✗', n, x); };
for (const [name, act, pw, ax, ay, cv] of [['yerden pas (tam güç, ileri)', 'pass', 1, 1, 0, 0], ['orta (güç 0,8, ileri)', 'cross', 0.8, 1, 0, 0], ['şut (tam güç, ileri)', 'shoot', 1, 1, 0, 0], ['falsolu orta (falso +1)', 'cross', 0.8, 1, 0, 1], ['falsolu orta (falso −1)', 'cross', 0.8, 1, 0, -1]] as any[]) {
  const base = prev('clear', act, pw, ax, ay, cv);
  if (!base) { console.log(name, ': önizleme yok'); continue; }
  console.log(`${name}: açık havada bitiş (${f(base.ex)}, ${f(base.ey)}) m, tepe ${base.apex.toFixed(1)} m`);
  for (const w of ['rain', 'snow', 'wind', 'heat'] as Weather[]) {
    const r = prev(w, act, pw, ax, ay, cv); if (!r) { console.log('   ', w, 'önizleme yok'); continue; }
    const dx = r.ex - base.ex, dy = r.ey - base.ey; const d0 = Math.hypot(base.ex, base.ey), d1 = Math.hypot(r.ex, r.ey);
    const wn = Math.hypot(r.wind[0], r.wind[1]); const along = wn ? (dx * r.wind[0] + dy * r.wind[1]) / wn : 0;
    console.log(`    ${w.padEnd(5)} bitiş (${f(r.ex)}, ${f(r.ey)}) · fark (${f(dx)}, ${f(dy)}) m · mesafe ${d1.toFixed(1)} m (açık ${d0.toFixed(1)})${wn ? ` · rüzgâr yönünde ${f(along)} m (rüzgâr ${r.wind.map((v) => v.toFixed(1)).join(', ')})` : ''}`);
    if (w === 'heat') ok('sıcak: top fiziği açık havayla aynı', Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9);
    if (w === 'wind' && act !== 'pass') ok('rüzgâr: havadan top rüzgâr yönünde sürüklenir', along > 0.3, f(along));
    if (w === 'wind' && act === 'pass') ok('rüzgâr: yerden pas neredeyse etkilenmez', Math.hypot(dx, dy) < 0.6, Math.hypot(dx, dy).toFixed(2));
    if (w === 'rain' && act === 'pass') ok('yağmur: yerden pas daha uzağa kayar', d1 > d0 + 0.5);
    if (w === 'snow' && act === 'pass') ok('kar: yerden pas daha erken durur', d1 < d0 - 1);
  }
}
console.log(fail ? `BAŞARISIZ: ${fail}` : 'HEPSİ GEÇTİ');
