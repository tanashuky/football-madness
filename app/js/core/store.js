// Kayit: tek nesne (SaveV1) localStorage'da; her save() aninda yazar ve dinleyicileri (bulut, ekran) haberdar eder.
// Eski demo kaydi (fm.demo.v1) ilk acilista tasinir: kulup, kadro, taktik, solo lig -> Kariyer; Elo -> Mac Modu.
import { DEF_SETTINGS, EMPTY_REWARDS } from '../model/types.js';
export const SAVE_KEY = 'fm.save.v1';
const DEMO_KEY = 'fm.demo.v1';
export const APP_VERSION = '0.1.0';
export const store = { db: fresh() };
const listeners = new Set();
export function onSave(f) { listeners.add(f); return () => listeners.delete(f); }
export function fresh() {
    // kucuk ekranda varsayilan kamera Yakin (tam sahada oyuncular 6 px kaliyor)
    const small = typeof innerWidth === 'number' && Math.min(innerWidth, innerHeight) < 600;
    return { v: 1, updatedAt: 0, account: null, settings: { ...DEF_SETTINGS, cam: small ? 'near' : 'full', sound: { ...DEF_SETTINGS.sound } }, career: null, mm: { elo: 1000, played: 0, last: null }, rewards: EMPTY_REWARDS(), missions: { day: '', daily: [], week: '', weekly: [], streak: 0 }, online: null };
}
export function load() {
    let db = null;
    try {
        db = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    }
    catch (e) {
        db = null;
    }
    if (!db) {
        db = migrateDemo() ?? fresh();
    }
    store.db = normalize(db);
    return store.db;
}
export function save() {
    store.db.updatedAt = Date.now();
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(store.db));
    }
    catch (e) { /* depolama dolu ya da kapali: kayit bellekte surer */ }
    listeners.forEach((f) => f(store.db));
}
// bulut kaydi geldi: yereli degistir (normalize + kaydet; bulut push tetiklenmesin diye dinleyiciler cagrilmaz)
export function replace(db) { store.db = normalize(db); try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(store.db));
}
catch (e) { } }
export function reset() { try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(DEMO_KEY);
    localStorage.removeItem('fm.lastReplay');
}
catch (e) { } store.db = fresh(); }
// hesaptan cikis ya da baska hesaba gecis: bu cihazdaki oyun kaydi silinir, cihaz ayarlari (dil, erisilebilirlik, kontroller) kalir.
// Dinleyiciler cagrilmaz (bos kayit buluta yazilmasin); updatedAt 0 oldugu icin sonraki giriste buluttaki kayit kazanir.
export function wipe() { const keep = store.db.settings; reset(); store.db.settings = keep; try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(store.db));
    localStorage.removeItem('fm.mm.pick');
    localStorage.removeItem('fm.home.mode');
}
catch (e) { } }
// eksik alanlari varsayilanla doldurur (eski surum kayitlari, bozuk alanlar)
export function normalize(db) {
    const f = fresh();
    const out = { ...f, ...db, v: 1 };
    out.settings = { ...f.settings, ...(db.settings || {}), sound: { ...f.settings.sound, ...((db.settings || {}).sound || {}) } };
    // pas yardimi varsayilani Kismi oldu: eski kayitta hala eski varsayilan (Kapali) duruyorsa bir kez Kismi'ye alinir; sonra kullanicinin secimi korunur
    if (!(db.settings || {}).assistV2) {
        if (out.settings.assistP === 0)
            out.settings.assistP = 1;
        out.settings.assistV2 = true;
    }
    out.mm = { ...f.mm, ...(db.mm || {}) };
    out.rewards = { ...f.rewards, ...(db.rewards || {}) };
    if (!Array.isArray(out.rewards.entries))
        out.rewards.entries = [];
    out.missions = { ...f.missions, ...(db.missions || {}) };
    if (out.career)
        out.career = normalizeCareer(out.career);
    out.online = null;
    return out;
}
function normalizeCareer(c) {
    c.fm = Number.isFinite(c.fm) ? c.fm : 0;
    c.ledger = Array.isArray(c.ledger) ? c.ledger : [];
    {
        const f0 = c.facilities || {};
        const lv0 = (k) => ({ level: 0, ...(f0[k] || {}) }); // yeni tesisler (antrenman tesisi, stadyum eklentileri) eski kayitlarda 0'dan baslar
        c.facilities = { ...f0, stadium: { level: 1, ...(f0.stadium || {}) }, academy: lv0('academy'), training: lv0('training'), club: lv0('club') };
    } // parking / cafe / shop yalniz eski kayitta durur (dugume tasinir)
    c.metrics = { U: 55, T: 55, F: 55, M: 70, ...(c.metrics || {}) };
    // tek takvim (kural surumu 2): eksik alanlar guvenli varsayilanla dolar; eski kayit ilk tick()'te tasinir (manage.migrate)
    c.cal = c.cal && Number.isFinite(c.cal.w) && Number.isFinite(c.cal.abs) ? c.cal : { w: 0, abs: 0 };
    c.plan = Array.isArray(c.plan) ? c.plan : [];
    c.planInd = Array.isArray(c.planInd) ? c.planInd : [];
    c.planKeep = c.planKeep !== false;
    c.report = c.report || null;
    c.build = c.build || null;
    c.nodes = c.nodes || {};
    c.school = c.school || null;
    c.staffAt = c.staffAt || {};
    c.acc = { pw: 0, st: 0, co: 0, ua: 0, ut: 0, uc: 0, ...(c.acc || {}) };
    if (c.shares)
        c.shares = { U: +c.shares.U || 0, T: +c.shares.T || 0, F: +c.shares.F || 0 };
    c.debt = c.debt || 0;
    c.scout = { job: null, found: null, ...(c.scout || {}) };
    c.pool = (Array.isArray(c.pool) ? c.pool : []).map((it) => ({ left: 0, fresh: false, club: '', ...it })).filter((it) => !it.club); // havuzda yalniz serbestler kalir; digerleri bot kadrolarinda
    c.tw = { open: false, kind: 'pre', week: 1, weeks: 4, closing: false, offers: [], listings: [], midDone: true, ...(c.tw || {}) };
    c.youth = Array.isArray(c.youth) ? c.youth : [];
    c.ticket = c.ticket || 1;
    c.gates = Array.isArray(c.gates) ? c.gates : [];
    c.nextId = c.nextId || 1;
    c.lastTick = c.lastTick || 0;
    c.staff = { tactic: 0, physical: 0, psych: 0, physio: 0, fans: 0, manager: 0, ...(c.staff || {}) };
    c.scoutFree = c.scoutFree || 0;
    c.news = Array.isArray(c.news) ? c.news : [];
    c.cup = c.cup || null;
    c.tm = Number.isFinite(c.tm) ? c.tm : 55;
    c.stats = { played: 0, won: 0, drawn: 0, lost: 0, seasons: 1, ...(c.stats || {}) };
    c.trophies = Array.isArray(c.trophies) ? c.trophies : [];
    c.history = Array.isArray(c.history) ? c.history : [];
    if (!c.team.duties)
        c.team.duties = {};
    if (!c.team.rules)
        c.team.rules = [];
    return c;
}
// demo kaydindan tasima: kulup ve ayarlar; solo lig varsa kadro+taktik+lig Kariyer olur, yoksa kadro+taktik bekler (ilk Kariyer'de kullanilir)
function migrateDemo() {
    let d = null;
    try {
        d = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null');
    }
    catch (e) {
        return null;
    }
    if (!d || !d.account || !d.account.club)
        return null;
    const f = fresh();
    const s = d.settings || {};
    const club = { city: '', stadium: '', gg: 62, createdAt: Date.now(), ...d.account.club };
    const out = { ...f, account: { guest: !!d.account.guest, club }, mm: { elo: d.mm?.elo ?? 1000, played: d.mm?.played ?? 0, last: d.mm?.last ?? null } };
    out.settings = { ...f.settings, keys: s.keys ?? 'arrows', assistP: s.assistP ?? 0, assistS: s.assistS ?? 1, autoSwitch: s.autoSwitch ?? true, ball: s.ball ?? 1.4, names: s.names ?? 'auto', cam: s.cam ?? 'full', mode: s.mode ?? 'sim', minutes: s.minutes ?? 10 };
    if (d.solo && d.roster && d.team) {
        const sl = d.solo;
        out.career = normalizeCareer({
            startedAt: Date.now(), diff: sl.diff ?? 2, minutes: sl.minutes ?? 10, roster: d.roster, team: d.team,
            league: { size: sl.teams.length, teams: sl.teams, fixtures: sl.fixtures, week: sl.week, season: sl.season ?? 1, results: sl.results ?? [], table: sl.table },
            fm: 0, stats: { played: (sl.results || []).filter((m) => m.a === 0 || m.b === 0).length, won: sl.table?.[0]?.w ?? 0, drawn: sl.table?.[0]?.d ?? 0, lost: sl.table?.[0]?.l ?? 0, seasons: sl.season ?? 1 },
        });
    }
    else if (d.team) {
        // lig yok: kadro (varsa) ve taktik, ilk Kariyer kurulana kadar "bekleyen" olarak tutulur
        pendingDemoSquad = { roster: Array.isArray(d.roster) ? d.roster : [], team: d.team };
    }
    out.updatedAt = d.updatedAt || Date.now();
    return out;
}
export let pendingDemoSquad = null;
export function takePendingDemoSquad() { const p = pendingDemoSquad; pendingDemoSquad = null; return p; }
