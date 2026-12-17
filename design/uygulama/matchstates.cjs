// Maç içi durumlar: Team play göstergeleri, duraklatma, devre arası paneli, çıkış onayı, tekrar izleme (çentikli telefon taklidiyle)
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8')); const br = await chromium.launch(); const errs = [];
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.addInitScript(() => { const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = 'html:root{--sil:59px !important;--sir:59px !important;--sib:21px !important}'; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } });
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400); if (await pg.$('#guest')) await pg.click('#guest');
  const snap = async (id) => { await sleep(250); await pg.screenshot({ path: `${OUT}/ms-${id}.png` }); };
  const scr = () => pg.evaluate(() => window.FM.R.screen);
  // Team play
  await pg.evaluate(() => { window.FM.store.db.settings.mode = 'team'; window.FM.go('mm', {}); }); await sleep(250); await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="team"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(4200); await snap('team');
  await pg.click('#mPause'); await snap('pause'); await pg.click('#mResume'); await sleep(200);
  await pg.click('#mTac'); await sleep(300); await snap('team-panel'); for (const tb of ['Talimatlar', 'Şekil', 'Görevler', 'Değişiklik']) { const b = await pg.$(`#mTacBox button:has-text("${tb}")`); if (b) { await b.click(); await sleep(250); await snap('panel-' + tb); } }
  const cont = await pg.$('#mTacBox button:has-text("Devam")'); if (cont) await cont.click(); await sleep(200);
  await pg.click('#mExit'); await sleep(300); await snap('exit'); const no = await pg.$('#mNo'); if (no) await no.click(); await sleep(200);
  await pg.click('#mExit'); await sleep(300); const ok = await pg.$('#mOk'); if (ok) await ok.click(); await sleep(700); console.log('çıkış sonrası ekran:', await scr());
  // Total simulation: devre arası, maç sonu, tekrar
  await pg.evaluate(() => { window.FM.go('mm', {}); }); await sleep(250); await pg.click('.stp[data-k="minutes"] .arr:not(.r)'); await sleep(100); await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="sim"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await pg.click('#mSpeed [data-v="4"]');
  const t0 = Date.now(); let half = false;
  while ((await scr()) !== 'report' && Date.now() - t0 < 240000) { await sleep(1500); const open = await pg.evaluate(() => { const b = document.getElementById('mTacBox'); return b && !b.hidden; }); if (open && !half) { half = true; await snap('half'); } if (open) { const c = await pg.$('#mTacBox button.prim, #mTacBox button:has-text("Devam")'); if (c) { try { await c.click(); } catch (e) {} } } }
  console.log('devre arası paneli görüldü:', half, '· rapor:', (await scr()) === 'report'); await snap('report');
  const rp = await pg.$('#rReplay, button:has-text("Tekrarı izle")'); if (rp) { await rp.click(); await pg.waitForSelector('#mPause'); await sleep(2500); await snap('replay'); await pg.click('#mExit'); await sleep(400); const ok2 = await pg.$('#mOk'); if (ok2) await ok2.click(); await sleep(600); console.log('tekrardan çıkış sonrası ekran:', await scr()); }
  await br.close(); console.log('maç durumları bitti; errors:', errs.length ? [...new Set(errs)].slice(0, 6) : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
