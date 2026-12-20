// Penaltı düğmeleri (20 Aralık 2026): penaltıda normal düğmeler yerine Yukarı / Orta / Aşağı çıkar. Kalecide seçilen yere atlanır (seçim yoksa
// kaleci bot gibi tahmin eder); atan için köşe seçimi vuruşu yapar. Ayrıca güç göstergesi ve üst şeridin altındaki saha görüntüsü için ekran görüntüsü alır.
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8')); const [W, H] = (process.env.SIZE || '896x414').split('x').map(Number);
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  await pg.evaluate(() => { const s = window.FM.store.db.settings; s.mode = 'team'; window.FM.go('mm', {}); }); await sleep(300);
  await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="team"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(900);
  const E = (k) => pg.evaluate(async (k) => (await import('./js/engine/engine.js')).DBG[k] || 0, k);
  const btn = async (pick) => { const g = await pg.evaluate(() => { const cv = document.querySelector('canvas'); const r = cv.getBoundingClientRect(); const u = Math.max(0.8, Math.min(1.6, cv.clientWidth / 852)); const cs = getComputedStyle(document.getElementById('sa') || document.body); const sr = parseFloat(cs.paddingRight) || 0, sb = parseFloat(cs.paddingBottom) || 0; return { x: r.left + cv.clientWidth - sr - 112 * u, y: r.top + Math.min(cv.clientHeight / 2 + 16 * u, cv.clientHeight - sb - 112 * u), gap: 72 * u }; }); await pg.touchscreen.tap(g.x, g.y + pick * g.gap); };
  // 1) rakibin penaltısı: kaleci için düğmeler
  await pg.evaluate(() => { const st = window.FM.sim.state(); const tk = st.players.find((p) => p.side === 1 && !p.off && p.pos === 'ST') || st.players.find((p) => p.side === 1 && !p.off && p.pos !== 'GK'); st.pending = { kind: 'penalty', side: 1, at: st.t + 5, taker: tk }; });
  await sleep(700); await pg.screenshot({ path: `${DIR}/shots3/pen-kaleci-${W}.png` });
  const d0 = await E('kullanici_kaleci_atladi'); await btn(1); await sleep(300); await pg.screenshot({ path: `${DIR}/shots3/pen-kaleci-secildi-${W}.png` });
  let guard = 0; while (guard++ < 40 && (await pg.evaluate(() => { const st = window.FM.sim.state(); return !!(st.pending && st.pending.kind === 'penalty'); }))) await sleep(300);
  await sleep(400); const d1 = await E('kullanici_kaleci_atladi'); const pk = await pg.evaluate(() => { const st = window.FM.sim.state(); return { pkY: st.ball.pkY, ev: st.events.filter((e) => e.type === 'penalty' || e.type === 'goal' || e.type === 'save').length }; });
  ok('kaleci: Aşağı seçildi, kaleci o köşeye atladı (motor kaydı)', d1 === d0 + 1, `${d0} → ${d1} ${JSON.stringify(pk)}`);
  // 2) seçim yapılmazsa kaleci kendisi tahmin eder (ortada kalmaz)
  await sleep(2500); await pg.evaluate(() => { const st = window.FM.sim.state(); const tk = st.players.find((p) => p.side === 1 && !p.off && p.pos !== 'GK'); st.pending = { kind: 'penalty', side: 1, at: st.t + 2, taker: tk }; });
  guard = 0; while (guard++ < 40 && (await pg.evaluate(() => { const st = window.FM.sim.state(); return !!(st.pending && st.pending.kind === 'penalty'); }))) await sleep(300);
  const pk2 = await pg.evaluate(() => window.FM.sim.state().ball.pkY); ok('seçim yok: kaleci bir köşe tahmin etti', (await E('kullanici_kaleci_atladi')) === d1 && typeof pk2 === 'number' && Math.abs(pk2 - 34) > 1, String(pk2));
  // 3) kendi penaltım: köşe seçimi vuruşu yapar
  guard = 0; while (guard++ < 60 && !(await pg.evaluate(() => { const st = window.FM.sim.state(); return !st.pending && !st.celebrate && st.t > st.restartUntil + 1.5; }))) await sleep(300); // gol sonrasi baslama vurusu bitsin, oyun acilsin
  const s0 = await pg.evaluate(() => window.FM.sim.state().stats[0].shots);
  await pg.evaluate(() => { const st = window.FM.sim.state(); const tk = st.control[0].player && st.control[0].player.pos !== 'GK' ? st.control[0].player : st.players.find((p) => p.side === 0 && !p.off && p.pos !== 'GK'); st.owner = null; st.pending = { kind: 'penalty', side: 0, at: st.t + 1.5, taker: tk }; });
  guard = 0; let must = false; while (guard++ < 30 && !must) { await sleep(300); must = await pg.evaluate(async () => { const E = await import('./js/engine/engine.js'); const ui = E.userCarrierInfo(window.FM.sim.state(), 0); return !!(ui && ui.mustPlay && ui.kind === 'penalty'); }); }
  ok('kendi penaltım: vuruş benden bekleniyor', must); await pg.screenshot({ path: `${DIR}/shots3/pen-atan-${W}.png` });
  await btn(-1); await sleep(2500); const s1 = await pg.evaluate(() => window.FM.sim.state().stats[0].shots); ok('Yukarı seçildi: penaltı atıldı', s1 === s0 + 1, `${s0} → ${s1}`);
  console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 5) : 'yok'); await br.close(); process.exit(fails || errs.length ? 1 : 0);
})();
