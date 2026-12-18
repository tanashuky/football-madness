// Hava durumunun bot-bot maclara etkisi: tur basina N mac (esit takimlar). Kullanim: node --experimental-strip-types tests/weather.ts clear,rain 60 [dakika]
import { simulate, makeTeam, NAMES_B, P, replayOf, verifyReplay } from '../src/engine.ts';
const kinds = (process.argv[2] || 'clear,rain,snow,wind,heat').split(','), N = Number(process.argv[3] || 60), minutes = Number(process.argv[4] || 15);
P.clockRate = 90 / minutes; P.dt = 0.1; (P as any).playSpeed = 1;
for (const w of kinds) {
  let g = 0, sh = 0, ot = 0, pas = 0, pok = 0, inj = 0, k = 0, kn = 0, z = 0, co = 0, off = 0, fo = 0, xg = 0, bad = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const st = simulate(makeTeam('A', 'AAA', 60), makeTeam('B', 'BBB', 60, {}, NAMES_B), 9000 + i * 7, { weather: w as any });
    const [a, b] = st.stats; const tg = a.goals + b.goals; g += tg; if (!tg) z++;
    sh += a.shots + b.shots; ot += a.onTarget + b.onTarget; pas += a.passes + b.passes; pok += a.passesOk + b.passesOk; inj += a.injuries + b.injuries; co += a.corners + b.corners; off += a.offsides + b.offsides; fo += a.fouls + b.fouls; xg += a.xg + b.xg;
    for (const p of st.players) if (!p.off && p.pos !== 'GK') { k += p.k; kn++; }
    if (i < 2) { const r = replayOf(st); if (r) { const v = verifyReplay(r); if (!v.ok || (w !== 'clear' && r.weather !== w)) bad++; } }
  }
  console.log(`${w.padEnd(5)} gol ${(g / N).toFixed(2)} · 0-0 %${Math.round((100 * z) / N)} · şut ${(sh / N).toFixed(1)} (isabet ${(ot / N).toFixed(1)}) · xG ${(xg / N).toFixed(2)} · pas ${(pas / N).toFixed(0)} isabet %${((100 * pok) / pas).toFixed(1)} · korner ${(co / N).toFixed(1)} · ofsayt ${(off / N).toFixed(1)} · faul ${(fo / N).toFixed(1)} · sakatlık ${(inj / N).toFixed(2)} · maç sonu kondisyon ${(k / kn).toFixed(1)} · tekrar hatası ${bad} (${N} maç, ${((Date.now() - t0) / 1000).toFixed(0)} sn)`);
}
