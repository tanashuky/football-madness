// Tek takvim kurallari (20 Aralik 2026): oyunun derlenmis model kodu (app/js) uzerinde kural denetimi.
// Kapsam: takvim ve ay sonu odemesi, ay ortasinda baslayan gider, borc kurali, ekip akisi (kur / yukselt / kov, ayda bir seviye, bina kosulu,
// butce kurali), tek insaat sirasi ve takvim sureleri, dugum on kosullari, ekol secimi ve degisimi, dugum etkileri (bilet, aylik gelir, taraftar
// morali, ic saha etkisi, mac girdileri), haftalik program (gerileme, toparlanma, dinlenme, cumartesi kurali, bireysel antrenman), scout,
// ekollere gore genc cikisi, eski kaydin tasinmasi, sezon uzunlugu.
// Kullanim: node client/tests/takvim-kurallar.mjs
const ROOT = new URL('../../app/js/', import.meta.url);
const imp = (p) => import(new URL(p, ROOT).href);
const C = await imp('model/career.js'), M = await imp('model/manage.js'), T = await imp('model/transfer.js'), TR = await imp('model/tree.js'), E = await imp('engine.js');
let fails = 0; const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log(cond ? '  ✓' : '  ✗', name, cond ? '' : extra); };
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
{ let a = 12345; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const club = { name: 'Deneme FK', short: 'DNM', city: 'İzmir', stadium: 'Deneme Arena', color: '#c8102e', color2: '#f3efe4', gg: 62, createdAt: 0 };
const fresh = (size = 4) => { const c = C.newCareer(club, { size, diff: 2, minutes: 4 }); c.startedAt = 1_800_000_000_000; return c; };
const closeWindow = (c) => { let g = 0; while (c.tw.open && g++ < 12) T.nextWeek(c); };
const playWeek = (c, goals = [1, 0]) => { const nf = C.nextFixture(c.league); M.weekStart(c); C.applyMyResult(c, nf.oppIdx, nf.home, goals); };
const sum = (c, text) => c.ledger.filter((l) => l.text === text).reduce((a, l) => a + l.fm, 0);

console.log('takvim ve ay sonu ödemesi');
{ const c = fresh();
  ok('yeni kariyer: kural sürümü 3, takvim 0, dengeli program, boş inşaat sırası', c.v === 3 && c.cal.w === 0 && c.cal.abs === 0 && M.planId(c) === 'balanced' && c.build === null && c.tw.open && c.tw.kind === 'pre');
  const wages = M.playerWagesM(c); const fm0 = c.fm;
  T.nextWeek(c); ok('transfer dönemi haftası takvim haftasıdır: 1 hafta geçti, ödeme yok', c.cal.w === 1 && c.fm === fm0 && near(c.acc.pw, wages / 4, 0.01), JSON.stringify(c.cal));
  T.nextWeek(c); T.nextWeek(c); ok('3 hafta: hâlâ ödeme yok, gider birikiyor', c.cal.w === 3 && c.fm === fm0 && near(c.acc.pw, (wages * 3) / 4, 0.01));
  T.nextWeek(c); ok('4. hafta sonunda ay sonu ödemesi: futbolcu maaşı = birim × 2,5', c.cal.w === 4 && c.fm === fm0 - wages && sum(c, 'pwages') === -wages && c.acc.pw === 0, `${fm0 - c.fm} / ${wages}`);
  ok('ödeme bildirimi yazıldı ve tick() bir kez verir', (c.notes || []).some((n) => n === 'pay:' + wages) && M.tick(c).includes('pay:' + wages) && M.tick(c).length === 0);
  closeWindow(c); ok('kapanış günü hafta saymaz: dönem kapandı, takvim 4', !c.tw.open && c.cal.w === 4);
  ok('aylık maaş: GG 62 birimi 15 → 37,5; kadro toplamı birim toplamının 2,5 katı', M.monthly(M.wageFor(62)) === 37.5 && wages === Math.round(M.playerWages(c) * 2.5)); }

console.log('ay ortasında başlayan gider, ekip akışı');
{ const c = fresh(); c.fm = 50000; T.nextWeek(c); T.nextWeek(c); // ayin 3. haftasi basladi (2 hafta gecti)
  { const n0 = M.staffNext(c, 'tactic'); ok('tesis yokken ilk ekip de kurulamaz: Antrenman tesisi 1 ister', n0.why === 'fac' && n0.miss.f === 'training' && n0.miss.lv === 1 && M.staffUp(c, 'tactic') === 'fac'); }
  c.facilities.training.level = 1; // bakimi (80) bu testte ekip maasindan ayri kalemdir
  const n = M.staffNext(c, 'tactic'); ok('kurulum ücreti 80, aylık 40 (Kariyer)', n.fee === 80 && n.month === 40 && n.ok, JSON.stringify(n));
  const fm0 = c.fm; ok('ekip kuruldu', M.staffUp(c, 'tactic') === 'ok' && c.staff.tactic === 1 && c.fm === fm0 - 80);
  ok('aynı ay ikinci seviye yok', M.staffNext(c, 'tactic').why === 'month' && M.staffUp(c, 'tactic') === 'month');
  T.nextWeek(c); T.nextWeek(c); ok('ay ortasında kurulan ekip o ay yalnız kalan 2 haftanın payını öder (20)', sum(c, 'wages') === -20, String(sum(c, 'wages')));
  c.facilities.training.level = 2; c.facilities.club.level = 1; c.acc.ut = 0; c.acc.uc = 0;
  ok('yeni ayda yükseltme açılır: 2. seviye ücreti 160, aylık 80', M.staffNext(c, 'tactic').ok && M.staffNext(c, 'tactic').fee === 160 && M.staffUp(c, 'tactic') === 'ok' && c.staff.tactic === 2);
  // ekip-tesis sartlari: n. seviye kendi tesisi n, yan tesis n - 1; 4. seviye Stadyum 3, 5. seviye Stadyum 5
  c.staffAt = {}; { const q = M.staffNext(c, 'tactic'); ok('2. seviyeden 3\'e: Antrenman tesisi 3 ve Kulüp binası 2 ister; ilk eksik Antrenman tesisi', q.why === 'fac' && q.miss.f === 'training' && q.miss.lv === 3 && q.reqs.length === 2 && q.reqs[1].f === 'club' && q.reqs[1].lv === 2, JSON.stringify(q.reqs)); }
  c.facilities.training.level = 3; ok('kendi tesisi tamam, yan tesis eksik: Kulüp binası 2', M.staffNext(c, 'tactic').miss.f === 'club' && M.staffNext(c, 'tactic').miss.lv === 2);
  c.facilities.club.level = 2; ok('şartlar tamam: 3. seviye açılır (ücret 280, aylık 140)', M.staffNext(c, 'tactic').ok && M.staffNext(c, 'tactic').fee === 280 && M.staffNext(c, 'tactic').month === 140);
  ok('4. seviye: Antrenman tesisi 4, Kulüp binası 3, Stadyum 3', JSON.stringify(M.staffReqs(c, 'tactic', 4).map((r) => [r.f, r.lv])) === '[["training",4],["club",3],["stadium",3]]');
  ok('5. seviye Stadyum 5 ister; psikolojik destekte kendi tesis Kulüp binası, menajerde yan tesis Altyapı', M.staffReqs(c, 'physio', 5)[2].lv === 5 && M.staffReqs(c, 'psych', 3)[0].f === 'club' && M.staffReqs(c, 'psych', 3)[1].f === 'training' && M.staffReqs(c, 'manager', 4)[1].f === 'academy' && M.staffReqs(c, 'manager', 4)[1].lv === 3);
  ok('1. seviyede yalnız kendi tesisi 1 aranır', M.staffReqs(c, 'manager', 1).length === 1 && M.staffReqs(c, 'manager', 1)[0].f === 'club');
  c.fm = 300; const r = M.staffNext(c, 'physical'); ok('bütçe kuralı: ücretten sonra kasada 2 aylık toplam gider kalmalı', r.why === 'reserve' && r.reserve === 2 * (M.monthlyCosts(c) + 40), JSON.stringify(r));
  c.fm = 50; ok('ücret yetmiyorsa "fm"', M.staffNext(c, 'physical').why === 'fm');
  c.fm = 50000; M.staffFire(c, 'tactic'); ok('kovulan ekip 0 olur; yeniden kurulum 1. seviyeden (80)', c.staff.tactic === 0 && M.staffNext(c, 'tactic').to === 1 && M.staffNext(c, 'tactic').fee === 80);
  ok('en üst seviye: yükseltme yok', (c.staff.psych = 5, M.staffNext(c, 'psych').why === 'max'));
  ok('aylık ekip tablosu 40 / 80 / 140 / 220 / 320', [1, 2, 3, 4, 5].map((l) => M.staffWage(l)).join() === '40,80,140,220,320'); }

console.log('borç kuralı');
{ const c = fresh(); closeWindow(c); c.staff.tactic = 3; c.staff.psych = 1; c.staff.manager = 2; c.fm = 100; c.cal.w = 7; c.cal.abs = 7; c.acc = { pw: 2000, st: 0, co: 0, ua: 0, ut: 0 }; c.metrics.M = 70;
  M.weekEnd(c, [], false); ok('ödeme kasayı eksiye düşürdü: ilk hafta ceza yok (owed)', c.fm < 0 && c.debt === 0 && c.owed === true && M.eff(c, 'tactic') === 3, `${c.fm} ${c.debt}`);
  ok('borçluyken yeni harcama yok: inşaat, düğüm, ekip, scout', M.startUpgrade(c, 'stadium') === 'debt' && M.staffNext(c, 'physical').why === 'debt' && M.startScout(c, 1, '') === 'debt' && M.inDebt(c));
  c.metrics.M = 70; M.weekEnd(c, [], false); ok('borçlu 1. hafta: etkin seviye −1, moral −3, satın alınan seviye durur', c.debt === 1 && M.eff(c, 'tactic') === 2 && c.staff.tactic === 3 && M.eff(c, 'psych') === 0 && c.staff.psych === 1 && near(c.metrics.M, 67, 0.01), `${c.debt} ${c.metrics.M}`);
  M.weekEnd(c, [], false); ok('borçlu 2. hafta: etkin seviyesi 0 olan ekip ayrıldı, diğerleri bir seviye daha düştü', c.debt === 2 && c.staff.psych === 0 && M.eff(c, 'tactic') === 1 && M.eff(c, 'manager') === 0 && c.staff.manager === 2);
  ok('ayrılan ekip bildirildi', (c.notes || []).includes('staffleft:psych'));
  c.fm = 500; M.weekEnd(c, [], false); ok('kasa artıya geçince etki geri gelir', c.debt === 0 && !c.owed && M.eff(c, 'tactic') === 3 && c.staff.manager === 2 && (c.notes || []).includes('debtfree')); }

console.log('inşaat sırası, düğüm ön koşulları, takvim süreleri');
{ const c = fresh(); c.fm = 100000;
  ok('stadyum 1’de bütün düğümler kilitli', TR.TREE_NODES.stadium.every((id) => M.nodeInfo(c, id).st === 'lock') && M.startNode(c, 'bufe') === 'lock');
  const u = M.upgradeInfo(c, 'stadium'); ok('stadyum 2: 3.200 FM, 1 hafta', u.cost === 3200 && u.weeks === 1 && M.startUpgrade(c, 'stadium') === 'ok' && c.build.left === 7);
  ok('tek inşaat sırası: ikinci gövde işi başlamaz', M.startUpgrade(c, 'academy') === 'busy' && M.startUpgrade(c, 'training') === 'busy');
  T.nextWeek(c); ok('bir hafta sonra stadyum 2 oldu, sıra boşaldı', c.facilities.stadium.level === 2 && c.build === null && (c.notes || []).includes('fac:stadium'));
  ok('Büfeler, Kale arkası ve Drenaj açıldı; Otopark kilitli (stadyum 3 ve Büfeler ister)', ['bufe', 'kalearkasi', 'drenaj'].every((id) => M.nodeInfo(c, id).st === 'can') && M.nodeInfo(c, 'otopark').st === 'lock' && M.nodeInfo(c, 'otopark').needLevel && M.nodeInfo(c, 'otopark').needPrev);
  const fm0 = c.fm; ok('Büfeler 800 FM, 1 hafta', M.startNode(c, 'bufe') === 'ok' && c.fm === fm0 - 800 && c.build.left === 7);
  c.facilities.academy.level = 1; ok('tek inşaat sırası: düğüm sürerken başka düğüm, gövde ya da ekol başlamaz', M.startNode(c, 'kalearkasi') === 'busy' && M.startUpgrade(c, 'training') === 'busy' && M.startSchool(c, 'ger') === 'busy'); c.facilities.academy.level = 0;
  T.nextWeek(c); ok('düğüm bitti', M.has(c, 'bufe') && M.nodeInfo(c, 'bufe').st === 'done' && M.startNode(c, 'bufe') === 'done');
  c.facilities.stadium.level = 3; ok('stadyum 3 + Büfeler: Otopark açık; Mağaza (stadyum 4) kilitli', M.nodeInfo(c, 'otopark').st === 'can' && M.nodeInfo(c, 'magaza').st === 'lock');
  M.startNode(c, 'otopark'); ok('Otopark 2 hafta sürer (14 gün)', c.build.left === 14); T.nextWeek(c); ok('1 hafta sonra hâlâ inşaatta (7 gün kaldı)', c.build && c.build.left === 7 && M.nodeInfo(c, 'otopark').st === 'busy');
  const r = { boosts: 9 }; ok('güçlendirme 1 hafta düşer: 7 günü kalan iş hemen tamamlanır', M.BOOST_DAYS === 7 && M.useBoost(c, r, 'build') === 'node:otopark' && M.has(c, 'otopark') && c.build === null && r.boosts === 8);
  M.startNode(c, 'kalearkasi'); c.build.left = 21; ok('3 haftası kalan iş bir güçlendirmeyle 2 haftaya iner', M.useBoost(c, r, 'build') === '' && c.build.left === 14 && r.boosts === 7); c.build = null;
  ok('süre tablosu: stadyum 10 → 5 hafta, altyapı 5 → 7 hafta, antrenman 3 → 4 hafta', TR.TRUNK_WEEKS.stadium[10] === 5 && TR.TRUNK_WEEKS.academy[5] === 7 && TR.TRUNK_WEEKS.training[3] === 4);
  ok('gövde fiyatları (Kariyer): altyapı 3200/6400/9600/12800/19200, antrenman 3200/4800/8000', [1, 2, 3, 4, 5].map((l) => Math.round(M.ACADEMY[l].cost * 0.8)).join() === '3200,6400,9600,12800,19200' && [1, 2, 3].map((l) => Math.round(M.TRAINING[l].cost * 0.8)).join() === '3200,4800,8000');
  ok('aylık bakım: altyapı 120/240/360/480/640, antrenman 80/160/240', [1, 2, 3, 4, 5].map((l) => M.upkeepAt('academy', l)).join() === '120,240,360,480,640' && [1, 2, 3].map((l) => M.upkeepAt('training', l)).join() === '80,160,240');
  ok('34 düğüm: stadyum 13, altyapı 3, antrenman 9, Kulüp binası 9; ilk düğüm dışında hepsinin dalında öncülü var', TR.NODES.length === 34 && TR.TREE_NODES.club.length === 9 && TR.TREE_NODES.stadium.length === 13 && TR.TREE_NODES.academy.length === 3 && TR.TREE_NODES.training.length === 9 && TR.NODES.every((n) => !n.prev || (TR.NODE[n.prev].branch === n.branch && TR.NODE[n.prev].need <= n.need)), String(TR.NODES.length)); }

console.log('ekol');
{ const c = fresh(); c.fm = 100000;
  ok('altyapı yokken ekol kilitli', M.schoolInfo(c, 'ger').lock && M.startSchool(c, 'ger') === 'lock');
  c.facilities.academy.level = 1; const s1 = M.schoolInfo(c, 'ger'); ok('I. kademe: 1.500 FM, 1 hafta, Altyapı 1', s1.to === 1 && s1.cost === 1500 && s1.weeks === 1 && !s1.lock && !s1.sw);
  M.startSchool(c, 'ger'); T.nextWeek(c); ok('ekol seçildi', c.school && c.school.id === 'ger' && c.school.tier === 1);
  ok('II. kademe Altyapı 3 ister', M.schoolInfo(c, 'ger').to === 2 && M.schoolInfo(c, 'ger').lock);
  c.facilities.academy.level = 5; M.startSchool(c, 'ger'); T.nextWeek(c); T.nextWeek(c); ok('II. kademe 2 haftada', c.school.tier === 2);
  const sw = M.schoolInfo(c, 'cat'); ok('başka ekol: I. kademeden, geçiş işaretli', sw.to === 1 && sw.sw && sw.cost === 1500);
  M.startSchool(c, 'cat'); ok('geçiş inşaatı sürerken eski ekol geçerli', c.school.id === 'ger'); T.nextWeek(c); ok('yeni ekol I. kademe, eski silindi', c.school.id === 'cat' && c.school.tier === 1);
  c.school = { id: 'ita', tier: 3 }; ok('III. kademeden sonra yükseltme yok', M.schoolInfo(c, 'ita') === null && M.startSchool(c, 'ita') === 'max'); }

console.log('düğüm etkileri');
{ const c = fresh(); closeWindow(c); c.facilities.stadium.level = 4; c.tm = 80; c.ticket = 1;
  const avg = (f, n = 400) => { let a = 0; for (let i = 0; i < n; i++) a += f(); return a / n; };
  const g0 = avg(() => { c.gates = []; return M.gate(c, 1, 2).fm; }); c.nodes.loca = 1; const g1 = avg(() => { c.gates = []; return M.gate(c, 1, 2).fm; }); delete c.nodes.loca;
  ok('Localar: bilet geliri +%10', near(g1 / g0, 1.1, 0.03), (g1 / g0).toFixed(3));
  c.ticket = 1.5; const a0 = avg(() => { c.gates = []; return M.gate(c, 1, 2).att; }); c.nodes.otopark = 1; const a1 = avg(() => { c.gates = []; return M.gate(c, 1, 2).att; }); delete c.nodes.otopark; c.ticket = 1;
  ok('Otopark: stat dolmuyorken seyirci +%8', near(a1 / a0, 1.08, 0.03), (a1 / a0).toFixed(3));
  c.gates = []; const gg = M.gate(c, 1, 2); ok('Büfeler yokken büfe geliri 0', gg.cafe === 0); c.nodes.bufe = 1; c.gates = []; const gb = M.gate(c, 1, 2); ok('Büfeler: seyirci başına 10 € (0,01 FM)', gb.cafe === Math.round(gb.att * 0.01), `${gb.cafe} ${gb.att}`);
  const n0 = M.tmNeutral(c); c.nodes.kalearkasi = 1; c.nodes.ekran = 1; ok('Kale arkası ve Dev ekran: taraftar moralinin dinlenme değeri +3 +3', M.tmNeutral(c) === n0 + 6);
  c.nodes = {}; const h0 = M.homeFx(c); c.nodes = { kalearkasi: 1, ses: 1, koreo: 1, kapali: 1, ekran: 1 }; const h5 = M.homeFx(c); const occ = M.occupancy(c);
  ok('iç saha etkisi: 0,01 + 0,04 × doluluk × (0,5 + 0,1 × T)', near(h0, 0.01 + 0.04 * occ * 0.5, 1e-9) && near(h5, 0.01 + 0.04 * occ * 1.0, 1e-9), `${h0} ${h5}`);
  const mi = M.matchInputs(c, true); ok('maç girdisi (iç saha): TM, stadium = 2 × T; motorun formülü aynı sonucu verir', mi.TM === c.tm && mi.stadium === 10 && near(0.01 + 0.04 * Math.min(1, 0.35 + (0.65 * mi.TM) / 100) * (0.5 + 0.05 * mi.stadium), h5, 1e-9));
  c.nodes = { drenaj: 1, hibrit: 1, isitma: 1, veri: 1 }; const mp = M.matchInputs(c, true), ma = M.matchInputs(c, false);
  ok('zemin düğümleri ve Veri merkezi: iç sahada pitch { rain .5, snow .5, inj .85 }, uyum 3 dk; deplasmanda yalnız uyum', mp.pitch.rain === 0.5 && mp.pitch.snow === 0.5 && mp.pitch.inj === 0.85 && mp.adaptMin === 3 && ma.adaptMin === 3 && !ma.pitch && ma.TM === undefined);
  // aylik gelirler
  c.nodes = { magaza: 1, muze: 1 }; c.trophies = [{ season: 1, kind: 'league', name: 'x' }, { season: 1, kind: 'cup', name: 'y' }]; c.tm = 60; c.ledger = []; M.payday(c);
  ok('Mağaza: ay sonunda taraftar morali × 6; Müze: 400 + kupa başına 100', sum(c, 'shop') === 360 && sum(c, 'museum') === 600, `${sum(c, 'shop')} ${sum(c, 'museum')}`);
  // taraftar morali: koreografi ve kapali tribun
  const tmAfter = (nodes, home, goals) => { const k = fresh(); closeWindow(k); k.nodes = nodes; k.tm = 50; const nf = C.nextFixture(k.league); k.weekDone = true; k.report = { rows: [], inj: [], done: [], before: {}, after: {} }; const neutral = M.tmNeutral(k); const before = 50; C.applyMyResult(k, nf.oppIdx, home, goals); return (k.tm - (neutral - 0) * 0.1) / 0.9 - before; };
  ok('Koreografi: iç saha galibiyeti +4 (yoksa +3)', near(tmAfter({}, true, [2, 0]), 3, 0.01) && near(tmAfter({ koreo: 1 }, true, [2, 0]), 4, 0.01), `${tmAfter({}, true, [2, 0])} ${tmAfter({ koreo: 1 }, true, [2, 0])}`);
  ok('Kapalı tribün: iç saha mağlubiyeti −3 (yoksa −4)', near(tmAfter({}, true, [0, 2]), -4, 0.01) && near(tmAfter({ kapali: 1 }, true, [0, 2]), -3, 0.01));
  // sakatlik suresi
  const injAvg = (nodes) => { const k = fresh(); k.nodes = nodes; return avg(() => { const p = k.roster[0]; delete p.inj; return M.injure(k, p); }, 3000); };
  const i0 = injAvg({}), i1 = injAvg({ klinik: 1 }), i2 = injAvg({ klinik: 1, hekim: 1 });
  ok('Fizyoterapi kliniği sakatlık süresini ~%15, Spor hekimliği ~%30 kısaltır', i1 / i0 < 0.95 && i1 / i0 > 0.78 && i2 / i0 < 0.8 && i2 / i0 > 0.62, `${(i1 / i0).toFixed(2)} ${(i2 / i0).toFixed(2)}`);
  ok('tesisleşme ağırlıkları: tam kulüp 100; yalnız stadyum tam 30; yalnız ekipler tam 20', (() => { const k = fresh(); k.facilities = { stadium: { level: 10 }, academy: { level: 5 }, training: { level: 5 }, club: { level: 5 } }; for (const n of TR.NODES) k.nodes[n.id] = 1; k.school = { id: 'cat', tier: 3 }; for (const s of M.STAFF) k.staff[s] = 5; const all = M.ts(k);
    k.facilities = { stadium: { level: 10 }, academy: { level: 0 }, training: { level: 0 }, club: { level: 0 } }; k.nodes = {}; for (const id of TR.TREE_NODES.stadium) k.nodes[id] = 1; k.school = null; for (const s of M.STAFF) k.staff[s] = 0; const st = M.ts(k);
    k.facilities.stadium.level = 0; k.nodes = {}; for (const s of M.STAFF) k.staff[s] = 5; return all === 100 && st === 30 && M.ts(k) === 20; })()); }

console.log('haftalık program');
{ const c = fresh(); closeWindow(c); c.plan = M.emptyPlan(); for (const p of c.roster) p.fatigue = 50; M.syncMetrics(c); const U0 = c.metrics.U;
  const f = M.forecast(c); ok('önizleme kaydı değiştirmez', c.metrics.U === U0 && c.shares.T === 0 && c.roster[0].fatigue === 50 && !c.weekDone);
  const rep = M.weekStart(c);
  ok('boş programda antrenman payı −10\'a doğru iner: ilk hafta −1,5 (taktik ve fizik 53,5)', near(c.shares.T, -1.5) && near(c.shares.F, -1.5) && near(c.shares.U, -1.5) && near(c.metrics.T, 53.5) && near(c.metrics.F, 53.5) && near(c.metrics.U, U0 - 1.5, 0.11) && rep.rows.length === 0, JSON.stringify([c.shares, c.metrics]));
  ok('günde 6 toparlanma: 6 günde 36 (50 → 14); önizleme aynı sonucu vermişti', near(c.roster[0].fatigue, 14) && near(f.fat[6], 14) && near(f.after.T, 53.5) && near(f.goal.T, 45), `${c.roster[0].fatigue} ${f.fat[6]}`);
  ok('aynı hafta iki kez işlenmez', M.weekStart(c) === rep && near(c.shares.T, -1.5));
  M.weekEnd(c, c.team.lineup || [], true); const lu = c.team.lineup || []; const inXi = c.roster.find((p) => lu.includes(p.id)), out = c.roster.find((p) => !lu.includes(p.id));
  ok('hafta sonu: ilk 11 maç yorgunluğu +28, pazar −6 (14 → 36); oynamayan −6 (8); takvim ilerledi', M.MATCH_FAT === 28 && near(inXi.fatigue, 36) && near(out.fatigue, 8) && c.cal.w === 5 && !c.weekDone, `${inXi.fatigue} ${out.fatigue}`);
  { const k9 = fresh(); closeWindow(k9); for (const p of k9.roster) p.fatigue = 0; k9.nodes.lab = 1; M.weekEnd(k9, k9.team.lineup, true); const q = k9.roster.find((p) => k9.team.lineup.includes(p.id)); ok('Performans laboratuvarı: maç yorgunluğu −%10 (28 → 25,2; pazar −6 = 19,2)', near(q.fatigue, 19.2, 0.01), String(q.fatigue)); }
  ok('cumartesi ağır antrenman reddedilir; hafta içi kabul', M.setSlot(c, 5, 0, { k: 'tactic', lv: 2 }) === 'heavy' && M.setSlot(c, 2, 0, { k: 'tactic', lv: 2 }) === 'ok' && c.plan[2][0].lv === 2);
  ok('üçüncü dilim İkinci antrenman sahası ister', M.slotsPerDay(c) === 2 && M.setSlot(c, 0, 2, { k: 'rest', lv: 0 }) === 'no' && (c.nodes.saha2 = 1, M.slotsPerDay(c) === 3 && M.setSlot(c, 0, 2, { k: 'rest', lv: 0 }) === 'ok'));
  // gelisim matematigi (kural surumu 3)
  { const d = fresh(); closeWindow(d); const T0 = d.metrics.T, Ux = d.metrics.U; for (let w = 0; w < 6; w++) { M.weekStart(d); M.weekEnd(d, [], false); }
    ok('programa dokunmayan oyuncu (Dengeli): 6 hafta sonra pay 0, taktik ve fizik 55', T0 === 55 && d.shares.T === 0 && d.shares.F === 0 && d.shares.U === 0 && d.metrics.T === 55 && d.metrics.F === 55, JSON.stringify([d.shares, d.metrics]));
    ok('uyum yalnız kadronun alışmasıyla artar (6 haftada artı, 5 puandan az)', d.metrics.U > Ux && d.metrics.U - Ux < 5, `${Ux} ${d.metrics.U}`); }
  const k2 = fresh(); closeWindow(k2); k2.staff.tactic = 2;
  const fx = M.slotFx(k2, { k: 'tactic', lv: 1 }); ok('taktik orta: 2 puan, yorgunluk 10, verim ekip 2 ile %20 fazla', fx.gain === 2 && fx.fat === 10 && fx.staff === 20 && fx.m === 'T');
  k2.facilities.training.level = 2; const fx2 = M.slotFx(k2, { k: 'tactic', lv: 1 }); ok('antrenman tesisi 2: verim %40 fazla, yorgunluk × 0,9', fx2.staff === 40 && near(fx2.fat, 9) && near(M.yieldK(k2, 'T'), 3.5));
  const fxc = M.slotFx(k2, { k: 'cohesion', lv: 2 }); ok('uyum ağır: 3,5 puan, yarı yorgunluk, moral −1', fxc.gain === 3.5 && near(fxc.fat, 9 * 0.9) && fxc.morale === -1 && fxc.m === 'U');
  ok('dinlenme 20 siler, Rejenerasyon merkezi ile 30; moral +1', M.slotFx(k2, { k: 'rest', lv: 0 }).fat === -20 && (k2.nodes.rejen = 1, M.slotFx(k2, { k: 'rest', lv: 0 }).fat === -30) && M.slotFx(k2, { k: 'rest', lv: 0 }).morale === 1);
  k2.debt = 1; ok('borçluyken ekibin etkin seviyesi verime yansır (2 → 1)', M.slotFx(k2, { k: 'tactic', lv: 1 }).staff === 30); k2.debt = 0;
  { const e = fresh(); closeWindow(e);
    ok('hedef: nötr 3 puanda 0; 7 puanda (iki ağır) ekipsiz +10; 5 puanda +5; 0 puanda −10; fizikte nötr 2', M.shareTarget(e, 'T', 3) === 0 && M.shareTarget(e, 'T', 7) === 10 && M.shareTarget(e, 'T', 5) === 5 && M.shareTarget(e, 'T', 0) === -10 && M.shareTarget(e, 'F', 2) === 0 && near(M.shareTarget(e, 'F', 1), -5) && M.shareTarget(e, 'T', 20) === 10);
    e.staff.tactic = 5; e.facilities.training.level = 5; ok('ekip 5 ve tesis 5: verim 5; nötrün 2 puan üstü +10 eder', near(M.yieldK(e, 'T'), 5) && M.shareTarget(e, 'T', 5) === 10);
    e.staff.tactic = 0; e.facilities.training.level = 0; e.plan = M.emptyPlan(); M.setSlot(e, 1, 0, { k: 'tactic', lv: 2 }); M.setSlot(e, 2, 0, { k: 'tactic', lv: 2 }); const fe = M.forecast(e); M.weekStart(e);
    ok('iki ağır taktik seansı: pay ilk hafta +1,5 (hedef 65); çalışılmayan fizik −1,5', near(e.shares.T, 1.5) && near(e.metrics.T, 56.5) && near(fe.goal.T, 65) && near(e.shares.F, -1.5) && near(fe.after.T, 56.5), JSON.stringify(e.shares));
    for (let w = 0; w < 15; w++) { M.weekEnd(e, [], false); M.weekStart(e); } ok('16 haftada pay +9,3', near(e.shares.T, 9.26, 0.02), String(e.shares.T)); }
  { const e = fresh(); closeWindow(e); M.syncMetrics(e); e.staff.tactic = 3; e.staff.physical = 1; e.staff.psych = 2; M.syncMetrics(e); const Uk = M.metricParts(e, 'U');
    ok('ekip sabit katkı verir: taktik ekibi 3 → 70, fiziksel 1 → 60, psikolojik destek 2 → uyum +4', e.metrics.T === 70 && e.metrics.F === 60 && Uk.staff === 4 && near(e.metrics.U, Math.round((Uk.base + 4) * 10) / 10, 0.01));
    e.nodes.taktikoda = 1; e.nodes.veri = 1; e.nodes.kondisyon = 1; e.nodes.sosyal = 1; M.syncMetrics(e); ok('bina +5: Taktik odası ve Veri merkezi → 80; Kondisyon salonu → 65; Sosyal tesis uyum +5', e.metrics.T === 80 && e.metrics.F === 65 && M.metricParts(e, 'U').node === 5);
    e.debt = 1; M.syncMetrics(e); ok('borçta etkin seviye düşer: taktik 75', e.metrics.T === 75); e.debt = 0;
    e.staff.tactic = 5; e.shares.T = 10; M.syncMetrics(e); ok('tavan 100: 55 + 10 + 25 + 10', e.metrics.T === 100); M.staffFire(e, 'tactic'); ok('kovulan ekibin katkısı hemen gider (75)', e.metrics.T === 75); }
  { const sw = 16; ok('alışma eğrisi: 40 → 4 haftada 50,3 → 1 sezonda 60,8 → 4 sezonda 71,9 → 8 sezonda 74,6', near(M.alisma(0, sw), 40) && near(M.alisma(4, sw), 50.3, 0.06) && near(M.alisma(16, sw), 60.8, 0.06) && near(M.alisma(64, sw), 71.9, 0.06) && near(M.alisma(128, sw), 74.6, 0.06));
    const e = fresh(6); closeWindow(e); const sw6 = M.seasonWeeks(e); for (const p of e.roster) p.ten = 4 * sw6; M.syncMetrics(e); const K4 = M.metricParts(e, 'U').base;
    ok('6 takımlı ligde sezon 16 hafta; 4 sezonluk iskeletin kadro uyumu 71,9', sw6 === 16 && near(K4, 71.9, 0.06));
    const np = M.mkPlayer(e, [70, 70], [24, 24], 0); np.natPos = e.roster.find((p) => p.id === e.team.lineup[5]).natPos; const dU = M.cohesionIf(e, np);
    ok('yeni transfer ilk 11\'e girerse uyum −2,9 (31,9 / 11)', near(dU, -(71.9 - 40) / 11, 0.01), String(dU));
    e.scout.found = np; M.signFound(e); const old = e.roster.find((p) => p.id === e.team.lineup[5]); e.team.lineup[5] = np.id; M.syncMetrics(e); ok('ilk 11\'e alınınca kadro uyumu o kadar düşer; yeni gelen 0 haftalık', np.ten === 0 && near(M.metricParts(e, 'U').base - K4, dU, 0.01) && old.ten === 64);
    M.weekEnd(e, [], false); ok('hafta geçince herkes bir hafta daha alışır', np.ten === 1 && old.ten === 65);
    e.nodes.karsilama = 1; M.weekEnd(e, [], false); ok('Karşılama ofisi: ilk 8 haftada iki kat hızlı (1 → 3); eskiler +1', np.ten === 3 && old.ten === 66);
    const b = e.league.teams[1]; const tb = (await imp('model/bots.js')).botLeagueTeamIn(e, 1); ok('botlar aynı hesap: taktik = fizik = 55 + 5 × ekip + 2 × tesis; uyum kendi kadrosundan', tb.T === 55 + 5 * (b.staffLv || 0) + 2 * (b.trn || 0) && tb.F === tb.T && tb.U >= 40 && tb.U <= 100, `${tb.U} ${tb.T}`); }
  { const e = fresh(); e.staff.tactic = 2; e.staff.manager = 1; ok('İnsan kaynakları: ekip maaşı −%10 (120 → 108)', M.staffWages(e) === 120 && (e.nodes.ik = 1, M.staffWages(e) === 108));
    ok('Sponsorluk dalı: +%10 / +%10 / +%15; Medya merkezi nötr taraftar morali +2', M.sponsorK(e) === 1 && (e.nodes.sponsor = 1, near(M.sponsorK(e), 1.1)) && (e.nodes.medya = 1, e.nodes.uluslar = 1, near(M.sponsorK(e), 1.35)) && M.tmNeutral(e) === 54);
    ok('Kulüp binası: 2.400 / 4.000 / 6.400 / 9.600 / 14.400, 1-5 hafta, bakım 60-320; antrenman tesisi 4-5: 12.800 / 19.200, 5 / 7 hafta, bakım 320 / 400', [1, 2, 3, 4, 5].map((l) => { e.facilities.club.level = l - 1; const u = M.upgradeInfo(e, 'club'); return `${u.cost}/${u.weeks}/${M.upkeepAt('club', l)}`; }).join() === '2400/1/60,4000/2/120,6400/3/180,9600/4/240,14400/5/320' && (e.facilities.training.level = 3, M.upgradeInfo(e, 'training').cost === 12800 && M.upgradeInfo(e, 'training').weeks === 5) && (e.facilities.training.level = 4, M.upgradeInfo(e, 'training').cost === 19200 && M.upgradeInfo(e, 'training').weeks === 7) && M.upkeepAt('training', 4) === 320 && M.upkeepAt('training', 5) === 400);
    const g = fresh(); closeWindow(g); g.nodes.finans = 1; g.fm = -100; M.weekEnd(g, [], false); M.weekEnd(g, [], false); const d2 = g.debt; M.weekEnd(g, [], false); ok('Finans ofisi: cezasız süre 2 hafta; üçüncü hafta borç işler', d2 === 0 && g.owed === true && g.debt === 1); }
  // bireysel
  const k3 = fresh(); closeWindow(k3); k3.plan = M.emptyPlan(); M.setSlot(k3, 0, 0, { k: 'individual', lv: 1 }); const p0 = k3.roster[3], p1 = k3.roster[4]; const g0 = p0.gg; for (const p of k3.roster) p.fatigue = 30;
  let r3 = M.weekStart(k3); ok('bireysel antrenman: futbolcu seçilmemişse dilim boş geçer', r3.rows.length === 0 && p0.gg === g0);
  M.weekEnd(k3, [], false); k3.planInd = [p0.id, p1.id]; p1.coach = 2; const g1 = p1.gg; r3 = M.weekStart(k3);
  ok('bireysel orta: GG +0,4; kişisel antrenör (gümüş) +%50; satırda adlar', near(p0.gg - g0, 0.4, 0.011) && near(p1.gg - g1, 0.6, 0.011) && r3.rows.length === 1 && r3.rows[0].who.includes(p0.name), `${p0.gg - g0} ${p1.gg - g1}`);
  ok('antrenör kontenjanı: 1 + antrenman tesisi seviyesi', M.coachQuota(k3) === 1 && (k3.facilities.training.level = 2, M.coachQuota(k3) === 3) && M.coached(k3) === 1);
  ok('kişisel antrenör aylık 20 / 40 / 70', [1, 2, 3].map((l) => M.coachWage(l)).join() === '20,40,70');
  // hazir sablonlar gecerli
  ok('hazır şablonlar: cumartesi ağır yok, 6 gün', M.PLAN_IDS.every((id) => { const pl = M.newPlan(id); return pl.length === 6 && pl[5].every((s) => !s || s.k === 'rest' || s.lv < 2); }));
  // agir antrenmanda sakatlik riski
  const k4 = fresh(); closeWindow(k4); k4.plan = M.emptyPlan(); for (let d = 0; d < 5; d++) { M.setSlot(k4, d, 0, { k: 'physical', lv: 2 }); M.setSlot(k4, d, 1, { k: 'tactic', lv: 2 }); } for (const p of k4.roster) p.fatigue = 70;
  ok('yorgun kadroda ağır program: önizleme sakatlık riskini gösterir', M.forecast(k4).risk === true && M.forecast(fresh()).risk === false); }

console.log('scout');
{ const c = fresh(); c.fm = 50000; ok('scout bir hafta sürer', M.startScout(c, 0, 'ST') === 'ok' && c.scout.job.left === 7 && !c.scout.found);
  T.nextWeek(c); ok('rapor bir sonraki hafta gelir (istenen mevki)', c.scout.job === null && c.scout.found && c.scout.found.natPos === 'ST' && (c.notes || []).includes('scout')); }

console.log('ekollere göre genç çıkışı');
{ const gen = (setup, n = 600) => { const c = fresh(); c.facilities.academy.level = 3; setup(c); const out = []; for (let i = 0; i < n; i++) { c.youth = []; out.push(M.genYouths(c)); } return out; };
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length; const flat = (o) => o.flat();
  const base = gen(() => {}); const bGG = mean(flat(base).map((p) => p.gg)); ok('ekolsüz altyapı 3: dönem başına 2 genç, GG 37–49', base.every((o) => o.length === 2) && flat(base).every((p) => p.gg >= 37 && p.gg <= 49));
  const cat = gen((c) => { c.school = { id: 'cat', tier: 2 }; }); ok('Katalan II: 1 genç az, GG +3, orta saha / kanat, özellik ~%50 (Oyun Kurucu / Çalımcı)', cat.every((o) => o.length === 1) && near(mean(flat(cat).map((p) => p.gg)) - bGG, 3, 0.6) && flat(cat).every((p) => ['CM', 'DM', 'W'].includes(p.natPos)) && Math.abs(flat(cat).filter((p) => p.traits.length).length / flat(cat).length - 0.5) < 0.08 && flat(cat).every((p) => !p.traits[0] || ['Oyun Kurucu', 'Çalımcı'].includes(p.traits[0])), `${(mean(flat(cat).map((p) => p.gg)) - bGG).toFixed(2)}`);
  const ger = gen((c) => { c.school = { id: 'ger', tier: 3 }; }); ok('Alman III: 1 genç fazla, GG +2, Dayanıklı / Hava Hakimi', ger.every((o) => o.length === 3) && near(mean(flat(ger).map((p) => p.gg)) - bGG, 2, 0.6) && flat(ger).every((p) => p.natPos === 'GK' || !p.traits[0] || ['Dayanıklı', 'Hava Hakimi'].includes(p.traits[0])));
  const ned = gen((c) => { c.school = { id: 'ned', tier: 3 }; }); ok('Hollanda III: gençlere sezonluk +1,0 gelişim yazılır; kanat / forvet / orta saha', flat(ned).every((p) => p.grow === 1 && ['W', 'ST', 'CM'].includes(p.natPos)));
  { const c = fresh(); const p = c.roster[0]; p.age = 17; p.gg = 50; p.grow = 1; const q = c.roster[1]; q.age = 17; q.gg = 50; let a = 0, b = 0; for (let i = 0; i < 300; i++) { p.age = 17; p.gg = 50; q.age = 17; q.gg = 50; p.grow = 1; M.seasonTurn(c); a += p.gg - 50; b += q.gg - 50; } ok('Hollanda gelişimi sezon sonunda eklenir (+1,0)', near(a / 300 - b / 300, 1, 0.15), (a / 300 - b / 300).toFixed(2)); }
  const ita = gen((c) => { c.school = { id: 'ita', tier: 1 }; }); const def = flat(ita).filter((p) => ['GK', 'CB', 'FB', 'DM'].includes(p.natPos)).length / flat(ita).length; ok('İtalyan: gençlerin ~%70+’i savunmacı', def > 0.72 && def < 0.92, def.toFixed(2));
  const bol = gen((c) => { c.nodes.bolge = 1; }); ok('Bölge taraması: alt GG sınırı +2', flat(bol).every((p) => p.gg >= 39));
  const ulk = gen((c) => { c.nodes.ulke = 1; }); const extra = ulk.filter((o) => o.length === 3).length / ulk.length; ok('Ülke taraması: ~%25 ihtimalle bir genç fazla', Math.abs(extra - 0.25) < 0.06, extra.toFixed(2));
  const yd = gen((c) => { c.nodes.yurtdisi = 1; }); const star = yd.filter((o) => o.some((p) => p.gg > 49)).length / yd.length; ok('Yurt dışı bağlantısı: yıldız aday (GG +6, özellikli); GG 50+ yalnız yıldızda görülür (beklenen 0,15 × 6/13 ≈ 0,07)', star > 0.04 && star < 0.11 && flat(yd).filter((p) => p.gg > 49).every((p) => p.traits.length >= 1) && flat(base).every((p) => p.gg <= 49), star.toFixed(2)); }

console.log('eski kaydın taşınması');
{ const now = 1_800_000_000_000; const old = (f) => { const c = fresh(6); delete c.v; delete c.cal; delete c.plan; delete c.nodes; delete c.acc; delete c.build; delete c.school; delete c.staffAt; c.train = { day: '', count: 0, job: null, last: null }; c.staff.fans = 0; closeWindowOld(c); f(c); return c; };
  function closeWindowOld(c) { c.tw.open = false; c.tw.closing = false; }
  const a = old((c) => { c.league.week = 3; c.facilities = { stadium: { level: 6 }, academy: { level: 2 }, training: { level: 1 }, parking: { level: 3 }, cafe: { level: 2 }, shop: { level: 1 } }; c.staff.fans = 3; c.fm = 1000; });
  M.migrate(a, now);
  ok('takvim: hazırlık 4 + oynanan 3 hafta', a.v === 2 && a.cal.w === 7 && a.cal.abs === 7, JSON.stringify(a.cal));
  ok('eklentiler düğüme dönüştü', M.has(a, 'bufe') && M.has(a, 'otopark') && M.has(a, 'magaza') && a.facilities.parking.level === 0);
  ok('taraftar ekibi 3 → ilk üç Tribün düğümü', M.has(a, 'kalearkasi') && M.has(a, 'ses') && M.has(a, 'koreo') && !M.has(a, 'kapali') && a.staff.fans === 0);
  const refund = Math.round(4000 * 0.8) + Math.round(8000 * 0.8) + Math.round(4000 * 0.8) + (4000 + 8000 - 3200 - 6400) + (4000 - 3200);
  ok('iade: eklentilerin 2-3. seviyeleri ve gövde fiyat farkları', a.fm === 1000 + refund && sum(a, 'refund') === refund, `${a.fm - 1000} / ${refund}`);
  ok('ikinci kez çalışmaz', (M.migrate(a, now), a.fm === 1000 + refund));
  const b = old((c) => { c.league.week = 6; c.tw.midDone = true; c.facilities = { stadium: { level: 2, busyUntil: now + 3 * M.DAY + 5000 }, academy: { level: 0 }, training: { level: 0 }, parking: { level: 0 }, cafe: { level: 0, busyUntil: now + 1000 }, shop: { level: 0 } };
    c.train.job = { kind: 'tactic', level: 1, players: [], until: now + 5000 }; c.scout.job = { tier: 0, pos: '', until: now + 9999 }; c.metrics.T = 55; });
  M.migrate(b, now);
  ok('takvim: devre arası geçmiş (4 + 6 + 2)', b.cal.w === 12);
  ok('süren stadyum inşaatı takvime taşındı (kalan gün, en çok planlanan süre)', b.build && b.build.kind === 'fac' && b.build.id === 'stadium' && b.build.to === 3 && b.build.left >= 1 && b.build.left <= 7 && b.facilities.stadium.busyUntil === undefined, JSON.stringify(b.build));
  ok('süren eklenti inşaatı tamamlandı (Büfeler)', M.has(b, 'bufe'));
  ok('süren antrenman seansı kapandı; scout raporu gelecek hafta', b.train.job === null && b.scout.job.left === 7 && b.scout.job.until === undefined);
  // kural surumu 3'e gecis (tick): bugunku degerler antrenman payina cevrilir, Kulup binasi 0, kadro 1 sezonluk sayilir, ekipler durur
  { const d = old((c) => { c.league.week = 2; c.metrics = { U: 70, T: 80, F: 48, M: 66 }; c.staff.tactic = 2; c.staff.physical = 4; for (const p of c.roster) delete p.ten; }); M.tick(d, now); const K = M.metricParts(d, 'U').base;
    ok('sürüm 3: Kulüp binası 0, kadro 1 sezonluk (kadro uyumu 60,8), ekip seviyeleri durur', d.v === 3 && d.facilities.club.level === 0 && near(K, 60.8, 0.06) && d.staff.physical === 4);
    ok('taktik 80, ekip 2: pay +10 ile sınırlanır, yeni değer 75; fizik 48, ekip 4: pay −10, yeni değer 65; uyum 70 korunur (pay +9,2)', d.shares.T === 10 && d.metrics.T === 75 && d.shares.F === -10 && d.metrics.F === 65 && near(d.metrics.U, 70, 0.11) && near(d.shares.U, 70 - K, 0.01), JSON.stringify([d.shares, d.metrics]));
    const sh = JSON.stringify(d.shares); M.tick(d, now); ok('geçiş bir kez yapılır', JSON.stringify(d.shares) === sh); }
  const d = old((c) => { c.tw = { open: true, kind: 'pre', week: 3, weeks: 4, closing: false, offers: [], listings: [], midDone: false }; c.league.week = 0; }); M.migrate(d, now); ok('hazırlık döneminin 3. haftasındaki kayıt: takvim 2', d.cal.w === 2); }

console.log('sezon uzunluğu');
for (const size of [4, 6]) { const c = fresh(size); c.fm = 200000; let pays = 0; const n = c.league.fixtures.length; closeWindow(c); let g = 0;
  while (!C.seasonDone(c.league) && g++ < 60) { if (c.tw.open) { closeWindow(c); continue; } playWeek(c); }
  pays = c.ledger.filter((l) => l.text === 'pwages').length;
  ok(`${size} takım: sezon ${n + 6} hafta (4 hazırlık + ${n} lig + 2 devre arası) = ${(n + 6) / 4} ay`, c.cal.w === n + 6 && c.cal.w % 4 === 0, `${c.cal.w} hafta, ${pays} ödeme`);
  const paid = -sum(c, 'pwages'); ok('  sezon boyunca ödenen maaş = ay sayısı × aylık (kadro değişmedikçe ±%10)', Math.abs(paid / (((n + 6) / 4) * M.playerWagesM(c)) - 1) < 0.1, `${paid} / ${((n + 6) / 4) * M.playerWagesM(c)}`);
  const abs0 = c.cal.abs; C.closeSeason(c); ok('  yeni sezon: takvim 0, kariyer haftası sürer, hazırlık dönemi açık', c.cal.w === 0 && c.cal.abs === abs0 && c.tw.open && c.tw.kind === 'pre' && c.league.season === 2); }

console.log(fails ? `\n${fails} BAŞARISIZ` : '\nhepsi geçti'); process.exit(fails ? 1 : 0);
