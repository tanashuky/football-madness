// Uzun kariyer ekonomi simulasyonu: oyunun kendi model kodunu (derlenmis app/js) bir "sim oyuncu" politikasiyla sezonlarca calistirir.
// Tek takvim kurallariyla (20 Aralik 2026): hafta = antrenman programi + mac; ay = 4 hafta (ay sonu odemesi); insaat ve scout takvim haftasiyla ilerler.
// Kullanim: node client/tests/career-sim.mjs --seasons 10 --policy all|trunk|none --plan balanced|load|light --school ger|cat|ned|ita|none
//           --staff 1|0 --size 6 --diff 2 --minutes 10 --seed 7 [--json cikti.json]
//   policy: all = govdeler + dugumler + ekol (en ucuz once) · trunk = yalniz govde seviyeleri · none = hic insaat yok
//   plan: haftalik antrenman sablonu (oyundaki hazir sablonlar); bireysel antrenmana en genc uc futbolcu girer
// Sim oyuncu: maclari motor oynar (Total simulation), ilk 11'i ve bilet fiyatini en iyi secer, sozlesmeleri menajer tavsiyesine gore uzatir,
// kadroyu 18'in altina dusurmez, her donem kasasinin en cok %20'siyle bir takviye alir, ekipleri kurallarin izin verdigi kadar kurar / yukseltir,
// insaati 2 aylik gider kadar yedek birakarak baslatir. Tek tohum tek kariyerdir: sonuclar egilim icindir.
const ROOT = new URL('../../app/js/', import.meta.url);
const imp = (p) => import(new URL(p, ROOT).href);
const C = await imp('model/career.js'), M = await imp('model/manage.js'), K = await imp('model/contracts.js'), T = await imp('model/transfer.js'), B = await imp('model/bots.js'), CL = await imp('model/club.js'), E = await imp('engine.js'), TR = await imp('model/tree.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SEASONS = +arg('seasons', 10), POLICY = arg('policy', 'all'), PLAN = arg('plan', 'balanced'), SCHOOL = arg('school', 'ger'), STAFFP = +arg('staff', 1), SIZE = +arg('size', 6), DIFF = +arg('diff', 2), MIN = +arg('minutes', 10), SEED = +arg('seed', 7), JSON_OUT = arg('json', '');
// tekrarlanabilirlik: model Math.random kullanir
{ let a = SEED >>> 0; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const club = { name: 'Deneme FK', short: 'DNM', city: 'İzmir', stadium: 'Deneme Arena', color: '#c8102e', color2: '#f3efe4', gg: 62, createdAt: 0 };
const c = C.newCareer(club, { size: SIZE, diff: DIFF, minutes: MIN });
c.startedAt = 1_800_000_000_000; c.plan = M.newPlan(PLAN);

// ---- defter: yeni satirlari kategoriye gore topla ----
let head = null; const acc = {}; const add = (k, v) => { acc[k] = (acc[k] || 0) + v; };
const cat = (t) => /^\d+\.\d+ [HA] /.test(t) ? 'match' : t === 'cafe' ? 'bufe' : t === 'shop' ? 'magaza' : t === 'museum' ? 'muze' : t === 'sponsor' ? 'sponsor' : t.startsWith('prize') ? 'odul' : t.startsWith('cup') ? 'kupa'
  : t.startsWith('build:') ? 'govde:' + t.split(':')[1] : t.startsWith('node:') ? 'dugum' : t.startsWith('school:') ? 'ekol' : t.startsWith('staff:') ? 'ekip_ucret' : t === 'upkeep:academy' ? 'bakim_altyapi' : t === 'upkeep:training' ? 'bakim_antrenman' : t === 'upkeep:club' ? 'bakim_kulup' : t === 'wages' ? 'ekip' : t === 'pwages' ? 'maas' : t === 'coach' ? 'antrenor'
  : t.startsWith('signfee') || t.startsWith('buy') ? 'transfer_alim' : t.startsWith('sell') || t.startsWith('sale') ? 'transfer_satis' : 'diger:' + t.split(':')[0];
function drain() { const L = c.ledger; let i = 0; while (i < L.length && L[i] !== head) i++; for (let j = i - 1; j >= 0; j--) add(cat(L[j].text), L[j].fm); head = L[0] || null; }
drain();
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// ---- politika ----
function ticketPolicy(oppIdx) { // en cok gelir getiren fiyat (rastgele pay haric ayni formul)
  const l = c.league, n = l.teams.length, r = C.rank(l), me = l.teams[0], opp = l.teams[oppIdx];
  const W = Math.max(0.3, 0.5 + c.tm / 100 + (r <= Math.ceil(n / 3) ? 0.2 : r > n - Math.ceil(n / 3) ? -0.15 : 0) + (opp && opp.gg > me.gg ? 0.15 : 0));
  let best = 1, bv = -1; for (const p of M.TICKET_STEPS) { const frac = Math.min(1, M.occupancy(c) * Math.pow(W / p, 2.5) * (M.has(c, 'otopark') ? 1 + M.PARK_DEMAND : 1)); const v = frac * (p * M.TICKET_BASE * (M.has(c, 'loca') ? M.LOCA_K : 1) + (M.has(c, 'bufe') ? M.BUFE_SPEND : 0)); if (v > bv) { bv = v; best = p; } }
  c.ticket = best;
}
function planPolicy() { c.planInd = c.roster.filter((p) => !p.inj && (p.tg || 0) < M.trainCap(p) - 0.3).sort((a, b) => a.age - b.age || b.gg - a.gg).slice(0, 3).map((p) => p.id); }
// ekipler: kurallar izin verdikce (ayda bir seviye, bina kosulu, ucretten sonra 2 aylik gider) en dusuk seviyeli ekipten baslar
const staffLog = [];
function staffPolicy() { if (!STAFFP) return; let g = 0;
  while (g++ < 10) { const k = [...M.STAFF].sort((a, b) => (c.staff[a] || 0) - (c.staff[b] || 0)).find((x) => M.staffNext(c, x).ok); if (!k) break; if (M.staffUp(c, k) !== 'ok') break; drain(); staffLog.push(`${c.league.season}.${c.cal.w} ${k}→${c.staff[k]}`); } }
function windowPolicy() {
  if (!c.tw.open) return;
  for (const y of [...c.youth]) if (c.roster.length < 22) T.promoteYouth(c, y.id);
  const buy = (rows) => { for (const m of rows) { let r = T.buyNow(c, m.p.id, undefined, 2); if (r === 'ok') { drain(); return true; } if (r === 'full' || r === 'closed') return false; } return false; };
  let g = 0; while (c.roster.length < 18 && g++ < 12) { const rows = T.market(c).filter((m) => m.ask !== undefined && m.ask <= Math.max(300, c.fm * 0.15) && m.ask <= c.fm).sort((a, b) => b.p.gg - a.p.gg); if (!buy(rows)) break; }
  // takviye: ilk 11 ortalamasindan en az 3 GG iyi, fiyati kasanin %20'sini gecmeyen, maasi tasinabilir bir oyuncu
  if (c.roster.length < M.ROSTER_MAX - 1 && c.fm > 0) { M.fixLineup(c); const xi = (c.team.lineup || []).map((id) => c.roster.find((p) => p.id === id)).filter(Boolean); const avg = mean(xi.map((p) => p.gg));
    const rows = T.market(c).filter((m) => m.ask !== undefined && m.ask <= c.fm * 0.2 && m.p.gg >= avg + 3 && m.p.age <= 29 && c.fm - m.ask > (M.monthlyCosts(c) + M.monthly(m.p.wage || 0)) * 3).sort((a, b) => b.p.gg - a.p.gg); buy(rows); }
  // fazlalik: 23'ten fazlaysa en zayif yedekleri sat
  g = 0; while (c.roster.length > 23 && g++ < 6) { M.fixLineup(c); const xi = new Set(c.team.lineup || []); const p = c.roster.filter((q) => !xi.has(q.id) && !q.loan).sort((a, b) => a.gg - b.gg)[0]; if (!p || T.quickSell(c, p.id) !== 'ok') break; drain(); }
  g = 0; while (c.tw.open && g++ < 12) { planPolicy(); staffPolicy(); buildPolicy(); const r = T.nextWeek(c); drain(); weekLog(); if (r === 'closed') break; }
}
const log = [];
function buildPolicy() {
  if (POLICY === 'none' || M.building(c) || M.inDebt(c)) return;
  const reserve = M.monthlyCosts(c) * 2; const opts = [];
  for (const f of M.FAC_KEYS) { const u = M.upgradeInfo(c, f); if (u) opts.push({ id: `${f}→${u.to}`, cost: u.cost, go: () => M.startUpgrade(c, f) }); }
  if (POLICY === 'all') {
    for (const n of TR.NODES) if (M.nodeInfo(c, n.id).st === 'can') opts.push({ id: n.id, cost: n.cost, go: () => M.startNode(c, n.id) });
    if (SCHOOL !== 'none') { const s = M.schoolInfo(c, SCHOOL); if (s && !s.lock) opts.push({ id: `ekol ${SCHOOL} ${s.to}`, cost: s.cost, go: () => M.startSchool(c, SCHOOL) }); }
  }
  const o = opts.filter((x) => c.fm - x.cost >= reserve).sort((a, b) => a.cost - b.cost)[0];
  if (o && o.go() === 'ok') { drain(); log.push({ s: c.league.season, w: c.cal.w, f: o.id, cost: o.cost }); }
}
const seasons = []; let S = null;
function weekLog() { if (c.debt > 0) S.debtWeeks++; if (c.fm < S.minFm) S.minFm = c.fm; }
function playWeek() {
  planPolicy(); staffPolicy(); buildPolicy();
  M.fixLineup(c); const nf = C.nextFixture(c.league); if (!nf) { C.skipWeek(c); drain(); weekLog(); return; }
  const rep = M.weekStart(c); S.fatMatch.push(rep.after.fat); S.trainInj += rep.inj.length; M.fixLineup(c);
  if (nf.home) ticketPolicy(nf.oppIdx);
  const me = CL.userTeamIn(club, c.roster, c.team, c.metrics, 7, (p) => M.unavailable(p, false)), opp = B.botLeagueTeamIn(c, nf.oppIdx);
  const teams = nf.home ? [me, opp] : [opp, me]; (nf.home ? me : opp).home = true; Object.assign(me, M.matchInputs(c, nf.home));
  E.P.clockRate = 90 / MIN; E.P.dt = 0.1; E.P.playSpeed = 1; const st = E.simulate(teams[0], teams[1], C.weekSeed(c.league), { knockout: false, weather: C.weekWeather(c) }); E.P.clockRate = 6;
  const side = nf.home ? 0 : 1;
  C.applyMyResult(c, nf.oppIdx, nf.home, [st.stats[0].goals, st.stats[1].goals]);
  if (nf.home && c.gates[0]) { const g = c.gates[0]; S.gate += g.fm; S.att.push(g.att); S.cap = g.cap; S.price.push(g.price); }
  for (const p of st.players) if (p.side === side && p.injured) { const q = c.roster.find((x) => x.num === p.num); if (q && !q.inj) { M.injure(c, q); S.matchInj++; } }
  drain(); weekLog(); if (c.tw.open) windowPolicy();
}
for (let s = 0; s < SEASONS; s++) {
  for (const k in acc) delete acc[k]; S = { gate: 0, att: [], price: [], cap: 0, fatMatch: [], trainInj: 0, matchInj: 0, debtWeeks: 0, minFm: c.fm }; const fm0 = c.fm;
  windowPolicy();
  while (!C.seasonDone(c.league)) playWeek();
  for (const p of K.expiring(c)) if (K.adviseRenew(c, p) || c.roster.length <= 17) K.renew(c, p.id, K.defaultYears(p), 2);
  const me = c.league.table[0]; const xi = (c.team.lineup || []).map((id) => c.roster.find((p) => p.id === id)).filter(Boolean);
  const nodes = (t) => TR.TREE_NODES[t].filter((id) => M.has(c, id)).length;
  const snap = { met: { U: +c.metrics.U.toFixed(1), T: +c.metrics.T.toFixed(1), F: +c.metrics.F.toFixed(1), M: +c.metrics.M.toFixed(0) }, fat: Math.round(mean(S.fatMatch)), tm: Math.round(c.tm), gg: +mean(xi.map((p) => p.gg)).toFixed(1), month: M.monthlyCosts(c), ts: M.ts(c),
    fac: Object.fromEntries(M.FAC_KEYS.map((f) => [f, c.facilities[f].level])), nodes: { stadium: nodes('stadium'), academy: nodes('academy'), training: nodes('training'), club: nodes('club') }, school: c.school ? `${c.school.id}${c.school.tier}` : '-', staff: M.STAFF.map((k) => c.staff[k] || 0).join(''), botGG: +mean(c.league.teams.filter((t) => !t.me).map((t) => t.gg)).toFixed(1), weeks: c.cal.w };
  const season = c.league.season; const r = C.closeSeason(c); drain();
  const inc = Object.entries(acc).filter(([, v]) => v > 0).reduce((a, [, v]) => a + v, 0), exp = Object.entries(acc).filter(([, v]) => v < 0).reduce((a, [, v]) => a + v, 0);
  seasons.push({ season, rank: r.rank, w: me.w, d: me.d, l: me.l, fm0, fm: c.fm, inc, exp, gate: S.gate, bonus: (acc.match || 0) - S.gate, att: Math.round(mean(S.att)), cap: S.cap, price: +mean(S.price).toFixed(2), trainInj: S.trainInj, matchInj: S.matchInj, debtWeeks: S.debtWeeks, minFm: S.minFm, acc: { ...acc }, ...snap });
}
// ---- cikti ----
const f = (v) => String(Math.round(v)).padStart(7);
console.log(`politika ${POLICY} · program ${PLAN} · ekol ${SCHOOL} · ${SIZE} takım · zorluk ${DIFF} · ${MIN} dk · tohum ${SEED} · tutarlar FM (1 FM = 1.000 €)`);
console.log('sez sıra  G-B-M   kasa     gelir   gider |   bilet    prim  sponsor   ödül   büfe  mağaza   müze |  aylık seyirci/kapasite fiyat TM  GG(bot) | S A T düğüm ekol ekip  TS | U    T    F    M  yorg sak borç');
for (const s of seasons) { const a = s.acc; const F = s.fac;
  console.log(`${String(s.season).padStart(3)} ${String(s.rank).padStart(4)}  ${s.w}-${s.d}-${s.l}`.padEnd(17) + `${f(s.fm)} ${f(s.inc)} ${f(s.exp)} | ${f(s.gate)} ${f(s.bonus)} ${f(a.sponsor || 0)} ${f(a.odul || 0)} ${f(a.bufe || 0)} ${f(a.magaza || 0)} ${f(a.muze || 0)} | ${f(s.month)} ${String(s.att).padStart(6)}/${String(s.cap).padEnd(6)} ${s.price.toFixed(2)} ${String(s.tm).padStart(3)} ${s.gg.toFixed(1)}(${s.botGG.toFixed(1)}) | ${F.stadium} ${F.academy} ${F.training} ${F.club} ${s.nodes.stadium}/${s.nodes.academy}/${s.nodes.training}/${s.nodes.club} ${s.school.padEnd(4)} ${s.staff} ${String(s.ts).padStart(3)} | ${s.met.U.toFixed(1)} ${s.met.T.toFixed(1)} ${s.met.F.toFixed(1)} ${String(s.met.M).padStart(3)} ${String(s.fat).padStart(4)} ${String(s.trainInj + s.matchInj).padStart(3)} ${String(s.debtWeeks).padStart(3)}`);
}
console.log('inşaatlar: ' + log.map((b) => `${b.s}.${b.w} ${b.f} (${b.cost})`).join(' · '));
console.log('ekipler: ' + staffLog.join(' · '));
const tot = {}; for (const s of seasons) for (const k in s.acc) tot[k] = (tot[k] || 0) + s.acc[k];
console.log('toplam: ' + Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}`).join(' · '));
if (JSON_OUT) (await import('node:fs')).writeFileSync(JSON_OUT, JSON.stringify({ args: { SEASONS, POLICY, PLAN, SCHOOL, SIZE, DIFF, MIN, SEED }, seasons, log, staffLog, tot }));
