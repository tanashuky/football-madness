// Esitlik bozma turleri: uzatma + penaltilar (kupa), altin gol, dogrudan penaltilar; tekrar dogrulamasi.
// Kullanim: node --experimental-strip-types tests/tie.ts
import { simulate, makeTeam, NAMES_B, P, replayOf, verifyReplay, createMatch, step } from '../src/engine.ts';
P.clockRate = 90 / 4; P.dt = 0.1; (P as any).playSpeed = 1;
for (const tie of ['extra', 'golden', 'pens'] as const) {
  let n = 0, lvl90 = 0, pens = 0, etGoals = 0, halves: Record<number, number> = {}, bad = 0, goldenLate = 0;
  for (let i = 0; i < 40; i++) {
    const st = createMatch(makeTeam('A', 'AAA', 60), makeTeam('B', 'BBB', 60, {}, NAMES_B), 3100 + i * 17, { knockout: true, tie });
    let g90: [number, number] | null = null; let guard = 0;
    while (!st.done && guard++ < 200000) { const h0 = st.half; step(st); if (h0 === 2 && (st.half === 3 || st.done) && !g90) g90 = [st.stats[0].goals, st.stats[1].goals]; }
    n++; halves[st.half] = (halves[st.half] || 0) + 1;
    const g = st.stats; const level = g[0].goals === g[1].goals;
    if (g90 && g90[0] === g90[1]) lvl90++;
    if (st.shootout) pens++;
    if (level && !st.shootout) bad++;
    if (st.shootout && st.shootout[0] === st.shootout[1]) bad++;
    if (tie === 'pens' && st.half > 2) bad++;
    if (tie === 'golden' && st.half >= 3 && !level) { const eg = g[0].goals + g[1].goals - (g90 ? g90[0] + g90[1] : 0); if (eg !== 1) goldenLate++; }
    if (i === 0) { const r = replayOf(st); if (r) { const v = verifyReplay(r); if (!v.ok) bad += 100; } }
  }
  console.log(`${tie}: ${n} maç · 90 dk sonunda eşit ${lvl90} · penaltıya giden ${pens} · bittiği yarı ${JSON.stringify(halves)} · altın golde fazla gol ${goldenLate} · hata ${bad}`);
}
