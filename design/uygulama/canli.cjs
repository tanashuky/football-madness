// Tasarım tuvali için canlı ekran görüntüleri (20 Aralık 2026): tek takvim sürümünün gerçek ekranları, 844×390.
// Kullanım: node canli.cjs  -> shots3/canli-<ad>.png   (yerel sunucu açıkken)
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots3';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const br = await chromium.launch(); const errs = [];
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  const go = (c) => pg.evaluate((c) => window.FM.go('career', c), c);
  const shot = async (n) => { await sleep(300); await pg.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); await pg.screenshot({ path: `${OUT}/canli-${n}.png` }); console.log('  ', n); };
  // örnek kulüp: 1. sezon, 3. ayın 2. haftası; stadyum 3, altyapı 3, antrenman tesisi 2
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.fm = 14850; k.cal = { w: 9, abs: 9 }; k.facilities.stadium.level = 3; k.facilities.academy.level = 3; k.facilities.training.level = 2;
    k.nodes = { bufe: 1, otopark: 1, kalearkasi: 1, drenaj: 1, saha2: 0, kondisyon: 1, bolge: 1 }; delete k.nodes.saha2; k.nodes.saha2 = 1; k.school = { id: 'cat', tier: 2 };
    k.staff = { tactic: 2, physical: 0, psych: 1, physio: 0, manager: 1, fans: 0 }; k.staffAt = { psych: 2 }; k.acc = { pw: 376, st: 60, co: 10, ua: 180, ut: 80 }; k.metrics = { U: 61, T: 63, F: 58, M: 70 };
    const lu = k.team.lineup || []; for (const p of k.roster) p.fatigue = lu.includes(p.id) ? 26 : 4; k.planInd = k.roster.slice().sort((a, b) => a.age - b.age).slice(0, 3).map((p) => p.id); delete k.nodes.saha2; });
  await go({ tab: 'club', sub: 'staff' }); await shot('ekipler');
  await pg.click('[data-staff="manager"]'); await sleep(250); await shot('yukselt'); await pg.click('#mNo'); await sleep(200);
  await go({ tab: 'club', sub: 'fin' }); await shot('finans');
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.keep = k.fm; k.fm = -1240; k.debt = 1; k.owed = true; k.staff.tactic = 3; k.staff.manager = 2; }); await go({ tab: 'club', sub: 'staff' }); await shot('borc');
  await pg.evaluate(() => { const k = window.FM.store.db.career; k.fm = k.keep; delete k.keep; k.debt = 0; k.owed = false; k.staff.tactic = 2; k.staff.manager = 1; k.build = { kind: 'node', id: 'ses', to: 1, left: 14, total: 14 }; });
  await go({ tab: 'club', sub: 'fac' }); await shot('tesisler');
  await pg.evaluate(() => { window.FM.store.db.career.build = null; });
  await go({ tab: 'club', sub: 'fac', tree: 'stadium', node: 'ses' }); await shot('stadyum');
  await go({ tab: 'club', sub: 'fac', tree: 'academy' }); await shot('altyapi');
  await go({ tab: 'club', sub: 'fac', tree: 'training', node: 'rejen' }); await shot('antrenman');
  await go({ tab: 'team', sub: 'plan' }); await shot('takvim');
  await pg.click('.pt-c[data-d="2"][data-i="0"]'); await sleep(250); await shot('dilim'); await pg.click('#mNo'); await sleep(200);
  await go({ tab: 'match' }); await shot('mac');
  await pg.click('#sGo'); await sleep(350); await shot('rapor');
  console.log(errs.length ? 'HATALAR: ' + errs.join(' | ') : 'sayfa hatası yok'); await br.close();
})();
