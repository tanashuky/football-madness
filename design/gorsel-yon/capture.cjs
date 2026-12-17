// Tasarım örnekleri için ekran görüntüsü alma: gerçek istemci + enjekte edilen tema CSS'i.
// Kullanım: node capture.cjs seed            -> örnek kayıt üretir (save.json)
//           node capture.cjs shots <ad> [css] [ekranlar] -> shots/<ad>-<ekran>.png
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/';
const DIR = '/home/claude/design'; const OUT = DIR + '/shots';
const mode = process.argv[2] || 'shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed() {
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('fm.cloud', '{"off":true}'); });
  await pg.goto(BASE); await pg.click('#guest');
  await pg.fill('#cName', 'Kordon FK'); await pg.fill('#cShort', 'KRD'); await pg.fill('#cCity', 'İzmir'); await pg.fill('#cStad', 'Kordon Arena');
  await pg.evaluate(() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }; set('cCol', '#c8102e'); set('cCol2', '#f3efe4'); });
  await pg.click('#cOk'); await pg.click('[data-go="careerNew"]'); await pg.selectOption('#sN', '8'); await pg.selectOption('#sMin', '6'); await pg.click('#sOk'); await pg.waitForSelector('#aTabs');
  const tab = async (v) => { await pg.click(`#aTabs button[data-tab="${v}"]`); await sleep(150); };
  // transfer döneminde bir teklif ve bir satış listesi bırak, sonra dönemi kapat
  await tab('renew'); await pg.click('#twSkip'); await pg.click('#mOk'); await sleep(250); if (await pg.$('#twNext')) { await pg.click('#twNext'); await sleep(250); }
  // üç lig maçı (simülasyon) -> puan durumu, kasa hareketleri, bilet geçmişi
  for (let i = 0; i < 3; i++) { await tab('match'); if (await pg.$('#twNext')) break; await pg.click('[data-go="room"]'); await pg.waitForSelector('#rSim'); await pg.click('#rSim'); await pg.waitForSelector('.card.score'); await pg.click('[data-go="career"]'); await sleep(150); }
  await pg.evaluate(() => { const k = FM.store.db.career; k.fm += 4200; k.staff.manager = 1; FM.store.db.rewards.pp = 180; FM.store.db.rewards.boosts = 2; });
  await tab('club'); await sleep(200);
  const save = await pg.evaluate(() => { const k = Object.keys(localStorage).filter((x) => x.startsWith('fm.')); const o = {}; for (const x of k) o[x] = localStorage.getItem(x); return o; });
  fs.writeFileSync(DIR + '/save.json', JSON.stringify(save)); console.log('seed ok; keys', Object.keys(save).join(','), 'errors', errs.length ? errs : 'none');
  await br.close();
}

async function shots() {
  const name = process.argv[3] || 'base'; const cssFile = process.argv[4]; const only = (process.argv[5] || '').split(',').filter(Boolean);
  const css = cssFile && cssFile !== '-' ? fs.readFileSync(cssFile, 'utf8') : '';
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const br = await chromium.launch(); const errs = [];
  const want = (id) => !only.length || only.includes(id);
  const open = async (vp) => {
    const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
    await pg.goto(BASE); if (css) await pg.addStyleTag({ content: css });
    if (await pg.$('#guest')) await pg.click('#guest');
    await pg.evaluate(() => document.fonts.ready); await sleep(400);
    return { ctx, pg };
  };
  const snap = async (pg, id) => { await pg.evaluate(() => document.fonts.ready); await sleep(350); await pg.screenshot({ path: `${OUT}/${name}-${id}.png` }); };
  const step = async (id, f) => { if (!want(id)) return; try { await f(); } catch (e) { console.log('SKIP', id, String(e).split('\n')[0].slice(0, 160)); } };
  // dikey ekranlar
  let { ctx, pg } = await open({ width: 390, height: 844 });
  const top = (y = 0) => pg.evaluate((v) => document.getElementById('aBody').scrollTo(0, v), y);
  const tab = async (v) => { await pg.click(`#aTabs button[data-tab="${v}"]`); await sleep(150); };
  const career = async (v) => { await pg.click('#aHome'); await pg.click('[data-go="career"]'); await sleep(100); await tab(v); };
  await step('home', async () => { await pg.click('#aHome'); await snap(pg, 'home'); });
  await step('club', async () => { await career('club'); await snap(pg, 'club'); });
  await step('club2', async () => { await career('club'); await top(700); await snap(pg, 'club2'); });
  await step('team', async () => { await career('team'); await snap(pg, 'team'); });
  await step('match', async () => { await career('match'); await snap(pg, 'match'); });
  await step('table', async () => { await career('match'); await pg.click('#mSub button[data-v="table"]'); await sleep(150); await top(260); await snap(pg, 'table'); });
  await step('pool', async () => { await career('renew'); await top(250); await snap(pg, 'pool'); });
  await step('player', async () => { await career('renew'); await pg.click('tbody tr'); await sleep(200); await snap(pg, 'player'); });
  await step('room', async () => { await career('match'); await pg.click('[data-go="room"]'); await pg.waitForSelector('#rStart'); await snap(pg, 'room'); });
  await step('squad', async () => { await career('team'); await top(9999); await pg.click('[data-go="squad"]'); await sleep(200); await snap(pg, 'squad'); });
  await step('tactics', async () => { await career('team'); await top(9999); await pg.click('[data-go="tactics"]'); await sleep(150); await pg.click('#lvl button[data-l="deep"]'); await sleep(200); await snap(pg, 'tactics'); await top(430); await snap(pg, 'tactics2'); });
  await step('missions', async () => { await pg.click('#aHome'); await pg.click('[data-go="missions"]'); await snap(pg, 'missions'); });
  await step('settings', async () => { await pg.click('#aHome'); await pg.click('#aSettings'); await snap(pg, 'settings'); });
  await ctx.close();
  // yatay: maç ekranı
  if (want('pitch') || want('panel')) {
    ({ ctx, pg } = await open({ width: 844, height: 390 }));
    await step('pitch', async () => { await pg.click('#aHome'); await pg.click('[data-go="mm"]'); await pg.click('.card.tpl .btn'); await sleep(100); await pg.click('.card.tpl .btn'); await pg.waitForSelector('#rStart'); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(5200); await snap(pg, 'pitch'); });
    await step('panel', async () => { await pg.click('#mTac'); await sleep(300); await snap(pg, 'panel'); });
    await ctx.close();
  }
  await br.close(); console.log(name, 'bitti; errors:', errs.length ? errs.slice(0, 3) : 'none');
}
(mode === 'seed' ? seed() : shots()).catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 6).join(' | ')); process.exit(1); });
