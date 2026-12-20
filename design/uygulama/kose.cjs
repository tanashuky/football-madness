// Maçta köşe blokları (20 Aralık 2026 akşam): tam saha kamerasında skor/saat solda, deplasman skoru ve düğmeler sağda, saha tam yükseklikte;
// yakın kamerada yalnız saydam saat, duraklat ve kamera tuşu; gol sonrası skor birkaç saniye görünür; canlı istatistik duraklatma menüsünde.
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  for (const [W, H, il, ir] of [[896, 414, 48, 48], [852, 393, 59, 59], [667, 375, 0, 0], [1180, 820, 0, 0]]) {
    console.log(`${W}×${H}`);
    const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
    await pg.addInitScript((ins) => { const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = `html:root{--sil:${ins[0]}px !important;--sir:${ins[1]}px !important;--sib:21px !important}`; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } }, [il, ir]);
    await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
    await pg.evaluate(() => { const s = window.FM.store.db.settings; s.mode = 'team'; s.cam = 'full'; window.FM.go('mm', {}); }); await sleep(300);
    await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="team"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(3500);
    const geo = () => pg.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) } : null; };
      return { h: r('.mTop .xs.h'), a: r('.mTop .xs.a'), clk: r('#mClock'), pause: r('#mPause'), ment: r('#mMent'), cam: r('#mCam'), layer: r('#mLayer'), W: innerWidth, H: innerHeight, near: document.body.classList.contains('camnear'), joy: null }; });
    let g = await geo(); await pg.screenshot({ path: `${DIR}/shots3/kose-tam-${W}.png` });
    ok('tam saha: ev sahibi skoru ve saat solda, deplasman skoru ve düğmeler sağda', g.h && g.a && g.clk && g.pause && g.ment && g.cam && g.h.l < g.W / 3 && g.clk.l < g.W / 3 && g.a.r > g.W * 0.7 && g.pause.l > g.W * 0.7 && g.ment.l > g.W * 0.7, JSON.stringify(g.h) + JSON.stringify(g.a));
    ok('tam saha: bloklar ekran içinde, güvenli alanın içinde, üst üste değil', g.h.l >= il && g.a.r <= g.W - ir && g.clk.t >= g.h.b && g.pause.t >= g.a.b && g.ment.t >= g.pause.b && g.cam.t >= g.ment.b && g.cam.b < g.H * 0.6, `kamera alt ${g.cam.b}`);
    ok('Team play: katman tuşu şeritte yok', !g.layer);
    await pg.evaluate(() => { const st = window.FM.sim.state(); st.stats[0].goals = 2; st.stats[1].goals = 1; }); await sleep(300);
    ok('skor iki kutuda güncellenir', (await pg.evaluate(() => document.getElementById('mSh').textContent + '-' + document.getElementById('mSa').textContent)) === '2-1');
    // yakın kamera
    await pg.click('#mCam'); await pg.click('#mCam'); await sleep(1300); g = await geo(); await pg.screenshot({ path: `${DIR}/shots3/kose-yakin-${W}.png` });
    ok('yakın kamera: yalnız saat, kamera ve duraklat', g.near && !g.h && !g.a && !g.ment && g.clk && g.pause && g.cam && g.cam.r <= g.pause.l && g.pause.r <= g.W - ir && g.clk.l >= il && g.pause.b <= 60, JSON.stringify([g.clk, g.cam, g.pause]));
    await pg.evaluate(() => { const st = window.FM.sim.state(); st.events.push({ t: st.clock, type: 'goal', side: 0 }); }); await sleep(900); g = await geo(); await pg.screenshot({ path: `${DIR}/shots3/kose-yakin-gol-${W}.png` });
    ok('yakın kamera: gol sonrası skor görünür, saatle ve düğmelerle çakışmaz', g.h && g.a && g.h.l >= g.clk.r && g.a.l >= g.h.r && g.a.r < g.cam.l, JSON.stringify([g.clk, g.h, g.a, g.cam]));
    // duraklatma menüsü: canlı istatistik
    await pg.click('#mPause'); await pg.waitForSelector('#tLayer'); await sleep(300); await pg.screenshot({ path: `${DIR}/shots3/kose-menu-${W}.png` });
    const fit = await pg.evaluate(() => { const b = document.querySelector('#mTacBox .box').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }); ok('menü ekrana sığıyor', fit);
    await pg.click('#tLayer'); await sleep(200); ok('canlı istatistik menüden açılır', await pg.evaluate(() => !document.getElementById('mStats').hidden));
    await pg.click('#tLayer'); await sleep(200); ok('ve kapanır', await pg.evaluate(() => document.getElementById('mStats').hidden));
    await ctx.close(); }
  console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 5) : 'yok'); await br.close(); process.exit(fails || errs.length ? 1 : 0);
})();
