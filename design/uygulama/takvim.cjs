// Tek takvim (20 Aralık 2026): yeni ekranların görüntüleri ve taşma denetimi.
// Eski kayıtla açılır (taşıma), Kulüp > Tesisler / ağaçlar / Ekipler / Finans, Takım > Durum / Antrenman, Maç > Maça git > Hafta raporu gezilir.
// Kullanım: node takvim.cjs  [SIZE=852x393] [LANG2=en]  -> shots3/tk-<ad>-<genişlik>[-en].png
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots3';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [W, H] = (process.env.SIZE || '852x393').split('x').map(Number); const LANG = process.env.LANG2 || 'tr'; const SUF = `-${W}${LANG === 'en' ? '-en' : ''}`;
fs.mkdirSync(OUT, { recursive: true });
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await pg.addInitScript((s) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  if (LANG === 'en') { await pg.evaluate(() => window.FM.go('settings', { sub: 'game' })); await sleep(250); await pg.click('.seg.opt[data-k="lang"] [data-v="en"]'); await sleep(350); }
  const go = (c) => pg.evaluate((c) => window.FM.go('career', c), c); const K = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.FM.store.db.career)));
  const shot = async (n) => { await sleep(250); await pg.screenshot({ path: `${OUT}/tk-${n}${SUF}.png` }); };
  // taşma: gövdedeki kartlar ve satırlar görünür alanın içinde mi, metin kesiliyor mu
  const fit = (sel) => pg.evaluate((sel) => { const out = []; const body = document.getElementById('aBody').getBoundingClientRect();
    for (const el of document.querySelectorAll(sel)) { const r = el.getBoundingClientRect(); if (!r.width) continue; const cut = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1; const outb = r.right > body.right + 1 || r.bottom > body.bottom + 1;
      if (cut || outb) out.push(`${el.className.toString().slice(0, 30)}:${(el.textContent || '').trim().slice(0, 28)}${cut ? ' [kesik]' : ''}${outb ? ' [dışarıda]' : ''}`); } return out; }, sel);
  const k0 = await K();
  ok('eski kayıt taşındı: kural sürümü 3, takvim, program, birikim alanları, antrenman payı, Kulüp binası', k0.v === 3 && k0.shares && k0.facilities.club && k0.facilities.club.level === 0 && k0.cal && k0.cal.w === 4 + k0.league.week && Array.isArray(k0.plan) && k0.plan.length === 6 && k0.acc && k0.nodes && k0.build === null, JSON.stringify({ v: k0.v, cal: k0.cal }));
  // ---- Kulüp > Tesisler
  await go({ tab: 'club', sub: 'fac' }); await shot('tesisler');
  ok('Tesisler: dört ana tesis kartı, inşaat şeridi', await pg.evaluate(() => document.querySelectorAll('.px-fc').length === 4 && !!document.querySelector('.px-job')));
  ok('Tesisler: taşma yok', (await fit('.px-fc, .px-fc h3, .px-fc .px-ln, .px-fc .brs div, .px-job')).length === 0, JSON.stringify(await fit('.px-fc, .px-fc h3, .px-fc .px-ln, .px-fc .brs div, .px-job')));
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.fm = 60000; k.facilities.stadium.level = 3; k.facilities.academy.level = 3; k.facilities.training.level = 2; k.nodes = { bufe: 1, otopark: 1, kalearkasi: 1, drenaj: 1, saha2: 1, kondisyon: 1, bolge: 1 }; k.school = { id: 'cat', tier: 2 }; });
  for (const tr of ['stadium', 'academy', 'training']) { await go({ tab: 'club', sub: 'fac', tree: tr }); await shot('agac-' + tr);
    const f = await fit('.px-tree, .px-h h3, .px-h .sub, .px-n, .px-n .lab, .px-det, .px-det h3, .kvx div, .px-sc, .px-sc h4, .px-sc .vals, .px-sc .mot, .px-br'); ok(`ağaç ${tr}: taşma yok`, f.length === 0, JSON.stringify(f)); }
  // dugum sec, yap
  await go({ tab: 'club', sub: 'fac', tree: 'stadium' }); await pg.click('[data-node="ses"]'); await sleep(200); await shot('agac-stadium-ses');
  ok('düğüm seçildi: Ses sistemi ayrıntısı ve Yap düğmesi', await pg.evaluate(() => /Ses sistemi|Sound system/.test(document.querySelector('.px-det h3').textContent) && !document.querySelector('[data-build="ses"]').disabled));
  await pg.click('[data-build="ses"]'); await sleep(200); await shot('onay-dugum'); await pg.click('#mOk'); await sleep(300);
  let k = await K(); ok('düğüm inşaatı başladı: tek sıra, 2 hafta (14 gün), 1.200 FM düştü', k.build && k.build.id === 'ses' && k.build.left === 14 && k.fm === 60000 - 1200, JSON.stringify(k.build));
  await shot('agac-stadium-insaat');
  ok('inşaat sürerken başka düğüm ve gövde düğmesi kapalı', await pg.evaluate(() => { const up = document.querySelector('[data-up]'); document.querySelector('[data-node="magaza"]').click(); return !up || up.disabled; }));
  await sleep(200); ok('seçilen kilitli düğümde düğme kapalı', await pg.evaluate(() => document.querySelector('.px-det .btn').disabled));
  await go({ tab: 'club', sub: 'fac' }); await shot('tesisler-insaat');
  // ---- Ekipler
  await go({ tab: 'club', sub: 'staff' }); await shot('ekipler-0');
  let f = await fit('.px-staff, .px-row, .px-row .fx, .px-row .cost, .px-row .acts, .px-h h3, .px-h .sub'); ok('Ekipler: taşma yok', f.length === 0, JSON.stringify(f));
  await pg.click('[data-staff="tactic"]'); await sleep(200); await shot('onay-ekip-kur'); await pg.click('#mOk'); await sleep(250);
  k = await K(); ok('Taktik ekibi kuruldu: seviye 1, ücret 80 FM', k.staff.tactic === 1 && k.fm === 60000 - 1200 - 80, String(k.fm));
  ok('aynı ay ikinci yükseltme yok ("Gelecek ay")', await pg.evaluate(() => document.querySelector('[data-staff="tactic"]').disabled));
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.staff.physical = 2; k.staff.psych = 3; k.staff.manager = 2; k.staffAt = {}; }); await go({ tab: 'club', sub: 'staff' }); await shot('ekipler-1');
  f = await fit('.px-staff, .px-row, .px-row .fx, .px-row .cost, .px-row .acts'); ok('Ekipler (dolu): taşma yok', f.length === 0, JSON.stringify(f));
  await pg.click('[data-fire="manager"]'); await sleep(200); await shot('onay-ekip-kov'); await pg.click('#mOk'); await sleep(250);
  k = await K(); ok('Menajer kovuldu: seviye 0, iade yok', k.staff.manager === 0);
  // borc gorunumu
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.keepFm = k.fm; k.fm = -1240; k.debt = 1; k.owed = true; }); await go({ tab: 'club', sub: 'staff' }); await shot('ekipler-borc');
  f = await fit('.px-staff, .px-row, .px-ban, .px-row .fx'); ok('Ekipler (borç): uyarı şeridi var, taşma yok', f.length === 0 && await pg.evaluate(() => !!document.querySelector('.px-ban')), JSON.stringify(f));
  await go({ tab: 'club', sub: 'fin' }); await shot('finans-borc');
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.fm = k.keepFm; delete k.keepFm; k.debt = 0; k.owed = false; }); await go({ tab: 'club', sub: 'fin' }); await shot('finans');
  f = await fit('.payline div, .kv'); ok('Finans: taşma yok', f.length === 0, JSON.stringify(f));
  // ---- Takım
  await go({ tab: 'team' }); await shot('takim-durum');
  ok('Takım: Durum ve Antrenman sekmeleri', await pg.evaluate(() => document.querySelectorAll('#aSubs button').length === 2));
  await pg.click('#tPlan'); await sleep(250); await shot('program');
  ok('Haftalık program: 6 gün × 3 dilim (İkinci antrenman sahası var), maç hücresi, tahmin şeridi', await pg.evaluate(() => document.querySelectorAll('.pt-c').length === 18 && !!document.querySelector('.pt-m') && document.querySelectorAll('.pt-strip .st').length === 6));
  f = await fit('.pt-cal, .pt-grid, .pt-c, .pt-c .nm, .pt-m, .pt-strip, .pt-strip .st, .px-h h3, .px-h .sub, .pt-d, .pt-r'); ok('Program: taşma yok', f.length === 0, JSON.stringify(f));
  await pg.evaluate(() => { delete window.FM.store.db.career.nodes.saha2; }); await go({ tab: 'team', sub: 'plan' }); await shot('program-2dilim');
  ok('İkinci saha yokken günde 2 dilim', await pg.evaluate(() => document.querySelectorAll('.pt-c').length === 12));
  f = await fit('.pt-cal, .pt-grid, .pt-c, .pt-c .nm, .pt-m, .pt-strip, .pt-strip .st'); ok('Program (2 dilim): taşma yok', f.length === 0, JSON.stringify(f));
  // dilim penceresi: çarşamba öğleden sonra -> Taktik, ağır
  await pg.click('.pt-c[data-d="2"][data-i="1"]'); await sleep(200); await shot('dilim');
  await pg.click('.seg.opt[data-k="sk"] [data-v="tactic"]'); await sleep(120); await pg.click('.seg.opt[data-k="sl"] [data-v="2"]'); await sleep(150); await shot('dilim-taktik-agir');
  ok('dilim penceresi: etki satırları (puan, yorgunluk, moral)', await pg.evaluate(() => document.querySelectorAll('#modal .payrows > div').length === 3));
  await pg.click('#mOk'); await sleep(250); k = await K(); ok('dilim yazıldı: çarşamba 2. dilim taktik ağır', k.plan[2][1] && k.plan[2][1].k === 'tactic' && k.plan[2][1].lv === 2, JSON.stringify(k.plan[2]));
  await pg.click('.pt-c[data-d="5"][data-i="1"]'); await sleep(200); await pg.click('.seg.opt[data-k="sk"] [data-v="physical"]'); await sleep(150);
  ok('cumartesi ağır antrenman seçilemiyor', await pg.evaluate(() => document.querySelector('.seg.opt[data-k="sl"] [data-v="2"]').disabled)); await shot('dilim-cumartesi'); await pg.click('#mNo'); await sleep(200);
  await pg.click('#plTpl'); await sleep(250); await shot('sablon'); await pg.click('#sheet .li[data-id="load"]'); await sleep(300); await shot('program-yukleme');
  k = await K(); ok('şablon uygulandı: Yükleme', k.plan[1][0].k === 'physical' && k.plan[1][0].lv === 2);
  await pg.click('#plInd'); await sleep(250); await shot('bireysel'); await pg.evaluate(() => { const ls = document.querySelectorAll('#sheet .li[data-id]'); ls[0].click(); ls[1].click(); }); await sleep(100); await pg.click('#trPickOk'); await sleep(250);
  k = await K(); ok('bireysel antrenman: 2 futbolcu seçildi', k.planInd.length === 2);
  await pg.click('#plTpl'); await sleep(200); await pg.click('#sheet .li[data-id="balanced"]'); await sleep(300);
  // ---- Maç: Maça git -> hafta raporu -> maç odası
  await go({ tab: 'match' }); await shot('mac');
  ok('Maç: "Maça git" düğmesi', await pg.evaluate(() => !!document.getElementById('sGo')));
  const before = await K(); await pg.click('#sGo'); await sleep(350); await shot('rapor');
  k = await K(); ok('hafta işlendi: weekDone, rapor satırları, inşaat 14 → 7 gün', k.weekDone === true && k.report && k.report.rows.length >= 6 && k.build && k.build.left === 7, JSON.stringify({ rows: k.report && k.report.rows.length, build: k.build }));
  ok('antrenman payı hedefe doğru ilerledi, takvim haftası henüz ilerlemedi', JSON.stringify(k.shares) !== JSON.stringify(before.shares) && k.cal.w === before.cal.w, JSON.stringify([before.shares, k.shares]));
  f = await fit('.pr-row, .pr-row .n, .pr-card, .pr-kv div, .pt-cal'); ok('Hafta raporu: taşma yok', f.length === 0, JSON.stringify(f));
  ok('rapor ekranında ana düğme "Maç odası"', await pg.evaluate(() => { const b = document.querySelector('#aFoot [data-go="room"]'); return !!b; }));
  await go({ tab: 'team', sub: 'plan' }); await shot('program-islendi');
  await go({ tab: 'match' }); await sleep(200);
  ok('Maç sekmesine dönünce rapor açık kalıyor', await pg.evaluate(() => !!document.querySelector('.pr-list')));
  await pg.click('#aFoot [data-go="room"]'); await sleep(400); await shot('oda');
  ok('maç odası açıldı', await pg.evaluate(() => window.FM.R.screen === 'room'));
  console.log(errs.length ? 'HATALAR:\n' + errs.join('\n') : 'sayfa hatası yok'); console.log(fails ? `${fails} BAŞARISIZ` : 'hepsi geçti');
  await br.close(); process.exit(fails || errs.length ? 1 : 0);
})();
