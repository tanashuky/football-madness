// Kariyer: botlara karsi lig; cihazda oynanir, ilerleme aninda yazilir. Ekonomi dokumandaki Online formullerinin carpanlı halidir
// (gelir x1,25, maliyet x0,8). Zaman tek takvimdir (20 Aralik 2026): hafta "Maca git" ile ilerler, ay 4 haftadir; sezon 4 hafta hazirlik +
// lig haftalari + 2 hafta devre arasidir (12 / 16 / 20 hafta). Hafta isleme manage.ts'de (weekStart / weekEnd). Odul defteri rewards.ts'de.
import { P, NAMES_A, NAMES_B, simulate, type Weather } from '../engine.js';
import type { Career, Club, League, LeagueTeam, RosterPlayer, TableRow, TeamSetup } from './types.js';
import { ensureLineup, newRoster, newTeamSetup } from './club.js';
import { TEMPLATES, botTeamIn } from './templates.js';
import { STADIUM_CAP, seasonWeeks, syncMetrics, ensureWages, fixLineup, gate, has, newPlan, payday, paySponsor, seasonPrize, seasonTurn, weekEnd, weekStart } from './manage.js';
import { openWindow } from './transfer.js';
import { seasonEndContracts } from './contracts.js';
import { botLeagueTeamIn, botsSeasonTurn, botsWeekly } from './bots.js';
import { gameNow } from './clock.js';
import { newCup } from './cup.js';
export { STADIUM_CAP };

export const CAREER_K = { income: 1.25, cost: 0.8, time: 0.6 };
// gelir: mac primi (galibiyet 500 / beraberlik 200 / maglubiyet 100 FM) ve ic sahada bilet (seyirci x 0,1 FM; seyirci = kapasite x doluluk)
export const WEEKLY_WAGE = 0; // Surum 1 kapanisinda: maas ve tesis giderleri (dokumandaki tablo)

export function roundRobin(n: number): [number, number][][] {
  const ids = [...Array(n).keys()]; if (n % 2) ids.push(-1); const m = ids.length, rounds: [number, number][][] = [];
  for (let r = 0; r < m - 1; r++) { const pairs: [number, number][] = []; for (let i = 0; i < m / 2; i++) { const a = ids[i], b = ids[m - 1 - i]; if (a >= 0 && b >= 0) pairs.push(r % 2 ? [a, b] : [b, a]); } rounds.push(pairs); ids.splice(1, 0, ids.pop()!); }
  return rounds.concat(rounds.map((rd) => rd.map(([a, b]) => [b, a] as [number, number])));
}
const emptyTable = (n: number): TableRow[] => Array.from({ length: n }, () => ({ p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
export function newLeague(club: Club, tt: TeamSetup, size: number, diff: number, season = 1): League {
  const notMine = (t: { short: string; name: string }) => t.short !== club.short && t.name !== club.name;
  const pool = TEMPLATES.filter(notMine).slice(0, size - 1).map((t) => ({ name: t.name, short: t.short, color: t.color, color2: t.color2, formation: t.formation, doctrine: t.doctrine, gg: 56 + diff * 2 + ((t.short.charCodeAt(0) % 5) - 2) }));
  const teams: LeagueTeam[] = [{ name: club.name, short: club.short, color: club.color, color2: club.color2, formation: tt.formation, doctrine: tt.doctrine, gg: club.gg || 62, me: true }, ...pool];
  return { size, teams, fixtures: roundRobin(size), week: 0, season, results: [], table: emptyTable(size) };
}
export function newCareer(club: Club, o: { size: number; diff: number; minutes: number }, seed?: { roster: RosterPlayer[]; team: TeamSetup } | null): Career {
  const roster = seed?.roster && seed.roster.length >= 11 ? seed.roster : newRoster(club);
  const team = seed?.team ? { ...newTeamSetup(), ...seed.team } : newTeamSetup();
  const c: Career = {
    startedAt: gameNow(), diff: o.diff, minutes: o.minutes, roster, team, league: newLeague(club, team, o.size, o.diff),
    fm: Math.round(2000 * CAREER_K.income), ledger: [], facilities: { stadium: { level: 1 }, academy: { level: 0 }, training: { level: 0 }, club: { level: 0 } }, tm: 52,
    stats: { played: 0, won: 0, drawn: 0, lost: 0, seasons: 1 }, trophies: [], history: [],
    metrics: { U: 55, T: 55, F: 55, M: 70 }, shares: { U: 0, T: 0, F: 0 }, grace: 0, scout: { job: null, found: null }, pool: [], nextId: 1, lastTick: gameNow(),
    staff: { tactic: 0, physical: 0, psych: 0, physio: 0, fans: 0, manager: 0 }, scoutFree: 0, news: [], cup: null,
    tw: { open: false, kind: 'pre', week: 1, weeks: 4, closing: false, offers: [], listings: [], midDone: false }, youth: [], ticket: 1, gates: [],
    v: 3, cal: { w: 0, abs: 0 }, weekDone: false, plan: newPlan(), planInd: [], planKeep: true, report: null, build: null, nodes: {}, school: null, staffAt: {}, acc: { pw: 0, st: 0, co: 0, ua: 0, ut: 0, uc: 0 }, debt: 0, owed: false,
  };
  ensureLineup(c.roster, c.team); ensureWages(c);
  { const sw = seasonWeeks(c); c.roster.forEach((p, i) => { if (p.ten === undefined) p.ten = Math.round((((i * 7) % 11) * 2 * sw) / 10); }); syncMetrics(c); } // baslangic kadrosu 0-2 sezon arasina yayilir (kadro uyumu ~58)
  // ilk 11 ve maaslar ilk haftadan itibaren hazir (hafta isleme, ay sonu odemesi)
  openWindow(c, 'pre'); paySponsor(c); // kariyer sezon basi transfer donemiyle baslar
  return c;
}
// Siralama: puan, sonra esit puanlilarin kendi aralarindaki maclar (puan, averaj), sonra genel averaj ve atilan gol.
// Ikili maclar averajdan once gelir (karar 18 Aralik): kullanicinin maclari kendi sectigi surede, diger maclar 10 dakikalik olcekte
// oynandigi icin gol sayilari ayni olcekte degildir.
export function order(l: League): number[] {
  const ix = l.teams.map((_, i) => i);
  const gd = (i: number) => l.table[i].gf - l.table[i].ga;
  const groups = new Map<number, number[]>(); for (const i of ix) { const k = l.table[i].pts; groups.set(k, [...(groups.get(k) || []), i]); }
  const mini = new Map<number, { pts: number; gd: number }>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    for (const i of g) mini.set(i, { pts: 0, gd: 0 });
    for (const r of l.results) { if (!g.includes(r.a) || !g.includes(r.b)) continue; const A = mini.get(r.a)!, B = mini.get(r.b)!; A.gd += r.ga_ - r.gb_; B.gd += r.gb_ - r.ga_; if (r.ga_ > r.gb_) A.pts += 3; else if (r.ga_ < r.gb_) B.pts += 3; else { A.pts++; B.pts++; } }
  }
  const m = (i: number) => mini.get(i) || { pts: 0, gd: 0 };
  return ix.sort((a, b) => l.table[b].pts - l.table[a].pts || m(b).pts - m(a).pts || m(b).gd - m(a).gd || gd(b) - gd(a) || l.table[b].gf - l.table[a].gf);
}
export function rank(l: League): number { return order(l).indexOf(0) + 1; }
export function form(l: League, i: number): ('W' | 'D' | 'L')[] { return l.results.filter((m) => m.a === i || m.b === i).slice(-5).map((m) => { const gf = m.a === i ? m.ga_ : m.gb_, ga = m.a === i ? m.gb_ : m.ga_; return gf > ga ? 'W' : gf < ga ? 'L' : 'D'; }); }
export const seasonDone = (l: League) => l.week >= l.fixtures.length;
export function nextFixture(l: League): { oppIdx: number; home: boolean } | null { if (seasonDone(l)) return null; const f = l.fixtures[l.week].find(([a, b]) => a === 0 || b === 0); if (!f) return null; return f[0] === 0 ? { oppIdx: f[1], home: true } : { oppIdx: f[0], home: false }; }
export const weekSeed = (l: League, x = 0) => (l.season * 1000 + l.week * 10 + x) | 0;
function record(l: League, a: number, b: number, ga_: number, gb_: number) { l.results.push({ week: l.week, a, b, ga_, gb_ }); const A = l.table[a], B = l.table[b]; A.p++; B.p++; A.gf += ga_; A.ga += gb_; B.gf += gb_; B.ga += ga_; if (ga_ > gb_) { A.w++; B.l++; A.pts += 3; } else if (ga_ < gb_) { B.w++; A.l++; B.pts += 3; } else { A.d++; B.d++; A.pts++; B.pts++; } }
export const BOT_MINUTES = 10;
// Haftanin havasi (karar 19 Aralik 2026): kariyerde hava rastlantisaldir. Kariyerin baslangic anindan, sezondan ve haftadan turetilir (ayni hafta
// hep ayni havayi verir); o haftanin butun maclari (kullanicinin maci ve botlarin kendi maclari) ayni havada oynanir. Kupa turu ayri cekilir.
// Oranlar oneridir (yuzde): acik 50, yagmurlu 20, ruzgarli 12, sicak 10, karli 8.
export const WEATHER_ODDS: [Weather, number][] = [['clear', 50], ['rain', 20], ['wind', 12], ['heat', 10], ['snow', 8]];
export function weekWeather(c: Career, cup = false): Weather {
  const l = c.league; let h = (Math.floor((c.startedAt || 0) / 1000) | 0) ^ Math.imul(l.season, 0x9e3779b1) ^ Math.imul(l.week + 1 + (cup ? 1000 + (c.cup ? c.cup.round : 0) : 0), 0x7f4a7c15);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  let r = (h >>> 0) % 100; for (const [w, p] of WEATHER_ODDS) { if (r < p) return w; r -= p; } return 'clear';
}
// haftanin diger maclari aninda simule edilir (deterministik tohum)
function simOthers(c: Career, skipMine: boolean) {
  const l = c.league;
  for (const [x, y] of l.fixtures[l.week]) {
    if (skipMine && (x === 0 || y === 0)) continue;
    const A = botLeagueTeamIn(c, x), B = botLeagueTeamIn(c, y);
    // botlarin kendi aralarindaki maclar hep 10 dakikalik olcekte (karar 18 Aralik): kullanici kisa mac secse de lig skorlari futbol skoru gibi kalir;
    // kullanicinin kendi maci simule edilirse (hafta atlama) kariyerin suresiyle
    P.clockRate = 90 / (x === 0 || y === 0 ? c.minutes : BOT_MINUTES); P.dt = 0.1; const st = simulate(A, B, weekSeed(l, x), { weather: weekWeather(c) }); P.clockRate = 6;
    record(l, x, y, st.stats[0].goals, st.stats[1].goals);
  }
}
export function addLedger(c: Career, text: string, fm: number) { c.fm = Math.round(c.fm + fm); c.ledger.unshift({ t: gameNow(), text, fm: Math.round(fm) }); if (c.ledger.length > 40) c.ledger.length = 40; }
// kendi macimin sonucu: tablo, istatistik, gelir, taraftar morali; donus: { fm, rank }
export function applyMyResult(c: Career, oppIdx: number, home: boolean, goals: [number, number]): { fm: number; rank: number; result: 'win' | 'draw' | 'loss' } {
  const l = c.league;
  if (!c.weekDone) weekStart(c); // hafta raporu gorulmeden maca gelindiyse (hukmen sonuc gibi) haftanin gunleri yine islenir
  const a = home ? 0 : oppIdx, b = home ? oppIdx : 0;
  record(l, a, b, goals[0], goals[1]);
  simOthers(c, true);
  const gf = home ? goals[0] : goals[1], ga = home ? goals[1] : goals[0];
  const result = gf > ga ? 'win' : gf < ga ? 'loss' : 'draw';
  c.stats.played++; if (result === 'win') c.stats.won++; else if (result === 'draw') c.stats.drawn++; else c.stats.lost++;
  let fm = (result === 'win' ? 500 : result === 'draw' ? 200 : 100) * CAREER_K.income;
  let cafeFm = 0;
  if (home) { const g = gate(c, oppIdx, rank(l)); fm += g.fm; cafeFm = g.cafe; }
  fm = Math.round(fm);
  addLedger(c, `${l.season}.${l.week + 1} ${home ? 'H' : 'A'} ${gf}-${ga}`, fm);
  if (cafeFm) addLedger(c, 'cafe', cafeFm); // bufe geliri ayri satir (Ticari dal)
  // taraftar morali: ic saha G +3 / B -1 / M -4, deplasman +2 / 0 / -2 (Koreografi: ic saha galibiyeti +1 fazla; Kapali tribun: ic saha maglubiyeti 1 az); moral: G +2 / M -2
  c.tm = Math.max(0, Math.min(100, c.tm + (home ? (result === 'win' ? 3 + (has(c, 'koreo') ? 1 : 0) : result === 'draw' ? -1 : has(c, 'kapali') ? -3 : -4) : result === 'win' ? 2 : result === 'draw' ? 0 : -2)));
  c.metrics.M = Math.max(30, Math.min(95, c.metrics.M + (result === 'win' ? 2 : result === 'loss' ? -2 : 0)));
  weekEnd(c, c.team.lineup || [], true);
  botsWeekly(c);
  l.week++;
  if (!c.tw.midDone && l.week === Math.floor(l.fixtures.length / 2)) openWindow(c, 'mid'); // devre arasi transfer donemi
  return { fm, rank: rank(l), result };
}
export function skipWeek(c: Career) { if (!c.weekDone) weekStart(c); simOthers(c, false); weekEnd(c, [], false); botsWeekly(c); c.league.week++; if (!c.tw.midDone && c.league.week === Math.floor(c.league.fixtures.length / 2)) openWindow(c, 'mid'); }
// sezon sonu: kupa ve tarihce; ayni lig yeni sezon (fikstur ayni siraya, tablo sifir)
export function closeSeason(c: Career): { youths: RosterPlayer[]; prize: number; scouts: number; rank: number; left: string[] } {
  const l = c.league; const r = rank(l); const me = l.table[0]; const finalOrder = order(l);
  const pz = seasonPrize(c, r, l.teams.length);
  c.history.push({ season: l.season, rank: r, w: me.w, d: me.d, l: me.l });
  if (r === 1) c.trophies.push({ season: l.season, kind: 'league', name: 'Kariyer Ligi' });
  const left = seasonEndContracts(c); // biten sozlesmeler, donen kiraliklar (sezon numarasi degismeden once)
  // takvim: sezon 4'un kati hafta surer; eski kayitta eksik kalan ay varsa birikeni odenir ve ay sinirina hizalanir
  if (c.cal.w % 4 !== 0) { payday(c); c.cal.abs = Math.ceil(c.cal.abs / 4) * 4; }
  c.cal.w = 0; c.weekDone = false;
  l.season++; l.week = 0; l.results = []; l.table = emptyTable(l.teams.length); c.stats.seasons = l.season;
  const youths = seasonTurn(c); fixLineup(c); botsSeasonTurn(c, finalOrder);
  c.tw.midDone = false; openWindow(c, 'pre');
  paySponsor(c); c.cup = newCup(c, r); // kupa 2. sezondan itibaren, onceki sezon sirasina gore
  return { youths, prize: pz.fm, scouts: pz.scouts, rank: r, left };
}
