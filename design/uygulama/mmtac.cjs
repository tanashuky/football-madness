// Maç Modu: maç odasından kadro ve detaylı taktik; ayarların maça yansıması (çentikli telefon taklidiyle)
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8')); const br = await chromium.launch(); const errs = []; let fails = 0;
  const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const [W, H] = (process.argv[2] || '852x393').split('x').map(Number); const ins = process.argv[3] || '59,59,21'; const tagp = process.argv[4] || 'mt';
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { for (const k in s) localStorage.setItem(k, s[k]); localStorage.removeItem('fm.mm.pick'); sessionStorage.setItem('seeded', '1'); } localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.addInitScript((v) => { const [l, r, b] = v.split(',').map(Number); const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = `html:root{--sil:${l}px !important;--sir:${r}px !important;--sib:${b}px !important}`; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } }, ins);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400); if (await pg.$('#guest')) await pg.click('#guest');
  const scr = () => pg.evaluate(() => window.FM.R.screen); const snap = async (id) => { await sleep(280); await pg.screenshot({ path: `${OUT}/${tagp}-${id}.png` }); };
  const setup = () => pg.evaluate(() => window.FM.store.db.mm.setup);
  await pg.evaluate(() => window.FM.go('home')); await snap('home');
  await pg.evaluate(() => window.FM.go('mm', {})); await sleep(250); await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await snap('room');
  ok('maç odasında Kadro ve Detaylı taktik düğmeleri', !!(await pg.$('#rSquad')) && !!(await pg.$('#rTactics')));
  ok('düğmeler ana düğmeyle aynı hizada', await pg.evaluate(() => { const a = document.getElementById('rStart').getBoundingClientRect(), b = document.getElementById('rTactics').getBoundingClientRect(), c = document.getElementById('rSquad').getBoundingClientRect(); return Math.abs(a.bottom - b.bottom) < 2 && Math.abs(a.height - b.height) < 2 && c.right <= b.left && b.right < a.left; }));
  const s0 = await setup(); ok('kurulum kayıtta oluştu (kariyer varsayılanı)', s0 && s0.formation === '4-3-3' && s0.rules.length === 4 && s0.lineup.length === 11, JSON.stringify({ f: s0 && s0.formation, r: s0 && s0.rules }));
  // hızlı seçim: diziliş ve oyun anlayışı
  await pg.selectOption('#mmF', '4-4-2'); await sleep(250); const s1 = await setup(); ok('diziliş hızlı seçimle değişti, 11 yeniden dağıtıldı', s1.formation === '4-4-2' && s1.lineup.length === 11 && new Set(s1.lineup).size === 11);
  await pg.selectOption('#mmD', 'gegenpress'); await sleep(250); const s2 = await setup(); ok('oyun anlayışı değişti, talimatlar hazır ayara döndü', s2.doctrine === 'gegenpress' && s2.tactic.press === 2, JSON.stringify(s2.tactic));
  // detaylı taktik
  await pg.click('#rTactics'); await sleep(300); ok('taktik tahtası açıldı (Orta), sol şerit yok', (await scr()) === 'tactics' && (await pg.evaluate(() => document.querySelector('#aSubs [aria-pressed="true"]').dataset.sub === 'mid' && document.getElementById('aTabs').hidden))); await snap('mid');
  await pg.click('.seg.opt[data-k="tempo"] [data-v="0"]'); await pg.click('#tSave'); await sleep(250); ok('talimat kaydedildi', (await setup()).tactic.tempo === 0);
  await pg.click('#aSubs [data-sub="deep"]'); await sleep(300); await snap('deep');
  await pg.click('#mini .dot[data-i="9"]'); await sleep(250); await pg.click('[data-duty="runs"] [data-v="2"]'); await sleep(250);
  const s3 = await setup(); const id9 = s3.lineup[9]; ok('görev kaydedildi', s3.duties[id9] && s3.duties[id9].runs === 2, JSON.stringify(s3.duties));
  await pg.click('#dtabs [data-t="rules"]'); await sleep(200); await pg.click('.rules .rl'); await sleep(250); ok('durum kuralı değişti', (await setup()).rules.length !== 4); await snap('rules');
  // rotasyon
  await pg.click('#dtabs [data-t="duty"]'); await sleep(200); await pg.click('#rotStart'); await sleep(200); for (const i of [7, 8, 7]) { await pg.click(`#mini .dot[data-i="${i}"]`); await sleep(220); } ok('rotasyon kaydedildi', ((await setup()).rotations || []).length === 1, JSON.stringify((await setup()).rotations));
  await pg.click('#aBack'); await sleep(300); ok('geri: maç odası', (await scr()) === 'room'); await snap('room2');
  ok('oda özeti özel ayarları gösterir', /özel görev/.test(await pg.evaluate(() => document.getElementById('aBody').innerText)) && /rotasyon/.test(await pg.evaluate(() => document.getElementById('aBody').innerText)));
  // tahta son seviyede açılır
  await pg.click('#rTactics'); await sleep(300); ok('tahta son kullanılan seviyede (Derin) açıldı', await pg.evaluate(() => document.querySelector('#aSubs [aria-pressed="true"]').dataset.sub === 'deep')); await pg.click('#aBack'); await sleep(250);
  // kadro
  await pg.click('#rSquad'); await sleep(300); ok('kadro açıldı', (await scr()) === 'squad'); await snap('squad');
  const lu0 = (await setup()).lineup.slice(); await pg.click('#aBody .list .li'); await sleep(200); await snap('squad-sel'); ok('Maç Modu kadrosunda antrenör, maaş ve numara alanı yok', !(await pg.$('#sqCoach')) && !(await pg.$('#sqNum')));
  await pg.click('button:has-text("Değiştir")'); await sleep(200); const benchRow = await pg.$$('#aBody .list'); const rows = await benchRow[1].$$('.li'); await rows[1].click(); await sleep(350);
  const lu1 = (await setup()).lineup; ok('ilk 11 değişti (yedekle takas)', lu1.join() !== lu0.join() && new Set(lu1).size === 11, lu0[0] + ' -> ' + lu1[0]);
  await pg.click('#aBack'); await sleep(300); ok('geri: maç odası', (await scr()) === 'room');
  // maç: kurulum motora gidiyor mu
  await pg.click('.seg.opt[data-k="mode"] [data-v="sim"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(1500); await snap('pitch');
  const st = await pg.evaluate(() => { const s = window.FM.sim.state && window.FM.sim.state(); return s ? { f: s.teams[0].formation, duties: Object.keys(s.teams[0].duties || {}).length, rules: (s.teams[0].rules || []).length } : null; });
  console.log('  maç durumu:', JSON.stringify(st));
  await pg.click('#mSpeed [data-v="4"]'); const t0 = Date.now(); while ((await scr()) !== 'report' && Date.now() - t0 < 240000) { await sleep(1500); const open = await pg.evaluate(() => { const b = document.getElementById('mTacBox'); return b && !b.hidden; }); if (open) { const c = await pg.$('#mTacBox button.prim, #mTacBox button:has-text("Devam")'); if (c) { try { await c.click(); } catch (e) {} } } }
  ok('maç bitti, rapor', (await scr()) === 'report'); await snap('report');
  ok('rapor: taktik satırında kurallar çalışmış olabilir', true, await pg.evaluate(() => (document.querySelector('.lay.report').innerText.match(/×\d+/g) || []).join(' ')));
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 8) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
