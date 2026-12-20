// Mac akisi: oda -> (anlik simulasyon | mac ekrani) -> sonuc isleme (lig / kupa / odul) -> rapor. Tekrar kaydi localStorage'da.
import { P, replayOf, setControl, simulate, step, validateTeam, verifyReplay } from '../engine.js';
import { store, save } from '../core/store.js';
import { go, render } from '../core/router.js';
import { toast } from '../core/ui.js';
import { t } from '../core/i18n.js';
import * as sim from '../match/sim.js';
import { buildReport } from '../model/report.js';
import { applyMyResult, weekWeather } from '../model/career.js';
import { applyCupResult } from '../model/cup.js';
import { afterCup, applyCards, fixLineup, injure, matchInputs } from '../model/manage.js';
import { track } from '../model/missions.js';
import { grantCareer } from '../model/rewards.js';
import { kitOf } from '../core/crest.js';
const REPLAY_KEY = 'fm.lastReplay';
export function saveReplay(st) { try {
    const r = replayOf(st);
    if (r)
        localStorage.setItem(REPLAY_KEY, JSON.stringify(r));
}
catch (e) {
    console.error('replay', e);
} }
export function loadReplay() { try {
    return JSON.parse(localStorage.getItem(REPLAY_KEY) || 'null');
}
catch (e) {
    return null;
} }
export function clearReplay() { try {
    localStorage.removeItem(REPLAY_KEY);
}
catch (e) { } }
export function verifyLast() { const rep = loadReplay(); if (!rep)
    return null; const t0 = performance.now(); const v = verifyReplay(rep); return { ok: v.ok, n: rep.cmds.length, ms: Math.round(performance.now() - t0) }; }
export function startMatchFlow(c, me, opp, home, instant) {
    const s = store.db.settings;
    const teams = home ? [me, opp] : [opp, me];
    const side = home ? 0 : 1;
    if (home)
        me.home = true;
    else
        opp.home = true;
    // kariyer: tesis agaclarinin maca etkisi (ic sahada taraftar morali, Tribun dali ve zemin; Veri merkezi mac ici uyum suresini kisaltir)
    if (c.kind === 'career' && store.db.career)
        Object.assign(me, matchInputs(store.db.career, home));
    const seed = (c.seed ?? (Date.now() % 1000000)) | 0;
    const minutes = c.minutes || s.minutes;
    // esitlik: kupada uzatma + penaltilar; Mac Modu'nda maca giriste secilir (beraberlik / altin gol / penaltilar)
    const ko = c.cup ? { knockout: true } : c.kind === 'mm' && (c.tie === 'golden' || c.tie === 'pens') ? { knockout: true, tie: c.tie } : { knockout: false };
    if (c.kind === 'mm' && c.weather && c.weather !== 'clear')
        ko.weather = c.weather; // Mac Modu'nda hava secilir
    if (c.kind === 'career' && store.db.career) {
        const w = weekWeather(store.db.career, !!c.cup);
        if (w !== 'clear')
            ko.weather = w;
    } // kariyerde haftanin havasi rastlantisal
    const finish = (st, inst) => { const rep = buildReport(st, side, c.kind, inst, minutes); afterMatch(c, rep); go('report', { rep, c }, false); };
    if (instant) {
        P.clockRate = 90 / minutes;
        P.dt = 0.1;
        P.playSpeed = 1;
        const st = simulate(teams[0], teams[1], seed, ko);
        P.clockRate = 6;
        clearReplay();
        finish(st, true);
        return;
    }
    try {
        validateTeam(teams[0], teams[0].name);
        validateTeam(teams[1], teams[1].name);
    }
    catch (e) {
        console.error(e);
        toast(t('match.startFail') + ': ' + (e && e.message ? e.message : e), 'err');
        return;
    }
    try {
        const myKit = c.kind === 'career' ? store.db.account?.club.kit?.pat : undefined;
        const kitPats = teams.map((tm, i) => (i === side && myKit !== undefined ? myKit : kitOf(tm).pat));
        sim.startMatch({ teams, side, minutes, seed, knockout: ko.knockout, tie: ko.tie, weather: ko.weather, kitPats, mode: s.mode, keys: s.keys, assistP: s.assistP, assistS: s.assistS, autoSwitch: s.autoSwitch, vibration: s.vibration, layer: s.layer || s.mode !== 'team', left: s.left, cam: s.cam, names: s.names, ball: s.ball, reduceMotion: s.reduceMotion,
            onEnd: (st) => { saveReplay(st); finish(st, false); },
            onExit: (st) => { if (st && !st.done) {
                setControl(st, side, 'none');
                let g = 0;
                while (!st.done && g++ < 40000)
                    step(st);
                toast(t('match.abandoned'));
            } if (st) {
                saveReplay(st);
                finish(st, false);
            }
            else
                render(); } });
    }
    catch (e) {
        console.error(e);
        try {
            sim.exit();
        }
        catch (e2) { }
        render();
        toast(t('match.startFail') + ': ' + (e && e.message ? e.message : e), 'err');
    }
}
export function watchLastReplay() {
    const r = loadReplay();
    if (!r) {
        toast(t('report.verify.none'));
        return;
    }
    const s = store.db.settings;
    try {
        sim.watchReplay(r, { side: 0, cam: s.cam, names: s.names, ball: s.ball, reduceMotion: s.reduceMotion, onEnd: () => render(), onExit: () => render() });
    }
    catch (e) {
        console.error(e);
        try {
            sim.exit();
        }
        catch (e2) { }
        render();
        toast(t('match.startFail') + ': ' + (e && e.message ? e.message : e), 'err');
    }
}
function afterMatch(c, rep) {
    const db = store.db;
    if (c.kind === 'mm') {
        // Mac Modu'nda bilgisayara karsi Elo degismez ve gosterilmez (kayittaki deger online tek maclar icin saklanir)
        db.mm.played++;
        db.mm.last = `${rep.teams[0].short} ${rep.goals[0]}–${rep.goals[1]} ${rep.teams[1].short}${rep.shootout ? ` (${rep.shootout[0]}–${rep.shootout[1]} ${t('cup.pens')})` : ''}`;
        if (rep.shootout)
            rep.result = rep.shootout[rep.side] > rep.shootout[1 - rep.side] ? 'win' : 'loss';
    }
    else if (db.career) {
        const k = db.career;
        // mac ici sakatliklar: sure belirlenir, sakat futbolcu ilk 11'den cikar (bu macin haftasi sayilmaz: once hafta islenir, sonra sakatlik yazilir)
        const hurt = rep.players.filter((p) => p.injured).map((p) => k.roster.find((q) => q.num === p.num)).filter((p) => !!p && !p.inj);
        rep.bans = applyCards(k, !!c.cup, rep.players);
        {
            const home = c.home !== false;
            const gf = home ? rep.goals[0] : rep.goals[1], ga = home ? rep.goals[1] : rep.goals[0];
            track(db, { t: 'match', gf, ga, home, youth: rep.players.filter((p) => !p.subbed || true).slice(0, 11).filter((p) => { const q = k.roster.find((x) => x.num === p.num); return q && q.age <= 19; }).length });
        }
        if (c.cup && k.cup) {
            const r = applyCupResult(k, rep.goals, c.home !== false, rep.shootout);
            rep.cup = { round: k.cup.log[k.cup.log.length - 1].round, win: r.win, title: r.title, kind: k.cup.kind };
            rep.fm = r.fm;
            rep.result = r.win ? 'win' : 'loss';
            if (r.win)
                rep.pp = grantCareer(db.rewards, r.title ? 'cupTitle' : 'cup');
            afterCup(k, k.team.lineup || []); // kupa maci hafta ici oynanir: yalniz mac yorgunlugu (hafta lig maciyla kapanir)
        }
        else {
            const r = applyMyResult(k, c.oppIdx, c.home !== false, rep.goals);
            rep.rank = r.rank;
            rep.fm = r.fm;
            if (r.result !== 'loss')
                rep.pp = grantCareer(db.rewards, r.result === 'win' ? 'win' : 'draw');
        }
        rep.injuries = hurt.map((p) => ({ name: p.name, n: injure(k, p) }));
        fixLineup(k);
    }
    save();
}
