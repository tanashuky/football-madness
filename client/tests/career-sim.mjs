// Uzun kariyer ekonomi simulasyonu: oyunun kendi model kodunu (derlenmis app/js) bir "sim oyuncu" politikasiyla sezonlarca calistirir.
// Amac: tesislerin (stadyum, eklentiler, altyapi, antrenman tesisi) maliyetini ve getirisini uzun kariyerde gormek.
// Kullanim: node client/tests/career-sim.mjs --seasons 15 --policy all|old|none --size 6 --diff 2 --minutes 10 --days 1 --seed 7 [--json cikti.json]
//   policy: all = alti tesis kalemi (en ucuz once) · old = yalniz stadyum ve altyapi · none = hic insaat yok
//   days: bir lig haftasi kac gercek gun surer (insaat sureleri gercek zamanlidir; 1 = gunde bir mac; 0.05 = bir aksamda bir sezon, 7 = haftada bir mac)
//   --json ciktisinda her sezon icin antrenman degerleri (met: U, T, F) ve ortalama yorgunluk (fat) da yazilir (tempo karsilastirmasi, 20 Aralik 2026)
// Sim oyuncu: maclari motor oynar (Total simulation), ilk 11'i ve bilet fiyatini en iyi secer, gunde bir takim + bir kisisel antrenman yapar,
// sozlesmeleri menajer tavsiyesine gore uzatir, kadroyu 18'in altina dusurmez, her donem kasasinin en cok %20'siyle bir takviye alir,
// ekipleri stadyum seviyesine gore kiralar, tesisleri 6 haftalik gider kadar yedek birakarak alir.
const ROOT = new URL('../../app/js/', import.meta.url);
const imp = (p) => import(new URL(p, ROOT).href);
const C = await imp('model/career.js'), M = await imp('model/manage.js'), K = await imp('model/contracts.js'), T = await imp('model/transfer.js'), B = await imp('model/bots.js'), CL = await imp('model/club.js'), E = await imp('engine.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SEASONS = +arg('seasons', 15), POLICY = arg('policy', 'all'), SIZE = +arg('size', 6), DIFF = +arg('diff', 2), MIN = +arg('minutes', 10), DAYS = +arg('days', 1), SEED = +arg('seed', 7), JSON_OUT = arg('json', '');
// tekrarlanabilirlik: model Math.random kullanir
{ let a = SEED >>> 0; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const club = { name: 'Deneme FK', short: 'DNM', city: 'İzmir', stadium: 'Deneme Arena', color: '#c8102e', color2: '#f3efe4', gg: 62, createdAt: 0 };
const c = C.newCareer(club, { size: SIZE, diff: DIFF, minutes: MIN });
let now = 1_800_000_000_000; c.startedAt = now; c.lastTick = now;

// ---- defter: yeni satirlari kategoriye gore topla ----
let head = null; const acc = {}; const add = (k, v) => { acc[k] = (acc[k] || 0) + v; };
const cat = (t) => /^\d+\.\d+ [HA] /.test(t) ? 'match' : t === 'cafe' ? 'kafe' : t === 'shop' ? 'magaza' : t === 'sponsor' ? 'sponsor' : t.startsWith('prize') ? 'odul' : t.startsWith('cup') ? 'kupa'
  : t.startsWith('build:') ? 'insaat:' + t.split(':')[1] : t === 'upkeep:academy' ? 'bakim_altyapi' : t === 'upkeep:training' ? 'bakim_antrenman' : t === 'wages' ? 'ekip' : t === 'pwages' ? 'maas' : t === 'coach' ? 'antrenor'
  : t.startsWith('signfee') || t.startsWith('buy') ? 'transfer_alim' : t.startsWith('sell') || t.startsWith('sale') ? 'transfer_satis' : 'diger:' + t.split(':')[0];
function drain() { const L = c.ledger; let i = 0; while (i < L.length && L[i] !== head) i++; for (let j = i - 1; j >= 0; j--) add(cat(L[j].text), L[j].fm); head = L[0] || null; }
drain();
const weeklyCosts = () => M.playerWages(c) + M.staffWages(c) + M.coachWages(c) + M.facUpkeep(c);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// ---- politika ----
function ticketPolicy(oppIdx) { // en cok gelir getiren fiyat (rastgele pay haric ayni formul)
  const l = c.league, n = l.teams.length, r = C.rank(l), me = l.teams[0], opp = l.teams[oppIdx];
  const W = Math.max(0.3, 0.5 + c.tm / 100 + (r <= Math.ceil(n / 3) ? 0.2 : r > n - Math.ceil(n / 3) ? -0.15 : 0) + (opp && opp.gg > me.gg ? 0.15 : 0));
  let best = 1, bv = -1; for (const p of M.TICKET_STEPS) { const frac = Math.min(1, M.occupancy(c) * Math.pow(W / p, 2.5) * M.parkK(c.facilities.parking.level)); const v = frac * (p * M.TICKET_BASE + M.CAFE_SPEND * c.facilities.cafe.level); if (v > bv) { bv = v; best = p; } }
  c.ticket = best;
}
let dayNo = 0;
function trainDay(t0) {
  const fat = mean(c.roster.map((p) => p.fatigue)); const kind = fat > 45 ? 'rest' : ['cohesion', 'tactic', 'physical'][dayNo++ % 3];
  if (M.startTraining(c, kind, kind === 'rest' ? 0 : 1, [], t0) === 'ok') M.tick(c, t0 + M.trainMs(kind, 1) + 1000);
  if (fat <= 35) { const ps = c.roster.filter((p) => !p.inj && (p.tg || 0) < M.trainCap(p) - 0.3).sort((a, b) => a.age - b.age || b.gg - a.gg).slice(0, 3).map((p) => p.id);
    if (ps.length && M.startTraining(c, 'individual', 1, ps, t0 + 9 * M.HOUR) === 'ok') M.tick(c, t0 + 9 * M.HOUR + M.trainMs('individual', 1) + 1000); }
}
// ekipler: toplam ekip maasi haftalik gelirin %20'sini gecmez (ilk sezon icin tahmin: dokumandaki ~1.430 FM x 1,25); sira: taraftar, taktik, fizik, fizyo, psikolog, menajer
let weeklyIncome = 1430 * C.CAREER_K.income;
function staffPolicy() { const budget = weeklyIncome * 0.2; let g = 0;
  while (g++ < 30) { const k = ['fans', 'tactic', 'physical', 'physio', 'psych', 'manager'].filter((x) => c.staff[x] < 5).sort((a, b) => c.staff[a] - c.staff[b])[0]; if (!k) break; const lv = c.staff[k] + 1;
    if (M.staffWages(c) + M.staffWage(lv) - M.staffWage(lv - 1) > budget || c.fm < weeklyCosts() * 8) break; if (M.setStaff(c, k, lv) !== 'ok') break; drain(); } }
const POS = ['GK', 'DF', 'MF', 'FW']; const grp = (p) => (p === 'GK' ? 'GK' : /B$|^CB|^LB|^RB|^DF/.test(p) ? 'DF' : /M$|^MF|^DM|^AM|^CM|^LM|^RM/.test(p) ? 'MF' : 'FW');
function windowPolicy() {
  if (!c.tw.open) return;
  for (const y of [...c.youth]) if (c.roster.length < 22) T.promoteYouth(c, y.id);
  const buy = (rows) => { for (const m of rows) { let r = T.buyNow(c, m.p.id, undefined, 2); if (r === 'ok') { drain(); return true; } if (r === 'full' || r === 'closed') return false; } return false; };
  let g = 0; while (c.roster.length < 18 && g++ < 12) { const rows = T.market(c).filter((m) => m.ask !== undefined && m.ask <= Math.max(300, c.fm * 0.15) && m.ask <= c.fm).sort((a, b) => b.p.gg - a.p.gg); if (!buy(rows)) break; }
  // takviye: ilk 11 ortalamasindan en az 3 GG iyi, fiyati kasanin %20'sini gecmeyen, maasi tasinabilir bir oyuncu
  if (c.roster.length < M.ROSTER_MAX - 1) { M.fixLineup(c); const xi = (c.team.lineup || []).map((id) => c.roster.find((p) => p.id === id)).filter(Boolean); const avg = mean(xi.map((p) => p.gg));
    const rows = T.market(c).filter((m) => m.ask !== undefined && m.ask <= c.fm * 0.2 && m.p.gg >= avg + 3 && m.p.age <= 29 && c.fm - m.ask > (weeklyCosts() + (m.p.wage || 0)) * 8).sort((a, b) => b.p.gg - a.p.gg); buy(rows); }
  // fazlalik: 23'ten fazlaysa en zayif yedekleri sat
  g = 0; while (c.roster.length > 23 && g++ < 6) { M.fixLineup(c); const xi = new Set(c.team.lineup || []); const p = c.roster.filter((q) => !xi.has(q.id) && !q.loan).sort((a, b) => a.gg - b.gg)[0]; if (!p || T.quickSell(c, p.id) !== 'ok') break; drain(); }
  g = 0; while (T.nextWeek(c) !== 'closed' && g++ < 12) drain(); drain();
}
function buildPolicy() {
  if (POLICY === 'none' || M.building(c)) return;
  const keys = POLICY === 'old' ? ['stadium', 'academy'] : M.FAC_KEYS; const reserve = weeklyCosts() * 6;
  const opts = keys.map((f) => ({ f, u: M.upgradeInfo(c, f) })).filter((o) => o.u && !o.u.need && c.fm - o.u.cost >= reserve).sort((a, b) => a.u.cost - b.u.cost);
  if (opts.length && M.startUpgrade(c, opts[0].f, now) === 'ok') { drain(); log.push({ s: c.league.season, w: c.league.week + 1, f: opts[0].f, to: opts[0].u.to, cost: opts[0].u.cost }); }
}
const log = []; const seasons = [];
function playWeek() {
  now += DAYS * M.DAY; M.tick(c, now); for (let d = 0; d < DAYS; d++) trainDay(now - (DAYS - 1 - d) * M.DAY - 12 * M.HOUR);
  M.fixLineup(c); const nf = C.nextFixture(c.league); if (!nf) return;
  if (nf.home) ticketPolicy(nf.oppIdx);
  const me = CL.userTeamIn(club, c.roster, c.team, c.metrics, 7, (p) => M.unavailable(p, false)), opp = B.botLeagueTeamIn(c, nf.oppIdx);
  const teams = nf.home ? [me, opp] : [opp, me]; (nf.home ? me : opp).home = true;
  E.P.clockRate = 90 / MIN; E.P.dt = 0.1; E.P.playSpeed = 1; const st = E.simulate(teams[0], teams[1], C.weekSeed(c.league), { knockout: false, weather: C.weekWeather(c) }); E.P.clockRate = 6;
  const side = nf.home ? 0 : 1; const xi = [...(c.team.lineup || [])];
  C.applyMyResult(c, nf.oppIdx, nf.home, [st.stats[0].goals, st.stats[1].goals]);
  if (nf.home && c.gates[0]) { const g = c.gates[0]; S.gate += g.fm; S.att.push(g.att); S.cap = g.cap; S.price.push(g.price); if (g.att < g.cap) S.park += g.fm * (1 - 1 / M.parkK(c.facilities.parking.level)); } // otoparkin payi: stat dolmadiysa seyircinin talep carpani kadari
  for (const p of st.players) if (p.side === side && p.injured) { const q = c.roster.find((x) => x.num === p.num); if (q && !q.inj) M.injure(c, q); }
  drain(); if (c.tw.open) windowPolicy(); buildPolicy();
}
let S = null;
for (let s = 0; s < SEASONS; s++) {
  for (const k in acc) delete acc[k]; S = { gate: 0, att: [], price: [], cap: 0, park: 0 }; const fm0 = c.fm;
  staffPolicy(); windowPolicy(); buildPolicy();
  while (!C.seasonDone(c.league)) playWeek();
  for (const p of K.expiring(c)) if (K.adviseRenew(c, p) || c.roster.length <= 17) K.renew(c, p.id, K.defaultYears(p), 2);
  const me = c.league.table[0]; const xi = (c.team.lineup || []).map((id) => c.roster.find((p) => p.id === id)).filter(Boolean);
  const snap = { met: { U: +c.metrics.U.toFixed(1), T: +c.metrics.T.toFixed(1), F: +c.metrics.F.toFixed(1) }, fat: Math.round(mean(c.roster.map((p) => p.fatigue))), tm: Math.round(c.tm), gg: +mean(xi.map((p) => p.gg)).toFixed(1), wk: weeklyCosts(), ts: M.ts(c), fac: Object.fromEntries(M.FAC_KEYS.map((f) => [f, c.facilities[f].level])), staff: { ...c.staff }, n: c.roster.length, botGG: +mean(c.league.teams.filter((t) => !t.me).map((t) => t.gg)).toFixed(1), botStad: +mean(c.league.teams.filter((t) => !t.me).map((t) => t.stad || 1)).toFixed(1) };
  const season = c.league.season; const r = C.closeSeason(c); now += 3 * M.DAY; drain();
  const inc = Object.entries(acc).filter(([, v]) => v > 0).reduce((a, [, v]) => a + v, 0), exp = Object.entries(acc).filter(([, v]) => v < 0).reduce((a, [, v]) => a + v, 0);
  weeklyIncome = inc / c.league.fixtures.length;
  seasons.push({ season, rank: r.rank, w: me.w, d: me.d, l: me.l, fm0, fm: c.fm, inc, exp, gate: S.gate, park: Math.round(S.park), bonus: (acc.match || 0) - S.gate, att: Math.round(mean(S.att)), cap: S.cap, price: +mean(S.price).toFixed(2), acc: { ...acc }, ...snap });
}
// ---- cikti ----
const f = (v) => String(Math.round(v)).padStart(7);
console.log(`politika ${POLICY} · ${SIZE} takım · zorluk ${DIFF} · ${MIN} dk · haftada ${DAYS} gün · tohum ${SEED} · tutarlar FM (1 FM = 1.000 €)`);
console.log('sez sıra  G-B-M   kasa     gelir   gider |   bilet    prim  sponsor   ödül   kafe  mağaza | maaş/hf seyirci/kapasite fiyat TM  GG(bot) | stad alt ant oto kaf mağ ekip TS');
for (const s of seasons) { const a = s.acc; const F = s.fac;
  console.log(`${String(s.season).padStart(3)} ${String(s.rank).padStart(4)}  ${s.w}-${s.d}-${s.l}`.padEnd(17) + `${f(s.fm)} ${f(s.inc)} ${f(s.exp)} | ${f(s.gate)} ${f(s.bonus)} ${f(a.sponsor || 0)} ${f(a.odul || 0)} ${f(a.kafe || 0)} ${f(a.magaza || 0)} | ${f(s.wk)} ${String(s.att).padStart(6)}/${String(s.cap).padEnd(6)} ${s.price.toFixed(2)} ${String(s.tm).padStart(3)} ${s.gg}(${s.botGG}) |  ${String(F.stadium).padStart(2)}   ${F.academy}   ${F.training}   ${F.parking}   ${F.cafe}   ${F.shop}  ${mean(Object.values(s.staff)).toFixed(1)} ${String(s.ts).padStart(3)}`); }
console.log('inşaatlar: ' + log.map((b) => `${b.s}.${b.w} ${b.f}→${b.to} (${b.cost})`).join(' · '));
const tot = {}; for (const s of seasons) for (const k in s.acc) tot[k] = (tot[k] || 0) + s.acc[k];
console.log('toplam: ' + Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}`).join(' · '));
if (JSON_OUT) (await import('node:fs')).writeFileSync(JSON_OUT, JSON.stringify({ args: { SEASONS, POLICY, SIZE, DIFF, MIN, DAYS, SEED }, seasons, log, tot }));
