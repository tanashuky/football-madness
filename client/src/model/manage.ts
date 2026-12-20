// Kariyer yonetimi: tesis agaclari, ekipler, haftalik antrenman programi, scout, altyapi, yaslanma, bilet.
// Tek takvim (karar 20 Aralik 2026): kariyerde hicbir sey gercek saate bagli degildir; takvimi kullanici ilerletir. "Maca git" bir haftadir:
// weekStart pazartesi-cumartesi programini ve 7 gunluk isleri (insaat, scout) isler, mac oynanir, weekEnd haftayi kapatir (pazar toparlanmasi,
// sakatlik sayaci, aylik giderin dortte biri, ay sonuysa odeme, borc kurali). Ay 4 haftadir; sezon 4 hafta hazirlik + lig + 2 hafta devre arasidir.
// Tutarlar Metrik sekmesindeki Online tablosu x Kariyer carpanidir (maliyet x0,8); dugum ve ekol fiyatlari dogrudan Kariyer tutaridir (tree.ts).
import { fmtLeft, gameNow } from './clock.js';
import type { Pos } from '../engine.js';
import type { Build, Career, RosterPlayer, Rewards, Slot, SlotKind, StaffKey, WeekReport, WeekRow } from './types.js';
import { CAREER_K, addLedger } from './career.js';
import { ensureContracts } from './contracts.js';
import { NODE, SCHOOL_TIER, STAFF_FAC, STAFF_STADIUM, TREE_NODES, TRIBUNE, TRUNK_WEEKS, type SchoolId, type Tree } from './tree.js';

export const HOUR = 3600e3, DAY = 24 * HOUR, WEEK = 7 * DAY;
const cost = (fm: number) => Math.round(fm * CAREER_K.cost);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const rint = (a: number, b: number) => Math.floor(rnd(a, b + 1));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pick = <T>(xs: T[]): T => xs[rint(0, xs.length - 1)];

// ---------- tesisler: govde (seviye) + dugumler; tek insaat sirasi; sureler takvim haftasi ----------
export const STADIUM_CAP = [0, 5000, 10000, 15000, 20000, 25000, 32000, 40000, 46000, 53000, 60000];
export const STADIUM_COST = [0, 0, 4000, 6800, 11600, 19700, 33400, 56800, 96600, 164100, 279000]; // hedef seviyeye gore (Online olcegi)
// altyapi ve antrenman tesisi govde fiyatlari 20 Aralik'ta dusuruldu (Kariyer: 3.200 / 6.400 / 9.600 / 12.800 / 19.200 ve 3.200 / 4.800 / 8.000). Bakim AYLIKTIR.
export const ACADEMY = [null, { cost: 4000, upkeep: 150, youth: 1, gg: [35, 45] }, { cost: 8000, upkeep: 300, youth: 2, gg: [35, 47] }, { cost: 12000, upkeep: 450, youth: 2, gg: [37, 49] }, { cost: 16000, upkeep: 600, youth: 3, gg: [38, 50] }, { cost: 24000, upkeep: 800, youth: 3, gg: [40, 52] }] as const;
export const TRAINING = [null, { cost: 4000, upkeep: 100 }, { cost: 6000, upkeep: 200 }, { cost: 10000, upkeep: 300 }, { cost: 16000, upkeep: 400 }, { cost: 24000, upkeep: 500 }] as const; // 4. ve 5. seviye 20 Aralik'ta eklendi (Kariyer 12.800 / 19.200; bakim 320 / 400)
// Kulup binasi (dorduncu ana tesis, 20 Aralik): Kariyer 2.400 / 4.000 / 6.400 / 9.600 / 14.400; aylik bakim 60 / 120 / 180 / 240 / 320
export const CLUB = [null, { cost: 3000, upkeep: 75 }, { cost: 5000, upkeep: 150 }, { cost: 8000, upkeep: 225 }, { cost: 12000, upkeep: 300 }, { cost: 18000, upkeep: 400 }] as const;
export const TRAIN_GAIN = 0.1, TRAIN_FAT = 0.05; // antrenman tesisi: seviye basina antrenman verimi +%10, antrenman yorgunlugu -%5
export type FacKey = Tree;
export const FAC_KEYS: FacKey[] = ['stadium', 'academy', 'training', 'club'];
export const FAC_MAX: Record<FacKey, number> = { stadium: 10, academy: 5, training: 5, club: 5 };
export const has = (c: Career, id: string) => !!(c.nodes && c.nodes[id]);
export const tribune = (c: Career) => TRIBUNE.filter((id) => has(c, id)).length; // Tribun dalinda yapilmis dugum sayisi (0-5)
export const inDebt = (c: Career) => c.fm < 0; // borcluyken yeni harcama yok (satis ve ekip kovma serbest)
export function upgradeInfo(c: Career, f: FacKey): { cost: number; weeks: number; to: number } | null {
  const to = c.facilities[f].level + 1; if (to > FAC_MAX[f]) return null;
  const price = f === 'stadium' ? STADIUM_COST[to] : f === 'academy' ? ACADEMY[to]!.cost : f === 'club' ? CLUB[to]!.cost : TRAINING[to]!.cost;
  return { to, cost: cost(price), weeks: TRUNK_WEEKS[f][to] };
}
// tek insaat kurali: govde yukseltmesi, dugum ve ekol ayni sirayi paylasir
export const building = (c: Career): Build | null => c.build || null;
export type BuildRes = 'ok' | 'busy' | 'fm' | 'max' | 'lock' | 'debt' | 'done';
function begin(c: Career, b: { kind: Build['kind']; id: string; to: number }, price: number, weeks: number, text: string): BuildRes {
  if (c.build) return 'busy'; if (inDebt(c)) return 'debt'; if (c.fm < price) return 'fm';
  addLedger(c, text, -price); c.build = { ...b, left: weeks * 7, total: weeks * 7 }; return 'ok';
}
export function startUpgrade(c: Career, f: FacKey): BuildRes { const u = upgradeInfo(c, f); if (!u) return 'max'; return begin(c, { kind: 'fac', id: f, to: u.to }, u.cost, u.weeks, `build:${f}:${u.to}`); }
// dugum durumu: yapildi / insaatta / yapilabilir / kilitli (govde seviyesi ya da daldaki onceki dugum eksik)
export function nodeInfo(c: Career, id: string): { st: 'done' | 'busy' | 'can' | 'lock'; needLevel: boolean; needPrev: boolean } {
  const n = NODE[id]; if (has(c, id)) return { st: 'done', needLevel: false, needPrev: false };
  if (c.build && c.build.kind === 'node' && c.build.id === id) return { st: 'busy', needLevel: false, needPrev: false };
  const needLevel = c.facilities[n.tree].level < n.need, needPrev = !!n.prev && !has(c, n.prev);
  return { st: needLevel || needPrev ? 'lock' : 'can', needLevel, needPrev };
}
export function startNode(c: Career, id: string): BuildRes { const n = NODE[id]; if (!n) return 'lock'; const i = nodeInfo(c, id); if (i.st === 'done') return 'done'; if (i.st === 'busy') return 'busy'; if (i.st === 'lock') return 'lock'; return begin(c, { kind: 'node', id, to: 1 }, n.cost, n.weeks, `node:${id}`); }
// ekol: secili ekolun siradaki kademesi; baska ekol secilirse 1. kademeden baslanir (yeni ekol bitince eskisi silinir, iade yok)
export function schoolInfo(c: Career, id: SchoolId): { to: number; cost: number; weeks: number; need: number; lock: boolean; sw: boolean } | null {
  const cur = c.school; const sw = !!cur && cur.id !== id; const to = cur && cur.id === id ? cur.tier + 1 : 1; const td = SCHOOL_TIER[to]; if (!td) return null;
  return { to, cost: td.cost, weeks: td.weeks, need: td.need, lock: c.facilities.academy.level < td.need, sw };
}
export function startSchool(c: Career, id: SchoolId): BuildRes { const s = schoolInfo(c, id); if (!s) return 'max'; if (s.lock) return 'lock'; return begin(c, { kind: 'school', id, to: s.to }, s.cost, s.weeks, `school:${id}:${s.to}`); }
function finishBuild(c: Career): string {
  const b = c.build!; c.build = null;
  if (b.kind === 'fac') c.facilities[b.id as FacKey].level = b.to; else if (b.kind === 'node') c.nodes[b.id] = 1; else c.school = { id: b.id, tier: b.to };
  syncMetrics(c); return `${b.kind}:${b.id}`;
}
export const weeksLeft = (b: Build) => Math.max(1, Math.ceil(b.left / 7));
// aylik bakim
export const academyUpkeep = (c: Career) => (c.facilities.academy.level > 0 ? cost(ACADEMY[c.facilities.academy.level]!.upkeep) : 0);
export const trainingUpkeep = (c: Career) => (c.facilities.training.level > 0 ? cost(TRAINING[c.facilities.training.level]!.upkeep) : 0);
export const clubUpkeep = (c: Career) => (c.facilities.club.level > 0 ? cost(CLUB[c.facilities.club.level]!.upkeep) : 0);
export const facUpkeep = (c: Career) => academyUpkeep(c) + trainingUpkeep(c) + clubUpkeep(c);
export const upkeepAt = (f: FacKey, lv: number) => (f === 'academy' ? cost(ACADEMY[lv]?.upkeep || 0) : f === 'training' ? cost(TRAINING[lv]?.upkeep || 0) : f === 'club' ? cost(CLUB[lv]?.upkeep || 0) : 0); // onay penceresi icin: o seviyenin aylik bakimi
// antrenman tesisi carpanlari
export const trainGainK = (c: Career) => 1 + 0.05 * c.facilities.training.level; // bireysel antrenman (GG) kazanci: seviye basina +%5
export const trainFatK = (c: Career) => 1 - TRAIN_FAT * c.facilities.training.level;
// taraftar morali: notr = 50 + 2 x stadyum seviyesi (+3 Kale arkasi, +3 Dev ekran); her hafta farkin %10'u kadar yaklasir
export const tmNeutral = (c: Career) => 50 + 2 * c.facilities.stadium.level + (has(c, 'kalearkasi') ? 3 : 0) + (has(c, 'ekran') ? 3 : 0) + (has(c, 'medya') ? 2 : 0);
// doluluk = min(1; 0,35 + 0,65 x TM/100)
export const occupancy = (c: Career) => Math.min(1, 0.35 + (0.65 * c.tm) / 100);
// ic saha etkisi: IS = 0,01 + 0,04 x doluluk x (0,5 + 0,1 x T), T = Tribun dugumleri (0-5). Motorun formulundeki "stadium" alanina 2 x T verilir.
export const homeFx = (c: Career) => 0.01 + 0.04 * occupancy(c) * (0.5 + 0.1 * tribune(c));
// motora giden ev sahibi girdileri (kullanicinin takimi): taraftar morali, Tribun dali, zemin dugumleri; Veri merkezi mac ici uyum suresini kisaltir
export function matchInputs(c: Career, home: boolean): { TM?: number; stadium?: number; pitch?: { rain?: number; snow?: number; inj?: number }; adaptMin?: number } {
  const o: { TM?: number; stadium?: number; pitch?: { rain?: number; snow?: number; inj?: number }; adaptMin?: number } = {};
  if (has(c, 'veri')) o.adaptMin = 3;
  if (home) { o.TM = c.tm; o.stadium = 2 * tribune(c); const p: { rain?: number; snow?: number; inj?: number } = {}; if (has(c, 'drenaj')) p.rain = 0.5; if (has(c, 'isitma')) p.snow = 0.5; if (has(c, 'hibrit')) p.inj = 0.85; if (p.rain !== undefined || p.snow !== undefined || p.inj !== undefined) o.pitch = p; }
  return o;
}
// Ticari dal
export const BUFE_SPEND = 0.01; // Bufeler: seyirci basina mac gunu 10 euro
export const PARK_DEMAND = 0.08; // Otopark: seyirci talebi +%8
export const LOCA_K = 1.1; // Localar: bilet geliri +%10
export const SHOP_MONTH = 6; // Taraftar magazasi: aylik gelir = taraftar morali x 6 (FM)
export const shopIncomeM = (c: Career) => Math.round(c.tm * SHOP_MONTH);
export const museumIncome = (c: Career) => 400 + 100 * c.trophies.length; // Muze ve stat turu: aylik 400 + kupa basina 100
// botlar icin basit karsiliklar (botlarda agac yok: bufe / otopark / magaza 0 ya da 1; fiyat ve on kosul kullanicinin dugumleriyle ayni)
export type AddonKey = 'parking' | 'cafe' | 'shop';
export const ADDONS: AddonKey[] = ['cafe', 'parking', 'shop'];
export const ADDON_PRICE: Record<AddonKey, number> = { cafe: NODE.bufe.cost, parking: NODE.otopark.cost, shop: NODE.magaza.cost };
export const ADDON_NEED: Record<AddonKey, number> = { cafe: NODE.bufe.need, parking: NODE.otopark.need, shop: NODE.magaza.need };
export const parkK = (lv: number) => 1 + PARK_DEMAND * Math.min(1, lv);
export const cafeIncome = (lv: number, att: number) => Math.round(att * BUFE_SPEND * Math.min(1, lv));
export const shopIncome = (lv: number, tm: number) => Math.round((Math.min(1, lv) * tm * SHOP_MONTH) / 4); // botlarda haftalik pay

// ---------- ekipler: kur / yukselt / kov (karar 19-20 Aralik 2026). Seviye dusurulmez; kovulan ekip 1. seviyeden yeniden kurulur. ----------
export const STAFF: StaffKey[] = ['tactic', 'physical', 'psych', 'physio', 'manager']; // "fans" (taraftar gruplari) Tribun dalina tasindi
const STAFF_MONTH = [0, 50, 100, 175, 275, 400]; // Online olcegi; Kariyer AYLIK 40 / 80 / 140 / 220 / 320
export const staffWage = (lv: number) => cost(STAFF_MONTH[lv] || 0);
export const staffFee = (lv: number) => 2 * staffWage(lv); // kurulum ya da yukseltme ucreti: yeni seviyenin 2 ayligi
export const staffWages = (c: Career) => Math.round(STAFF.reduce((a, k) => a + staffWage(c.staff[k] || 0), 0) * (has(c, 'ik') ? 0.9 : 1)); // Insan kaynaklari: -%10
// etkin seviye: borclu gecen her hafta bir seviye dusurur (satin alinan seviye durur, borc kapaninca etki geri gelir)
export const eff = (c: Career, k: StaffKey) => Math.max(0, (c.staff[k] || 0) - (c.debt || 0));
export const monthNow = (c: Career) => Math.floor(c.cal.abs / 4);
// ekip-tesis sartlari: n. seviye icin kendi tesisi n., yan tesisi n - 1. seviyede olmali; 4. seviye Stadyum 3, 5. seviye Stadyum 5 ister
export interface StaffReq { f: FacKey; lv: number; ok: boolean }
export function staffReqs(c: Career, k: StaffKey, to: number): StaffReq[] {
  const m = STAFF_FAC[k]; const out: StaffReq[] = []; const add = (f: FacKey, lv: number) => { if (lv > 0) out.push({ f, lv, ok: c.facilities[f].level >= lv }); };
  add(m.home, to); add(m.side, to - 1); add('stadium', STAFF_STADIUM[to] || 0); return out;
}
// siradaki seviyenin kosullari. why: max | debt (kasa ekside) | month (bu ay kuruldu ya da yukseltildi) | fac (tesis sarti eksik: miss) | fm (ucret) |
// reserve (ucretten sonra kasada 2 aylik toplam gider kalmiyor)
export type StaffWhy = '' | 'max' | 'debt' | 'month' | 'fac' | 'fm' | 'reserve';
export function staffNext(c: Career, k: StaffKey): { to: number; fee: number; month: number; reqs: StaffReq[]; miss: StaffReq | null; reserve: number; ok: boolean; why: StaffWhy } {
  const cur = c.staff[k] || 0, to = cur + 1; if (to > 5) return { to: 5, fee: 0, month: staffWage(5), reqs: [], miss: null, reserve: 0, ok: false, why: 'max' };
  const fee = staffFee(to), month = staffWage(to), reqs = staffReqs(c, k, to), miss = reqs.find((r) => !r.ok) || null; const reserve = 2 * (monthlyCosts(c) + month - staffWage(cur));
  const why: StaffWhy = inDebt(c) ? 'debt' : c.staffAt[k] === monthNow(c) ? 'month' : miss ? 'fac' : c.fm < fee ? 'fm' : c.fm - fee < reserve ? 'reserve' : '';
  return { to, fee, month, reqs, miss, reserve, ok: !why, why };
}
export function staffUp(c: Career, k: StaffKey): StaffWhy | 'ok' { const n = staffNext(c, k); if (!n.ok) return n.why; addLedger(c, `staff:${k}:${n.to}`, -n.fee); c.staff[k] = n.to; c.staffAt[k] = monthNow(c); syncMetrics(c); return 'ok'; }
export function staffFire(c: Career, k: StaffKey) { c.staff[k] = 0; delete c.staffAt[k]; syncMetrics(c); }
// tesislesme (20 Aralik): stadyum %30, altyapi %25, antrenman tesisi %15, Kulup binasi %10, ekipler %20; tesislerde govde ve dugum tamamlanmasinin ortalamasi (altyapida ekol kademesi dugum sayilir)
const facPart = (c: Career, f: FacKey, extra = 0, extraMax = 0) => { const ns = TREE_NODES[f]; return (c.facilities[f].level / FAC_MAX[f] + (ns.filter((id) => has(c, id)).length + extra) / (ns.length + extraMax)) / 2; };
export const ts = (c: Career) => Math.round(100 * (0.3 * facPart(c, 'stadium') + 0.25 * facPart(c, 'academy', c.school ? c.school.tier : 0, 3) + 0.15 * facPart(c, 'training') + 0.1 * facPart(c, 'club') + (0.2 * STAFF.reduce((a, k) => a + (c.staff[k] || 0), 0)) / (5 * STAFF.length)));
// sponsor (1. kademe 5.000 FM/sezon, + TS/5 yuzde) ve sezon sonu odulu (sampiyon 8.000; 2. %75, 3. %60, ortalar %40 -> %20, son %10)
export const sponsorK = (c: Career) => 1 + (has(c, 'sponsor') ? 0.1 : 0) + (has(c, 'medya') ? 0.1 : 0) + (has(c, 'uluslar') ? 0.15 : 0); // Kulup binasi, Sponsorluk dali
export function paySponsor(c: Career) { addLedger(c, 'sponsor', Math.round(5000 * CAREER_K.income * (1 + ts(c) / 500) * sponsorK(c))); }
// serbest futbolcu bonservis odenmeden alinir: kulube degil futbolcuya imza parasi (degerin %15'i) odenir, maas talebi %15 yuksektir
export const FREE_WAGE = 1.15;
export const signFee = (p: RosterPlayer) => Math.round((marketValue(p) * 0.15) / 10) * 10;
export function prizeFor(rank: number, n: number): number { const pct = rank === 1 ? 100 : rank === 2 ? 75 : rank === 3 ? 60 : rank === n ? 10 : n <= 5 ? 40 : 40 - (20 * (rank - 4)) / Math.max(1, n - 5); return Math.round((8000 * CAREER_K.income * pct) / 100); }
export function seasonPrize(c: Career, rank: number, n: number): { fm: number; scouts: number } {
  const fm = prizeFor(rank, n); addLedger(c, `prize:${rank}`, fm);
  const scouts = rank <= 3 ? 3 : 2; c.scoutFree += scouts;
  if (rank === 1) c.metrics.M = clamp(c.metrics.M + 8, 0, 100); else if (rank === n) c.metrics.M = clamp(c.metrics.M - 8, 0, 100);
  return { fm, scouts };
}
// sakatlik suresi (hafta): %70 hafif (1-3), %25 orta (4-8), %5 agir (9-20); Fizyoterapi klinigi sureyi %15, Spor hekimligi %30 kisaltir
export function injure(c: Career, p: RosterPlayer): number {
  const r = Math.random(); let n = r < 0.7 ? rint(1, 3) : r < 0.95 ? rint(4, 8) : rint(9, 20);
  const k = has(c, 'hekim') ? 0.7 : has(c, 'klinik') ? 0.85 : 1; if (k < 1) n = Math.max(1, Math.round(n * k));
  p.inj = n; fixLineup(c); return n;
}
// ---------- futbolcu maasi: GG ile ustel artar; imzada belirlenir, sezon sonunda GG'ye gore yukselir, GG dusse de dusmez ----------
// Maas birimi (p.wage, wageFor): GG 55: 7 · 62: 15 · 70: 35 · 78: 81 · 85: 169. Aylik maas = birim x 2,5 (WAGE_MONTH): GG 62 ayda 37,5 FM.
// Sezon 4 ay (6 takimli lig) oldugu icin sezon yuku eski 10 haftalik odemeyle aynidir. Ekranda her yerde AYLIK tutar gosterilir (monthly).
export const WAGE_MONTH = 2.5;
export const wageFor = (gg: number) => Math.max(3, Math.round(15 * Math.exp((gg - 62) / 9.5)));
export const monthly = (w: number) => Math.round(w * WAGE_MONTH * 10) / 10;
export const signWage = (p: { gg: number; age: number }) => Math.round(wageFor(p.gg) * (p.age >= 30 ? 1.3 : 1)); // 30 yas ustu imzada %30 fazla ister
export function ensureWages(c: Career) { for (const p of c.roster) if (!p.wage) p.wage = wageFor(p.gg); }
// kisisel antrenor: AYLIK 20 / 40 / 70 (Kariyer). Fren fiyat degil kontenjan: ayni anda 1 + antrenman tesisi seviyesi kadar futbolcu
const COACH_MONTH = [0, 25, 50, 87.5];
export const coachWage = (lv: number) => cost(COACH_MONTH[lv] || 0);
export const coachQuota = (c: Career) => 1 + c.facilities.training.level;
export const coached = (c: Career) => c.roster.filter((p) => (p.coach || 0) > 0).length;
// kiralik gelen: maasin anlasilan payi; kiraya verdigim: kalan pay bende
export const paidWage = (p: RosterPlayer) => Math.round(((p.wage || 0) * (p.loan ? p.loan.share : 100)) / 100);
export const playerWages = (c: Career) => c.roster.reduce((a, p) => a + paidWage(p), 0) + c.league.teams.reduce((a, tm) => a + (tm.me ? 0 : (tm.roster || []).reduce((x, p) => x + (p.loan && p.loan.from === 0 ? Math.round(((p.wage || 0) * (100 - p.loan.share)) / 100) : 0), 0)), 0);
export const playerWagesM = (c: Career) => Math.round(playerWages(c) * WAGE_MONTH); // aylik futbolcu maasi
export const coachWages = (c: Career) => c.roster.reduce((a, p) => a + coachWage(p.coach || 0), 0);
export const monthlyCosts = (c: Career) => playerWagesM(c) + staffWages(c) + coachWages(c) + facUpkeep(c); // ay sonunda odenecek toplam (bugunku duruma gore)
export const trainCap = (p: RosterPlayer) => [7, 8, 9, 10][p.coach || 0]; // sezonluk bireysel GG tavani (antrenorsuz 7)
// maasi GG'sinin hak ettiginden yuksek futbolcu daha ucuza satilir (en fazla yari fiyat)
export const overpaid = (p: RosterPlayer) => (p.wage || 0) > wageFor(p.gg) * 1.15;
// ---------- cezalar: ikinci saridan kirmizi 1 mac, direkt kirmizi 2 mac; ligde 5, kupada 3 sarida 1 mac; lig ve kupa ayri ----------
export const unavailable = (p: RosterPlayer, cup: boolean) => !!p.inj || (cup ? !!p.suspCup || p.reg === false : !!p.susp);
export function applyCards(c: Career, cup: boolean, played: { num: number; yellow: number; red: number }[]): { name: string; n: number }[] {
  const S = cup ? 'suspCup' : 'susp', Y = cup ? 'yelCup' : 'yel'; const out: { name: string; n: number }[] = [];
  for (const p of c.roster) if (p[S]) { p[S]!--; if (!p[S]) delete p[S]; } // bu maci cezali gecirenler
  for (const q of played) { const p = c.roster.find((x) => x.num === q.num); if (!p) continue; let n = 0;
    if (q.red) n = q.yellow >= 2 ? 1 : 2; else if (q.yellow) { p[Y] = (p[Y] || 0) + q.yellow; if (p[Y]! >= (cup ? 3 : 5)) { p[Y]! -= cup ? 3 : 5; n = 1; } }
    if (n) { p[S] = (p[S] || 0) + n; out.push({ name: p.name, n }); } }
  return out;
}
// mac dizilisi: sakat/cezali futbolcular gecici olarak saglam yedekle degisir (kayitli dizilis bozulmaz)
export function matchLineup(c: Career, cup: boolean): string[] | undefined {
  const lu = c.team.lineup ? [...c.team.lineup] : undefined; if (!lu) return lu; const by = Object.fromEntries(c.roster.map((p) => [p.id, p]));
  lu.forEach((id, i) => { const p = by[id]; if (!p || !unavailable(p, cup)) return; const free = c.roster.filter((q) => !unavailable(q, cup) && !lu.includes(q.id)); const pick = free.filter((q) => q.natPos === p.natPos).sort((a, b) => b.gg - a.gg)[0] || free.filter((q) => (p.natPos === 'GK') === (q.natPos === 'GK')).sort((a, b) => b.gg - a.gg)[0]; if (pick) lu[i] = pick.id; });
  // eksik kadro (7-10 oyuncu): kale bos kalmasin; sahaya cikabilen en zayif oyuncu kaleye gecer
  if (by[lu[0]] && unavailable(by[lu[0]], cup)) { let j = -1; lu.forEach((id, i) => { if (i && by[id] && !unavailable(by[id], cup) && (j < 0 || by[id].gg < by[lu[j]].gg)) j = i; }); if (j > 0) { const x = lu[0]; lu[0] = lu[j]; lu[j] = x; } }
  return lu;
}
// sakat futbolcu ilk 11'de kalamaz: ayni mevkiden (yoksa en guclu) saglam yedekle degisir
export function fixLineup(c: Career) {
  const lu = c.team.lineup; if (!lu) return; const by = Object.fromEntries(c.roster.map((p) => [p.id, p]));
  lu.forEach((id, i) => { const p = by[id]; if (!p || !p.inj) return; const free = c.roster.filter((q) => !q.inj && !lu.includes(q.id)); const pick = free.filter((q) => q.natPos === p.natPos).sort((a, b) => b.gg - a.gg)[0] || free.filter((q) => (p.natPos === 'GK') === (q.natPos === 'GK')).sort((a, b) => b.gg - a.gg)[0] || free.sort((a, b) => b.gg - a.gg)[0]; if (pick) lu[i] = pick.id; });
}

// ---------- antrenman: haftalik program (karar 20 Aralik 2026) ----------
// Pazartesiden cumartesiye 6 gun, gunde 2 dilim ("Ikinci antrenman sahasi" ile 3). Her dilim: uyum / taktik / fiziksel / bireysel antrenman
// (hafif, orta, agir), dinlenme ya da bos. Program hafta islenirken sirayla uygulanir ve (planKeep aciksa) her hafta tekrarlanir.
// Kazanc ve yorgunluk rakamlari eski seans tablosudur; seans suresi kalkti. Yeni kurallar: takvim gunu basina 6 yorgunluk toparlanir
// (fizyoterapist seviye basina +%10), uyum / taktik / fizik haftada 1 puan geriler (taban 40), mac ilk 11'e 28 yorgunluk yazar.
export type TrainKind = SlotKind;
export const INTENSITY = [{ gain: 1.0, fat: 5 }, { gain: 2.0, fat: 10 }, { gain: 3.5, fat: 18 }];
// MATCH_FAT: lig ya da kupa macinda ilk 11'e yazilan yorgunluk. Eski duzende 9'du (hafta tek adimdi); haftada 42 puan toparlanan takvimde 9 hicbir sey
// ifade etmiyordu (Dengeli programda mac gunu yorgunluk hep 0, dinlenme dilimi anlamsiz). 28 ile Dengeli program dengede kalir: pazartesi ~35-40,
// mac gunu ~15 (20 Aralik onerisindeki haftalik program ciziminin rakamlari); Yukleme programi birikir, Hafif program bosaltir.
export const DAYS = 6, REST_FAT = 20, RECOVER_DAY = 6, MATCH_FAT = 28;
export const slotsPerDay = (c: Career) => (has(c, 'saha2') ? 3 : 2);
export const restFat = (c: Career) => (has(c, 'rejen') ? 30 : REST_FAT);
// ---------- gelisim matematigi (karar 20 Aralik 2026, kural surumu 3) ----------
// Uyum / taktik / fizik dort parcanin toplamidir: taban + antrenman payi + ekip + bina (en cok 100).
//  taktik = 55 + pay + 5 x taktik ekibi + 5 (Taktik odasi) + 5 (Veri merkezi);  fizik = 55 + pay + 5 x fiziksel ekip + 5 (Kondisyon salonu) + 5 (Performans lab.)
//  uyum = kadro uyumu (ilk 11'in alisma ortalamasi, 40-75) + pay + 2 x psikolojik destek + 5 (Sosyal tesis)
// Antrenman payi (-10..+10): varsayilan (Dengeli) programda hedef 0'dir, yani programa dokunmayan oyuncunun degeri degismez. Bir alanda haftalik
// antrenman puani (hafif 1, orta 2, agir 3,5) notrun ustundeyse hedef = verim x (puan - notr), en cok +10; altindaysa -10 x (notr - puan) / notr.
// Verim = 2,5 x (1 + 0,1 x ilgili ekibin etkin seviyesi + 0,1 x antrenman tesisi seviyesi). Pay her hafta hedefe olan farkin %15'i kadar yaklasir.
export type MKey = 'U' | 'T' | 'F';
export const MKEYS: MKey[] = ['U', 'T', 'F'];
export const BASE = 55, SHARE_MAX = 10, SHARE_RATE = 0.15, YIELD = 2.5, STAFF_PTS = 5, PSYCH_PTS = 2, NODE_PTS = 5;
export const NEUTRAL: Record<MKey, number> = { U: 3, T: 3, F: 2 }; // Dengeli programin alan basina puani
export const M_STAFF: Record<MKey, StaffKey> = { U: 'psych', T: 'tactic', F: 'physical' };
export const M_NODES: Record<MKey, string[]> = { U: ['sosyal'], T: ['taktikoda', 'veri'], F: ['kondisyon', 'lab'] };
export const SLOT_M: Record<string, MKey> = { cohesion: 'U', tactic: 'T', physical: 'F' };
export const seasonWeeks = (c: Career) => (c.league && c.league.fixtures ? c.league.fixtures.length : 10) + 6;
// alisma: kulupte gecen hafta (ten) ile buyur; once hizli (ilk iki ay), sonra yavas (sezonlar). ten yoksa 1 sezon sayilir.
export const alisma = (ten: number, sw: number) => 40 + 12 * (1 - Math.exp(-ten / 4)) + 23 * (1 - Math.exp(-ten / sw / 2));
export const tenOf = (p: RosterPlayer, sw: number) => (p.ten === undefined ? sw : p.ten);
export function squadCohesion(roster: RosterPlayer[], lineup: string[] | undefined, sw: number): number {
  const xs = lineup && lineup.length ? roster.filter((p) => lineup.includes(p.id)) : []; const a = xs.length ? xs : [...roster].sort((x, y) => y.gg - x.gg).slice(0, 11);
  return a.length ? a.reduce((s, p) => s + alisma(tenOf(p, sw), sw), 0) / a.length : BASE;
}
export const yieldK = (c: Career, k: MKey) => YIELD * (1 + 0.1 * eff(c, M_STAFF[k]) + TRAIN_GAIN * c.facilities.training.level);
export const shareTarget = (c: Career, k: MKey, pts: number) => (pts >= NEUTRAL[k] ? Math.min(SHARE_MAX, yieldK(c, k) * (pts - NEUTRAL[k])) : (-SHARE_MAX * (NEUTRAL[k] - pts)) / NEUTRAL[k]);
// degerin parcalari (ekranda cubugun acilimi)
export function metricParts(c: Career, k: MKey, lineup?: string[]): { base: number; share: number; staff: number; node: number; total: number } {
  const base = k === 'U' ? squadCohesion(c.roster, lineup || c.team.lineup, seasonWeeks(c)) : BASE;
  const share = c.shares ? c.shares[k] || 0 : 0, staff = (k === 'U' ? PSYCH_PTS : STAFF_PTS) * eff(c, M_STAFF[k]), node = NODE_PTS * M_NODES[k].filter((id) => has(c, id)).length;
  return { base, share, staff, node, total: clamp(base + share + staff + node, 0, 100) };
}
// c.metrics.U / T / F hesaplanan degerin kopyasidir (motor ve ekranlar buradan okur); parcalar degisince cagrilir
export function syncMetrics(c: Career, lineup?: string[]) { if (!c.shares) c.shares = { U: 0, T: 0, F: 0 }; for (const k of MKEYS) c.metrics[k] = Math.round(metricParts(c, k, lineup).total * 10) / 10; }
// bir futbolcu ilk 11'e girerse uyum ne kadar degisir (transfer ekranindaki onizleme): en dusuk GG'li ayni mevkidekinin (yoksa en zayifin) yerine
export function cohesionIf(c: Career, p: RosterPlayer): number {
  const sw = seasonWeeks(c), lu = c.team.lineup || []; const xi = c.roster.filter((q) => lu.includes(q.id)); if (xi.length < 11) return 0;
  const out = xi.filter((q) => q.natPos === p.natPos).sort((a, b) => a.gg - b.gg)[0] || [...xi].sort((a, b) => a.gg - b.gg)[0];
  return (alisma(0, sw) - alisma(tenOf(out, sw), sw)) / 11;
}
const S = (k: SlotKind, lv = 0): Slot => ({ k, lv });
export const PLAN_TEMPLATES: Record<string, (Slot | null)[][]> = {
  balanced: [[S('rest'), null, null], [S('physical', 1), null, null], [S('tactic', 1), S('individual', 0), null], [S('cohesion', 1), null, null], [S('tactic', 0), null, null], [S('cohesion', 0), null, null]],
  load: [[S('rest'), null, null], [S('physical', 2), S('tactic', 1), null], [S('cohesion', 1), null, null], [S('physical', 1), S('rest'), null], [S('tactic', 2), null, null], [S('cohesion', 0), null, null]],
  light: [[S('rest'), null, null], [null, null, null], [S('tactic', 0), null, null], [S('rest'), null, null], [S('cohesion', 0), null, null], [null, null, null]],
};
export const PLAN_IDS = ['balanced', 'load', 'light'];
export const newPlan = (id = 'balanced'): (Slot | null)[][] => (PLAN_TEMPLATES[id] || PLAN_TEMPLATES.balanced).map((d) => d.map((s) => (s ? { ...s } : null)));
export const emptyPlan = (): (Slot | null)[][] => Array.from({ length: DAYS }, () => [null, null, null]);
// program hazir sablonlardan biriyle ayni mi (ekranda sablon adi icin)
export const planId = (c: Career): string => PLAN_IDS.find((id) => JSON.stringify(newPlan(id).map((d) => d.slice(0, 3))) === JSON.stringify(c.plan.map((d) => [d[0] || null, d[1] || null, d[2] || null]))) || '';
// dilim degistirme: cumartesi (mac arifesi) agir antrenman yok
export function setSlot(c: Career, d: number, i: number, s: Slot | null): 'ok' | 'heavy' | 'no' {
  if (d < 0 || d >= DAYS || i < 0 || i >= slotsPerDay(c)) return 'no'; if (s && s.k !== 'rest' && s.lv === 2 && d === DAYS - 1) return 'heavy';
  while (c.plan.length < DAYS) c.plan.push([null, null, null]);
  c.plan[d][i] = s ? { k: s.k, lv: s.k === 'rest' ? 0 : clamp(Math.round(s.lv), 0, 2) } : null; return 'ok';
}
// bir dilimin bugunku degerlerle etkisi (dilim penceresindeki onizleme ve uygulama ayni hesabi kullanir).
// m: artan deger; gain: kazanc; fat: herkese yazilan yorgunluk (dinlenmede eksi); side: yan etki; staff: ekibin kazanca katkisi (yuzde)
export interface SlotFx { m: MKey | 'GG' | ''; gain: number; fat: number; morale: number; staff: number }
export function slotFx(c: Career, s: Slot): SlotFx {
  if (s.k === 'rest') return { m: '', gain: 0, fat: -restFat(c), morale: 1, staff: 0 };
  const I = INTENSITY[s.lv] || INTENSITY[0]; const kFt = trainFatK(c); const morale = s.lv === 2 ? -1 : 0;
  const mk = SLOT_M[s.k]; // gain: haftalik antrenman puani (takim antrenmani) ya da GG (bireysel); staff: verimin notr verime gore fazlasi (yuzde)
  if (mk) return { m: mk, gain: I.gain, fat: (s.k === 'cohesion' ? I.fat / 2 : I.fat) * kFt, morale, staff: Math.round((yieldK(c, mk) / YIELD - 1) * 100) };
  return { m: 'GG', gain: [0.2, 0.4, 0.7][s.lv] * trainGainK(c), fat: I.fat * kFt, morale, staff: 0 }; // bireysel: secilen futbolculara tam, digerlerine ucte bir yorgunluk
}
// bir dilimin uygulanmasi. Donus: agir antrenmanda yorgun futbolcu vardi (sakatlik riski). dry: onizleme (zar atilmaz).
function applySlot(c: Career, s: Slot, d: number, rep: { rows: WeekRow[]; inj: string[]; pts?: Record<MKey, number> }, players?: string[], dry = false): boolean {
  const fx = slotFx(c, s); const m = c.metrics;
  const addFat = (f: number, only?: string[]) => { for (const p of c.roster) if ((f < 0 || !p.inj) && (!only || only.includes(p.id))) p.fatigue = clamp(p.fatigue + f, 0, 100); }; // sakat futbolcu antrenmana katilmaz, dinlenir
  let text = '', who: string | undefined, risk = false;
  if (s.k === 'rest') { addFat(fx.fat); text = 'rest'; }
  else if (s.k === 'individual') {
    const ids = (players || c.planInd || []).filter((id) => c.roster.some((p) => p.id === id && !p.inj)).slice(0, 3); if (!ids.length) return false; // secili futbolcu yok: dilim bos gecer
    const names: string[] = [];
    for (const p of c.roster) if (ids.includes(p.id)) { const add = Math.max(0, Math.min(fx.gain * (1 + 0.25 * (p.coach || 0)), trainCap(p) - (p.tg || 0))); p.tg = (p.tg || 0) + add; p.gg = Math.min(99, Math.round((p.gg + add) * 100) / 100); names.push(p.name); }
    addFat(fx.fat, ids); addFat(fx.fat / 3); text = `GG +${Math.round(fx.gain * 100) / 100}`; who = names.join(', ');
  } else {
    const k = fx.m as MKey; if (rep.pts) rep.pts[k] += fx.gain;
    addFat(fx.fat); text = `${k} ${fx.gain}p`;
  }
  m.M = clamp(m.M + fx.morale, 0, 100);
  if (s.k !== 'rest' && s.lv === 2) {
    // agir antrenman: yorgunlugu 80'i gecen bir futbolcu icin %5 sakatlik riski (Spor hekimligi: %3)
    const tired = c.roster.filter((p) => !p.inj && p.fatigue > 80);
    if (tired.length) { risk = true; if (!dry && Math.random() < (has(c, 'hekim') ? 0.03 : 0.05)) { const p = pick(tired); injure(c, p); rep.inj.push(p.name); } }
  }
  rep.rows.push({ d, k: s.k, lv: s.lv, text, who, g: s.k === 'rest' ? -fx.fat : fx.gain }); return risk;
}
type Snap = { U: number; T: number; F: number; M: number; fat: number };
// ilk 11'in ortalama yorgunlugu (ilk 11 yoksa butun kadro)
export const avgFat = (c: Career) => { const lu = c.team.lineup || []; const xs = c.roster.filter((p) => lu.includes(p.id)); const a = xs.length ? xs : c.roster; return a.reduce((x, p) => x + p.fatigue, 0) / Math.max(1, a.length); };
const snap = (c: Career): Snap => ({ U: c.metrics.U, T: c.metrics.T, F: c.metrics.F, M: c.metrics.M, fat: avgFat(c) });
const recover = (c: Career) => { const d = RECOVER_DAY * (1 + 0.1 * eff(c, 'physio')); for (const p of c.roster) p.fatigue = clamp(p.fatigue - d, 0, 100); };
// pazartesi-cumartesi: dilimler, her gun toparlanma; hafta sonunda antrenman paylari hedefe yaklasir. fat: her gunun sabahindaki ilk 11 yorgunlugu (son eleman: mac gunu)
// idle: macsiz hafta (hazirlik, devre arasi): Kamp merkezi varsa pay iki kat hizli ilerler
function runDays(c: Career, rep: { rows: WeekRow[]; inj: string[] }, dry: boolean, idle = false): { fat: number[]; risk: boolean; target: Record<MKey, number> } {
  const n = slotsPerDay(c); const fat: number[] = []; let risk = false; const r2 = rep as { rows: WeekRow[]; inj: string[]; pts?: Record<MKey, number> }; r2.pts = { U: 0, T: 0, F: 0 };
  for (let d = 0; d < DAYS; d++) { fat.push(avgFat(c)); for (let i = 0; i < n; i++) { const s = c.plan[d] ? c.plan[d][i] : null; if (s && applySlot(c, s, d, r2, undefined, dry)) risk = true; } recover(c); }
  fat.push(avgFat(c)); if (!c.shares) c.shares = { U: 0, T: 0, F: 0 };
  const rate = Math.min(1, SHARE_RATE * (idle && has(c, 'kamp') ? 2 : 1)); const target = { U: 0, T: 0, F: 0 } as Record<MKey, number>;
  for (const k of MKEYS) { target[k] = shareTarget(c, k, r2.pts[k]); c.shares[k] = clamp(c.shares[k] + rate * (target[k] - c.shares[k]), -SHARE_MAX, SHARE_MAX); }
  delete r2.pts; syncMetrics(c); return { fat, risk, target };
}
// programin onizlemesi: kayda dokunmaz (kopya uzerinde ayni hesap)
export function forecast(c: Career): { fat: number[]; before: Snap; after: Snap; risk: boolean; rows: WeekRow[]; goal: Record<MKey, number> } {
  const sh = { ...c, metrics: { ...c.metrics }, shares: { ...(c.shares || { U: 0, T: 0, F: 0 }) }, roster: c.roster.map((p) => ({ ...p })), team: { ...c.team, lineup: c.team.lineup ? [...c.team.lineup] : undefined } } as Career;
  if (c.weekDone) { const lu = sh.team.lineup || []; const mf = MATCH_FAT * (has(c, 'lab') ? 0.9 : 1); for (const p of sh.roster) if (lu.includes(p.id)) p.fatigue = clamp(p.fatigue + mf, 0, 100); recover(sh); } // bu haftanin maci daha oynanmadi
  const rep = { rows: [] as WeekRow[], inj: [] as string[] }; syncMetrics(sh); const before = snap(sh); const r = runDays(sh, rep, true);
  // goal: bu program surdurulurse degerin oturacagi yer (bugunku ekip ve binalarla)
  const goal = {} as Record<MKey, number>; for (const k of MKEYS) { const p = metricParts(sh, k); goal[k] = clamp(p.base + r.target[k] + p.staff + p.node, 0, 100); }
  return { fat: r.fat, before, after: snap(sh), risk: r.risk, rows: rep.rows, goal };
}
// insaat ve scout: takvim gunu ilerler; biten is uygulanir
function progress(c: Career, days: number): string[] {
  const done: string[] = [];
  if (c.build) { c.build.left -= days; if (c.build.left <= 0) done.push(finishBuild(c)); }
  const j = c.scout.job; if (j) { j.left = (j.left ?? 7) - days; if (j.left <= 0) { const s = SCOUTS[j.tier]; c.scout.found = mkPlayer(c, s.gg, [17, 30], s.traitP, s.force, (j.pos || undefined) as Pos | undefined); c.scout.job = null; done.push('scout'); } }
  return done;
}
// HAFTA BASI ("Maca git" ya da macsiz haftada "Sonraki hafta"): program uygulanir, 7 gun isler, hafta raporu yazilir. Ayni hafta iki kez islenmez.
export function weekStart(c: Career, idle = false): WeekReport {
  if (c.weekDone && c.report) return c.report; syncMetrics(c);
  const rep: WeekReport = { season: c.league.season, w: c.cal.w, rows: [], before: snap(c), after: snap(c), inj: [], done: [] };
  runDays(c, rep, false, idle); rep.done = progress(c, 7); rep.after = snap(c);
  c.weekDone = true; c.report = rep; if (!c.planKeep) c.plan = emptyPlan();
  return rep;
}
// HAFTA SONU (mac oynandiktan ya da macsiz hafta gectikten sonra): oynayanlara mac yorgunlugu (Performans laboratuvari: -%10), pazar toparlanmasi,
// sakatlik sayaci (Rehabilitasyon havuzu: donen futbolcunun yorgunlugu sifirlanir), aylik giderin dortte biri birikir, taraftar morali ve moral
// notre yaklasir, takvim ilerler; ay sonuysa odeme yapilir; kasa eksideyse borc kurali isler.
export function weekEnd(c: Career, lineup: string[], played = true) {
  const mf = MATCH_FAT * (has(c, 'lab') ? 0.9 : 1), rec = RECOVER_DAY * (1 + 0.1 * eff(c, 'physio'));
  const sw = seasonWeeks(c), fastIn = has(c, 'karsilama'); // alisma: herkes kulupte bir hafta daha gecirdi (Karsilama ofisi: ilk 8 hafta iki kat hizli)
  for (const p of c.roster) { const t0 = tenOf(p, sw); p.ten = t0 + (fastIn && t0 < 8 ? 2 : 1); p.fatigue = clamp(p.fatigue + (played && lineup.includes(p.id) ? mf : 0) - rec, 0, 100); if (p.inj) { p.inj--; if (p.inj <= 0) { delete p.inj; if (has(c, 'havuz')) p.fatigue = 0; } } }
  const a = c.acc; a.pw += playerWagesM(c) / 4; a.st += staffWages(c) / 4; a.co += coachWages(c) / 4; a.ua += academyUpkeep(c) / 4; a.ut += trainingUpkeep(c) / 4; a.uc = (a.uc || 0) + clubUpkeep(c) / 4;
  c.tm = clamp(c.tm + (tmNeutral(c) - c.tm) * 0.1, 0, 100);
  // moral 70'in altindaysa notre doner: haftada farkin %15'i (+%3 x psikolojik destek seviyesi)
  if (c.metrics.M < 70) c.metrics.M = clamp(c.metrics.M + (70 - c.metrics.M) * (0.15 + 0.03 * eff(c, 'psych')), 0, 100);
  c.cal.w++; c.cal.abs++; c.weekDone = false;
  if (c.cal.w % 4 === 0) payday(c);
  debtWeek(c); syncMetrics(c);
}
// macsiz hafta (hazirlik kampi, devre arasi, bay): program islenir, hafta kapanir
export function idleWeek(c: Career): WeekReport { const rep = weekStart(c, true); for (const d of rep.done) note(c, d); for (const n of rep.inj) note(c, 'inj:' + n); weekEnd(c, [], false); return rep; }
export function note(c: Career, s: string) { (c.notes = c.notes || []).push(s); if (c.notes.length > 8) c.notes.splice(0, c.notes.length - 8); }
// kupa maci hafta ici oynanir: yalniz oynayanlara mac yorgunlugu yazilir (hafta ve sayaclar lig maciyla ilerler)
export function afterCup(c: Career, lineup: string[]) { const mf = MATCH_FAT * (has(c, 'lab') ? 0.9 : 1); for (const p of c.roster) if (lineup.includes(p.id)) p.fatigue = clamp(p.fatigue + mf, 0, 100); }
// ay sonu odemesi: biriken giderler kasadan dusulur (kasa eksiye inebilir: borc), aylik gelirler (magaza, muze) yazilir. Donus: odenen toplam
export function payday(c: Career): number {
  const a = c.acc; let paid = 0;
  const post = (text: string, v: number) => { const x = Math.round(v); if (x > 0) { addLedger(c, text, -x); paid += x; } };
  post('pwages', a.pw); post('wages', a.st); post('coach', a.co); post('upkeep:academy', a.ua); post('upkeep:training', a.ut); post('upkeep:club', a.uc || 0);
  c.acc = { pw: 0, st: 0, co: 0, ua: 0, ut: 0, uc: 0 }; if (paid > 0) note(c, 'pay:' + paid);
  if (has(c, 'magaza')) addLedger(c, 'shop', shopIncomeM(c)); if (has(c, 'muze')) addLedger(c, 'museum', museumIncome(c));
  return paid;
}
// bu ay simdiye kadar biriken ve ay sonunda odenecek tahmini toplam (kalan haftalar bugunku giderle)
export const weeksToPay = (c: Career) => 4 - (c.cal.w % 4);
export const dueAtMonthEnd = (c: Career) => { const a = c.acc; const left = weeksToPay(c); return { pw: Math.round(a.pw + (playerWagesM(c) * left) / 4), st: Math.round(a.st + (staffWages(c) * left) / 4), co: Math.round(a.co + (coachWages(c) * left) / 4), up: Math.round(a.ua + a.ut + (a.uc || 0) + (facUpkeep(c) * left) / 4) }; };
// borc: kasa ekside gecen her hafta (odeme gununun haftasi haric) ekiplerin etkin seviyesi 1 duser, takim morali 3 duser; etkin seviyesi 0'a inen ekip
// bir hafta daha odenmezse ayrilir. Kasa artiya gecince etkiler hemen geri gelir.
function debtWeek(c: Career) {
  if (c.fm >= 0) { if (c.debt > 0) note(c, 'debtfree'); c.debt = 0; c.owed = false; c.grace = 0; return; }
  c.grace = (c.grace || 0) + 1; if (c.grace <= (has(c, 'finans') ? 2 : 1)) { if (!c.owed) note(c, 'owed'); c.owed = true; return; } // cezasiz sure: 1 hafta (Finans ofisi: 2)
  c.debt = (c.debt || 0) + 1; c.metrics.M = clamp(c.metrics.M - 3, 20, 100); note(c, 'debt:' + c.debt);
  for (const k of STAFF) if ((c.staff[k] || 0) > 0 && c.debt > (c.staff[k] || 0)) { staffFire(c, k); note(c, 'staffleft:' + k); }
}
// ---------- futbolcu uretimi, piyasa degeri ----------
const SURNAMES = ['Acar', 'Bulut', 'Çakır', 'Duman', 'Ekinci', 'Fırat', 'Güler', 'Işık', 'Kaplan', 'Korkmaz', 'Özkan', 'Sarı', 'Şimşek', 'Taş', 'Toprak', 'Turan', 'Uçar', 'Yalçın', 'Yavuz', 'Zengin', 'Bozkurt', 'Ateş', 'Kara', 'Aslan', 'Bayram', 'Çetin', 'Ercan', 'Karaca', 'Soylu', 'Tuna'];
const TRAITS = ['Hızlı', 'Hava Hakimi', 'Oyun Kurucu', 'Bitirici', 'Duvar', 'Dayanıklı', 'Çalımcı'];
const POSS: Pos[] = ['GK', 'CB', 'CB', 'FB', 'FB', 'DM', 'CM', 'CM', 'W', 'W', 'ST', 'ST'];
export function freeNumber(roster: RosterPlayer[]): number { for (let n = 2; n <= 99; n++) if (!roster.some((p) => p.num === n)) return n; return 99; }
export function mkPlayer(c: Career, gg: [number, number], age: [number, number], traitP: number, forceTrait = false, pos?: Pos, pool?: string[]): RosterPlayer {
  const natPos = pos || POSS[rint(0, POSS.length - 1)];
  const traits: string[] = []; if (forceTrait || Math.random() < traitP) traits.push(natPos === 'GK' ? 'Refleks' : pool && pool.length ? pick(pool) : TRAITS[rint(0, TRAITS.length - 1)]); if (traits.length && Math.random() < 0.1 && natPos !== 'GK') { const t2 = TRAITS[rint(0, TRAITS.length - 1)]; if (!traits.includes(t2)) traits.push(t2); }
  const p: RosterPlayer = { id: 'n' + c.nextId++, num: 0, name: SURNAMES[rint(0, SURNAMES.length - 1)], natPos, gg: rint(gg[0], gg[1]), age: rint(age[0], age[1]), traits, fatigue: 10 };
  p.wage = signWage(p); return p;
}
// piyasa degeri: 1000 x e^((GG-50)/10) x yas katsayisi x 1,15^ozellik (dokumandaki ornek tabloyla ayni)
export function marketValue(p: { gg: number; age: number; traits: string[] }): number {
  const ageK = p.age <= 21 ? 1.3 : p.age <= 29 ? 1.0 : p.age <= 31 ? 0.7 : p.age <= 33 ? 0.45 : 0.25;
  return Math.round((1000 * Math.exp((p.gg - 50) / 10) * ageK * Math.pow(1.15, p.traits.length)) / 10) * 10;
}
export const ROSTER_MIN = 11, ROSTER_MAX = 25, MATCH_MIN = 7; // kadro 11'in altina dusurulemez; 7'den az oyuncuyla maca cikilamaz (IFAB Kural 3)

// ---------- scout: rapor bir sonraki hafta gelir ----------
export const SCOUTS = [{ id: 'std', cost: 3000, gg: [45, 60] as [number, number], traitP: 0.4, force: false }, { id: 'good', cost: 8000, gg: [55, 70] as [number, number], traitP: 0.4, force: false }, { id: 'elite', cost: 20000, gg: [65, 78] as [number, number], traitP: 1, force: true }];
export const SCOUT_WEEKS = 1;
export const scoutCost = (i: number) => cost(SCOUTS[i].cost);
export function startScout(c: Career, i: number, pos: Pos | ''): 'ok' | 'busy' | 'fm' | 'debt' {
  if (c.scout.job || c.scout.found) return 'busy'; if (inDebt(c)) return 'debt';
  if (i === 0 && c.scoutFree > 0) c.scoutFree--; else { if (c.fm < scoutCost(i)) return 'fm'; addLedger(c, `scout:${SCOUTS[i].id}`, -scoutCost(i)); } c.scout.job = { tier: i, pos, left: SCOUT_WEEKS * 7 }; return 'ok';
}
export function signFound(c: Career): boolean { const p = c.scout.found; if (!p || c.roster.length >= ROSTER_MAX) return false; p.num = freeNumber(c.roster); p.ten = 0; c.roster.push(p); c.scout.found = null; return true; }

// ---------- satis (transfer donemi kurallari transfer.ts'de) ----------
export const sellPrice = (p: RosterPlayer) => Math.round((marketValue(p) * 0.9 * (overpaid(p) ? clamp(wageFor(p.gg) / (p.wage || 1), 0.5, 1) : 1)) / 10) * 10; // bot kulupler PD'nin %90'ini oder
export function sell(c: Career, id: string, price?: number): 'ok' | 'min' | 'gk' | 'no' {
  const i = c.roster.findIndex((p) => p.id === id); if (i < 0) return 'no'; const p = c.roster[i]; if (p.loan) return 'no'; // kiralik oyuncu satilamaz
  if (c.roster.length <= ROSTER_MIN) return 'min';
  addLedger(c, `sell:${p.name}`, price ?? sellPrice(p)); c.roster.splice(i, 1);
  if (c.team.lineup) c.team.lineup = c.team.lineup.filter((x) => x !== id); if (c.team.duties) delete c.team.duties[id]; if (c.team.rotations) c.team.rotations = c.team.rotations.map((r) => r.filter((x) => x !== id)).filter((r) => r.length >= 2);
  return 'ok';
}

// ---------- eski kayitlarin tasinmasi (kural surumu 2: tek takvim, 20 Aralik 2026). Bir kez calisir. ----------
const OLD_ADDON: Record<string, number[]> = { parking: [0, 1500, 4000, 8000], cafe: [0, 1500, 4000, 8000], shop: [0, 3000, 4000, 5000] }; // eski eklenti fiyatlari (Online olcegi)
const OLD_ACAD = [0, 5000, 10000, 20000, 40000, 80000], OLD_TRN = [0, 5000, 12000, 25000];
// kural surumu 3 (gelisim matematigi, Kulup binasi; 20 Aralik 2026): bugunku degerler antrenman payina cevrilir, kadro 1 sezonluk sayilir,
// Kulup binasi 0'dan baslar. Mevcut ekip seviyeleri yeni tesis sartlarini karsilamasa da durur (yalniz yukseltme sarti arar).
function migrate3(c: Career) {
  if ((c.v || 0) >= 3) return; const f = c.facilities as any; if (!f.club) f.club = { level: 0 }; c.acc.uc = c.acc.uc || 0; c.grace = c.owed ? 1 : 0;
  const old = { U: c.metrics.U, T: c.metrics.T, F: c.metrics.F }; c.shares = { U: 0, T: 0, F: 0 };
  for (const k of MKEYS) { const p = metricParts(c, k); c.shares[k] = clamp((Number.isFinite(old[k]) ? old[k] : BASE) - (p.base + p.staff + p.node), -SHARE_MAX, SHARE_MAX); }
  syncMetrics(c); c.v = 3;
}
export function migrate(c: Career, now = gameNow()) {
  if ((c.v || 0) >= 2) return;
  const l = c.league, n = l.fixtures.length, half = Math.floor(n / 2), tw = c.tw;
  // takvim: hazirlik (4) + oynanan lig haftalari + devre arasi (2)
  const pre = tw.open && tw.kind === 'pre' ? (tw.closing ? 4 : clamp(tw.week - 1, 0, 4)) : 4;
  const mid = tw.open && tw.kind === 'mid' ? (tw.closing ? 2 : clamp(tw.week - 1, 0, 2)) : l.week > half || (l.week === half && tw.midDone) ? 2 : 0;
  const w = pre + l.week + mid; c.cal = { w, abs: (l.season - 1) * (n + 6) + w };
  c.plan = Array.isArray(c.plan) && c.plan.length === DAYS ? c.plan : newPlan(); c.planInd = Array.isArray(c.planInd) ? c.planInd : []; c.planKeep = c.planKeep !== false; c.report = null; c.weekDone = false;
  c.acc = { pw: 0, st: 0, co: 0, ua: 0, ut: 0 }; c.debt = 0; c.owed = false; c.staffAt = {}; c.nodes = c.nodes || {}; c.school = c.school || null; c.build = null;
  const f = c.facilities as any; let refund = 0;
  // suren gercek zamanli isler: antrenman seansi hemen islenir; biten insaat uygulanir, suren insaat kalan gunuyle takvime tasinir; scout raporu bir sonraki hafta gelir
  if (c.train && c.train.job) { const j = c.train.job; applySlot(c, { k: j.kind as SlotKind, lv: j.kind === 'rest' ? 0 : j.level }, 0, { rows: [], inj: [] }, j.players); c.train.job = null; }
  for (const k of ['parking', 'cafe', 'shop']) if (f[k] && f[k].busyUntil) { f[k].level = (f[k].level || 0) + 1; delete f[k].busyUntil; } // suren eklenti insaati tamamlanmis sayilir
  for (const k of FAC_KEYS) { const b = f[k]; if (!b || !b.busyUntil) continue;
    if (b.busyUntil <= now) b.level++; else { const u = upgradeInfo(c, k); if (u && !c.build) c.build = { kind: 'fac', id: k, to: u.to, left: Math.min(Math.max(1, Math.ceil((b.busyUntil - now) / DAY)), u.weeks * 7), total: u.weeks * 7 }; }
    delete b.busyUntil; }
  // eski stadyum eklentileri dugume donusur; 2. ve 3. seviyelerin bedeli iade edilir
  const map: Record<string, string> = { cafe: 'bufe', parking: 'otopark', shop: 'magaza' };
  for (const k of ['cafe', 'parking', 'shop']) { const lv = f[k] ? f[k].level || 0 : 0; if (lv >= 1) c.nodes[map[k]] = 1; for (let i = 2; i <= Math.min(3, lv); i++) refund += cost(OLD_ADDON[k][i]); if (f[k]) f[k].level = 0; }
  // altyapi ve antrenman tesisi govde fiyatlari dustu: sahip olunan seviyelerin farki iade edilir
  for (let i = 1; i <= Math.min(5, c.facilities.academy.level); i++) refund += cost(OLD_ACAD[i]) - cost(ACADEMY[i]!.cost);
  for (let i = 1; i <= Math.min(3, c.facilities.training.level); i++) refund += cost(OLD_TRN[i]) - cost(TRAINING[i]!.cost);
  // "taraftar gruplari" ekibi Tribun dugumlerine donusur (seviye sayisi kadar dugum, sirayla)
  const fans = (c.staff as any).fans || 0; for (let i = 0; i < Math.min(5, fans); i++) c.nodes[TRIBUNE[i]] = 1; (c.staff as any).fans = 0;
  if (refund > 0) addLedger(c, 'refund', refund);
  const j = c.scout && c.scout.job; if (j && j.left === undefined) { j.left = 7; delete j.until; }
  c.v = 2;
}
// ---------- zaman: kariyerde gercek zamanli is kalmadi. tick eski kaydi tasir, maas ve sozlesme alanlarini tamamlar (donus: bos liste) ----------
export function tick(c: Career, now = gameNow()): string[] { migrate(c, now); migrate3(c); syncMetrics(c); ensureWages(c); ensureContracts(c); return c.notes && c.notes.length ? c.notes.splice(0) : []; }
// guclendirme (karar 20 Aralik): Kariyer'de insaattan ya da scouttan 1 hafta duser; kalan sure biterse is hemen tamamlanir
export const BOOST_DAYS = 7;
export function useBoost(c: Career, r: Rewards, what: 'build' | 'scout'): string | false {
  if (r.boosts <= 0) return false;
  if (what === 'build') { if (!c.build) return false; r.boosts--; c.build.left -= BOOST_DAYS; return c.build.left <= 0 ? finishBuild(c) : ''; }
  const j = c.scout.job; if (!j) return false; r.boosts--; j.left = (j.left ?? 7) - BOOST_DAYS; if (j.left <= 0) return progress(c, 0)[0] || ''; return '';
}
// sezon sonu: yas +1, gelisim/gerileme (Hollanda ekolunden gelenler 21 yasina kadar fazladan gelisir), altyapi gencleri
export function seasonTurn(c: Career): RosterPlayer[] {
  for (const p of c.roster) { p.age++; const d = (p.age <= 21 ? rnd(1, 2.5) : p.age <= 24 ? rnd(0.5, 1.5) : p.age <= 29 ? rnd(-0.3, 0.6) : p.age <= 32 ? rnd(-1.5, 0) : rnd(-3, -1)) + (p.grow && p.age <= 21 ? p.grow : 0); p.gg = clamp(Math.round((p.gg + d) * 100) / 100, 30, 99); p.wage = Math.max(p.wage || 0, wageFor(p.gg)); p.tg = 0; delete p.yel; delete p.yelCup; if (p.age > 21) delete p.grow; }
  c.youth = []; // alinmayan gencler ayrilir
  return genYouths(c);
}
// altyapi genc cikisi (sezon sonu ve devre arasi): gencler altyapi listesinde bekler, kullanici kadroya alir. Ekol ve tarama agi sayiyi ve niteligi degistirir (tree.ts).
const DEF_POS: Pos[] = ['GK', 'CB', 'CB', 'FB', 'FB', 'DM'];
export function genYouths(c: Career): RosterPlayer[] {
  const a = ACADEMY[c.facilities.academy.level]; const out: RosterPlayer[] = []; if (!a) return out;
  const sc = c.school; const t = sc ? clamp(sc.tier, 1, 3) - 1 : 0; const id = sc ? sc.id : '';
  let n: number = a.youth; if (id === 'cat') n = Math.max(1, n - 1); if (id === 'ger') n += 1; if (has(c, 'ulke') && Math.random() < 0.25) n += 1;
  const lo = a.gg[0] + (has(c, 'bolge') ? 2 : 0), hi = a.gg[1];
  const star = has(c, 'yurtdisi') && Math.random() < 0.15 ? rint(0, n - 1) : -1;
  for (let i = 0; i < n; i++) {
    let add = 0, traitP = 0.2, pool: string[] | undefined, pos: Pos | undefined;
    if (id === 'cat') { add = [2, 3, 4][t]; traitP = [0.4, 0.5, 0.6][t]; pool = ['Oyun Kurucu', 'Çalımcı']; pos = pick<Pos>(['CM', 'CM', 'DM', 'W', 'W']); }
    else if (id === 'ger') { add = [0, 1, 2][t]; traitP = 0.3; pool = ['Dayanıklı', 'Hava Hakimi']; }
    else if (id === 'ned') { traitP = 0.3; pool = ['Hızlı', 'Bitirici']; pos = pick<Pos>(['W', 'W', 'ST', 'ST', 'CM']); }
    else if (id === 'ita' && Math.random() < 0.7) { pos = pick(DEF_POS); add = [2, 3, 4][t]; traitP = [0.4, 0.5, 0.6][t]; pool = ['Duvar']; }
    if (i === star) add += 6;
    const y = mkPlayer(c, [lo + add, hi + add], [16, 17], traitP, i === star, pos, pool);
    if (id === 'ned') y.grow = [0.4, 0.7, 1.0][t];
    c.youth.push(y); out.push(y);
  }
  return out;
}
// ---------- bilet: fiyati kullanici secer. Taraftarin odemeye razi oldugu tutar kulubun o anki durumuna baglidir (taraftar morali, lig sirasi,
// rakibin gucu, biraz sans); fiyat bunun altindaysa stat dolar, ustune ciktikca seyirci hizla duser. Morale etkisi yok. ----------
export const TICKET_BASE = 0.1; // FM (gosterimde 100 euro)
export const TICKET_STEPS = [0.5, 0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2];
export function gate(c: Career, oppIdx: number, rankNow: number): { att: number; fm: number; cafe: number } {
  const n = c.league.teams.length, me = c.league.teams[0], opp = c.league.teams[oppIdx];
  let W = 0.5 + c.tm / 100 + (rankNow <= Math.ceil(n / 3) ? 0.2 : rankNow > n - Math.ceil(n / 3) ? -0.15 : 0) + (opp && opp.gg > me.gg ? 0.15 : 0) + rnd(-0.1, 0.1);
  W = Math.max(0.3, W);
  const cap = STADIUM_CAP[c.facilities.stadium.level]; const frac = Math.min(1, occupancy(c) * Math.pow(W / c.ticket, 2.5) * (has(c, 'otopark') ? 1 + PARK_DEMAND : 1)); // Otopark: talep carpani
  const att = Math.round((cap * frac) / 10) * 10; const fm = Math.round(att * TICKET_BASE * c.ticket * CAREER_K.income * (has(c, 'loca') ? LOCA_K : 1)); // Localar: bilet geliri +%10
  const cafe = has(c, 'bufe') ? Math.round(att * BUFE_SPEND) : 0; // Bufeler: seyirci basina 10 euro
  c.gates.unshift({ season: c.league.season, week: c.league.week + 1, opp: opp ? opp.short : '', price: c.ticket, att, cap, fm }); if (c.gates.length > 10) c.gates.length = 10;
  return { att, fm, cafe };
}
export { fmtLeft, gameNow };
