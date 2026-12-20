// Gerçek istemcinin (app/) ekran görüntüleri: node shots2.cjs <ad> <GxY> [ekran,ekran...]  -> shots2/<ad>-<ekran>.png
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/';
const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const name = process.argv[2] || 'n'; const [W, H] = (process.argv[3] || '844x390').split('x').map(Number); const only = (process.argv[4] || '').split(',').filter(Boolean);
  fs.mkdirSync(OUT, { recursive: true });
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const br = await chromium.launch(); const errs = [];
  const want = (id) => !only.length || only.includes(id) || only.some((o) => o.endsWith('*') && id.startsWith(o.slice(0, -1)));
  const open = async (withSave = true) => {
    const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
    await pg.addInitScript((s) => { if (s) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, withSave ? save : null);
    // çentikli telefon denemesi: INSETS=sol,sağ,alt (px) güvenli alanı taklit eder; görüntüde çentik ve alt çizgi işaretlenir
    if (process.env.INSETS) await pg.addInitScript((v) => { const [l, r, b] = v.split(',').map(Number); const add = () => { const st = document.createElement('style'); st.textContent = `html:root{--sil:${l}px !important;--sir:${r}px !important;--sib:${b}px !important}#__notch{position:fixed;z-index:99999;pointer-events:none;left:0;top:50%;width:34px;height:126px;margin-top:-63px;background:#000;border-radius:0 20px 20px 0}#__bar{position:fixed;z-index:99999;pointer-events:none;left:50%;bottom:7px;width:150px;height:5px;margin-left:-75px;background:rgba(255,255,255,.55);border-radius:3px}`; document.documentElement.appendChild(st); return true; }; const tryAdd = () => { if (!document.documentElement) return false; return add(); }; if (!tryAdd()) { const mo = new MutationObserver(() => { if (tryAdd()) mo.disconnect(); }); mo.observe(document, { childList: true }); } document.addEventListener('DOMContentLoaded', () => { for (const id of ['__notch', '__bar']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } }); }, process.env.INSETS);
    await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(350);
    return { ctx, pg };
  };
  const snap = async (pg, id) => { await pg.evaluate(() => document.fonts.ready); await sleep(280); await pg.screenshot({ path: `${OUT}/${name}-${id}.png` }); };
  const step = async (id, f) => { if (!want(id)) return; try { await f(); } catch (e) { console.log('SKIP', id, String(e).split('\n')[0].slice(0, 220)); } };
  if (want('login') || want('setup1') || want('setup2') || want('setup3') || want('founded')) {
    const { ctx, pg } = await open(false);
    await step('login', async () => { await snap(pg, 'login'); });
    await pg.evaluate(() => document.getElementById('guest').click()); await sleep(200);
    await step('setup1', async () => { await pg.fill('#cName', 'Kordon FK'); await pg.fill('#cCity', 'İzmir'); await sleep(100); await snap(pg, 'setup1'); });
    await pg.fill('#cName', 'Kordon FK'); await pg.fill('#cCity', 'İzmir'); await pg.click('#cNext'); await sleep(150);
    await step('setup2', async () => { await snap(pg, 'setup2'); });
    await pg.click('#cNext'); await sleep(150);
    await step('setup3', async () => { await pg.click('.picks[data-k="shape"] button[data-v="4"]'); await sleep(80); await pg.click('.picks[data-k="pat"] button[data-v="3"]'); await sleep(80); await pg.click('.picks[data-k="kit"] button[data-v="1"]'); await sleep(120); await snap(pg, 'setup3'); });
    await step('founded', async () => { await pg.click('#cOk'); await sleep(900); await snap(pg, 'founded'); await sleep(1600); await snap(pg, 'home-new'); });
    await ctx.close();
  }
  let { ctx, pg } = await open(true);
  if (await pg.$('#guest')) await pg.click('#guest');
  const go = async (s, c = {}) => { await pg.evaluate(([s, c]) => window.FM.go(s, c), [s, c]); await sleep(200); };
  const sub = async (id) => { await pg.click(`#aSubs [data-sub="${id}"]`); await sleep(200); };
  await pg.evaluate(() => { const db = window.FM.store.db; db.rewards.pp = 180; db.rewards.boosts = 2; });
  await step('home', async () => { await go('home'); await snap(pg, 'home'); });
  // çark: ok tuşuyla istenen girişe çevrilir (sıra: career, mm, online, premium, exit, rewards, missions)
  for (const id of ['mm', 'online', 'premium', 'exit', 'rewards', 'missions']) await step('home-' + id, async () => { await go('home'); await pg.evaluate(() => document.getElementById('wheel').focus()); for (let i = 0; i < 8 && (await pg.evaluate(() => document.querySelector('.wcard.on').dataset.id)) !== id; i++) { await pg.keyboard.press('ArrowDown'); await sleep(430); } await sleep(250); await snap(pg, 'home-' + id); });
  await pg.evaluate(() => { try { localStorage.removeItem('fm.home.mode'); } catch (e) {} });
  await step('mm', async () => { await go('mm'); await snap(pg, 'mm'); });
  await step('mmroom', async () => { await go('mm'); await pg.click('#mmGo'); await pg.waitForSelector('#rStart', { state: 'attached' }); await sleep(200); await snap(pg, 'mmroom'); });
  await step('careerNew', async () => { await go('careerNew'); await snap(pg, 'careerNew'); });
  for (const id of ['sum', 'fac', 'staff', 'fin', 'tk', 'mus']) await step('club-' + id, async () => { await go('career', { tab: 'club', sub: id }); await snap(pg, 'club-' + id); });
  await step('team', async () => { await go('career', { tab: 'team' }); await snap(pg, 'team'); });
  await step('team-plan', async () => { await go('career', { tab: 'team', sub: 'plan' }); await snap(pg, 'team-plan'); });
  for (const tr of ['stadium', 'academy', 'training']) await step('tree-' + tr, async () => { await go('career', { tab: 'club', sub: 'fac', tree: tr }); await snap(pg, 'tree-' + tr); });
  await step('match', async () => { await go('career', { tab: 'match', sub: 'fixture' }); await snap(pg, 'match'); });
  await step('table', async () => { await go('career', { tab: 'match', sub: 'table' }); await snap(pg, 'table'); });
  await step('pool', async () => { await go('career', { tab: 'renew' }); await sub('pool'); await snap(pg, 'pool'); });
  await step('pool-filter', async () => { await go('career', { tab: 'renew' }); await sub('pool'); await pg.click('#tFilter'); await sleep(300); await snap(pg, 'pool-filter'); await pg.click('#sheet .dim', { position: { x: 20, y: 20 } }); await sleep(150); });
  for (const v of ['offers', 'sell', 'scout', 'youth']) await step('renew-' + v, async () => { await go('career', { tab: 'renew' }); await sub(v); await snap(pg, 'renew-' + v); });
  await step('player', async () => { await go('career', { tab: 'renew' }); await sub('pool'); await pg.click('tbody tr'); await sleep(250); await snap(pg, 'player'); });
  await step('player-club', async () => { await go('career', { tab: 'renew' }); await sub('pool'); const rows = await pg.$$('tbody tr'); for (const r of rows) { const tx = await r.innerText(); if (!/Serbest/.test(tx)) { await r.click(); break; } } await sleep(250); await snap(pg, 'player-club'); });
  await step('player-squad', async () => { await go('career', { tab: 'renew' }); await sub('sell'); await pg.click('tbody tr'); await sleep(250); await snap(pg, 'player-squad'); });
  await step('room', async () => { await go('career', { tab: 'match', sub: 'fixture' }); { const g = await pg.$('#sGo'); if (g) { await g.click(); await sleep(300); } } await snap(pg, 'week-report'); await pg.click('#aFoot [data-go="room"]'); await pg.waitForSelector('#rStart', { state: 'attached' }); await sleep(200); await snap(pg, 'room'); });
  await step('squad', async () => { await go('squad'); const li = await pg.$$('#aBody .list .li'); if (li[2]) await li[2].click(); await sleep(200); await snap(pg, 'squad'); });
  await step('tactics', async () => { await go('tactics'); await snap(pg, 'tactics'); });
  await step('mid', async () => { await go('tactics', { level: 'mid' }); await snap(pg, 'mid'); });
  await step('deep', async () => { await go('tactics', { level: 'deep' }); await snap(pg, 'deep'); });
  await step('deep-rules', async () => { await go('tactics', { level: 'deep', dtab: 'rules' }); await snap(pg, 'deep-rules'); });
  await step('missions', async () => { await go('home'); await go('missions'); await snap(pg, 'missions'); });
  await step('rewards', async () => { await go('home'); await go('rewards'); await snap(pg, 'rewards'); });
  await step('profile', async () => { await go('home'); await go('profile'); await snap(pg, 'profile'); });
  await step('museum', async () => { await go('home'); await go('museum'); await snap(pg, 'museum'); });
  await step('edit', async () => { await go('home'); await go('profile'); await pg.click('#pEdit'); await sleep(200); await snap(pg, 'edit'); });
  for (const id of ['game', 'access', 'account', 'about']) await step('settings-' + id, async () => { await go('home'); await go('settings', { sub: id }); await snap(pg, 'settings-' + id); });
  await step('premium', async () => { await go('home'); await go('premium'); await snap(pg, 'premium'); });
  await step('report', async () => { await go('career', { tab: 'match', sub: 'fixture' }); { const g = await pg.$('#sGo'); if (g) { await g.click(); await sleep(300); } } await pg.click('#aFoot [data-go="room"]'); await pg.waitForSelector('#rSim', { state: 'attached' }); await pg.click('#rSim', { force: true }); await pg.waitForSelector('.scorec'); await sleep(200); await snap(pg, 'report'); });
  await step('modal', async () => { await go('home'); await pg.evaluate(() => document.getElementById('wheel').focus()); for (let i = 0; i < 8 && (await pg.evaluate(() => document.querySelector('.wcard.on').dataset.id)) !== 'career'; i++) { await pg.keyboard.press('ArrowDown'); await sleep(420); } await pg.click('#careerNew'); await sleep(250); await snap(pg, 'modal'); await pg.click('#mNo'); });
  await ctx.close();
  if (want('pitch') || want('panel') || want('mmreport')) {
    ({ ctx, pg } = await open(true)); if (await pg.$('#guest')) await pg.click('#guest');
    await step('pitch', async () => { await pg.evaluate(() => { window.FM.store.db.settings.mode = 'sim'; window.FM.go('mm', {}); }); await sleep(200); await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(5200); await snap(pg, 'pitch'); });
    await step('panel', async () => { await pg.click('#mPause'); await sleep(300); await snap(pg, 'pausemenu'); await pg.click('.pmi[data-tab="approach"]'); await sleep(300); await snap(pg, 'panel'); });
    await ctx.close();
  }
  await br.close(); console.log(name, `${W}x${H}`, 'bitti; errors:', errs.length ? [...new Set(errs)].slice(0, 6) : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 6).join(' | ')); process.exit(1); });
