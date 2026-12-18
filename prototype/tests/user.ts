// Kullanici kontrolu senaryolari (motor): cift basis, ver-kac, erken tekrar, farkli tus, guvenli kisa pas, bos topa yonelme.
// Kullanim: node --experimental-strip-types tests/user.ts
import { createMatch, step, setControl, setInput, controlledPlayer, makeTeam, NAMES_B, P, DBG } from '../src/engine.ts';
P.dt = 0.05; P.playSpeed = 1.3; P.clockRate = 90 / (10 * 1.3);
const hyp = Math.hypot;
const res: Record<string, number> = {};
const inc = (k: string, n = 1) => { res[k] = (res[k] || 0) + n; };
const d0 = (k: string) => DBG[k] || 0;
for (let m = 0; m < 6; m++) {
  const st = createMatch(makeTeam('A', 'AAA', 62), makeTeam('B', 'BBB', 60, {}, NAMES_B), 500 + m * 31);
  setControl(st, 0, 'team', 1, 1, { autoSwitch: true });
  let phase = 0, t0 = 0, passer: any = null, recv: any = null, mode = 0, trial = 0, px0 = 0;
  const base = { ...DBG };
  let guard = 0;
  while (!st.done && guard++ < 60000) {
    const cp = controlledPlayer(st, 0);
    let inp: any = { mx: 0, my: 0, sprint: false, press: false, gkRush: false };
    const own = st.owner && st.owner.side === 0 && st.owner === cp;
    const open = st.t >= st.restartUntil && !st.pending && !(st as any).spWait && st.restartKind === '';
    if (phase === 0 && own && open && cp && cp.pos !== 'GK') {
      // one dogru kos; 8-22 m ileride koni icinde arkadas varsa kisa pas
      const fx = 1, fy = 0; // side 0 ilk yarida +x'e hucum eder (FLIP ikinci yarida degisir): yonu takim arkadasina gore sec
      let best: any = null, bd = 1e9;
      for (const q of st.players) { if (q.side !== 0 || q.off || q === cp || q.pos === 'GK') continue; const d = hyp(q.x - cp.x, q.y - cp.y); if (d > 8 && d < 22 && d < bd) { bd = d; best = q; } }
      mode = trial % 4;
      if (mode === 3) {
        // konide (+-25 derece) kimsenin olmadigi bir yon bul, o yone kisa dokunus
        let dir: [number, number] | null = null;
        for (let a = 0; a < 6.28 && !dir; a += 0.4) { const ux = Math.cos(a), uy = Math.sin(a); const any = st.players.some((q) => { if (q.side !== 0 || q.off || q === cp) return false; const d = hyp(q.x - cp.x, q.y - cp.y) || 1; return d < 40 && ((q.x - cp.x) * ux + (q.y - cp.y) * uy) / d > 0.9; }); if (!any) dir = [ux, uy]; }
        if (dir) { const g0 = d0('upass_tap_guvenli'), b0 = d0('upass_tap_bos'); inp = { ...inp, mx: dir[0], my: dir[1], act: 'pass', tap: true, power: 0.3 }; phase = 7; t0 = st.t; trial++; (st as any)._g = [g0, b0]; inc('bos_koni_denemesi'); }
        else inp.mx = 0.6;
      } else if (mode === 2) {
        let far: any = null, fd = 0;
        for (const q of st.players) { if (q.side !== 0 || q.off || q === cp || q.pos === 'GK') continue; const d = hyp(q.x - cp.x, q.y - cp.y); if (d > 26 && d < 40 && d > fd) { fd = d; far = q; } }
        if (far) { const ux = (far.x - cp.x) / fd, uy = (far.y - cp.y) / fd; inp = { ...inp, mx: ux, my: uy, act: 'pass', tap: false, power: Math.min(1, (fd - 8) / 32), ax: ux, ay: uy, curve: 0 }; passer = cp; recv = far; phase = 1; t0 = st.t; trial++; inc('uzun_pas_denemesi'); }
        else inp.mx = 0.6;
      } else if (best) { const ux = (best.x - cp.x) / bd, uy = (best.y - cp.y) / bd; inp = { ...inp, mx: ux, my: uy, act: 'pass', tap: true, power: 0.3 }; passer = cp; recv = best; phase = 1; t0 = st.t; trial++; px0 = cp.x; inc('pas_denemesi'); }
      else inp.mx = 0.6;
    } else if (phase === 1) {
      // top ayaktan cikana kadar bekle (donus gecikmesi); hemen ardindan cift basis
      if (!st.owner && st.ball.kicker === passer && !(st as any)._w) { (st as any)._w = 2; }
      else if ((st as any)._w && --(st as any)._w === 0) { const b = d0('cift_basis_atildi'); if (mode !== 2) inp = { ...inp, act: 'pass', tap: true, power: 0.3 }; phase = 2; t0 = st.t; (st as any)._b = mode !== 2 ? b : 1e9; if (mode !== 2) inc('cift_basis_denemesi'); }
      else if (st.t - t0 > 1.5) phase = 0;
    } else if (phase === 2) {
      if (d0('cift_basis_atildi') > (st as any)._b) { inc('cift_basis_suzuldu'); (st as any)._b = 1e9; }
      const el = st.t - t0;
      if (st.owner || st.ball.kicker !== passer) { phase = 0; }
      else if (el >= 0.2 * 1.3 && mode === 0) { // ver-kac: Ara
        const b = d0('verkac_basladi'); inp = { ...inp, act: 'through', tap: true, power: 0.3 }; phase = 3; (st as any)._v = b; inc('verkac_denemesi');
      } else if (el >= 0.2 * 1.3 && mode === 1) { // farkli tus: sut
        inp = { ...inp, act: 'shoot', tap: true, power: 0.4 }; phase = 5; inc('farkli_tus_denemesi');
      } else if (el >= 0.46 * 1.3 && mode === 2) { // ayni tus, gec: yakinsa kabul, uzaksa erken
        const b1 = d0('erken_tekrar_atildi'); inp = { ...inp, act: 'pass', tap: true, power: 0.3 }; phase = 6; (st as any)._e = b1; inc('ayni_tus_denemesi');
      } else if (mode === 3) phase = 0;
    } else if (phase === 3) {
      if (d0('verkac_basladi') > (st as any)._v) { inc('verkac_basladi'); phase = 4; t0 = st.t; (st as any)._d = d0('verkac_donus'); (st as any)._px = passer.x; } else phase = 0;
    } else if (phase === 4) {
      if (d0('verkac_donus') > (st as any)._d && !(st as any)._seen) { inc('verkac_donus'); (st as any)._seen = true; inc('kosu_metre', Math.abs(passer.x - (st as any)._px)); }
      if (st.owner === passer && (st as any)._seen) { inc('verkac_tamam'); phase = 0; (st as any)._seen = false; }
      else if ((st as any)._seen && st.events.length && st.events[st.events.length - 1].type === 'offside' && !(st as any)._off) { (st as any)._off = 1; inc('verkac_ofsayt'); }
      else if (st.t - t0 > 6 || (st.owner && st.owner.side === 1)) { if ((st as any)._seen) inc('verkac_kayip'); else inc('verkac_donus_olmadi'); phase = 0; (st as any)._seen = false; (st as any)._off = 0; }
    } else if (phase === 7) {
      if (st.t - t0 > 0.6) { const [g0, b0] = (st as any)._g; if (d0('upass_tap_guvenli') > g0) inc('bos_koni_guvenli'); else if (d0('upass_tap_bos') > b0) inc('bos_koni_bosa'); else inc('bos_koni_diger'); phase = 0; }
    } else if (phase === 5) {
      const c0 = (st.control[0] as any); if (c0 && c0.pre && c0.pre.act === 'shoot') inc('farkli_tus_kabul'); phase = 0;
    } else if (phase === 6) {
      const c0 = (st.control[0] as any);
      if (d0('erken_tekrar_atildi') > (st as any)._e) inc('ayni_tus_erken_atildi'); else if (c0 && c0.pre && c0.pre.act === 'pass') inc('ayni_tus_kabul'); else inc('ayni_tus_diger');
      phase = 0;
    } else if (!own && cp && !st.owner && open) {
      // sahipsiz top: joystick topa dogru kabaca (30 derece sapmayla) itilir
      const bx = st.ball.x - cp.x, by = st.ball.y - cp.y, bd = hyp(bx, by) || 1; const a = Math.atan2(by, bx) + 0.5; inp.mx = Math.cos(a); inp.my = Math.sin(a);
    } else if (own) inp.mx = 0.5;
    setInput(st, 0, inp);
    step(st);
  }
  for (const k of ['cift_basis_atildi', 'erken_tekrar_atildi', 'verkac_basladi', 'verkac_donus', 'bos_top_yonelme', 'upass_tap', 'upass_tap_guvenli', 'upass_tap_bos', 'pre_ilk_dokunus', 'ilk_dokunus_ayakta', 'eski_aksiyon_atildi']) inc('dbg_' + k, (DBG[k] || 0) - (base[k] || 0));
  inc('gol_a', st.stats[0].goals); inc('gol_b', st.stats[1].goals);
}
console.log(Object.entries(res).map(([k, v]) => `${k}=${Math.round(v * 10) / 10}`).join('\n'));
