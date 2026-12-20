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
  // ---- ekip: kur / yükselt / kov (20 Aralık 2026) ----
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.fm = 9160; k.staffAt = {}; k.facilities.training.level = 2; k.facilities.club.level = 1; /* ekip sartlari: kendi tesisi n, yan tesis n - 1 */ }); await go('club', 'staff'); await sleep(300);
  let k0 = await K();
  await pg.click('[data-staff="tactic"]'); await sleep(250); let d = await dlg();
  ok('Ekibi kur: onay penceresi (kurulum ücreti 80.000 €, aylık maliyet 40.000 €, kasada kalan)', !!d && d.rows === 3 && /80[.,]000/.test(d.txt) && /40[.,]000/.test(d.txt) && /9[.,]080[.,]000/.test(d.txt) && d.fit, d && d.txt);
  await pg.screenshot({ path: `${DIR}/shots2/confirm-staff-${W}${LANG === 'en' ? '-en' : ''}.png` });
  await pg.click('#mNo'); await sleep(250); let k1 = await K();
  ok('vazgeçince para gitmez, ekip kurulmaz', k1.fm === k0.fm && k1.staff.tactic === 0);
  await pg.click('[data-staff="tactic"]'); await sleep(250); await pg.click('#mOk'); await sleep(300); k1 = await K();
  ok('onaylayınca kurulum ücreti kesilir (80.000 €), seviye 1', k1.staff.tactic === 1 && k0.fm - k1.fm === 80, `${k0.fm} → ${k1.fm}`);
  ok('seviye düşürme seçeneği yok; aynı ay yükseltme kapalı', await pg.evaluate(() => !document.querySelector('.stf') && document.querySelector('[data-staff="tactic"]').disabled));
  await pg.evaluate(() => { window.FM.store.db.career.staffAt = {}; }); await go('club', 'staff'); await sleep(250);
  await pg.click('[data-staff="tactic"]'); await sleep(250); d = await dlg();
  ok('Yükselt: yükseltme ücreti 160.000 €, aylık maliyet 40.000 → 80.000 €', !!d && d.rows === 3 && /160[.,]000/.test(d.txt) && /40[.,]000.*80[.,]000/.test(d.txt), d && d.txt); await pg.click('#mNo'); await sleep(200);
  await pg.click('[data-fire="tactic"]'); await sleep(250); d = await dlg();
  ok('Kov: uyarı penceresi (kırmızı düğme, ücret geri gelmez)', !!d && d.danger && d.rows === 1 && (LANG === 'en' ? /not refunded/.test(d.txt) : /geri gelmez/.test(d.txt)), d && d.txt);
  await pg.screenshot({ path: `${DIR}/shots2/confirm-staff-down-${W}${LANG === 'en' ? '-en' : ''}.png` });
  await pg.click('#mNo'); await sleep(250); let k2 = await K(); ok('vazgeçince ekip yerinde kalır', k2.staff.tactic === 1 && k2.fm === k1.fm);
  await pg.click('[data-fire="tactic"]'); await sleep(250); await pg.click('#mOk'); await sleep(300); k2 = await K(); ok('onaylayınca ekip gider, para iade edilmez', k2.staff.tactic === 0 && k2.fm === k1.fm);
  // ---- inşaat ve güçlendirme ----
  const tree = (t) => pg.evaluate((t) => window.FM.go('career', { tab: 'club', sub: 'fac', tree: t }), t);
  await pg.evaluate(() => { window.FM.store.db.rewards.boosts = 2; }); await tree('stadium'); await sleep(300); k0 = await K();
  await pg.click('[data-up="stadium"]'); await sleep(250); d = await dlg(); ok('inşaat onayı: ödenecek, süre (hafta), kasada kalan', !!d && d.rows === 3 && d.fit && (LANG === 'en' ? /1 wk/.test(d.txt) : /1 hafta/.test(d.txt)), d && d.txt); await pg.click('#mNo'); await sleep(200); k1 = await K();
  ok('vazgeçince inşaat başlamaz', k1.fm === k0.fm && !(await pg.evaluate(() => window.FM.store.db.career.build)));
  await tree('academy'); await sleep(250); await pg.click('[data-up="academy"]'); await sleep(250); d = await dlg(); ok('altyapı onayında aylık bakım da yazar', !!d && d.rows === 4 && /120[.,]000/.test(d.txt), d && d.txt);
  await pg.screenshot({ path: `${DIR}/shots2/confirm-build-${W}${LANG === 'en' ? '-en' : ''}.png` });
  await pg.click('#mOk'); await sleep(300); k1 = await K(); const b1 = await pg.evaluate(() => window.FM.store.db.career.build); ok('onaylayınca inşaat başlar (3.200.000 €, 1 hafta)', !!b1 && b1.id === 'academy' && b1.left === 7 && k0.fm - k1.fm === 3200, JSON.stringify(b1));
  await pg.evaluate(() => window.FM.go('career', { tab: 'club', sub: 'fac' })); await sleep(250);
  await pg.click('[data-boost="build"]'); await sleep(250); d = await dlg(); ok('güçlendirme onayı', !!d && /2/.test(d.txt), d && d.txt); await pg.click('#mNo'); await sleep(200); ok('vazgeçince güçlendirme harcanmaz', (await K()).boosts === 2);
  await pg.click('[data-boost="build"]'); await sleep(250); await pg.click('#mOk'); await sleep(300); ok('onaylayınca bir güçlendirme harcanır, kalan süre 1 hafta kısalır: 1 haftalık inşaat hemen biter', (await K()).boosts === 1 && (await pg.evaluate(() => window.FM.store.db.career.build === null && window.FM.store.db.career.facilities.academy.level === 1)));
  // ---- scout ----
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.fm = 20000; k.scoutFree = 0; k.tw.open = true; k.tw.closing = false; }); await go('renew'); await sleep(300); await pg.tap('#aSubs [data-sub="scout"]'); await sleep(300); k0 = await K();
  const sb = await pg.$('[data-scout="0"]'); if (sb) { await sb.click(); await sleep(250); d = await dlg(); ok('scout onayı: ücret, süre (1 hafta), kasada kalan', !!d && d.rows === 3 && (LANG === 'en' ? /1 wk/.test(d.txt) : /1 hafta/.test(d.txt)), d && d.txt); await pg.click('#mNo'); await sleep(200); ok('vazgeçince arama başlamaz', !(await K()).scout && (await K()).fm === k0.fm);
    await sb.click(); await sleep(250); await pg.click('#mOk'); await sleep(300); k1 = await K(); ok('onaylayınca arama başlar ve ücret kesilir', k1.scout && k0.fm - k1.fm === 2400, `${k0.fm} → ${k1.fm}`); } else console.log('   (scout düğmesi yok)');
  // ---- transfer: serbest futbolcu ----
  await go('renew', 'pool'); await sleep(350);
  const free = await pg.evaluate(() => { const k = window.FM.store.db.career; const it = k.pool.find((x) => !x.club); return it ? { id: it.p.id, name: it.p.name } : null; });
  if (free) { await pg.evaluate((id) => window.FM.go('player', { id, src: 'pool' }), free.id); await sleep(350); k0 = await K();
    const pb = await pg.$('#pBuy'); if (pb) { await pb.click(); await sleep(250); d = await dlg(); ok('imza onayı: imza ücreti, maaş, sözleşme, uyum etkisi, kasada kalan', !!d && d.rows === 5 && /uyum|Cohesion/.test(d.txt) && d.txt.includes(free.name) && d.fit, d && d.txt);
      await pg.screenshot({ path: `${DIR}/shots2/confirm-sign-${W}${LANG === 'en' ? '-en' : ''}.png` });
      await pg.click('#mNo'); await sleep(250); k1 = await K(); ok('vazgeçince imza atılmaz', k1.n === k0.n && k1.fm === k0.fm);
      await pb.click(); await sleep(250); await pg.click('#mOk'); await sleep(400); k1 = await K(); ok('onaylayınca futbolcu kadroya gelir', k1.n === k0.n + 1 && k1.fm < k0.fm); } else console.log('   (imza düğmesi yok)'); } else console.log('   (serbest futbolcu yok)');
  // ---- kişisel antrenör (kontenjan: 1 + antrenman tesisi seviyesi) ----
  await pg.evaluate(() => { const k = window.FM.store.db.career; for (const p of k.roster) p.coach = 0; k.facilities.training.level = 0; });
  const pid = await pg.evaluate(() => window.FM.store.db.career.roster[3].id); await pg.evaluate((id) => window.FM.go('squad', { sel: id }), pid); await sleep(350);
  const cs = await pg.$('#sqCoach'); if (cs) { await pg.selectOption('#sqCoach', '2'); await sleep(250); d = await dlg(); ok('antrenör onayı: aylık maaş (0 → 40.000 €)', !!d && d.rows === 1 && /40[.,]000/.test(d.txt), d && d.txt); await pg.click('#mNo'); await sleep(300);
    ok('vazgeçince antrenör atanmaz', (await pg.evaluate((id) => window.FM.store.db.career.roster.find((p) => p.id === id).coach || 0, pid)) === 0);
    await pg.selectOption('#sqCoach', '2'); await sleep(250); await pg.click('#mOk'); await sleep(300); ok('onaylayınca antrenör atanır', (await pg.evaluate((id) => window.FM.store.db.career.roster.find((p) => p.id === id).coach || 0, pid)) === 2);
    { const pid2 = await pg.evaluate(() => window.FM.store.db.career.roster[4].id); await pg.evaluate((id) => window.FM.go('squad', { sel: id }), pid2); await sleep(300); await pg.selectOption('#sqCoach', '1'); await sleep(300);
      ok('kontenjan dolu (antrenman tesisi yok: 1 kişi): ikinci futbolcuya antrenör atanmaz', (await dlg()) === null && (await pg.evaluate((id) => window.FM.store.db.career.roster.find((p) => p.id === id).coach || 0, pid2)) === 0); await pg.evaluate((id) => window.FM.go('squad', { sel: id }), pid); await sleep(300); }
    await pg.selectOption('#sqCoach', '0'); await sleep(300); ok('antrenörü bırakmak sormaz (para kaybı yok)', (await dlg()) === null && (await pg.evaluate((id) => window.FM.store.db.career.roster.find((p) => p.id === id).coach || 0, pid)) === 0); } else console.log('   (antrenör seçimi yok)');
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
