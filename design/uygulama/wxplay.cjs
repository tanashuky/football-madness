// Hava + Team play görüntüsü: rüzgârda orta önizlemesi (ok rüzgârla bükülür), karda yakın kamera ve göstergeler
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2 }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  for (const w of ['wind', 'snow', 'rain']) {
    await pg.evaluate((w) => { const s = window.FM.store.db.settings; s.mode = 'team'; s.keys = 'arrows'; s.cam = 'near'; window.FM.go('room', { kind: 'mm', mine: 'kartal', tpl: 'liman', diff: 2, minutes: 6, tie: 'draw', weather: w, seed: 1001 }); }, w); await sleep(300);
    await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(500);
    const info = () => pg.evaluate(() => { const st = window.FM.sim.state(); if (!st) return null; const c = st.control[0]; const cp = c && c.player; return { own: !!(st.owner && cp && st.owner === cp), w: st.weather, right: st.half % 2 === 1, t: st.t }; });
    let got = false; const t0 = Date.now();
    while (Date.now() - t0 < 25000) { const i = await info(); if (i && i.own) { got = true; break; } await sleep(60); }
    ok(`${w}: Team play başladı, top kontrol edilen futbolcuda`, got && (await info()).w === w);
    await pg.keyboard.down('ArrowRight'); await sleep(250); await pg.keyboard.down('KeyA'); await sleep(650);
    const pv = await pg.evaluate(async () => { const E = await import('./js/engine/engine.js'); const st = window.FM.sim.state(); const c = st.control[0].player; if (!st.owner || st.owner !== c) return null; const r = E.previewKick(st, 0, 'cross', 0.8, 1, 0, 0); if (!r) return null; const e = r.pts[r.pts.length - 1]; let land = null; for (let i = 1; i < r.pts.length; i++) if (r.pts[i].z <= 0 && r.pts[i - 1].z > 0) { land = r.pts[i]; break; } return { ey: +(e.y - c.y).toFixed(1), ex: +(e.x - c.x).toFixed(1), ly: land ? +(land.y - c.y).toFixed(1) : null, lt: land ? +land.t.toFixed(1) : null, wind: st.wx.wind.map((v) => +v.toFixed(1)) }; });
    await pg.screenshot({ path: `${DIR}/shots2/wxplay-${w}.png` });
    if (w === 'wind') ok('rüzgâr: düz orta önizlemesi yana sürükleniyor (ilk düşüşte)', !!pv && pv.ly !== null && Math.abs(pv.ly) > 1.5 && Math.sign(pv.ly) === Math.sign(pv.wind[1]), JSON.stringify(pv));
    else ok(`${w}: düz orta önizlemesi düz`, !pv || Math.abs(pv.ey) < 0.2, JSON.stringify(pv));
    await pg.keyboard.up('KeyA'); await pg.keyboard.up('ArrowRight'); await sleep(900);
    await pg.screenshot({ path: `${DIR}/shots2/wxplay-${w}-2.png` });
    await pg.evaluate(() => window.FM.sim.exit()); await sleep(300);
  }
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
