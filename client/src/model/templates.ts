// Takim sablonlari (Mac Modu ve Kariyer ligi botlari) ve zorluk kademeleri.
import { DOCTRINES, DOCTRINE_LIST, FORMATION_LIST, NAMES_A, NAMES_B, botRules, type Doctrine, type Formation, type TeamIn } from '../engine.js';
import { mkSquad, newTeamSetup, userTeamIn } from './club.js';
import type { Club, MatchModeState, RosterPlayer, TeamSetup } from './types.js';

export interface Template { id: string; name: string; short: string; color: string; color2: string; formation: Formation; doctrine: Doctrine; gg: number; blurb: Record<'tr' | 'en', string> }
export const TEMPLATES: Template[] = [
  { id: 'kartal', name: 'Kartal SK', short: 'KSK', color: '#d2433d', color2: '#ffffff', formation: '4-3-3', doctrine: 'gegenpress', gg: 62, blurb: { tr: 'Yüksek pres, önde hat, hızlı tempo. Kondisyonu erken biter.', en: 'High press, high line, fast tempo. Runs out of legs early.' } },
  { id: 'liman', name: 'Liman FK', short: 'LFK', color: '#3b6fd6', color2: '#ffffff', formation: '4-4-2', doctrine: 'direct', gg: 60, blurb: { tr: 'Uzun top, iki forvet, ikinci top. Hava hakimi stoperlere karşı zorlanır.', en: 'Long ball, two strikers, second balls. Struggles against aerial centre-backs.' } },
  { id: 'yildiz', name: 'Yıldız Gücü', short: 'YLD', color: '#f2d94e', color2: '#1b1a0c', formation: '4-2-3-1', doctrine: 'possession', gg: 64, blurb: { tr: 'Kısa pas, sabırlı oyun, geniş. Yüksek prese karşı top kaybeder.', en: 'Short passing, patient, wide. Loses the ball under a high press.' } },
  { id: 'kale', name: 'Kale Spor', short: 'KAL', color: '#2f6b3a', color2: '#ffffff', formation: '5-3-2', doctrine: 'bus', gg: 58, blurb: { tr: 'Derin blok, otobüs. Az pozisyon verir, az üretir.', en: 'Deep block, parks the bus. Concedes little, creates little.' } },
  { id: 'ruzgar', name: 'Rüzgâr Spor', short: 'RZG', color: '#6fa8ff', color2: '#0e1512', formation: '3-5-2', doctrine: 'wings', gg: 61, blurb: { tr: 'Kanat oyunu, bindiren bekler, ortalar. Arkası boş.', en: 'Wing play, overlapping full-backs, crosses. Exposed at the back.' } },
  { id: 'bogaz', name: 'Boğaz SK', short: 'BGZ', color: '#9b59b6', color2: '#ffffff', formation: '4-3-3', doctrine: 'gegenpress', gg: 63, blurb: { tr: 'Yüksek pres, önde hat. Uzun topa ve arkaya koşuya açık.', en: 'High press, high line. Open to long balls and runs in behind.' } },
  { id: 'simsek', name: 'Şimşek FK', short: 'SMS', color: '#e0a63f', color2: '#1b1a0c', formation: '4-4-2', doctrine: 'counter', gg: 59, blurb: { tr: 'Derin hat, hızlı kontra, riskli koşular. Topu az tutar.', en: 'Deep line, quick counters, risky runs. Little possession.' } },
  { id: 'anadolu', name: 'Anadolu Birlik', short: 'ANB', color: '#e67e22', color2: '#ffffff', formation: '4-3-3', doctrine: 'balanced', gg: 60, blurb: { tr: 'Dengeli, belirgin zayıflığı yok; belirgin silahı da yok.', en: 'Balanced; no clear weakness, no clear weapon either.' } },
];
export const DIFFS = [1, 2, 3, 4, 5] as const;
// 11 Kasim: her kademe bir alt kademenin parametrelerini alir (oyun zor geldi); Amator icin yeni taban.
const AI: Record<number, { noiseMult: number; readAcc: number; react: number; timing: number }> = {
  1: { noiseMult: 4, readAcc: 0.2, react: 0.85, timing: 0.3 },
  2: { noiseMult: 3, readAcc: 0.3, react: 0.7, timing: 0.4 },
  3: { noiseMult: 2, readAcc: 0.45, react: 0.6, timing: 0.55 },
  4: { noiseMult: 1, readAcc: 0.6, react: 0.5, timing: 0.7 },
  5: { noiseMult: 0.8, readAcc: 0.75, react: 0.42, timing: 0.8 },
};
export function botTeamIn(tpl: { name: string; short: string; color: string; color2: string; formation: Formation; doctrine: Doctrine; gg: number }, diff: number, names: string[] = NAMES_B): TeamIn {
  const t = mkSquad({ name: tpl.name, short: tpl.short, color: tpl.color, color2: tpl.color2, formation: tpl.formation }, tpl.gg, names);
  const ggOff = (diff - 3) * 2; for (const p of [...t.players, ...(t.bench || [])]) p.gg = Math.max(30, Math.min(99, p.gg + ggOff));
  return botBrain(t, tpl.doctrine, diff);
}
// bot davranisi: doktrin taktigi, zorluga gore yapay zeka ve kurallar
export function botBrain(t: TeamIn, doctrine: Doctrine, diff: number): TeamIn {
  t.tactic = { ...(DOCTRINES[doctrine].tactic as any), doctrine };
  t.mainTactic = { ...t.tactic }; t.duties = {};
  t.ai = AI[diff] || AI[2];
  t.rules = botRules(Math.max(0, diff - 2)); t.think = Math.max(0, diff - 2);
  t.U = 53 + diff * 2; t.T = 46 + diff * 4; t.F = 53 + diff * 2; t.M = 70;
  return t;
}
export const tplById = (id: string) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];

// ---- Mac Modu: takimlar guc seviyesiyle secilir (yildiz + hat gucleri); takima bagli hazir taktik yoktur ----
// Yildiz -> kadro tabani (GG): 2,5 -> 57 · 3 -> 60 · 3,5 -> 63 · 4 -> 66 · 4,5 -> 69. lines = [hucum, orta saha, savunma] sapmasi.
// (Oneri degerler; Metrik sekmesiyle birlikte kesinlesecek. Kariyer ligindeki bot gucleri TEMPLATES.gg'den gelir, buradan etkilenmez.)
export const MM_LEVEL: Record<string, { stars: number; gg: number; lines: [number, number, number] }> = {
  kale: { stars: 2.5, gg: 57, lines: [-3, -1, 4] }, simsek: { stars: 3, gg: 60, lines: [3, -2, -1] }, liman: { stars: 3, gg: 60, lines: [2, -2, 1] },
  anadolu: { stars: 3.5, gg: 63, lines: [0, 0, 0] }, ruzgar: { stars: 3.5, gg: 63, lines: [3, 0, -3] }, kartal: { stars: 4, gg: 66, lines: [3, 1, -3] },
  bogaz: { stars: 4, gg: 66, lines: [1, 2, -2] }, yildiz: { stars: 4.5, gg: 69, lines: [0, 3, -2] },
};
// secim ekranindaki sira: zayiftan gucluye
export const MM_ORDER: string[] = ['kale', 'simsek', 'liman', 'anadolu', 'ruzgar', 'kartal', 'bogaz', 'yildiz'];
const lineOf = (pos: string): 0 | 1 | 2 => (pos === 'ST' || pos === 'W' ? 0 : pos === 'CM' || pos === 'DM' ? 1 : 2);
// Mac Modu takimi: kadro guc seviyesinden uretilir; dizilis ve oyun anlayisi disaridan verilir (kullanici mac odasinda secer).
// Rakipte zorluk yalniz yapay zekayi etkiler; kadro gucu gosterilen seviyeyle ayni kalir.
export function mmTeamIn(id: string, o: { formation?: Formation; doctrine?: Doctrine; diff?: number; names?: string[]; user?: boolean } = {}): TeamIn {
  const tpl = tplById(id); const lv = MM_LEVEL[tpl.id] || { stars: 3, gg: 60, lines: [0, 0, 0] as [number, number, number] };
  const formation = o.formation || (o.user ? '4-3-3' : tpl.formation), doctrine = o.doctrine || (o.user ? 'balanced' : tpl.doctrine);
  const t = mkSquad({ name: tpl.name, short: tpl.short, color: tpl.color, color2: tpl.color2, formation }, lv.gg, o.names || NAMES_B);
  for (const p of [...t.players, ...(t.bench || [])]) p.gg = Math.max(30, Math.min(99, p.gg + lv.lines[lineOf(p.pos)]));
  const out = botBrain(t, doctrine, o.user ? 3 : o.diff ?? 2);
  if (o.user) { delete out.ai; out.rules = []; out.think = 0; out.U = 60; out.T = 60; out.F = 60; out.M = 70; }
  return out;
}
// secim ekrani icin: genel guc ve uc hat gucu (ilk 11, 4-3-3 dizilisinde)
export function mmStrength(id: string): { stars: number; gg: number; lines: [number, number, number] } {
  const tpl = tplById(id); const lv = MM_LEVEL[tpl.id] || { stars: 3, gg: 60, lines: [0, 0, 0] as [number, number, number] };
  const t = mkSquad({ name: tpl.name, short: tpl.short, color: tpl.color, color2: tpl.color2, formation: '4-3-3' }, lv.gg, NAMES_B);
  const sum = [0, 0, 0], cnt = [0, 0, 0]; let all = 0;
  for (const p of t.players) { const i = lineOf(p.pos); const g = p.gg + lv.lines[i]; sum[i] += g; cnt[i]++; all += g; }
  return { stars: lv.stars, gg: Math.round(all / t.players.length), lines: [0, 1, 2].map((i) => Math.round(sum[i] / Math.max(1, cnt[i]))) as [number, number, number] };
}

// ---- Mac Modu'nda kullanicinin takimi ----
// Kadro guc seviyesinden uretilir: 18 futbolcu, sabit kimlik (p1..p18), dogal mevkiler 4-3-3'e gore; kayda yazilmaz (her seferinde ayni cikar).
// Taktik kurulumu (dizilis, talimatlar, ilk 11, gorevler, durum kurallari, sekiller, rotasyon) kayitta tutulur ve takimdan bagimsizdir:
// kullanici hangi takimi secerse secsin ayni kurulumla oynar; kariyerdeki kadro ve taktik tahtasi ekranlari bu kurulum uzerinde calisir.
const mmLv = (id: string) => MM_LEVEL[tplById(id).id] || { stars: 3, gg: 60, lines: [0, 0, 0] as [number, number, number] };
export function mmClub(id: string): Club { const tpl = tplById(id); return { name: tpl.name, short: tpl.short, city: '', stadium: '', color: tpl.color, color2: tpl.color2, gg: mmLv(id).gg, createdAt: 0 }; }
export function mmRoster(id: string): RosterPlayer[] {
  const tpl = tplById(id); const lv = mmLv(id);
  const t = mkSquad({ name: tpl.name, short: tpl.short, color: tpl.color, color2: tpl.color2, formation: '4-3-3' }, lv.gg, NAMES_A);
  return [...t.players, ...(t.bench || [])].map((p: any, i) => ({ id: 'p' + (i + 1), num: p.num, name: p.name, natPos: p.pos, gg: Math.max(30, Math.min(99, p.gg + lv.lines[lineOf(p.pos)])), age: p.age, traits: p.traits || [], fatigue: p.fatigue ?? 20 }));
}
// kayittaki kurulum; yoksa kariyerdeki yeni takimla ayni varsayilanla kurulur (legacy: eski surumde mac odasinda secilen dizilis ve oyun anlayisi)
export function mmSetupOf(mm: MatchModeState, legacy: { f?: string; d?: string } = {}): TeamSetup {
  if (!mm.setup || typeof mm.setup !== 'object') {
    const tt = newTeamSetup();
    if ((FORMATION_LIST as readonly string[]).includes(legacy.f || '')) tt.formation = legacy.f as Formation;
    if ((DOCTRINE_LIST as readonly string[]).includes(legacy.d || '')) { tt.doctrine = legacy.d as Doctrine; tt.tactic = { ...(DOCTRINES[tt.doctrine].tactic as any) }; }
    mm.setup = tt;
  }
  const tt = mm.setup;
  if (!DOCTRINES[tt.doctrine]) tt.doctrine = 'balanced'; if (!tt.tactic) tt.tactic = { ...(DOCTRINES[tt.doctrine].tactic as any) };
  if (!tt.duties) tt.duties = {}; if (!Array.isArray(tt.rules)) tt.rules = [];
  return tt;
}
export function mmUserTeamIn(id: string, tt: TeamSetup): TeamIn { return userTeamIn(mmClub(id), mmRoster(id), tt); }
