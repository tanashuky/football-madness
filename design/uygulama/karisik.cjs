// Karışık sürüm denemesi (20 Aralık 2026): taşınmış (kural sürümü 2) kayıt eski uygulamada (TestFlight 1.0 (14)) açılıp iş başlatılmışsa
// yeni istemci bu kalıntılarla çökmeden açılıyor ve hafta işleyebiliyor mu? Kullanım: node karisik.cjs  (yerel sunucu açıkken)
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, typeof x === 'string' ? x : JSON.stringify(x)); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await pg.addInitScript((s) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(500);
  const K = (f, a) => pg.evaluate(f, a); const go = (c) => pg.evaluate((c) => window.FM.go('career', c), c);
  ok('kayıt taşındı (kural sürümü 2)', (await K(() => window.FM.store.db.career.v)) === 2);
  // eski uygulamanın bırakacağı kalıntılar: süren stadyum inşaatı, eklenti seviyeleri, taraftar ekibi, gerçek zamanlı antrenman seansı, eski biçimli scout işi
  const before = await K(() => { const k = window.FM.store.db.career; const now = Date.now(); const f = k.facilities;
    f.stadium.busyUntil = now + 3 * 864e5; f.academy.busyUntil = now - 1000; f.parking = { level: 2 }; f.cafe = { level: 1, busyUntil: now + 864e5 }; f.shop = { level: 0 };
    k.staff.fans = 3; k.train = { day: '2026-12-20', count: 2, job: { kind: 'tactic', level: 2, players: [], until: now + 36e5 }, last: { kind: 'tactic', text: 'T +1.2', t: now - 1e5 } };
    k.scout.job = { tier: 0, pos: '', until: now + 864e5 }; k.scout.found = null;
    localStorage.setItem('fm.save.v1', JSON.stringify(window.FM.store.db));
    return { stad: f.stadium.level, acad: f.academy.level, cal: k.cal.w, week: k.league.week, fm: k.fm, nodes: Object.keys(k.nodes || {}).length, tw: k.tw.open }; });
  console.log('  önce', JSON.stringify(before));
  await pg.reload(); await pg.evaluate(() => document.fonts.ready); await sleep(600);
  ok('kalıntılı kayıt açıldı', (await K(() => !!(window.FM.store.db.career && window.FM.store.db.career.v === 2))));
  const bad = async (id) => { await sleep(180); const tx = await K(() => document.body.innerText); const m = tx.match(/NaN|undefined|\[object|Infinity|null/); if (m) { fails++; console.log('  ✗', id, 'ekranda bozuk metin:', m[0], '…', tx.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\n/g, ' / ')); } return !m; };
  const screens = [['kulüp', { tab: 'club' }], ['tesisler', { tab: 'club', sub: 'fac' }], ['stadyum', { tab: 'club', sub: 'fac', tree: 'stadium' }], ['altyapı', { tab: 'club', sub: 'fac', tree: 'academy' }], ['antrenman tesisi', { tab: 'club', sub: 'fac', tree: 'training' }],
    ['ekipler', { tab: 'club', sub: 'staff' }], ['finans', { tab: 'club', sub: 'fin' }], ['bilet', { tab: 'club', sub: 'tk' }], ['müze', { tab: 'club', sub: 'mus' }], ['takım', { tab: 'team' }], ['program', { tab: 'team', sub: 'plan' }],
    ['maç', { tab: 'match' }], ['fikstür', { tab: 'match', sub: 'fixture' }], ['puan', { tab: 'match', sub: 'table' }], ['transfer', { tab: 'renew' }]];
  let clean = 0; for (const [id, c] of screens) { await go(c); if (await bad(id)) clean++; }
  for (const v of ['pool', 'offers', 'sell', 'scout', 'youth']) { await go({ tab: 'renew' }); const b = await pg.$(`[data-sub="${v}"], [data-v="${v}"], #seg [data-id="${v}"]`); if (b) { await b.click(); if (await bad('transfer-' + v)) clean++; } else console.log('  ? alt sekme bulunamadı', v); }
  ok('ekranlar bozuk metin göstermiyor', clean >= screens.length, `${clean} ekran temiz`);
  // dört hafta oyna: Maça git -> rapor -> maç odası -> hızlı sonuç
  const closeWindow = async () => { for (let i = 0; i < 12 && (await K(() => window.FM.store.db.career.tw.open)); i++) { const b = await pg.$('#twNext'); if (!b) { await go({ tab: 'match', sub: 'fixture' }); await sleep(200); continue; } await b.tap(); await sleep(250); const y = await pg.$('#mOk'); if (y) { await y.tap(); await sleep(250); } } };
  let n = 0; for (let guard = 0; guard < 30 && n < 4; guard++) { await go({ tab: 'match', sub: 'fixture' }); await sleep(220);
    if (await K(() => window.FM.store.db.career.tw.open)) { await closeWindow(); continue; }
    const goB = await pg.$('#sGo'); if (goB) { await goB.tap(); await sleep(300); await bad('hafta raporu'); continue; }
    const room = await pg.$('#aFoot [data-go="room"]'); const bye = await pg.$('#sBye'); const again = await pg.$('#sAgain'); if (again) { console.log('  sezon bitti'); break; } if (bye) { await bye.tap(); await sleep(250); n++; continue; }
    if (!room) { console.log('  ? beklenmeyen durum', await K(() => document.getElementById('aFoot').innerText)); break; }
    await room.tap(); await pg.waitForSelector('#rSim'); await pg.tap('#rSim'); await pg.waitForSelector('.scorec'); await sleep(150); await bad('maç raporu'); await pg.tap('#aFoot .btn'); await sleep(250); n++; }
  const after = await K(() => { const k = window.FM.store.db.career; const f = k.facilities; return { stad: f.stadium.level, acad: f.academy.level, cal: k.cal.w, week: k.league.week, fm: Math.round(k.fm), build: k.build, scout: k.scout.job, found: !!k.scout.found, busy: f.stadium.busyUntil ? 'duruyor' : 'yok', fans: k.staff.fans, trainJob: !!(k.train && k.train.job), park: f.parking && f.parking.level, U: k.metrics.U, T: k.metrics.T, F: k.metrics.F }; });
  console.log('  sonra', JSON.stringify(after));
  ok('haftalar işlendi', n >= 1 && Number.isFinite(after.cal) && Number.isFinite(after.fm) && [after.U, after.T, after.F].every(Number.isFinite), `${n} hafta`);
  ok('eski biçimli scout işi bir haftada sonuçlandı', !after.scout && after.found);
  for (const [id, c] of [['kulüp', { tab: 'club' }], ['tesisler', { tab: 'club', sub: 'fac' }], ['ekipler', { tab: 'club', sub: 'staff' }], ['finans', { tab: 'club', sub: 'fin' }], ['transfer', { tab: 'renew' }]]) { await go(c); await bad(id + ' (hafta sonrası)'); }
  console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok'); await br.close(); process.exit(fails || errs.length ? 1 : 0);
})();
