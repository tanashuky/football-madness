// Kadro ve taktik tahtasi ekranlari iki kaynakla calisir: Kariyer takimi (kayittaki kadro) ve Mac Modu takimi (guc seviyesinden uretilen kadro).
// Ekran, nereden acildigina bakar: mac odasindan Mac Modu baglamiyla (from.kind === 'mm') geldiyse Mac Modu kurulumu duzenlenir.
import { store } from '../core/store.js';
import { mmClub, mmRoster, mmSetupOf } from '../model/templates.js';
import type { Career, Club, RosterPlayer, TeamSetup } from '../model/types.js';

// Mac Modu'nda son secimler (takimlar, zorluk, sure, taktik tahtasinda son acilan seviye) cihazda tutulur
const MM_KEY = 'fm.mm.pick';
export function mmLast(): any { try { return JSON.parse(localStorage.getItem(MM_KEY) || '{}') || {}; } catch (e) { return {}; } }
export function mmSave(o: any) { try { localStorage.setItem(MM_KEY, JSON.stringify({ ...mmLast(), ...o })); } catch (e) {} }
export function mmSetup(): TeamSetup { return mmSetupOf(store.db.mm, mmLast()); }

export interface TeamSrc { mm: string | null; club: Club; roster: RosterPlayer[]; tt: TeamSetup; k: Career | null }
export function teamSrc(c: any): TeamSrc | null {
  const f = c && c.from;
  if (f && f.kind === 'mm' && f.mine) return { mm: f.mine, club: mmClub(f.mine), roster: mmRoster(f.mine), tt: mmSetup(), k: null };
  const k = store.db.career; if (!k || !store.db.account) return null;
  return { mm: null, club: store.db.account.club, roster: k.roster, tt: k.team, k };
}
