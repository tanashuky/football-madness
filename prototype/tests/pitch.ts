// Tesis agaclarinin motora giden girdileri (20 Aralik 2026): ev sahibinin zemini (TeamIn.pitch) ve mac ici uyum suresi (TeamIn.adaptMin).
// Kullanim: node --experimental-strip-types tests/pitch.ts
import { createMatch, makeTeam, NAMES_B, P, setTactic, simulate, replayOf, verifyReplay, weatherOf, type Weather } from '../src/engine.ts';
let fails = 0; const ok = (n: string, c: boolean, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, c ? '' : x); };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const mk = (home: boolean, extra: any = {}) => { const t: any = makeTeam('A', 'AAA', 60); if (home) t.home = true; Object.assign(t, extra); return t; };
const away = (extra: any = {}) => { const t: any = makeTeam('B', 'BBB', 60, {}, NAMES_B); Object.assign(t, extra); return t; };
const F = ['fric', 'rest', 'skid', 'ctrl', 'speed', 'accel'] as const;
for (const w of ['rain', 'snow'] as Weather[]) {
  const base = weatherOf(w, 77);
  const plain = createMatch(mk(true), away(), 77, { weather: w }).wx;
  ok(`${w}: zemin girdisi yokken hava degismez`, F.every((f) => near(plain[f], base[f])) && near(plain.ctrlV, base.ctrlV) && near(plain.injury, base.injury));
  const half = createMatch(mk(true, { pitch: { [w]: 0.5 } }), away(), 77, { weather: w }).wx;
  ok(`${w}: ev sahibinin zemini etkisini yariya indirir (surtunme, sekme, kayma, kontrol, hiz, ivme)`, F.every((f) => near(half[f], 1 + (base[f] - 1) * 0.5)) && near(half.ctrlV, base.ctrlV * 0.5), JSON.stringify([half, base]));
  ok(`${w}: ruzgar, kondisyon ve sakatlik carpani ayni kalir`, JSON.stringify([half.wind, half.drain, half.injury, half.sigma]) === JSON.stringify([base.wind, base.drain, base.injury, base.sigma]), JSON.stringify([half.wind, half.drain, half.injury, half.sigma, base.wind, base.drain, base.injury, base.sigma]));
  const other = createMatch(mk(true, { pitch: { [w === 'rain' ? 'snow' : 'rain']: 0.5 } }), away(), 77, { weather: w }).wx;
  ok(`${w}: diger havanin dugumu bu havayi etkilemez`, F.every((f) => near(other[f], base[f])));
  const awayPitch = createMatch(mk(true), away({ pitch: { [w]: 0.5 } }), 77, { weather: w }).wx;
  ok(`${w}: deplasman takiminin zemin girdisi okunmaz`, F.every((f) => near(awayPitch[f], base[f])));
}
{ const base = weatherOf('snow', 5); const inj = createMatch(mk(true, { pitch: { inj: 0.85 } }), away(), 5, { weather: 'snow' }).wx; const clear = createMatch(mk(true, { pitch: { inj: 0.85 } }), away(), 5, {}).wx;
  ok('hibrit cim: sakatlik carpani x0,85 (karda ve acik havada)', near(inj.injury, base.injury * 0.85) && near(clear.injury, weatherOf(undefined, 5).injury * 0.85), `${inj.injury} ${base.injury}`);
  ok('acik havada zemin girdisi top fizigini degistirmez', F.every((f) => near(clear[f], weatherOf(undefined, 5)[f]))); }
{ const st = createMatch(mk(true, { adaptMin: 3 }), away(), 9, {}); st.clock = 600; setTactic(st, 0, { press: 5 } as any); setTactic(st, 1, { press: 5 } as any);
  ok('Veri merkezi: taktik degisince uyum suresi 3 dakika (digeri 5)', near(st.adaptUntil[0] - 600, 180) && near(st.adaptUntil[1] - 600, P.adaptMin * 60), JSON.stringify(st.adaptUntil)); }
{ P.clockRate = 9; P.dt = 0.1; const st = simulate(mk(true, { pitch: { rain: 0.5, inj: 0.85 }, adaptMin: 3, TM: 80, stadium: 6 }), away(), 4321, { weather: 'rain' }); const rep = replayOf(st)!; const v = verifyReplay(rep);
  ok('tekrar kaydi zemin girdisiyle de dogrulanir (deterministik)', v.ok && v.score[0] === st.stats[0].goals && v.score[1] === st.stats[1].goals, JSON.stringify(v)); }
console.log(fails ? `${fails} BASARISIZ` : 'hepsi gecti'); process.exit(fails ? 1 : 0);
