// Mac suresine gore gol, 0-0 ve beraberlik oranlari (bot-bot). Kullanim: node --experimental-strip-types tests/dur.ts 4,6,10,15 80
import { simulate, makeTeam, NAMES_B, P } from '../src/engine.ts';
const mins = process.argv[2].split(',').map(Number), N = Number(process.argv[3]);
for (const m of mins) {
  P.clockRate = 90 / m; P.dt = 0.1; (P as any).playSpeed = 1;
  let g = 0, z = 0, sh = 0, dr = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) { const a = makeTeam('A', 'AAA', 60), b = makeTeam('B', 'BBB', 60, {}, NAMES_B); const st = simulate(a, b, 9000 + i * 7 + m); const [s0, s1] = st.stats; const tg = s0.goals + s1.goals; g += tg; if (tg === 0) z++; if (s0.goals === s1.goals) dr++; sh += s0.shots + s1.shots; }
  console.log(`${m} dk: maç başı gol ${(g / N).toFixed(2)}, 0-0 %${Math.round(100 * z / N)}, beraberlik %${Math.round(100 * dr / N)}, şut ${(sh / N).toFixed(1)} (${N} maç, ${((Date.now() - t0) / 1000).toFixed(0)} sn)`);
}
