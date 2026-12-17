// Yatay (844x390) ekran görüntüleri: gerçek istemci + enjekte edilen CSS (+ isteğe bağlı düzen betiği).
// Kullanım: node capture-l.cjs <ad> <css|-> [ekranlar] [js|-]   -> shots/<ad>-<ekran>.png
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/';
const DIR = '/home/claude/design'; const OUT = DIR + '/shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const name = process.argv[2] || 'lbase'; const cssFile = process.argv[3]; const only = (process.argv[4] || '').split(',').filter(Boolean); const jsFile = process.argv[5];
  const css = cssFile && cssFile !== '-' ? cssFile.split('+').map((f) => fs.readFileSync(f, 'utf8')).join('\n') : '';
  const js = jsFile && jsFile !== '-' ? fs.readFileSync(jsFile, 'utf8') : '';
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const br = await chromium.launch(); const errs = [];
  const want = (id) => !only.length || only.includes(id);
  const VP = { width: 844, height: 390 };
  const open = async (withSave = true) => {
    const ctx = await br.newContext({ viewport: VP, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.addInitScript((s) => { if (s) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, withSave ? save : null);
    await pg.goto(BASE); if (css) await pg.addStyleTag({ content: css });
    if (js) await pg.addScriptTag({ content: js });
    await pg.evaluate(() => document.fonts.ready); await sleep(300);
    return { ctx, pg };
  };
  const snap = async (pg, id) => { await pg.evaluate(() => { if (window.LAYOUT) window.LAYOUT(); return document.fonts.ready; }); await sleep(300); await pg.screenshot({ path: `${OUT}/${name}-${id}.png` }); };
  const step = async (id, f) => { if (!want(id)) return; try { await f(); } catch (e) { console.log('SKIP', id, String(e).split('\n')[0].slice(0, 200)); } };
  // giriş ve kulüp kurulumu: kayıtsız açılış
  if (want('login') || want('setup')) {
    const { ctx, pg } = await open(false);
    await step('login', async () => { await snap(pg, 'login'); });
    await step('setup', async () => { await pg.evaluate(() => document.getElementById('guest').click()); await sleep(200); await snap(pg, 'setup'); });
    await ctx.close();
  }
  let { ctx, pg } = await open(true);
  if (await pg.$('#guest')) await pg.click('#guest');
  const go = async (s, c = {}) => { await pg.evaluate(([s, c]) => { document.querySelectorAll('.tmp').forEach((n) => n.remove()); window.FM.go(s, c); }, [s, c]); await sleep(180); };
  const L = (o) => pg.evaluate((o) => { window.__L = Object.assign(window.__L || {}, o); }, o);
  // örnek veri: ödül göstergeleri ve ana menüdeki "sıradaki maç" satırı
  await pg.evaluate(() => { const db = window.FM.store.db; db.rewards.pp = 180; db.rewards.boosts = 2; });
  await go('career', { tab: 'match' });
  const nx = await pg.evaluate(() => { const h = document.querySelector('#aBody .card.hero'); if (!h) return null; const wk = h.querySelector('h3').textContent.trim(); const p = h.querySelector('p').textContent.replace(/\s+/g, ' ').trim(); const m = p.match(/^(.*?)\s*\((.*)\)\s*$/); return { next: m ? m[1] : p, nextSub: 'Sıradaki maç · ' + wk + (m ? ' · ' + m[2] : '') }; });
  if (nx) await L(nx);
  await go('tactics'); const pitch = await pg.evaluate(() => { const p = document.querySelector('#aBody .pitchmini'); return p ? p.outerHTML : ''; }); await L({ pitch });
  await step('home', async () => { await L({ mode: 'career' }); await go('home'); await snap(pg, 'home'); });
  await step('home-mm', async () => { await L({ mode: 'mm' }); await go('home'); await snap(pg, 'home-mm'); await L({ mode: 'career' }); });
  await step('mm', async () => { await go('mm'); await snap(pg, 'mm'); });
  await step('mm2', async () => { await go('mm'); await pg.click('.card.tpl .btn', { force: true }); await sleep(200); await snap(pg, 'mm2'); });
  await step('mmroom', async () => { await go('mm'); await pg.click('.card.tpl .btn', { force: true }); await sleep(150); await pg.click('.card.tpl .btn', { force: true }); await pg.waitForSelector('#rStart', { state: 'attached' }); await snap(pg, 'mmroom'); });
  await step('careerNew', async () => { await go('careerNew'); await snap(pg, 'careerNew'); });
  for (const [i, id] of [[0, 'club'], [1, 'club-staff'], [2, 'club-fin'], [3, 'club-ticket']]) await step(id, async () => { await L({ sub: i }); await go('career', { tab: 'club' }); await snap(pg, id); });
  await L({ sub: 0 });
  await step('team', async () => { await go('career', { tab: 'team' }); await snap(pg, 'team'); });
  await step('match', async () => { await go('career', { tab: 'match' }); await snap(pg, 'match'); });
  await step('table', async () => { await go('career', { tab: 'match' }); await pg.click('#mSub button[data-v="table"]'); await sleep(150); await snap(pg, 'table'); });
  await step('pool', async () => { await L({ filter: false }); await go('career', { tab: 'renew' }); await snap(pg, 'pool'); });
  await step('pool-filter', async () => { await L({ filter: true }); await go('career', { tab: 'renew' }); await snap(pg, 'pool-filter'); await L({ filter: false }); });
  for (const v of ['offers', 'sell', 'scout', 'youth']) await step('renew-' + v, async () => { await go('career', { tab: 'renew' }); await pg.click(`#rSub [data-v="${v}"]`); await sleep(200); await snap(pg, 'renew-' + v); });
  await step('player', async () => { await go('career', { tab: 'renew' }); await pg.click('#rSub [data-v="pool"]'); await sleep(200); await pg.click('tbody tr'); await sleep(200); await snap(pg, 'player'); });
  await step('room', async () => { await go('career', { tab: 'match' }); await pg.click('[data-go="room"]'); await pg.waitForSelector('#rStart', { state: 'attached' }); await snap(pg, 'room'); });
  await step('squad', async () => { await go('squad'); const li = await pg.$$('#aBody .list .li'); if (li[2]) await li[2].click(); await sleep(200); await snap(pg, 'squad'); });
  await step('tactics', async () => { await go('tactics'); await snap(pg, 'tactics'); });
  await step('mid', async () => { await go('tactics'); await pg.click('#lvl button[data-l="mid"]'); await sleep(200); await snap(pg, 'mid'); });
  await step('deep', async () => { await go('tactics'); await pg.click('#lvl button[data-l="deep"]'); await sleep(200); await snap(pg, 'deep'); });
  await step('missions', async () => { await go('home'); await go('missions'); await snap(pg, 'missions'); });
  await step('rewards', async () => { await go('home'); await go('rewards'); await snap(pg, 'rewards'); });
  await step('profile', async () => { await go('home'); await go('profile'); await snap(pg, 'profile'); });
  await step('settings', async () => { await L({ sub: 0 }); await go('home'); await go('settings'); await snap(pg, 'settings'); });
  await step('report', async () => { await go('career', { tab: 'match' }); await pg.click('[data-go="room"]'); await pg.waitForSelector('#rSim', { state: 'attached' }); await pg.click('#rSim', { force: true }); await pg.waitForSelector('.card.score'); await snap(pg, 'report'); });
  await ctx.close();
  if (want('pitch') || want('panel')) {
    ({ ctx, pg } = await open(true)); if (await pg.$('#guest')) await pg.click('#guest');
    await step('pitch', async () => { await pg.evaluate(() => window.FM.go('mm', {})); await sleep(150); await pg.click('.card.tpl .btn'); await sleep(100); await pg.click('.card.tpl .btn'); await pg.waitForSelector('#rStart'); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(5200); await snap(pg, 'pitch'); });
    await step('panel', async () => { await pg.click('#mTac'); await sleep(300); await snap(pg, 'panel'); });
    await ctx.close();
  }
  await br.close(); console.log(name, 'bitti; errors:', errs.length ? errs.slice(0, 3) : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 6).join(' | ')); process.exit(1); });
