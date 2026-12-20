// Oyun saati: görev ve ödül günleri sunucu saatine bağlı; cihaz saati değişince etkilenmez; çevrimdışı açılışta son bilinen oyun saatinden sürer;
// kariyerde inşaat takvimle ilerler (saatle değil);
// sunucu saati hiç alınamadıysa eski davranış (cihaz saati); oyun günü 00:00 TSİ; canlı geri sayım ve dil birimleri
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const DAY = 86400e3;
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const mock = () => { window.__supabaseMock = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'deneme@example.com' } } } }), onAuthStateChange: () => ({}), signOut: async () => ({}) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }), upsert: async () => ({ error: null }) }) }) }; };
  const seed = (s, extra) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"url":"https://example.invalid","anon":"x"}'); localStorage.setItem('sb-mock-auth-token', '1'); localStorage.setItem('fm.owner', 'u1'); if (extra) extra(); };
  const G = (pg) => pg.evaluate(async () => { const M = await import('./js/model/clock.js'); const C = await import('./js/core/clock.js'); return { g: M.gameNow(), d: Date.now(), synced: C.CLOCK.synced, trusted: C.CLOCK.trusted, saved: JSON.parse(localStorage.getItem('fm.clock') || 'null') }; });
  // ---- A) sunucu saati cihazdan 5 gün ileride ----
  let srvAhead = 5 * DAY; let calls = 0;
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'America/New_York' }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await ctx.route('**/functions/v1/time', (r) => { calls++; if (srvAhead === null) return r.abort(); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ t: Date.now() + srvAhead }) }); });
  await pg.addInitScript(mock); await pg.addInitScript(seed, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(900);
  let a = await G(pg);
  ok('açılışta sunucu saatiyle eşitlendi (cihazdan 5 gün ileride)', a.synced && a.trusted && Math.abs(a.g - a.d - 5 * DAY) < 3000 && calls >= 1, `fark ${((a.g - a.d) / DAY).toFixed(3)} gün, istek ${calls}`);
  await sleep(600); a = await G(pg); ok('oyun saati cihazda saklandı', !!a.saved && a.saved.ok === true && Math.abs(a.saved.t - a.g) < 20000);
  // kariyerde inşaat takvimle ilerler (20 Aralık 2026): cihazın ya da sunucunun saati ilerlese de inşaat ilerlemez; yalnız hafta geçince ilerler
  await pg.evaluate(() => { window.FM.store.db.career.fm = 100000; window.FM.go('career', { tab: 'club', sub: 'fac', tree: 'stadium' }); }); await sleep(300);
  await pg.click('[data-up="stadium"]'); await sleep(250);
  const dlg = await pg.evaluate(() => { const b = document.querySelector('#modal .box.pay'); return b ? b.innerText.replace(/\n/g, ' | ') : null; });
  ok('inşaat onay penceresi: ödenecek, süre (hafta), kasada kalan', !!dlg && /3\.200\.000/.test(dlg) && /1 hafta/.test(dlg) && /Kasada kalan/.test(dlg) && /iptal edilemez/.test(dlg), dlg);
  await pg.click('#mOk'); await sleep(300);
  const B = () => pg.evaluate(() => { const k = window.FM.store.db.career; return { lv: k.facilities.stadium.level, left: k.build ? k.build.left : null, cd: document.querySelectorAll('.cd[data-until]').length }; });
  let b = await B(); ok('inşaat takvim günüyle yazıldı (7 gün), canlı saniye sayacı yok', b.lv === 1 && b.left === 7 && b.cd === 0, JSON.stringify(b));
  await pg.screenshot({ path: `${DIR}/shots2/clock-cd.png` });
  await pg.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 30 * 86400e3; }); await sleep(2300);
  await pg.evaluate(() => { window.FM.go('home', {}); window.FM.go('career', { tab: 'club', sub: 'fac' }); }); await sleep(400);
  b = await B(); ok('cihaz saati 30 gün ileri alındı: inşaat ilerlemedi', b.lv === 1 && b.left === 7, JSON.stringify(b));
  srvAhead = 10 * DAY; await pg.evaluate(async () => { window.FM.go('home', {}); const C = await import('./js/core/clock.js'); await C.syncClock(); }); await sleep(1600);
  b = await B(); ok('sunucu saati 5 gün ilerledi: inşaat yine ilerlemedi', b.lv === 1 && b.left === 7, JSON.stringify(b));
  await pg.evaluate(async () => { const M = await import('./js/model/manage.js'); const k = window.FM.store.db.career; k.weekDone = false; M.weekStart(k); window.FM.go('career', { tab: 'club', sub: 'fac' }); }); await sleep(400);
  b = await B(); ok('hafta işlenince inşaat bitti (stadyum 2)', b.lv === 2 && b.left === null, JSON.stringify(b));
  // oyun günü: 00:00 TSİ; cihaz saat dilimi New York
  const dk = await pg.evaluate(async () => { const M = await import('./js/model/clock.js'); return [M.gameDayKey(Date.UTC(2026, 11, 19, 20, 59)), M.gameDayKey(Date.UTC(2026, 11, 19, 21, 1)), M.gameDate(Date.UTC(2026, 11, 20, 12, 0)).week, new Date(Date.UTC(2026, 11, 19, 21, 1)).getDate(), M.fmtLeft(90061000), M.fmtLeft(90061000, true), M.fmtLeft(3725000, true), M.fmtLeft(65000, true), M.fmtLeft(59000)]; });
  ok('oyun günü 00:00 TSİ’de döner (cihaz New York saatinde)', dk[0] === '2026-12-19' && dk[1] === '2026-12-20' && dk[2] === '2026-12-14' && dk[3] === 19, JSON.stringify(dk.slice(0, 4)));
  ok('süre yazımı (Türkçe): 1g 1s · 1g 01:01:01 · 1:02:05 · 1:05 · 59sn', dk[4] === '1g 1s' && dk[5] === '1g 01:01:01' && dk[6] === '1:02:05' && dk[7] === '1:05' && dk[8] === '59sn', JSON.stringify(dk.slice(4)));
  await pg.evaluate(() => window.FM.go('settings', { sub: 'game' })); await sleep(250); await pg.click('.seg.opt[data-k="lang"] [data-v="en"]'); await sleep(300);
  const en = await pg.evaluate(async () => { const M = await import('./js/model/clock.js'); return [M.fmtLeft(90061000), M.fmtLeft(90061000, true), M.fmtLeft(3725000), M.fmtLeft(125000), M.fmtLeft(59000)]; });
  ok('süre yazımı (İngilizce): 1d 1h · 1d 01:01:01 · 1h 2m · 2m · 59s', JSON.stringify(en) === JSON.stringify(['1d 1h', '1d 01:01:01', '1h 2m', '2m', '59s']), JSON.stringify(en));
  await pg.evaluate(() => { window.FM.go('career', { tab: 'club', sub: 'fac', tree: 'stadium' }); }); await sleep(300);
  const enCard = await pg.evaluate(() => { const b = document.querySelector('[data-node="otopark"]'); if (b) b.click(); return ''; }); await sleep(250);
  const enDet = await pg.evaluate(() => document.querySelector('.px-det').innerText.replace(/\n/g, ' | ')); ok('İngilizce ayrıntıda süre haftayla yazılır (2 wk)', /2 wk/.test(enDet) && !/hafta/.test(enDet), enDet);
  const savedT = (await G(pg)).saved.t; await sleep(300);
  // ---- B) çevrimdışı yeniden açılış, cihaz saati 30 gün ileride ----
  srvAhead = null; await pg.addInitScript(() => { const real = Date.now.bind(Date); Date.now = () => real() + 30 * 86400e3; });
  await pg.reload(); await pg.evaluate(() => document.fonts.ready); await sleep(900);
  const o1 = await G(pg); await sleep(2000); const o2 = await G(pg);
  ok('çevrimdışı açılış: saat son bilinen oyun saatinden sürüyor (cihaz saati 30 gün ileride)', o1.trusted && !o1.synced && Math.abs(o1.g - savedT) < 30000 && o1.d - o1.g > 15 * DAY, `kayıtlı saatten fark ${Math.round((o1.g - savedT) / 1000)} sn`);
  ok('çevrimdışıyken saat yalnız uygulama açıkken ilerliyor', o2.g - o1.g > 1500 && o2.g - o1.g < 3500, `${o2.g - o1.g} ms`);
  await ctx.close();
  // ---- C) sunucu saati hiç alınamamış kurulum: eski davranış (cihaz saati) ----
  const ctx2 = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2 }); const p2 = await ctx2.newPage(); p2.on('pageerror', (e) => errs.push(e.message));
  await ctx2.route('**/functions/v1/time', (r) => r.fulfill({ status: 404, body: 'not found' }));
  await p2.addInitScript(mock); await p2.addInitScript(seed, save); await p2.goto(BASE); await sleep(900);
  const n1 = await G(p2); ok('sunucu saati hiç alınamadıysa cihaz saati kullanılır (sayaçlar bozulmaz)', !n1.trusted && !n1.synced && Math.abs(n1.g - n1.d) < 50 && n1.saved === null, JSON.stringify({ fark: n1.g - n1.d }));
  await ctx2.close();
  // ---- D) bulut kapalı (deneme): cihaz saati ----
  const ctx3 = await br.newContext({ viewport: { width: 852, height: 393 } }); const p3 = await ctx3.newPage(); await p3.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save); await p3.goto(BASE); await sleep(600);
  const n3 = await G(p3); ok('bulut kapalıyken cihaz saati', !n3.trusted && Math.abs(n3.g - n3.d) < 50); await ctx3.close();
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
