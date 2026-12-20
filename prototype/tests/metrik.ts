// Metrik duyarlılığı: eşit kadrolarda (aynı GG) uyum / taktik / fizik farkı maç sonucunu ne kadar değiştirir?
// Rakip verilmezse 60 / 60 / 60, GG 62; moral 70. İki takım iki yarı sahayı sırayla alır.
// Kullanım: node --experimental-strip-types tests/metrik.ts <etiket:U,T,F[,GG][/U,T,F[,GG]]> ... [--n 200] [--min 10]
import { simulate, makeTeam, NAMES_B, P } from '../src/engine.ts';
const args = process.argv.slice(2); const opt = (k: string, d: number) => { const i = args.indexOf('--' + k); return i >= 0 ? Number(args[i + 1]) : d; };
const N = opt('n', 200), MIN = opt('min', 10); const cells = args.filter((a) => a.includes(':'));
P.clockRate = 90 / MIN; P.dt = 0.1; (P as any).playSpeed = 1;
for (const cell of cells) {
  const [label, both] = cell.split(':'); const [spec, opp = '60,60,60,62'] = both.split('/'); const [U, T, F, GG = 62] = spec.split(',').map(Number); const [oU, oT, oF, oGG = 62] = opp.split(',').map(Number);
  let w = 0, d = 0, l = 0, gf = 0, ga = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const A = makeTeam('A', 'AAA', GG, { U, T, F, M: 70 }); const B = makeTeam('B', 'BBB', oGG, { U: oU, T: oT, F: oF, M: 70 }, NAMES_B);
    const flip = i % 2 === 1; const st = simulate(flip ? B : A, flip ? A : B, 7000 + i * 13, {});
    const a = st.stats[flip ? 1 : 0].goals, b = st.stats[flip ? 0 : 1].goals; gf += a; ga += b; if (a > b) w++; else if (a === b) d++; else l++;
  }
  const pct = (x: number) => ((100 * x) / N).toFixed(1).padStart(5);
  console.log(`${label.padEnd(14)} U/T/F ${U}/${T}/${F} GG ${GG} (rakip ${oU}/${oT}/${oF} GG ${oGG}) · ${N} maç · G ${pct(w)}% B ${pct(d)}% M ${pct(l)}% · puan/maç ${((3 * w + d) / N).toFixed(2)} · gol ${(gf / N).toFixed(2)}-${(ga / N).toFixed(2)} (fark ${((gf - ga) / N >= 0 ? '+' : '') + ((gf - ga) / N).toFixed(2)}) · ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
}
