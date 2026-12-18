// Maç Modu: 4 dakika ve "Beraberlikte" seçeneği (Beraberlik / Altın gol / Penaltılar): seçim, saklanma, maç sonu ve rapor
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  const scr = () => pg.evaluate(() => window.FM.R.screen); const val = (k) => pg.evaluate((k) => document.querySelector(`.stp[data-k="${k}"] b`).textContent.trim(), k);
  await pg.evaluate(() => { window.FM.store.db.settings.mode = 'sim'; window.FM.go('mm', {}); }); await sleep(300);
  ok('seçenek kartında dört ayar: Zorluk, Maç süresi, Beraberlikte, Hava', await pg.evaluate(() => [...document.querySelectorAll('.vopt .stp')].map((e) => e.dataset.k).join(',') === 'diff,minutes,tie,weather'), await val('tie'));
  // süre: en kısaya in (4 dakika)
  for (let i = 0; i < 4; i++) { await pg.click('.stp[data-k="minutes"] .arr:not(.r)'); await sleep(120); }
  ok('en kısa süre 4 dakika', (await val('minutes')) === '4 dakika', await val('minutes'));
  const seen = []; for (let i = 0; i < 3; i++) { seen.push(await val('tie')); await pg.click('.stp[data-k="tie"] .arr.r'); await sleep(150); }
  ok('Beraberlikte: Beraberlik, Altın gol, Penaltılar (döner)', seen.join(',') === 'Beraberlik,Altın gol,Penaltılar' && (await val('tie')) === 'Beraberlik', seen.join(','));
  await pg.click('.stp[data-k="tie"] .arr:not(.r)'); await sleep(150); ok('Penaltılar seçildi', (await val('tie')) === 'Penaltılar');
  await pg.screenshot({ path: DIR + '/shots2/tie-mm.png' });
  let shoot = null, played = 0;
  for (let k = 0; k < 5 && !shoot; k++) {
    await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="sim"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await pg.click('#mSpeed [data-v="4"]');
    const t0 = Date.now(); while ((await scr()) !== 'report' && Date.now() - t0 < 150000) { await sleep(1200); const open = await pg.evaluate(() => { const b = document.getElementById('mTacBox'); return b && !b.hidden; }); if (open) { const c = await pg.$('#tClose'); if (c) { try { await c.click(); } catch (e) {} } } }
    played++; const r = await pg.evaluate(() => { const sc = document.querySelector('.scorec .sc'); return { txt: sc ? sc.innerText.replace(/\s+/g, ' ') : '', body: document.getElementById('aBody').innerText.slice(0, 200).replace(/\n/g, ' | '), last: window.FM.store.db.mm.last }; });
    console.log('   maç', played, r.txt, '·', r.last);
    const level = /(\d+) : (\d+)/.exec(r.txt); if (level && level[1] === level[2]) { ok('eşit biten maçta penaltı sonucu yazıyor', /pen/.test(r.txt) && /pen/.test(r.last || ''), r.txt); if (/pen/.test(r.txt)) shoot = r; await pg.screenshot({ path: DIR + '/shots2/tie-report.png' }); }
    const again = await pg.$('#aFoot .btn.prim'); await again.click(); await sleep(350);
    ok('"Tekrar oyna" seçenekleri korur', (await val('tie')) === 'Penaltılar' && (await val('minutes')) === '4 dakika');
  }
  ok('en az bir maç penaltılara gitti', !!shoot, `${played} maç`);
  // altın gol: bir maç, hata olmadan biter
  await pg.click('.stp[data-k="tie"] .arr:not(.r)'); await sleep(150); ok('Altın gol seçildi', (await val('tie')) === 'Altın gol');
  await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await pg.click('#mSpeed [data-v="4"]');
  const t1 = Date.now(); while ((await scr()) !== 'report' && Date.now() - t1 < 200000) { await sleep(1200); const c = await pg.$('#mTacBox:not([hidden]) #tClose'); if (c) { try { await c.click(); } catch (e) {} } }
  const g = await pg.evaluate(() => document.querySelector('.scorec .sc').innerText.replace(/\s+/g, ' ')); const mg = /(\d+) : (\d+)/.exec(g);
  ok('altın gollü maç bitti: sonuç eşit değil ya da penaltılarla', (await scr()) === 'report' && !!mg && (mg[1] !== mg[2] || /pen/.test(g)), g);
  ok('seçim cihazda saklanır', await pg.evaluate(() => JSON.parse(localStorage.getItem('fm.mm.pick')).tie === 'golden' && JSON.parse(localStorage.getItem('fm.mm.pick')).minutes === 4));
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
