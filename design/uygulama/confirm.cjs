// Onay pencereleri: para çıkan, sürekli gider başlatan ya da geri alınamayan işlemler önce sorulur; vazgeçince hiçbir şey değişmez.
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [W, H] = (process.env.SIZE || '852x393').split('x').map(Number); const LANG = process.env.LANG2 || 'tr';
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript((s) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  if (LANG === 'en') { await pg.evaluate(() => window.FM.go('settings', { sub: 'game' })); await sleep(250); await pg.click('.seg.opt[data-k="lang"] [data-v="en"]'); await sleep(350); }
  const K = () => pg.evaluate(() => { const k = window.FM.store.db.career; return { fm: k.fm, staff: { ...k.staff }, fac: JSON.parse(JSON.stringify(k.facilities)), n: k.roster.length, scout: !!k.scout.job, boosts: window.FM.store.db.rewards.boosts, led: k.ledger.length ? k.ledger[0].text : '' }; });
  const dlg = () => pg.evaluate(() => { const b = document.querySelector('#modal:not([hidden]) .box.pay'); if (!b) return null; const r = b.getBoundingClientRect(); return { txt: b.innerText.replace(/\n+/g, ' | '), fit: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, ok: b.querySelector('#mOk').textContent, danger: b.querySelector('#mOk').classList.contains('danger'), rows: b.querySelectorAll('.payrows > div').length }; });
  const go = (tab, sub) => pg.evaluate(([tab, sub]) => window.FM.go('career', { tab, sub }), [tab, sub]);
  // ---- ekip ----
  await pg.evaluate(() => { window.FM.store.db.career.fm = 9160; }); await go('club', 'staff'); await sleep(300);
  let k0 = await K();
  await pg.selectOption('.stf[data-k="tactic"]', '5'); await sleep(250); let d = await dlg();
  ok('ekip seçilince onay penceresi: imza ücreti, haftalık maaş, kasada kalan', !!d && d.rows === 3 && /2[.,]560[.,]000/.test(d.txt) && /1[.,]280[.,]000/.test(d.txt) && d.fit, d && d.txt);
  await pg.screenshot({ path: `${DIR}/shots2/confirm-staff-${W}${LANG === 'en' ? '-en' : ''}.png` });
  await pg.click('#mNo'); await sleep(250); let k1 = await K();
  ok('vazgeçince para gitmez, seviye değişmez, seçim eski hâline döner', k1.fm === k0.fm && k1.staff.tactic === 0 && (await pg.evaluate(() => document.querySelector('.stf[data-k="tactic"]').value)) === '0');
  await pg.selectOption('.stf[data-k="tactic"]', '2'); await sleep(250); await pg.click('#mOk'); await sleep(300); k1 = await K();
  ok('onaylayınca imza ücreti kesilir (seviye 2: 640.000 €)', k1.staff.tactic === 2 && k0.fm - k1.fm === 640, `${k0.fm} → ${k1.fm}`);
  await pg.selectOption('.stf[data-k="tactic"]', '0'); await sleep(250); d = await dlg();
  ok('“Yok” seçilince uyarı: imza ücreti geri gelmez (kırmızı düğme)', !!d && d.danger && d.rows === 1 && (LANG === 'en' ? /does not come back/.test(d.txt) : /geri gelmez/.test(d.txt)), d && d.txt);
  await pg.screenshot({ path: `${DIR}/shots2/confirm-staff-down-${W}${LANG === 'en' ? '-en' : ''}.png` });
  await pg.click('#mNo'); await sleep(250); let k2 = await K(); ok('vazgeçince ekip yerinde kalır', k2.staff.tactic === 2 && k2.fm === k1.fm);
  await pg.selectOption('.stf[data-k="tactic"]', '0'); await sleep(250); await pg.click('#mOk'); await sleep(300); k2 = await K(); ok('onaylayınca ekip gider, para iade edilmez', k2.staff.tactic === 0 && k2.fm === k1.fm);
  // ---- inşaat ve güçlendirme ----
  await pg.evaluate(() => { window.FM.store.db.rewards.boosts = 2; }); await go('club', 'fac'); await sleep(300); k0 = await K();
  await pg.click('[data-up="stadium"]'); await sleep(250); d = await dlg(); ok('inşaat onayı', !!d && d.rows === 3 && d.fit, d && d.txt); await pg.click('#mNo'); await sleep(200); k1 = await K();
  ok('vazgeçince inşaat başlamaz', k1.fm === k0.fm && !k1.fac.stadium.busyUntil);
  await pg.click('[data-up="academy"]'); await sleep(250); d = await dlg(); ok('altyapı onayında haftalık bakım da yazar', !!d && d.rows === 4 && /120[.,]000/.test(d.txt), d && d.txt);
  await pg.screenshot({ path: `${DIR}/shots2/confirm-build-${W}${LANG === 'en' ? '-en' : ''}.png` });
  await pg.click('#mOk'); await sleep(300); k1 = await K(); ok('onaylayınca inşaat başlar', !!k1.fac.academy.busyUntil && k0.fm - k1.fm === 4000);
  await pg.click('[data-boost="build"]'); await sleep(250); d = await dlg(); ok('güçlendirme onayı', !!d && /2/.test(d.txt), d && d.txt); await pg.click('#mNo'); await sleep(200); ok('vazgeçince güçlendirme harcanmaz', (await K()).boosts === 2);
  await pg.click('[data-boost="build"]'); await sleep(250); await pg.click('#mOk'); await sleep(300); ok('onaylayınca bir güçlendirme harcanır', (await K()).boosts === 1);
  // ---- scout ----
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.fm = 20000; k.scoutFree = 0; k.tw.open = true; k.tw.closing = false; }); await go('renew'); await sleep(300); await pg.tap('#aSubs [data-sub="scout"]'); await sleep(300); k0 = await K();
  const sb = await pg.$('[data-scout="0"]'); if (sb) { await sb.click(); await sleep(250); d = await dlg(); ok('scout onayı: ücret, süre, kasada kalan', !!d && d.rows === 3, d && d.txt); await pg.click('#mNo'); await sleep(200); ok('vazgeçince arama başlamaz', !(await K()).scout && (await K()).fm === k0.fm);
    await sb.click(); await sleep(250); await pg.click('#mOk'); await sleep(300); k1 = await K(); ok('onaylayınca arama başlar ve ücret kesilir', k1.scout && k0.fm - k1.fm === 2400, `${k0.fm} → ${k1.fm}`); } else console.log('   (scout düğmesi yok)');
  // ---- transfer: serbest futbolcu ----
  await go('renew', 'pool'); await sleep(350);
  const free = await pg.evaluate(() => { const k = window.FM.store.db.career; const it = k.pool.find((x) => !x.club); return it ? { id: it.p.id, name: it.p.name } : null; });
  if (free) { await pg.evaluate((id) => window.FM.go('player', { id, src: 'pool' }), free.id); await sleep(350); k0 = await K();
    const pb = await pg.$('#pBuy'); if (pb) { await pb.click(); await sleep(250); d = await dlg(); ok('imza onayı: imza ücreti, maaş, sözleşme, kasada kalan', !!d && d.rows === 4 && d.txt.includes(free.name) && d.fit, d && d.txt);
      await pg.screenshot({ path: `${DIR}/shots2/confirm-sign-${W}${LANG === 'en' ? '-en' : ''}.png` });
      await pg.click('#mNo'); await sleep(250); k1 = await K(); ok('vazgeçince imza atılmaz', k1.n === k0.n && k1.fm === k0.fm);
      await pb.click(); await sleep(250); await pg.click('#mOk'); await sleep(400); k1 = await K(); ok('onaylayınca futbolcu kadroya gelir', k1.n === k0.n + 1 && k1.fm < k0.fm); } else console.log('   (imza düğmesi yok)'); } else console.log('   (serbest futbolcu yok)');
  // ---- kişisel antrenör ----
  const pid = await pg.evaluate(() => window.FM.store.db.career.roster[3].id); await pg.evaluate((id) => window.FM.go('squad', { sel: id }), pid); await sleep(350);
  const cs = await pg.$('#sqCoach'); if (cs) { await pg.selectOption('#sqCoach', '2'); await sleep(250); d = await dlg(); ok('antrenör onayı: haftalık maaş', !!d && d.rows === 1, d && d.txt); await pg.click('#mNo'); await sleep(300);
    ok('vazgeçince antrenör atanmaz', (await pg.evaluate((id) => window.FM.store.db.career.roster.find((p) => p.id === id).coach || 0, pid)) === 0);
    await pg.selectOption('#sqCoach', '2'); await sleep(250); await pg.click('#mOk'); await sleep(300); ok('onaylayınca antrenör atanır', (await pg.evaluate((id) => window.FM.store.db.career.roster.find((p) => p.id === id).coach || 0, pid)) === 2);
    await pg.selectOption('#sqCoach', '0'); await sleep(300); ok('antrenörü bırakmak sormaz (para kaybı yok)', (await dlg()) === null && (await pg.evaluate((id) => window.FM.store.db.career.roster.find((p) => p.id === id).coach || 0, pid)) === 0); } else console.log('   (antrenör seçimi yok)');
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
