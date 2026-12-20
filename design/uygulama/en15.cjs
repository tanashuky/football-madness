// İngilizce + çentikli telefon (852x393, güvenli alan 59/59/21): dar düzende uzun metinler sığıyor mu
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8')); const br = await chromium.launch(); const errs = [];
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.addInitScript(() => { const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = 'html:root{--sil:59px !important;--sir:59px !important;--sib:21px !important}'; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } });
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400); if (await pg.$('#guest')) await pg.click('#guest');
  const go = async (s, c = {}) => { await pg.evaluate(([s, c]) => window.FM.go(s, c), [s, c]); await sleep(230); }; const snap = async (id) => { await sleep(280); await pg.screenshot({ path: `${OUT}/en15-${id}.png` }); };
  await go('settings', { sub: 'sound' }); await snap('tr-sound');
  await go('settings', { sub: 'game' }); await pg.click('.seg.opt[data-k="lang"] [data-v="en"]'); await sleep(300); await snap('settings');
  await go('settings', { sub: 'access' }); await snap('access'); await go('settings', { sub: 'sound' }); await snap('sound');
  await go('home'); await snap('home');
  for (const id of ['sum', 'fac', 'staff', 'fin', 'tk', 'mus']) { await go('career', { tab: 'club', sub: id }); await snap('club-' + id); }
  await go('career', { tab: 'team' }); await snap('team'); await go('career', { tab: 'match', sub: 'fixture' }); await snap('match'); await go('career', { tab: 'match', sub: 'table' }); await snap('table');
  await go('career', { tab: 'renew' }); await pg.click('#aSubs [data-sub="pool"]'); await snap('pool'); await pg.click('#tFilter'); await snap('filter'); await pg.click('#sheet .dim', { position: { x: 10, y: 10 } });
  for (const v of ['offers', 'sell', 'scout', 'youth']) { await pg.click(`#aSubs [data-sub="${v}"]`); await snap('renew-' + v); }
  await pg.click('#aSubs [data-sub="pool"]'); await sleep(150); await pg.click('tbody tr'); await snap('player'); await go('career', { tab: 'renew' }); await pg.click('#aSubs [data-sub="sell"]'); await sleep(150); await pg.click('tbody tr'); await snap('player-squad');
  await go('career', { tab: 'team', sub: 'plan' }); await snap('plan'); for (const tr of ['stadium', 'academy', 'training']) { await go('career', { tab: 'club', sub: 'fac', tree: tr }); await snap('tree-' + tr); }
  await go('career', { tab: 'match', sub: 'fixture' }); { const g = await pg.$('#sGo'); if (g) { await g.click(); await sleep(300); } } await snap('week-report'); await pg.click('#aFoot [data-go="room"]'); await sleep(300); await snap('room');
  await go('squad'); await snap('squad'); await go('tactics'); await snap('tactics'); await go('tactics', { level: 'mid' }); await snap('mid'); await go('tactics', { level: 'deep' }); await snap('deep'); await go('tactics', { level: 'deep', dtab: 'rules' }); await snap('rules');
  await go('mm'); await snap('mm'); await pg.click('#mmGo'); await sleep(300); await snap('mmroom');
  await go('home'); await go('missions'); await snap('missions'); await go('rewards'); await snap('rewards'); await go('profile'); await snap('profile'); await go('careerNew'); await snap('careerNew');
  await br.close(); console.log('en15 bitti; errors:', errs.length ? [...new Set(errs)].slice(0, 6) : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
