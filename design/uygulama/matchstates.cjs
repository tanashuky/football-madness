// Maç içi durumlar: Team play göstergeleri, duraklatma, devre arası paneli, çıkış onayı, tekrar izleme (çentikli telefon taklidiyle)
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8')); const br = await chromium.launch(); const errs = [];
  const [VW, VH] = (process.env.SIZE || '852x393').split('x').map(Number); const INS = (process.env.INSETS || '59,59,21').split(',').map(Number);
  const ctx = await br.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.addInitScript((ins) => { const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = `html:root{--sil:${ins[0]}px !important;--sir:${ins[1]}px !important;--sib:${ins[2]}px !important}`; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } }, INS);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400); if (await pg.$('#guest')) await pg.click('#guest');
  const snap = async (id) => { await sleep(250); await pg.screenshot({ path: `${OUT}/ms-${id}.png` }); };
  const scr = () => pg.evaluate(() => window.FM.R.screen);
  // Team play
  await pg.evaluate(() => { window.FM.store.db.settings.mode = 'team'; window.FM.go('mm', {}); }); await sleep(250); await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="team"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(4200); await snap('team');
  let fails = 0; const chk = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  // üst şerit: Taktik ve çıkış düğmesi yok; duraklat düğmesinin solunda Yaklaşım kısayolu
  chk('üst şeritte Taktik ve ✕ yok, Yaklaşım kısayolu var', await pg.evaluate(() => !document.getElementById('mTac') && !document.getElementById('mExit') && !!document.getElementById('mMent') && document.getElementById('mMent').getBoundingClientRect().right <= document.getElementById('mPause').getBoundingClientRect().left + 1));
  await pg.evaluate(() => { let n = 0; while (document.body.classList.contains('camnear') && n++ < 3) document.getElementById('mCam').click(); }); await sleep(200); /* Yaklaşım kısayolu yalnız tam saha kamerasında görünür */ const m0 = await pg.evaluate(() => document.getElementById('mentOut').textContent); await pg.click('#mentUp'); await sleep(200); const m1 = await pg.evaluate(() => document.getElementById('mentOut').textContent);
  chk('Yaklaşım kısayolu çalışıyor', m0 === 'Dengeli' && m1 === 'Hücumcu' && await pg.evaluate(() => window.FM.sim ? true : true), `${m0} → ${m1}`); await pg.click('#mentDn'); await sleep(1300);
  // duraklat = maç menüsü
  await pg.click('#mPause'); await sleep(300); await snap('pause');
  chk('duraklatınca maç menüsü açılır', await pg.evaluate(() => { const b = document.getElementById('mTacBox'); return b && !b.hidden && /Maç menüsü/.test(b.innerText) && b.querySelectorAll('.pmi').length === 6 && !!document.getElementById('tQuit') && !!document.getElementById('tClose') && document.getElementById('mPauseBox').hidden; }));
  chk('menü ekrana sığıyor, Devam sağ altta', await pg.evaluate((INS0) => { const bx = document.querySelector('#mTacBox .box').getBoundingClientRect(), c = document.getElementById('tClose').getBoundingClientRect(), q = document.getElementById('tQuit').getBoundingClientRect(); return bx.top >= 0 && bx.bottom <= innerHeight && bx.left >= INS0 && bx.right <= innerWidth - INS0 && c.left > q.right && Math.abs(c.bottom - q.bottom) < 3 && document.querySelector('#mTacBox .box').scrollHeight <= document.querySelector('#mTacBox .box').clientHeight + 1; }, INS[0]));
  for (const [id, name] of [['approach', 'Yaklaşım'], ['instr', 'Talimatlar'], ['shape', 'Şekil'], ['duty', 'Görevler'], ['subs', 'Değişiklik']]) {
    await pg.click(`.pmi[data-tab="${id}"]`); await sleep(250); await snap('panel-' + name);
    chk(`"${name}" girişi sekmeyi açar, "Maç menüsü" geri döner`, await pg.evaluate((nm) => { const t = document.querySelector('#tTabs [aria-pressed="true"]'); return !!t && t.textContent.trim() === nm && !!document.getElementById('tMenu'); }, name));
    await pg.click('#tMenu'); await sleep(200);
  }
  await pg.click('#tClose'); await sleep(250); chk('"Devam" oyuna döner', await pg.evaluate(() => document.getElementById('mTacBox').hidden));
  // menüden çıkış: önce vazgeç, sonra çık
  await pg.click('#mPause'); await sleep(250); await pg.click('#tQuit'); await sleep(300); await snap('exit'); const no = await pg.$('#mNo'); if (no) await no.click(); await sleep(250);
  chk('çıkıştan vazgeçince menü açık kalır', await pg.evaluate(() => !document.getElementById('mTacBox').hidden) && (await scr()) !== 'report');
  await pg.click('#tQuit'); await sleep(300); const ok = await pg.$('#mOk'); if (ok) await ok.click(); await sleep(900); console.log('çıkış sonrası ekran:', await scr());
  // Total simulation: devre arası, maç sonu, tekrar
  await pg.evaluate(() => { window.FM.go('mm', {}); }); await sleep(250); await pg.click('.stp[data-k="minutes"] .arr:not(.r)'); await sleep(100); await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="sim"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await pg.click('#mSpeed [data-v="4"]');
  const t0 = Date.now(); let half = false;
  while ((await scr()) !== 'report' && Date.now() - t0 < 240000) { await sleep(1500); const open = await pg.evaluate(() => { const b = document.getElementById('mTacBox'); return b && !b.hidden; }); if (open && !half) { half = true; await snap('half'); } if (open) { const c = await pg.$('#mTacBox button.prim, #mTacBox button:has-text("Devam")'); if (c) { try { await c.click(); } catch (e) {} } } }
  console.log('devre arası paneli görüldü:', half, '· rapor:', (await scr()) === 'report'); await snap('report');
  const rp = await pg.$('#rReplay, button:has-text("Tekrarı izle")'); if (rp) { await rp.click(); await pg.waitForSelector('#mPause'); await sleep(2500); await snap('replay'); await pg.click('#mPause'); await sleep(200); chk('tekrarda duraklat kutusu (menü yok)', await pg.evaluate(() => !document.getElementById('mPauseBox').hidden && document.getElementById('mTacBox').hidden && !document.getElementById('mMent'))); await pg.click('#mResume'); await sleep(200); await pg.click('#mExit'); await sleep(400); const ok2 = await pg.$('#mOk'); if (ok2) await ok2.click(); await sleep(600); console.log('tekrardan çıkış sonrası ekran:', await scr()); }
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· maç durumları bitti; errors:', errs.length ? [...new Set(errs)].slice(0, 6) : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
