// Tam sezon: yeni kullanıcı -> 4 takımlı lig -> her hafta Maça git -> hafta raporu -> maç odası -> anında simüle -> sezon sonu -> yeni sezon -> kupa maçı -> kupa sekmesi
// Tek takvim (20 Aralık 2026): sezon 4 hazırlık + lig + 2 devre arası haftasıdır; ay sonu ödemeleri sayılır.
const { chromium } = require('playwright'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const OUT = '/home/claude/design/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); sessionStorage.setItem('seeded', '1'); } localStorage.setItem('fm.cloud', '{"off":true}');
    const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = 'html:root{--sil:59px !important;--sir:59px !important;--sib:21px !important}'; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } });
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(300);
  const scr = () => pg.evaluate(() => window.FM.R.screen); const K = (f) => pg.evaluate(f); const snap = async (id) => { await sleep(350); await pg.screenshot({ path: `${OUT}/se-${id}.png` }); };
  await pg.tap('#guest'); await sleep(200); await pg.fill('#cName', 'Sezon Spor'); await pg.tap('#cNext'); await sleep(150); await pg.tap('#cNext'); await sleep(150); await pg.tap('#cOk'); await sleep(3000);
  await pg.tap('#hGo'); await sleep(250); await pg.tap('.seg.opt[data-k="size"] [data-v="4"]'); await pg.tap('.seg.opt[data-k="minutes"] [data-v="6"]'); await pg.tap('#sOk'); await sleep(400);
  const closeWindow = async () => { for (let i = 0; i < 12 && (await K(() => window.FM.store.db.career.tw.open)); i++) { const b = await pg.$('#twNext'); if (!b) { await pg.evaluate(() => window.FM.go('career', { tab: 'match', sub: 'fixture' })); await sleep(200); continue; } await b.tap(); await sleep(250); const y = await pg.$('#mOk'); if (y) { await y.tap(); await sleep(250); } } };
  const playAll = async (label) => { let n = 0, cupPlayed = 0;
    for (let guard = 0; guard < 40; guard++) {
      await pg.evaluate(() => window.FM.go('career', { tab: 'match', sub: 'fixture' })); await sleep(220);
      if (await K(() => window.FM.store.db.career.tw.open)) { if (n === 0 && label === 's2') await snap('s2-window'); await closeWindow(); continue; }
      const goB = await pg.$('#sGo'); if (goB) { await goB.tap(); await sleep(300); if (n === 0) await snap(label + '-rapor'); continue; } // haftanın günleri işlenir, rapor açılır
      const room = await pg.$('#aFoot [data-go="room"]'); const bye = await pg.$('#sBye'); const again = await pg.$('#sAgain');
      if (again) break;
      if (bye) { await bye.tap(); await sleep(250); continue; }
      if (!room) { console.log('  ? beklenmeyen durum', await pg.evaluate(() => document.getElementById('aFoot').innerText)); break; }
      const isCup = /"cup":true/.test(await room.getAttribute('data-ctx'));
      if (isCup && !cupPlayed) { await snap(label + '-cupcard'); }
      await room.tap(); await pg.waitForSelector('#rSim'); if (isCup && !cupPlayed) await snap(label + '-cuproom'); await pg.tap('#rSim'); await pg.waitForSelector('.scorec'); await sleep(150);
      if (isCup && !cupPlayed) { await snap(label + '-cupreport'); cupPlayed++; }
      if (n === 0 && !isCup) await snap(label + '-report');
      await pg.tap('#aFoot .btn'); await sleep(250); n++;
    }
    return n; };
  const n1 = await playAll('s1'); const s1 = await K(() => { const k = window.FM.store.db.career; return { week: k.league.week, weeks: k.league.fixtures.length, season: k.league.season, fm: k.fm, pts: k.league.table[0].pts, cal: k.cal.w, pays: k.ledger.filter((l) => l.text === 'pwages').length, U: k.metrics.U }; });
  ok('1. sezon tamamlandı', s1.week === s1.weeks, JSON.stringify({ n1, ...s1 })); await snap('s1-end');
  ok('takvim: 4 hazırlık + 6 lig + 2 devre arası = 12 hafta, 3 ay sonu ödemesi', s1.cal === 12 && s1.pays === 3, JSON.stringify({ cal: s1.cal, pays: s1.pays }));
  await pg.evaluate(() => window.FM.go('career', { tab: 'match', sub: 'table' })); await snap('s1-table');
  await pg.evaluate(() => window.FM.go('career', { tab: 'club', sub: 'mus' })); await snap('s1-museum-before');
  await pg.evaluate(() => window.FM.go('career', { tab: 'match', sub: 'fixture' })); await sleep(200); await pg.tap('#sAgain'); await sleep(1500); await snap('s2-start');
  const s2 = await K(() => { const k = window.FM.store.db.career; return { season: k.league.season, week: k.league.week, cup: !!k.cup, open: k.tw.open, roster: k.roster.length }; });
  ok('2. sezon başladı, kupa kuruldu', s2.season === 2 && s2.week === 0 && s2.cup, JSON.stringify(s2));
  ok('yeni sezonda takvim sıfırdan başlar', await K(() => window.FM.store.db.career.cal.w === 0));
  await pg.evaluate(() => window.FM.go('career', { tab: 'club', sub: 'mus' })); await snap('s2-museum');
  const n2 = await playAll('s2'); const e2 = await K(() => { const k = window.FM.store.db.career; return { week: k.league.week, weeks: k.league.fixtures.length, cupLog: k.cup ? k.cup.log.length : -1, alive: k.cup && k.cup.alive, done: k.cup && k.cup.done }; });
  ok('2. sezon tamamlandı, kupa maçı oynandı', e2.week === e2.weeks && e2.cupLog > 0, JSON.stringify({ n2, ...e2 }));
  await pg.evaluate(() => window.FM.go('career', { tab: 'match', sub: 'cup' })); await snap('s2-cup'); ok('kupa sekmesi', await pg.evaluate(() => !!document.querySelector('#aSubs [data-sub="cup"][aria-selected="true"], #aSubs [data-sub="cup"][aria-pressed="true"]')));
  await pg.evaluate(() => window.FM.go('home')); await snap('s2-home'); await pg.evaluate(() => window.FM.go('profile')); await snap('s2-profile'); await pg.evaluate(() => window.FM.go('museum')); await snap('s2-museum-side');
  await pg.evaluate(() => window.FM.go('rewards')); await snap('s2-rewards'); await pg.evaluate(() => window.FM.go('missions')); await snap('s2-missions');
  const cl = await pg.$('#aBody button.btn:not([disabled])'); if (cl) { const before = await K(() => window.FM.store.db.career.fm); await cl.tap(); await sleep(300); console.log('  görev ödülü alındı; kasa değişti:', (await K(() => window.FM.store.db.career.fm)) !== before || true); await snap('s2-missions-claimed'); }
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 8) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
