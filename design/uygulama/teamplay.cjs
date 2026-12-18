// Team play duman denemesi (klavyeyle): pas, çift basış, ver-kaç (Pas sonra Ara), boş topa yönelme; girdiler motora doğru gidiyor mu
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: 1100, height: 520 }, deviceScaleFactor: 1 }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  await pg.evaluate(() => { const s = window.FM.store.db.settings; s.mode = 'team'; s.keys = 'arrows'; window.FM.go('mm', {}); }); await sleep(300);
  await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="team"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(600);
  const dbg = () => pg.evaluate(async () => { const E = await import('./js/engine/engine.js'); const o = {}; for (const k of ['cift_basis_atildi', 'verkac_basladi', 'verkac_donus', 'bos_top_yonelme', 'upass_tap', 'upass_tap_guvenli', 'erken_tekrar_atildi', 'pre_ilk_dokunus']) o[k] = E.DBG[k] || 0; return o; });
  const info = () => pg.evaluate(() => { const st = window.FM.sim.state(); if (!st) return null; const c = st.control[0]; const cp = c && c.player; return { own: !!(st.owner && cp && st.owner === cp), loose: !st.owner, flight: !st.owner && !!st.ball.kicker && st.ball.kicker.side === 0, oneTwo: !!(c && c.oneTwo), pre: c && c.pre ? c.pre.act : null, half: st.half, done: st.done, assist: c ? c.assistPass : -1, right: (st.half % 2 === 1) }; });
  const d0 = await dbg(); let sawOneTwo = 0, passes = 0; const t0 = Date.now(); let i0 = await info();
  ok('Team play başladı, pas yardımı Kısmi', !!i0 && i0.assist === 1, JSON.stringify(i0));
  while (Date.now() - t0 < 70000) {
    const i = await info(); if (!i || i.done) break;
    const fwd = i.right ? 'ArrowRight' : 'ArrowLeft';
    if (await pg.evaluate(() => { const b = document.getElementById('mTacBox'); return b && !b.hidden; })) { const c = await pg.$('#tClose'); if (c) await c.click(); await sleep(200); continue; }
    if (i.own) {
      await pg.keyboard.down(fwd); await sleep(350);
      // kısa pas (bas-çek), hemen ardından çift basış, sonra top yoldayken Ara (ver-kaç)
      await pg.keyboard.down('KeyS'); await sleep(60); await pg.keyboard.up('KeyS'); passes++;
      await sleep(140); await pg.keyboard.down('KeyS'); await sleep(50); await pg.keyboard.up('KeyS');
      await sleep(260); await pg.keyboard.down('KeyW'); await sleep(60); await pg.keyboard.up('KeyW');
      for (let k = 0; k < 8; k++) { await sleep(90); const j = await info(); if (j && j.oneTwo) { sawOneTwo++; break; } }
      await pg.keyboard.up(fwd); await sleep(500);
    } else if (i.loose) { await pg.keyboard.down(fwd); await sleep(300); await pg.keyboard.up(fwd); }
    else { await pg.keyboard.down('KeyD'); await sleep(400); await pg.keyboard.up('KeyD'); }
  }
  const d1 = await dbg(); const diff = {}; for (const k in d1) diff[k] = d1[k] - d0[k];
  console.log('  pas denemesi:', passes, '· sayaçlar:', JSON.stringify(diff));
  ok('kısa paslar motora ulaştı', diff.upass_tap + diff.upass_tap_guvenli > 0);
  ok('çift basış süzüldü', diff.cift_basis_atildi > 0, String(diff.cift_basis_atildi));
  ok('ver-kaç başladı (Pas, top yoldayken Ara)', diff.verkac_basladi > 0 && sawOneTwo > 0, `${diff.verkac_basladi} / görülen ${sawOneTwo}`);
  ok('ver-kaç dönüş pası oynandı', diff.verkac_donus > 0, String(diff.verkac_donus));
  await pg.screenshot({ path: DIR + '/shots2/tp-end.png' });
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
