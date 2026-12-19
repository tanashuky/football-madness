// Tesisler: altı kalem (stadyum, altyapı, antrenman tesisi + otopark, kafe, taraftar mağazası): eski kayıt geçişi, ön koşul, tek inşaat kuralı,
// gelir ve antrenman etkileri, finans satırları, botların aynı kalemleri alması; SIZE ve LANG2=en ile ekran sığması
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [W, H] = (process.env.SIZE || '852x393').split('x').map(Number); const LANG = process.env.LANG2 || 'tr';
(async () => { const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript((s) => { if (!localStorage.getItem('fm.save.v1')) for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); localStorage.setItem('fm.timeScale', '20000000'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  if (LANG === 'en') { await pg.evaluate(() => window.FM.go('settings', { sub: 'game' })); await sleep(250); await pg.click('.seg.opt[data-k="lang"] [data-v="en"]'); await sleep(350); }
  const fac = () => pg.evaluate(() => { window.FM.go('career', { tab: 'club', sub: 'fac' }); }); const K = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.FM.store.db.career.facilities)));
  await fac(); await sleep(350);
  const k0 = await K();
  ok('eski kayıt: yeni kalemler 0 seviyeyle geldi', ['training', 'parking', 'cafe', 'shop'].every((f) => k0[f] && k0[f].level === 0) && k0.stadium.level >= 1, JSON.stringify(k0));
  const cards = () => pg.evaluate(() => [...document.querySelectorAll('.facs.six .fcard')].map((c) => { const b = c.querySelector('.btn:not(.boost)'); const r = c.getBoundingClientRect(); return { f: c.dataset.fac, lv: c.querySelector('.lv').textContent.trim(), btn: b ? b.textContent.trim() : '', dis: b ? b.disabled : null, up: b ? b.dataset.up || '' : '', fit: c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth + 1, nm: c.querySelector('h3 .nm').scrollWidth <= c.querySelector('h3 .nm').clientWidth + 1, ln: c.querySelector('.ln1').scrollWidth <= c.querySelector('.ln1').clientWidth + 1, bottom: Math.round(r.bottom), tag: (c.querySelector('.tag') || {}).textContent || '' }; }));
  let cs = await cards();
  ok('altı kart, sırayla: stadyum, altyapı, antrenman / otopark, kafe, mağaza', cs.map((c) => c.f).join(',') === 'stadium,academy,training,parking,cafe,shop');
  ok(`kartlar taşmıyor, adlar ve satırlar sığıyor (${W}×${H}${LANG === 'en' ? ', İngilizce' : ''})`, cs.every((c) => c.fit && c.nm && c.ln) && cs.every((c) => c.bottom <= H), JSON.stringify(cs.filter((c) => !(c.fit && c.nm && c.ln)).map((c) => c.f)));
  ok('eklentiler stadyum 1’de kilitli (Stadyum 2 gerekli)', cs.slice(3).every((c) => c.dis === true && !c.up && /2/.test(c.btn)), cs.slice(3).map((c) => c.btn).join(' | '));
  await pg.screenshot({ path: `${DIR}/shots2/fac-0-${W}${LANG === 'en' ? '-en' : ''}.png` });
  // para ver; stadyum 2 yap
  await pg.evaluate(() => { window.FM.store.db.career.fm = 400000; }); await fac(); await sleep(250);
  await pg.click('[data-up="stadium"]'); await sleep(200); await pg.click('#mOk'); await sleep(250); cs = await cards();
  const busy1 = await K();
  ok('stadyum inşaatı başladı; tek inşaat kuralı: diğer düğmeler kapalı', (!!busy1.stadium.busyUntil || busy1.stadium.level === 2) && (busy1.stadium.level === 2 || cs.filter((c) => c.f !== 'stadium').every((c) => c.dis !== false)), JSON.stringify(cs.map((c) => [c.f, c.dis])));
  await sleep(400); await fac(); await sleep(350); cs = await cards(); let k1 = await K();
  ok('stadyum 2 oldu; eklentilerin 1. seviyesi açıldı', k1.stadium.level === 2 && cs.slice(3).every((c) => c.dis === false && c.up), JSON.stringify(cs.slice(3).map((c) => [c.f, c.btn, c.dis])));
  await pg.screenshot({ path: `${DIR}/shots2/fac-1-${W}${LANG === 'en' ? '-en' : ''}.png` });
  // sirayla: otopark, kafe, magaza, antrenman tesisi 1
  for (const f of ['parking', 'cafe', 'shop', 'training']) { await fac(); await sleep(200); await pg.click(`[data-up="${f}"]`); await sleep(200); await pg.click('#mOk'); await sleep(150); if (f === 'cafe') await pg.screenshot({ path: `${DIR}/shots2/fac-busy-${W}${LANG === 'en' ? '-en' : ''}.png` }); await sleep(450); await fac(); await sleep(250); }
  k1 = await K(); cs = await cards();
  ok('otopark, kafe, mağaza ve antrenman tesisi 1. seviyede', ['parking', 'cafe', 'shop', 'training'].every((f) => k1[f].level === 1 && !k1[f].busyUntil), JSON.stringify(k1));
  ok('eklentilerin 2. seviyesi stadyum 4 ister', cs.slice(3).every((c) => c.dis === true && /4/.test(c.btn)), cs.slice(3).map((c) => c.btn).join(' | '));
  await pg.screenshot({ path: `${DIR}/shots2/fac-2-${W}${LANG === 'en' ? '-en' : ''}.png` });
  // model: maliyet ve sure (Kariyer carpani), gelir formulleri, antrenman carpani
  const m = await pg.evaluate(async () => { const M = await import('./js/model/manage.js'); const C = await import('./js/model/career.js'); const k = window.FM.store.db.career; const out = {};
    localStorage.setItem('fm.timeScale', '1'); const lv = JSON.parse(JSON.stringify(k.facilities));
    const set = (o) => { for (const f in o) k.facilities[f] = { level: o[f] }; };
    set({ stadium: 1, academy: 0, training: 0, parking: 0, cafe: 0, shop: 0 });
    out.costs = ['parking', 'cafe', 'shop', 'training'].map((f) => { const r = []; for (let i = 0; i < 3; i++) { k.facilities.stadium.level = 10; const u = M.upgradeInfo(k, f); r.push([u.cost, Math.round(u.ms / 3600e3)]); k.facilities[f].level++; } k.facilities[f].level = 0; return r; });
    k.facilities.stadium.level = 3; out.need = [M.upgradeInfo(k, 'parking').need, (k.facilities.parking.level = 1, M.upgradeInfo(k, 'parking').need), (k.facilities.stadium.level = 4, M.upgradeInfo(k, 'parking').need)];
    // seyirci: ayni rastgele sayi ile otoparkli ve otoparksiz
    const rnd = Math.random; Math.random = () => 0.5; const g = (o) => { set({ stadium: 6, parking: 0, cafe: 0, shop: 0, ...o }); k.tm = 60; k.ticket = 1.3; const gs = k.gates.slice(); const r = M.gate(k, 1, 3); k.gates = gs; return r; };
    out.g0 = g({}); out.gp = g({ parking: 3 }); out.gc = g({ cafe: 3 }); Math.random = rnd;
    out.shop = [M.shopIncome(1, 60), M.shopIncome(3, 70)]; out.cafe = M.cafeIncome(3, 27000);
    set({ stadium: 2, academy: 0, training: 2, parking: 0, cafe: 0, shop: 0 }); out.kG = M.trainGainK(k); out.kF = M.trainFatK(k); out.up = [M.trainingUpkeep(k), M.facUpkeep(k)];
    for (const f in lv) k.facilities[f] = lv[f]; localStorage.setItem('fm.timeScale', '20000000'); out.K = C.CAREER_K; return out; });
  ok('maliyet (Kariyer ×0,8): otopark 1.200/3.200/6.400, kafe aynı, mağaza 2.400/3.200/4.000, antrenman 4.000/9.600/20.000', JSON.stringify(m.costs.map((r) => r.map((x) => x[0]))) === JSON.stringify([[1200, 3200, 6400], [1200, 3200, 6400], [2400, 3200, 4000], [4000, 9600, 20000]]), JSON.stringify(m.costs.map((r) => r.map((x) => x[0]))));
  ok('süre (Kariyer ×0,6): eklenti 1/2/3 hafta → 101/202/302 saat; antrenman 2/4/6 hafta → 202/403/605 saat', JSON.stringify(m.costs.map((r) => r.map((x) => x[1]))) === JSON.stringify([[101, 202, 302], [101, 202, 302], [101, 202, 302], [202, 403, 605]]), JSON.stringify(m.costs.map((r) => r.map((x) => x[1]))));
  ok('ön koşul: S1 için stadyum 2 (stadyum 3’te açık), S2 için 4', m.need[0] === undefined && m.need[1] === 4 && m.need[2] === undefined, JSON.stringify(m.need));
  ok('otopark 3: seyirci +%15 (stat dolmadıysa)', m.g0.att > 0 && (m.g0.att >= 32000 || Math.abs(m.gp.att / m.g0.att - 1.15) < 0.01), `${m.g0.att} → ${m.gp.att}`);
  ok('kafe 3: seyirci başına 18 € × 1,25', m.gc.cafe === Math.round(m.gc.att * 0.018 * 1.25) && m.g0.cafe === 0 && m.cafe === 608, `${m.gc.cafe} (${m.gc.att} seyirci)`);
  ok('mağaza: seviye × taraftar morali × 1,25', m.shop[0] === 75 && m.shop[1] === 263, JSON.stringify(m.shop));
  ok('antrenman tesisi 2: kazanç ×1,10, yorgunluk ×0,90, bakım 160', Math.abs(m.kG - 1.1) < 1e-9 && Math.abs(m.kF - 0.9) < 1e-9 && m.up[0] === 160 && m.up[1] === 160, JSON.stringify([m.kG, m.kF, m.up]));
  // bir ic saha maci (aninda): kafe ve magaza satirlari, antrenman bakimi
  const led = await pg.evaluate(async () => { const C = await import('./js/model/career.js'); const k = window.FM.store.db.career; const n0 = k.ledger.length; const before = k.ledger.map((e) => e.text);
    k.facilities.cafe.level = 2; k.facilities.shop.level = 2; k.facilities.training.level = 1; const wk = k.league.week; const fx = k.league.fixtures[wk] || []; const mine = fx.find((p) => p[0] === 0 || p[1] === 0); if (!mine) return { none: true };
    const home = mine[0] === 0; const opp = home ? mine[1] : mine[0]; C.applyMyResult(k, opp, home, [1, 0]); const add = k.ledger.slice(0, 8).map((e) => [e.text, e.fm]); return { home, add, gate: k.gates[0] }; });
  if (led.none) console.log('   (fikstürde maç bulunamadı)'); else {
    const txt = led.add.map((e) => e[0]); const shop = led.add.find((e) => e[0] === 'shop'), cafe = led.add.find((e) => e[0] === 'cafe'), upk = led.add.find((e) => e[0] === 'upkeep:training');
    ok('hafta sonunda mağaza geliri ve antrenman tesisi bakımı yazıldı', !!shop && shop[1] > 0 && !!upk && upk[1] === -80, JSON.stringify(led.add));
    ok(led.home ? 'iç saha maçında kafe geliri ayrı satırda' : 'deplasmanda kafe geliri yok', led.home ? !!cafe && cafe[1] === Math.round(led.gate.att * 0.012 * 1.25) : !cafe, JSON.stringify(cafe || null));
    await pg.evaluate(() => window.FM.go('career', { tab: 'club', sub: 'fin' })); await sleep(300);
    const fin = await pg.evaluate(() => document.getElementById('aBody').innerText);
    ok('finansta satır adları ve Tesis bakımı', (LANG === 'en' ? /Fan shop/.test(fin) && /Training ground upkeep/.test(fin) && /\nUpkeep\n/.test(fin) : /Taraftar mağazası/.test(fin) && /Antrenman tesisi bakımı/.test(fin) && /Tesis bakımı/.test(fin)), fin.slice(0, 160).replace(/\n/g, ' | '));
    await pg.screenshot({ path: `${DIR}/shots2/fac-fin-${W}${LANG === 'en' ? '-en' : ''}.png` });
  }
  // antrenman: tesisli ve tesissiz ayni seans (taktik, orta yogunluk)
  const tr = await pg.evaluate(async () => { const M = await import('./js/model/manage.js'); const k = window.FM.store.db.career; const run = (lv) => { const sv = JSON.stringify({ m: k.metrics, r: k.roster.map((p) => p.fatigue), t: k.train }); k.facilities.training.level = lv; k.train.job = null; k.train.count = 0; k.metrics.T = 50; for (const p of k.roster) p.fatigue = 10; const r = M.startTraining(k, 'tactic', 1, [], 1000); M.tick(k, 1000 + 1e9); const out = { r, T: k.metrics.T, fat: k.roster[0].fatigue }; const o = JSON.parse(sv); k.metrics = o.m; k.roster.forEach((p, i) => { p.fatigue = o.r[i]; }); k.train = o.t; return out; }; const a = run(0), b = run(3); k.facilities.training.level = 1; return { a, b }; });
  ok('antrenman tesisi 3: aynı seansta kazanç ×1,15, yorgunluk ×0,85', tr.a.r === 'ok' && Math.abs((tr.b.T - 50) / (tr.a.T - 50) - 1.15) < 0.005 && tr.b.fat < tr.a.fat, JSON.stringify(tr));
  // botlar: ayni kalemleri ayni kosulla alir (on kosul: eklenti seviyesi <= stadyum/2), kasayi eksiye dusurmez; gelir ve gider hesaba girer
  const bots = await pg.evaluate(async () => { const B = await import('./js/model/bots.js'); const M = await import('./js/model/manage.js'); const k = window.FM.store.db.career; const sv = JSON.stringify(k.league.teams.map((t) => [t.fm, t.stad, t.acad, t.staffLv, t.trn, t.park, t.cafe, t.shop, t.style, t.tb, t.goal]));
    B.ensureBots(k); const init = k.league.teams.filter((t) => !t.me).every((t) => t.trn === 0 && t.park === 0 && t.cafe === 0 && t.shop === 0);
    for (const t of k.league.teams) if (!t.me) { t.fm = 90000; t.stad = 10; t.acad = 5; t.staffLv = 5; }
    const before = k.league.teams.filter((t) => !t.me).map((t) => t.fm);
    for (let i = 0; i < 6; i++) B.botsIncome(k, 'mid');
    const rows = k.league.teams.filter((t) => !t.me).map((t) => ({ s: t.style, fm: t.fm, stad: t.stad, trn: t.trn, park: t.park, cafe: t.cafe, shop: t.shop, wk: B.weeklyCost(t) }));
    // on kosul denemesi: stadyum 3 iken eklenti en cok 1
    for (const t of k.league.teams) if (!t.me) { t.fm = 90000; t.stad = 3; t.acad = 5; t.staffLv = 5; t.park = 0; t.cafe = 0; t.shop = 0; t.trn = 3; }
    const stad0 = k.league.teams.filter((t) => !t.me).map((t) => t.stad);
    for (let i = 0; i < 3; i++) B.botsIncome(k, 'mid');
    const gated = k.league.teams.filter((t) => !t.me).map((t) => ({ stad: t.stad, park: t.park, cafe: t.cafe, shop: t.shop }));
    const o = JSON.parse(sv); k.league.teams.forEach((t, i) => { [t.fm, t.stad, t.acad, t.staffLv, t.trn, t.park, t.cafe, t.shop, t.style, t.tb, t.goal] = o[i]; });
    return { init, rows, gated, shop: M.shopIncome(2, 60) }; });
  ok('botlar: yeni alanlar 0 ile başlar', bots.init);
  ok('botlar: parası olan kulüpler eklenti ve antrenman tesisi alır, kasa eksiye düşmez', bots.rows.some((r) => r.park + r.cafe + r.shop > 0) && bots.rows.some((r) => r.trn > 0) && bots.rows.every((r) => r.fm >= 0 && r.park <= 3 && r.cafe <= 3 && r.shop <= 3 && r.trn <= 3), JSON.stringify(bots.rows.map((r) => [r.s, r.trn, r.park, r.cafe, r.shop, r.fm])));
  ok('botlar: eklenti seviyesi stadyumun yarısını geçmez', bots.gated.every((r) => Math.max(r.park, r.cafe, r.shop) * 2 <= r.stad), JSON.stringify(bots.gated));
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 6) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
