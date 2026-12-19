// Oyun saati (istemci tarafi): sunucu saatine esitlenir ve arada cihazin duvar saatiyle degil kesintisiz sayacla (performance.now) ilerler.
// Boylece cihaz saatini ileri almak insaati, antrenmani ya da gunluk sinirlari etkilemez (karar 19 Aralik 2026).
//  - Esitleme: acilista, uygulama one gelince, baglanti geri gelince ve 10 dakikada bir (Supabase'teki "time" fonksiyonu).
//  - Cevrimdisi: saat, son bilinen oyun saatinden devam eder ve yalniz uygulama acikken ilerler; baglanti gelince gercek saate atlar.
//  - Bu cihazda sunucu saati hic alinamadiysa (fonksiyona ulasilamiyor) eski davranis surer: cihaz saati. Sayaclar bozulmasin diye.
//  - Bulut kapaliysa (gelistirme / deneme) cihaz saati kullanilir.
import { CLOUD } from './cloud.js';
import { setGameClock } from '../model/clock.js';
const KEY = 'fm.clock';
let base = 0, perf0 = 0, last = 0, everOk = false, busy = false, lastSync = 0;
export const CLOCK = { synced: false, get trusted() { return everOk; }, get lastSync() { return lastSync; } };
function now() { const v = base + (performance.now() - perf0); if (v > last)
    last = v; return Math.round(last); }
function persist() { if (!everOk)
    return; try {
    localStorage.setItem(KEY, JSON.stringify({ t: now(), ok: true }));
}
catch (e) { } }
function setTrusted(ts, at) {
    if (!everOk)
        last = 0; // ilk esitleme: cihaz saatinden gelen gecici deger duzeltilir (geri de gidebilir)
    base = ts;
    perf0 = at;
    everOk = true;
    CLOCK.synced = true;
    lastSync = Date.now();
    setGameClock(now);
    persist();
}
export async function syncClock() {
    const cfg = CLOUD.cfg();
    if (!cfg || busy)
        return false;
    busy = true;
    try {
        const p0 = performance.now();
        const r = await fetch(cfg.url.replace(/\/$/, '') + '/functions/v1/time', { cache: 'no-store' }); // ust bilgisiz yalin istek: on kontrol (preflight) gerekmez
        if (!r.ok)
            return false;
        const j = await r.json();
        const ts = +j.t;
        const p1 = performance.now();
        if (!(ts > 1.6e12) || p1 - p0 > 15000)
            return false;
        setTrusted(ts + (p1 - p0) / 2, p1);
        return true;
    }
    catch (e) {
        return false;
    }
    finally {
        busy = false;
    }
}
export function initClock() {
    if (!CLOUD.cfg())
        return; // bulut kapali: cihaz saati
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    }
    catch (e) { }
    if (saved && saved.ok && saved.t > 1.6e12) {
        base = saved.t;
        perf0 = performance.now();
        everOk = true;
        setGameClock(now);
    } // son bilinen oyun saatinden devam
    syncClock();
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        persist();
    else
        syncClock(); });
    addEventListener('online', () => { syncClock(); });
    addEventListener('pagehide', persist);
    setInterval(persist, 15000);
    setInterval(() => { if (!document.hidden)
        syncClock(); }, 10 * 60e3);
}
