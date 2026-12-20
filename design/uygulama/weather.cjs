// Hava durumu: Maç Modu'nda seçim (dört ayar alçak ekrana sığar), maç odası satırı, maçta zemin/parçacık/simge, karda kırmızı top, rapor satırı, tekrar doğrulaması; kariyerde açık hava
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [W, H] = (process.env.SIZE || '852x393').split('x').map(Number); const LANG = process.env.LANG2 || 'tr';
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript((s) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  if (LANG === 'en') { await pg.evaluate(() => window.FM.go('settings', { sub: 'game' })); await sleep(250); await pg.click('.seg.opt[data-k="lang"] [data-v="en"]'); await sleep(350); }
  const scr = () => pg.evaluate(() => window.FM.R.screen); const val = (k) => pg.evaluate((k) => document.querySelector(`.stp[data-k="${k}"] b`).textContent.trim(), k);
  await pg.evaluate(() => { window.FM.store.db.settings.mode = 'sim'; window.FM.store.db.settings.cam = 'full'; window.FM.go('mm', {}); }); await sleep(300);
  ok('seçenek kartında dört ayar: Zorluk, Maç süresi, Beraberlikte, Hava', await pg.evaluate(() => [...document.querySelectorAll('.vopt .stp')].map((e) => e.dataset.k).join(',') === 'diff,minutes,tie,weather'));
  // en uzun zorluk adiyla da kart tasmaz
  let fitAll = true, worst = '';
  for (let i = 0; i < 6; i++) { const f = await pg.evaluate(() => { const c = document.querySelector('.vopt').getBoundingClientRect(); const ss = [...document.querySelectorAll('.vopt .stp')].map((e) => e.getBoundingClientRect()); const lab = [...document.querySelectorAll('.vopt .f > span')].map((e) => e.scrollWidth <= e.clientWidth + 1);
      const over = ss.some((r, j) => j && r.top < ss[j - 1].bottom + 2); return { ok: ss[0].top >= c.top + 4 && ss[ss.length - 1].bottom <= c.bottom - 4 && !over && lab.every(Boolean) && document.querySelector('.vopt').scrollHeight <= document.querySelector('.vopt').clientHeight + 1, d: document.querySelector('.stp[data-k="diff"] b').textContent, free: Math.round(c.bottom - ss[ss.length - 1].bottom) }; });
    if (!f.ok) { fitAll = false; worst = JSON.stringify(f); } await pg.click('.stp[data-k="diff"] .arr.r'); await sleep(110); }
  ok(`dört ayar karta sığıyor (${W}×${H}, her zorluk adıyla)`, fitAll, worst);
  for (let i = 0; i < 6; i++) { await pg.click('.stp[data-k="diff"] .arr:not(.r)'); await sleep(90); } for (let i = 0; i < 2; i++) { await pg.click('.stp[data-k="diff"] .arr.r'); await sleep(90); }
  for (let i = 0; i < 4; i++) { await pg.click('.stp[data-k="minutes"] .arr:not(.r)'); await sleep(90); }
  for (let g = 0; g < 8 && (await val('tie')) !== (LANG === 'en' ? 'Draw' : 'Beraberlik'); g++) { await pg.click('.stp[data-k="tie"] .arr.r'); await sleep(110); }
  for (let g = 0; g < 8 && (await pg.evaluate(() => JSON.parse(localStorage.getItem('fm.mm.pick') || '{}').weather || 'clear')) !== 'clear'; g++) { await pg.click('.stp[data-k="weather"] .arr.r'); await sleep(110); }
  const seen = []; for (let i = 0; i < 5; i++) { seen.push(await val('weather')); await pg.click('.stp[data-k="weather"] .arr.r'); await sleep(140); }
  const want = LANG === 'en' ? 'Clear,Rain,Snow,Windy,Hot' : 'Açık,Yağmurlu,Karlı,Rüzgârlı,Sıcak';
  ok('Hava: ' + want + ' (döner)', seen.join(',') === want && (await val('weather')) === want.split(',')[0], seen.join(','));
  await pg.click('.stp[data-k="weather"] .arr.r'); await sleep(140); await pg.screenshot({ path: `${DIR}/shots2/wx-mm-${W}.png` });
  const kinds = ['rain', 'snow', 'wind', 'heat']; const names = want.split(',').slice(1);
  for (let wi = 0; wi < kinds.length; wi++) { const w = kinds[wi];
    await pg.evaluate(() => window.FM.go('mm', {})); await sleep(250);
    for (let g = 0; g < 8 && (await val('weather')) !== names[wi]; g++) { await pg.click('.stp[data-k="weather"] .arr.r'); await sleep(120); }
    await pg.click('#mmGo'); await pg.waitForSelector('#rStart');
    ok(`${w}: maç odasında hava satırı`, await pg.evaluate((n) => [...document.querySelectorAll('.drow')].some((e) => e.textContent.includes(n)), names[wi]));
    if (wi === 1) await pg.screenshot({ path: `${DIR}/shots2/wx-room-${W}.png` });
    await pg.click('.seg.opt[data-k="mode"] [data-v="sim"]'); await sleep(80); await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(2600);
    const s1 = await pg.evaluate(() => { const st = window.FM.sim.state(); const c = document.getElementById('mWx'); const top = document.querySelector('.mTop').getBoundingClientRect(); const kids = [...document.querySelector('.mTop').children].map((e) => e.getBoundingClientRect());
      return { w: st.weather, wind: st.wx.wind.map((v) => +v.toFixed(2)), chip: !!c && c.className, lab: c && c.getAttribute('aria-label'), overlap: kids.some((r, j) => j && r.left < kids[j - 1].right - 1), inside: kids.every((r) => r.left >= top.left - 1 && r.right <= top.right + 1), rot: c && c.querySelector('svg').style.transform }; });
    ok(`${w}: maç bu havayla başladı, üst şeritte simge var`, s1.w === w && !!s1.chip && s1.chip.includes(w) && s1.lab.includes(names[wi]), JSON.stringify(s1));
    ok(`${w}: üst şerit taşmıyor`, !s1.overlap && s1.inside);
    if (w === 'wind') ok('rüzgâr: hız 8 m/s, ok rüzgârın yönünde', Math.abs(Math.hypot(s1.wind[0], s1.wind[1]) - 8) < 0.05 && /rotate\(-?\d+deg\)/.test(s1.rot || '') && Math.abs(((parseInt(/-?\d+/.exec(s1.rot)[0], 10) - Math.round(Math.atan2(s1.wind[1], s1.wind[0]) * 180 / Math.PI)) % 360)) < 2, s1.rot + ' ' + s1.wind);
    else ok(`${w}: rüzgâr yok`, s1.wind[0] === 0 && s1.wind[1] === 0);
    await pg.screenshot({ path: `${DIR}/shots2/wx-${w}-${W}.png` });
    if (w === 'snow') { // karda top kirmizi: tuvalde topun cevresinde kirmizi piksel var mi (top sahipsizken ya da ayaktayken de cizilir)
      const red = await pg.evaluate(() => { const cv = document.getElementById('pitch'); const g = cv.getContext('2d'); const d = g.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 215 && d[i + 1] > 40 && d[i + 1] < 80 && d[i + 2] > 25 && d[i + 2] < 70) n++; return n; });
      ok('kar: top kırmızı çiziliyor', red > 12, red + ' piksel');
      // yakin kamera goruntusu
      await pg.click('#mCam'); await sleep(900); await pg.screenshot({ path: `${DIR}/shots2/wx-${w}-near-${W}.png` });
    }
    if (w === 'rain') { await pg.click('#mCam'); await sleep(900); await pg.screenshot({ path: `${DIR}/shots2/wx-${w}-near-${W}.png` }); }
    if (w === 'snow') { // maci bitir: rapor satiri ve tekrar dogrulamasi
      await pg.click('#mSpeed [data-v="4"]');
      const t0 = Date.now(); while ((await scr()) !== 'report' && Date.now() - t0 < 150000) { await sleep(1200); const c = await pg.$('#mTacBox:not([hidden]) #tClose'); if (c) { try { await c.click(); } catch (e) {} } }
      await sleep(900);
      const r = await pg.evaluate(() => ({ res: document.querySelector('.res').innerText.replace(/\n/g, ' | '), ver: document.getElementById('rVerify').textContent, rep: JSON.parse(localStorage.getItem('fm.lastReplay') || '{}').weather }));
      ok('kar: raporda hava satırı', r.res.includes(names[wi]), r.res); ok('kar: kayıtta hava yazıyor ve tekrar doğrulandı', r.rep === 'snow' && r.ver.includes('✓'), r.ver);
      await pg.screenshot({ path: `${DIR}/shots2/wx-report-${W}.png` });
      await pg.click('#rReplay'); await pg.waitForSelector('#mExit'); await sleep(1200);
      ok('kar: tekrar izlemede de karlı hava', await pg.evaluate(() => window.FM.sim.state().weather === 'snow' && !!document.getElementById('mWx')));
      await pg.click('#mExit'); await sleep(300); const q = await pg.$('#mQuit'); if (q) { try { await q.click(); } catch (e) {} } await sleep(400);
      const again = await pg.$('#aFoot .btn.prim'); if (again) { await again.click(); await sleep(350); ok('"Tekrar oyna" havayı korur', (await val('weather')) === names[wi], await val('weather')); }
    } else { await pg.evaluate(() => window.FM.sim.exit()); await sleep(250); }
  }
  ok('seçim cihazda saklanır', await pg.evaluate(() => JSON.parse(localStorage.getItem('fm.mm.pick')).weather === 'heat'));
  // kariyer: hava secilmez, mac acik havada oynanir
  await pg.evaluate(() => { const k = window.FM.store.db.career; window.FM.go('career', { tab: 'match' }); }); await sleep(300);
  { const g = await pg.$('#sGo'); if (g) { await g.click(); await sleep(300); } } const play = await pg.$('#cPlay, [data-go="room"]'); if (play) { await play.click(); await sleep(300); }
  if ((await scr()) === 'room') {
    const NAMES = LANG === 'en' ? { clear: 'Clear', rain: 'Rain', snow: 'Snow', wind: 'Windy', heat: 'Hot' } : { clear: 'Açık', rain: 'Yağmurlu', snow: 'Karlı', wind: 'Rüzgârlı', heat: 'Sıcak' };
    const cw = await pg.evaluate(async () => { const C = await import('./js/model/career.js'); const k = window.FM.store.db.career; const cnt = {}; const sv = [k.league.season, k.league.week];
      for (let s = 1; s <= 100; s++) for (let w = 0; w < 10; w++) { k.league.season = s; k.league.week = w; const x = C.weekWeather(k); cnt[x] = (cnt[x] || 0) + 1; } [k.league.season, k.league.week] = sv; const a = C.weekWeather(k), b = C.weekWeather(k); return { now: a, same: a === b, cnt, cup: C.weekWeather(k, true) }; });
    ok('kariyer: haftanın havası hep aynı sonucu verir; 1000 haftada oranlar %50/20/12/10/8 dolayında', cw.same && Math.abs(cw.cnt.clear - 500) < 70 && Math.abs(cw.cnt.rain - 200) < 55 && Math.abs(cw.cnt.wind - 120) < 45 && Math.abs(cw.cnt.heat - 100) < 45 && Math.abs(cw.cnt.snow - 80) < 40, JSON.stringify(cw.cnt));
    ok('kariyer maç odasında haftanın havası yazıyor', await pg.evaluate((n) => [...document.querySelectorAll('.drow')].some((e) => e.textContent.includes(n)), NAMES[cw.now]), NAMES[cw.now]);
    await pg.click('#rStart'); await pg.waitForSelector('#mPause'); await sleep(700);
    ok('kariyer maçı haftanın havasıyla başlar', await pg.evaluate((w) => window.FM.sim.state().weather === w && (w === 'clear') === !document.getElementById('mWx'), cw.now), cw.now);
    await pg.evaluate(() => window.FM.sim.exit());
  } else console.log('   (kariyer maç odası açılamadı: ' + (await scr()) + ')');
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
