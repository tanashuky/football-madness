// Mac ekrani (Total simulation): motor adim adim kosar, tuval cizer; kullanici kaydirici (zihniyet), talimat ve degisiklik verir.
// Team play (joystick, vurus jesti) bu surumde demoda kalir; sonraki adimda buraya tasinir. Tekrar izleme de bu ekrandan (watchReplay).
import { kitOf } from '../core/crest.js';
import { P, applyCmd, autoSubsFor, ballMoving, controlledPlayer, createMatch, pendingSubs, replayOf, setControl, setMentality, step, fromFrame } from '../engine.js';
import { $, html, raw } from '../core/html.js';
import { t, opts as iopts } from '../core/i18n.js';
import { confirmBox } from '../core/ui.js';
import { reportError } from '../core/errors.js';
import * as ctl from './controls.js';
import { renderPanel, resetPanel } from './panel.js';
const SIM_DT = 0.1, PLAY_DT = 0.05, SPEED = 1.3; // fizik adimi ve oynama hizi (mac ~ minutes dakika surer)
const CAMS = { full: { mode: 'full', w: 65 }, length: { mode: 'smart', w: 108 }, near: { mode: 'smart', w: 65 } };
const PADX = 3.2, PADY = 2.2;
const M = {
    on: false, st: null, side: 0, user: 1, paused: false, acc: 0, prev: [], last: 0, raf: 0, endAt: 0, ment: 0,
    hooks: null, replay: null,
    names: 'auto', ball: 1.4, reduce: false, evSeen: 0, lastDead: -1, banners: [], trail: [],
    cam: { mode: 'full', w: 65, cx: 52.5, cy: 34, vx: 0, vy: 0, lx: 0, ly: 0, lt: 0 }, camKey: 'full', goalT: 0, lastW: 0, lastH: 0, tacOpen: false, team: false, keys: 'arrows', vib: true, decide: null, layer: false, left: false, assist: [0, 1, true],
    kit: ['#d2433d', '#3b6fd6'], // cizim renkleri (forma catismasinda deplasman ikinci rengine ya da notr renge gecer)
    kitText: ['#fff', '#fff'], // numara rengi (acik formada koyu)
    kit2: ['#ffffff', '#ffffff'], kitPat: [0, 0], // forma deseni: ikinci renk ve desen
};
const lum = (h) => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const rgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h.trim()); if (!m)
    return [128, 128, 128]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const colorDist = (a, b) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2); };
export function kitColors(home, away) {
    const h = home.color || '#d2433d';
    for (const c of [away.color, away.color2, '#e9efe9', '#f2d94e', '#1b1a0c'])
        if (c && colorDist(h, c) > 110)
            return [h, c];
    return [h, away.color || '#3b6fd6'];
}
let cv, ctx;
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#fff';
const snapshot = (st) => st.players.map((p) => [p.x, p.y, 0]).concat([[st.ball.x, st.ball.y, st.ballZ]]);
const isDead = (st) => st.t < st.restartUntil && !ballMoving(st);
const clockText = (st) => { const m = Math.floor(st.clock / 60), s = Math.floor(st.clock % 60); return `${m}:${String(s).padStart(2, '0')}`; };
function bar() {
    const st = M.st;
    const rep = !!M.replay;
    const ment = iopts('match.ment.' + M.ment);
    return String(html `
  <div class="mTop">
    <div class="xs h"><i style="background:${M.kit[0]}"></i><span>${st.teams[0].short}</span><b id="mSh">${st.stats[0].goals}</b></div>
    <div class="xs a"><i style="background:${M.kit[1]}"></i><span>${st.teams[1].short}</span><b id="mSa">${st.stats[1].goals}</b></div><b id="mScore" hidden>${st.stats[0].goals} : ${st.stats[1].goals}</b>
    <div class="clk" id="mClock">0:00</div>${raw(wxChip(st))}
    <div class="right">${rep ? '' : html `<div class="ment" id="mMent"><button class="ib" id="mentDn" aria-label="${t('match.ment.less')}">◀</button><span id="mentOut">${ment.label}</span><button class="ib" id="mentUp" aria-label="${t('match.ment.more')}">▶</button></div>`}${M.team ? '' : html `<button class="ib" id="mLayer" aria-pressed="${M.layer}" title="${t('settings.layer')}">▦</button>`}<button class="ib" id="mCam" title="${t('room.camera')}">⌖</button><button class="ib" id="mPause" aria-label="${t('pause.title')}">${M.paused ? '▶' : '❚❚'}</button>${rep ? html `<button class="ib" id="mExit">✕</button>` : ''}</div>
  </div>
  <div class="mStats" id="mStats" ${M.layer ? '' : raw('hidden')}></div>
  <div class="mTicker" id="mTicker"></div>
  ${M.team ? '' : html `<div class="mBottom">
    ${rep ? html `<span class="tag">${t('report.replay')}</span>` : ''}
    <div class="seg sm" id="mSpeed"><button data-v="1" aria-pressed="true">1×</button><button data-v="2" aria-pressed="false">2×</button><button data-v="4" aria-pressed="false">4×</button></div>
  </div>`}`);
}
// hava simgesi: yagmur, kar, ruzgar (ok ruzgarin estigi yone doner; dunya yonu sabit oldugu icin devre arasinda degismez), sicak
const WX_ICON = {
    rain: '<path d="M7 15.5a4 4 0 0 1 .4-7.98 5.4 5.4 0 0 1 10.4 1.3 3.4 3.4 0 0 1-.3 6.68z"/><path d="M8.6 18.4l-.7 2M12.6 18.4l-.7 2M16.6 18.4l-.7 2"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M9.8 4.6L12 6.6l2.2-2M9.8 19.4l2.2-2 2.2 2"/>',
    wind: '<path d="M4 12h15M13.5 6.5L19 12l-5.5 5.5"/>',
    heat: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
};
function wxChip(st) {
    const k = st.weather;
    if (k === 'clear' || !WX_ICON[k])
        return '';
    const rot = k === 'wind' ? Math.round((Math.atan2(st.wx.wind[1], st.wx.wind[0]) * 180) / Math.PI) : 0;
    return String(html `<div class="wxc ${k}" id="mWx" role="img" aria-label="${t('mm.weather')}: ${t('wx.' + k)}" title="${t('mm.weather')}: ${t('wx.' + k)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(${rot}deg)">${raw(WX_ICON[k])}</svg>${k === 'wind' ? html `<span>${t('wx.wind.short')}</span>` : ''}</div>`);
}
function hud() {
    return String(html `<div id="mBar">${raw(bar())}</div>
  <div class="mOverlay" id="mPauseBox" hidden><div class="box"><h3>${t('match.pause')}</h3><div class="row"><button class="btn prim" id="mResume">${t('match.resume')}</button><button class="btn ghost" id="mQuit">${t('match.exit')}</button></div></div></div>
  <div class="mOverlay" id="mTacBox" hidden></div>
  <div class="rotate" id="mRotate"><div>${t('match.rotate')}<br><button class="btn sm ghost" id="mRotExit">${t('match.exit')}</button></div></div>`);
}
function bind() {
    const root = $('match');
    // duraklat = mac menusu (taktik, degisiklik, cikis orada); tekrar izlemede menu yok, yalniz duraklatma kutusu
    $('mPause').onclick = () => userPause();
    $('mResume').onclick = () => togglePause();
    const ex = $('mExit');
    if (ex)
        ex.onclick = () => askExit();
    $('mQuit').onclick = () => askExit();
    $('mRotExit').onclick = () => askExit();
    $('mCam').onclick = () => { const ks = Object.keys(CAMS); applyCam(ks[(ks.indexOf(M.camKey) + 1) % ks.length]); };
    const ly = $('mLayer');
    if (ly)
        ly.onclick = () => setLayer(!M.layer);
    const dn = $('mentDn'), up = $('mentUp');
    if (dn)
        dn.onclick = () => setMent(M.ment - 1);
    if (up)
        up.onclick = () => setMent(M.ment + 1);
    const sp = $('mSpeed');
    if (sp)
        sp.onclick = (e) => { const b = e.target.closest('button'); if (!b)
            return; M.user = +b.dataset.v; for (const x of sp.children)
            x.setAttribute('aria-pressed', String(x === b)); };
    root.onkeydown = null;
}
function userPause() { if (M.replay)
    togglePause();
else if (M.tacOpen)
    closeTac();
else
    openTac(null, false, 'menu'); }
function openTac(decide = null, half = false, tab) {
    if (!M.st || M.replay || M.st.done)
        return;
    M.decide = decide;
    ctl.resetInput();
    resetPanel(decide, tab ?? (half ? 'menu' : undefined));
    const box = $('mTacBox');
    box.hidden = false;
    M.tacOpen = true;
    if (!M.paused)
        togglePause(true);
    renderPanel(box, { st: M.st, side: M.side, ment: M.ment, decide, half, team: M.team, canMode: true, layer: M.layer, setLayer, setMent, setMode, banner: (text, sub) => banner(text, 'rule', sub), close: closeTac, exit: () => { askExit(); } });
}
// oyun modu mac icinde degisir (haktan dusmez): Team play <-> Total simulation
function setMode(m) {
    const st = M.st;
    if (!st || M.replay)
        return;
    M.team = m === 'team';
    if (M.team)
        setControl(st, M.side, 'team', M.assist[0], M.assist[1], { autoSwitch: M.assist[2] });
    else
        setControl(st, M.side, 'none');
    document.body.classList.toggle('teamplay', M.team);
    M.user = 1;
    ctl.resetInput();
    $('mBar').innerHTML = bar();
    bind();
}
function closeTac() {
    // sakatlik / kaleci karari: degisiklik secilmediyse sistem en uygun yedegi alir
    if (M.decide !== null && M.st && !pendingSubs(M.st, M.side).some((q) => q.out === M.decide))
        autoSubsFor(M.st, M.side);
    M.decide = null;
    $('mTacBox').hidden = true;
    M.tacOpen = false;
    if (M.paused)
        togglePause(false);
}
function setLayer(on) { M.layer = on; const ly = $('mLayer'); if (ly)
    ly.setAttribute('aria-pressed', String(on)); const ms = $('mStats'); if (ms)
    ms.hidden = !on; }
function setMent(m) {
    if (!M.st || M.replay)
        return;
    M.ment = Math.max(-2, Math.min(2, m));
    setMentality(M.st, M.side, M.ment);
    const o = iopts('match.ment.' + M.ment);
    const mo = $('mentOut');
    if (mo)
        mo.textContent = o.label;
    banner(o.label.toUpperCase(), 'info', t('match.mentSub'));
}
function togglePause(force) {
    if (!M.st || M.st.done)
        return;
    M.paused = force === undefined ? !M.paused : force;
    ctl.resetInput();
    $('mPause').textContent = M.paused ? '▶' : '❚❚';
    $('mPauseBox').hidden = !M.paused || M.tacOpen;
}
async function askExit() {
    if (!M.on)
        return;
    const was = M.paused;
    if (!was)
        togglePause(true);
    const ok = M.st.done || M.replay ? true : await confirmBox(t('match.exit.confirm'), t('match.exit'), true);
    if (ok)
        exit();
    else if (!was)
        togglePause(false);
}
function applyCam(key) {
    M.camKey = key;
    const c = CAMS[key] || CAMS.full;
    M.cam.mode = c.mode;
    M.cam.w = c.w;
    document.body.classList.toggle('camnear', c.mode === 'smart'); // yakin kamerada sade ust duzen (20 Aralik 2026)
    if (M.st) {
        M.cam.cx = M.st.ball.x;
        M.cam.cy = M.st.ball.y;
        M.cam.vx = 0;
        M.cam.vy = 0;
    }
}
function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * dpr);
    cv.height = Math.round(cv.clientHeight * dpr);
    M.lastW = cv.clientWidth;
    M.lastH = cv.clientHeight;
    document.body.classList.toggle('portrait', innerHeight > innerWidth);
}
export function startMatch(o) {
    cv = $('pitch');
    ctx = cv.getContext('2d');
    P.clockRate = 90 / (o.minutes * SPEED);
    P.dt = o.mode === 'team' ? PLAY_DT : SIM_DT;
    P.playSpeed = SPEED;
    const st = createMatch(o.teams[0], o.teams[1], o.seed, { knockout: !!o.knockout, tie: o.tie, weather: o.weather });
    begin(st, o, null);
}
export function watchReplay(rep, o) {
    cv = $('pitch');
    ctx = cv.getContext('2d');
    Object.assign(P, JSON.parse(JSON.stringify(rep.P)));
    const teams = JSON.parse(JSON.stringify(rep.teams));
    const st = createMatch(teams[0], teams[1], rep.seed, { knockout: rep.knockout, tie: rep.tie, weather: rep.weather });
    st.rec = null;
    begin(st, { ...o, teams, minutes: 90 / (rep.P.clockRate * rep.P.playSpeed), seed: rep.seed }, { rep, ci: 0, done: false });
}
function begin(st, o, replay) {
    M.on = true;
    M.st = st;
    M.side = o.side;
    M.user = 1;
    M.paused = false;
    M.acc = 0;
    M.prev = snapshot(st);
    M.last = performance.now();
    M.endAt = 0;
    M.ment = 0;
    M.tacOpen = false;
    M.hooks = { onEnd: o.onEnd, onExit: o.onExit };
    M.replay = replay;
    M.names = o.names;
    M.ball = o.ball;
    M.reduce = !!o.reduceMotion;
    M.evSeen = 0;
    M.lastDead = -1;
    M.banners.length = 0;
    M.trail.length = 0;
    M.team = o.mode === 'team' && !replay;
    M.keys = o.keys ?? 'arrows';
    M.vib = o.vibration !== false;
    M.decide = null;
    M.left = !!o.left;
    M.assist = [o.assistP ?? 0, o.assistS ?? 1, o.autoSwitch ?? true];
    M.layer = o.layer ?? o.mode !== 'team';
    if (M.team)
        setControl(st, M.side, 'team', o.assistP ?? 0, o.assistS ?? 1, { autoSwitch: o.autoSwitch ?? true });
    else if (!replay)
        setControl(st, M.side, 'none');
    document.body.classList.toggle('teamplay', M.team);
    ctl.install({ cv, st: () => M.st, side: () => M.side, active: () => M.on && M.team && !M.paused && !!M.st && !M.st.done, keys: () => M.keys, vibrate: () => M.vib, left: () => M.left,
        onPause: () => userPause(), onExit: () => userPause(), onTac: () => (M.tacOpen ? closeTac() : openTac(null, false, 'approach')), onMent: (d) => setMent(M.ment + d), onCam: () => $('mCam').click() });
    M.kit = kitColors(st.teams[0], st.teams[1]);
    M.kitText = [lum(M.kit[0]) > 0.62 ? '#1b1a0c' : '#fff', lum(M.kit[1]) > 0.62 ? '#1b1a0c' : '#fff'];
    // forma deseni: desenin ikinci rengi, cizim renginden yeterince ayrisan ilk aday (takimin ikinci rengi, ana rengi, beyaz, siyah)
    M.kitPat = [0, 1].map((i) => { try {
        return o.kitPats ? o.kitPats[i] : kitOf(st.teams[i]).pat;
    }
    catch (e) {
        return 0;
    } });
    // desenin ikinci rengi: kendi cizim renginden ayrisan ve rakibin cizim rengine benzemeyen ilk aday; yoksa forma duz cizilir (takimlar karismasin)
    M.kit2 = [0, 1].map((i) => { const c2 = [st.teams[i].color2, st.teams[i].color, '#f3efe4', '#14181a'].find((c) => !!c && colorDist(M.kit[i], c) > 90 && colorDist(M.kit[1 - i], c) > 80); if (!c2)
        M.kitPat[i] = 0; return c2 || '#f3efe4'; });
    document.body.classList.add('match');
    $('match').hidden = false;
    $('mHud').innerHTML = hud();
    bind();
    applyCam(o.cam);
    fit();
    cancelAnimationFrame(M.raf);
    M.raf = requestAnimationFrame(frame);
}
// denemeler icin: o anki mac durumu (FM.sim.state())
export function state() { return M.st; }
export function exit() {
    if (!M.on)
        return;
    M.on = false;
    cancelAnimationFrame(M.raf);
    const hooks = M.hooks;
    M.hooks = null;
    const fin = M.st;
    M.st = null;
    M.replay = null;
    document.body.classList.remove('match', 'portrait', 'teamplay', 'camnear', 'goalshow');
    $('match').hidden = true;
    $('mHud').innerHTML = '';
    if (hooks && hooks.onExit)
        hooks.onExit(fin); // terk edilen macin kalan suresi ayni P ile simule edilir (tekrar tutarliligi): once onExit, sonra P sifirlama
    P.clockRate = 6;
    P.dt = 0.1;
    P.playSpeed = 1;
}
export const isOn = () => M.on;
// telefonun geri tusu: panel aciksa kapatir, degilse cikis onayi sorar
export function requestExit() { if (!M.on)
    return; if (M.tacOpen)
    closeTac();
else
    askExit(); }
export const replayNow = () => (M.st ? replayOf(M.st) : null);
function frame(now) {
    if (!M.on)
        return;
    try {
        frameBody(now);
    }
    catch (e) {
        reportError('match', e);
        M.paused = true;
    }
    M.raf = requestAnimationFrame(frame);
}
function frameBody(now) {
    const st = M.st;
    const dtReal = Math.min(0.1, (now - M.last) / 1000);
    M.last = now;
    if (cv.clientWidth !== M.lastW || cv.clientHeight !== M.lastH)
        fit();
    let alpha = 1;
    if (!M.paused && !st.done) {
        M.acc += dtReal * (1 / st.dt) * SPEED * (M.team ? 1 : M.user);
        let guard = 0;
        while (M.acc >= 1 && !st.done && guard++ < 200) {
            M.prev = snapshot(st);
            if (M.replay) {
                const c = M.replay.rep.cmds;
                while (M.replay.ci < c.length && c[M.replay.ci].k <= st.stepN)
                    applyCmd(st, c[M.replay.ci++]);
                if (st.stepN >= M.replay.rep.steps)
                    M.replay.done = true;
            }
            else if (M.team)
                ctl.feedInput(st, M.side);
            if (M.replay && M.replay.done) {
                if (!st.done) {
                    st.done = true;
                    st.events.push({ t: st.clock, type: 'end', side: 0 });
                }
            }
            else
                step(st);
            M.acc -= 1;
            watchEvents(st);
        }
        alpha = Math.min(1, M.acc);
        if (st.done) {
            M.endAt = M.endAt || performance.now();
        }
        $('mScore').textContent = `${st.stats[0].goals} : ${st.stats[1].goals}`;
        $('mSh').textContent = String(st.stats[0].goals);
        $('mSa').textContent = String(st.stats[1].goals);
        if (M.layer) {
            const a = st.stats[0], b = st.stats[1], pt = a.possTicks + b.possTicks || 1;
            $('mStats').textContent = `${t('report.poss')} %${Math.round((100 * a.possTicks) / pt)}–%${Math.round((100 * b.possTicks) / pt)} · ${t('report.shots')} ${a.shots}–${b.shots} · xG ${a.xg.toFixed(2)}–${b.xg.toFixed(2)} · ${t('report.corners')} ${a.corners}–${b.corners}`;
        }
        $('mClock').textContent = clockText(st) + (st.half === 2 ? ' · 2' : st.half > 2 ? ' · ET' : '');
    }
    if (M.endAt && performance.now() - M.endAt > 2200 && M.hooks) {
        const h = M.hooks;
        const fin = st;
        M.hooks = null;
        M.on = false;
        document.body.classList.remove('match', 'portrait', 'teamplay', 'camnear', 'goalshow');
        $('match').hidden = true;
        $('mHud').innerHTML = '';
        M.st = null;
        M.replay = null;
        P.clockRate = 6;
        P.dt = 0.1;
        P.playSpeed = 1;
        h.onEnd(fin);
        return;
    }
    draw(st, M.paused || M.reduce ? 1 : alpha, now);
}
function banner(text, kind, sub) { M.banners.push({ text, kind, sub, t0: performance.now() }); if (M.banners.length > 3)
    M.banners.shift(); }
function ticker(text) { const el = $('mTicker'); if (el) {
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
} }
function watchEvents(st) {
    for (; M.evSeen < st.events.length; M.evSeen++) {
        const e = st.events[M.evSeen];
        const tm = st.teams[e.side];
        const pl = e.player ? st.players.find((p) => p.side === e.side && p.num === e.player) : null;
        const who = pl ? `#${pl.num} ${pl.name}` : '';
        if (e.type === 'red' && M.team && e.side === M.side && pl && pl.pos === 'GK') {
            const n = pl.num;
            setTimeout(() => { if (M.on && M.st === st)
                openTac(n); }, 700);
        }
        if (e.type === 'goal') {
            document.body.classList.add('goalshow');
            clearTimeout(M.goalT);
            M.goalT = setTimeout(() => document.body.classList.remove('goalshow'), 7000);
            banner(t('ev.goal') + '!', 'goal', `${tm.short} · ${who}`);
            ticker(`${Math.floor(e.t / 60) + 1}' ${t('ev.goal')} ${tm.short} ${who}`);
        }
        else if (e.type === 'yellow') {
            banner(t('ev.yellow').toUpperCase(), 'yellow', `${tm.short} · ${who}`);
            ticker(`${Math.floor(e.t / 60) + 1}' ${t('ev.yellow')} ${tm.short} ${who}`);
        }
        else if (e.type === 'red') {
            banner(t('ev.red').toUpperCase(), 'red', `${tm.short} · ${who}`);
            ticker(`${Math.floor(e.t / 60) + 1}' ${t('ev.red')} ${tm.short} ${who}`);
        }
        else if (e.type === 'penalty')
            banner(t('ev.penalty').toUpperCase(), 'info', tm.short);
        else if (e.type === 'miss' && e.text && /direk/.test(e.text)) {
            banner(t('ev.post').toUpperCase() + '!', 'info', `${tm.short} · ${who}`);
        }
        else if (e.type === 'injury' && M.team && e.side === M.side && e.player) {
            banner(t('ev.injury').toUpperCase(), 'red', `${tm.short} · ${who}`);
            const n = e.player;
            setTimeout(() => { if (M.on && M.st === st)
                openTac(n); }, 700);
        }
        else if (e.type === 'injury')
            ticker(`${Math.floor(e.t / 60) + 1}' ${t('ev.injury')} ${tm.short} ${who}`);
        else if (e.type === 'sub')
            ticker(`${Math.floor(e.t / 60) + 1}' ${t('ev.sub')} ${tm.short} ${e.player2 ?? ''} → ${e.player ?? ''}`);
        else if (e.type === 'half') {
            banner(t('match.half').toUpperCase(), 'info');
            if (!M.replay)
                setTimeout(() => { if (M.on && M.st === st)
                    openTac(null, true); }, 900);
        }
        else if (e.type === 'end')
            banner(t('match.end').toUpperCase(), 'info');
        else if (e.type === 'rule' && e.side === M.side && e.text)
            banner(e.text.toUpperCase(), 'rule', t('match.ruleFired'));
    }
    if (st.deadStart !== M.lastDead && isDead(st) && st.deadReason && st.deadReason !== 'GOL' && st.deadReason !== 'Penaltı')
        banner(st.deadReason.toUpperCase(), 'info');
    if (st.deadStart !== M.lastDead && M.team)
        ctl.onDead();
    M.lastDead = st.deadStart;
}
// ust seridin alt kenari (tuval pikseli): olcum saniyede bir yenilenir
// ---------- cizim (demo sayfasindan tasindi; saha, oyuncular, efektler, top, pankartlar) ----------
function draw(st, alpha, now) {
    const Wc = cv.width, Hc = cv.height;
    if (!(Wc > 0 && Hc > 0))
        return;
    const PW = 105 + 2 * PADX, PH = 68 + 2 * PADY;
    let s, ox, oy;
    const C = M.cam;
    // ust serit yok (20 Aralik 2026 aksam): skor, saat ve dugmeler sahanin iki yanindaki koselerde durur; saha tam yukseklikte
    if (C.mode === 'smart') {
        s = Wc / C.w;
        const vh = Hc / s;
        const cdt = Math.min(0.05, (now - (C.lt || now)) / 1000);
        C.lt = now;
        const lx = (st.ball.vx ?? 0) * 0.35, ly = (st.ball.vy ?? 0) * 0.35, kl = 1 - Math.exp(-cdt * 2.0);
        C.lx += (Math.max(-8, Math.min(8, lx)) - C.lx) * kl;
        C.ly += (Math.max(-5, Math.min(5, ly)) - C.ly) * kl;
        const tx = st.ball.x + C.lx, ty = st.ball.y + C.ly, w0 = 3.2;
        C.vx += ((tx - C.cx) * w0 * w0 - 2 * w0 * C.vx) * cdt;
        C.vy += ((ty - C.cy) * w0 * w0 - 2 * w0 * C.vy) * cdt;
        const cv0 = Math.hypot(C.vx, C.vy), vmax = 26;
        if (cv0 > vmax) {
            C.vx *= vmax / cv0;
            C.vy *= vmax / cv0;
        }
        C.cx += C.vx * cdt;
        C.cy += C.vy * cdt;
        ox = Math.max(-PADX, Math.min(105 + PADX - C.w, C.cx - C.w / 2));
        oy = vh >= PH ? -PADY - (vh - PH) / 2 : Math.max(-PADY, Math.min(68 + PADY - vh, C.cy - vh / 2));
    }
    else {
        s = Math.min(Wc / PW, Hc / PH);
        ox = -PADX - (Wc / s - PW) / 2;
        oy = -PADY - (Hc / s - PH) / 2;
    }
    const X = (x) => (x - ox) * s, Y = (y) => (y - oy) * s;
    const g1 = css('--grass'), g2 = css('--grass2');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, Wc, Hc);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(0, 0, Wc, Hc);
    for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 ? g1 : g2;
        ctx.fillRect(X((i * 105) / 14), Y(0), (105 / 14) * s + 1, 68 * s);
    }
    const wk = st.weather;
    drawGround(wk, s, X, Y, Wc, Hc);
    ctx.strokeStyle = wk === 'snow' ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.8)';
    ctx.lineWidth = Math.max(1, s * 0.15);
    const R = (x, y, w, h) => ctx.strokeRect(X(x), Y(y), w * s, h * s);
    R(0, 0, 105, 68);
    ctx.beginPath();
    ctx.moveTo(X(52.5), Y(0));
    ctx.lineTo(X(52.5), Y(68));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X(52.5), Y(34), 9.15 * s, 0, Math.PI * 2);
    ctx.stroke();
    R(0, 13.84, 16.5, 40.32);
    R(88.5, 13.84, 16.5, 40.32);
    R(0, 24.84, 5.5, 18.32);
    R(99.5, 24.84, 5.5, 18.32);
    ctx.beginPath();
    ctx.arc(X(11), Y(34), 9.15 * s, -0.93, 0.93);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X(94), Y(34), 9.15 * s, Math.PI - 0.93, Math.PI + 0.93);
    ctx.stroke();
    for (const [cx, cy, a0] of [[0, 0, 0], [105, 0, Math.PI / 2], [105, 68, Math.PI], [0, 68, -Math.PI / 2]]) {
        ctx.beginPath();
        ctx.arc(X(cx), Y(cy), 1 * s, a0, a0 + Math.PI / 2);
        ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const x of [11, 94, 52.5]) {
        ctx.beginPath();
        ctx.arc(X(x), Y(34), s * 0.35, 0, Math.PI * 2);
        ctx.fill();
    }
    for (const [gx, dir] of [[0, -1], [105, 1]]) {
        const x0 = dir < 0 ? X(gx - 2.4) : X(gx), w = 2.4 * s, y0 = Y(30.34), h = 7.32 * s;
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.fillRect(x0, y0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 1; k < 7; k++) {
            ctx.moveTo(x0, y0 + (h * k) / 7);
            ctx.lineTo(x0 + w, y0 + (h * k) / 7);
        }
        for (let k = 1; k < 3; k++) {
            ctx.moveTo(x0 + (w * k) / 3, y0);
            ctx.lineTo(x0 + (w * k) / 3, y0 + h);
        }
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, s * 0.32);
        ctx.beginPath();
        ctx.moveTo(X(gx), y0);
        ctx.lineTo(dir < 0 ? x0 : x0 + w, y0);
        ctx.lineTo(dir < 0 ? x0 : x0 + w, y0 + h);
        ctx.lineTo(X(gx), y0 + h);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (const py of [y0, y0 + h]) {
            ctx.beginPath();
            ctx.arc(X(gx), py, Math.max(2, s * 0.3), 0, Math.PI * 2);
            ctx.fill();
        }
    }
    const cur = snapshot(st);
    const cpi = M.team ? st.players.indexOf(controlledPlayer(st, M.side)) : -1;
    const pos = (i) => { const pr = M.prev[i] ?? cur[i]; const a = i === cpi ? 1 + alpha * 0.5 : alpha; return [pr[0] + (cur[i][0] - pr[0]) * a, pr[1] + (cur[i][1] - pr[1]) * a, (pr[2] ?? 0) + ((cur[i][2] ?? 0) - (pr[2] ?? 0)) * alpha]; };
    if (M.layer && !M.replay)
        drawLayer(st, s, X, Y, pos);
    const r = Math.max(6, s * 1.0);
    const order = st.players.map((_p, i) => i).sort((a, b) => st.players[b].side - st.players[a].side);
    const dprN = Wc / cv.clientWidth;
    for (const i of order) {
        const p = st.players[i];
        if (p.off)
            continue;
        const [x, y] = pos(i);
        ctx.beginPath();
        ctx.arc(X(x) + p.hx * r * 0.95, Y(y) + p.hy * r * 0.95, Math.max(1.6, r * 0.22), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(X(x), Y(y), r, 0, Math.PI * 2);
        ctx.fillStyle = p.pos === 'GK' ? (p.side === 0 ? '#7a2622' : '#22406f') : M.kit[p.side];
        ctx.fill();
        const kp = p.pos === 'GK' ? 0 : M.kitPat[p.side];
        if (kp) {
            const cx = X(x), cy = Y(y);
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.clip();
            ctx.fillStyle = M.kit2[p.side];
            if (kp === 1) {
                for (const k of [-0.74, -0.13, 0.48])
                    ctx.fillRect(cx + k * r, cy - r, r * 0.26, r * 2);
            }
            else if (kp === 2)
                ctx.fillRect(cx + r * 0.08, cy - r, r, r * 2);
            else if (kp === 3) {
                for (const k of [-0.7, -0.12, 0.46])
                    ctx.fillRect(cx - r, cy + k * r, r * 2, r * 0.24);
            }
            else {
                ctx.beginPath();
                ctx.moveTo(cx - r * 1.1, cy + r * 0.55);
                ctx.lineTo(cx + r * 0.55, cy - r * 1.1);
                ctx.lineTo(cx + r * 1.1, cy - r * 0.55);
                ctx.lineTo(cx - r * 0.55, cy + r * 1.1);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }
        ctx.lineWidth = Math.max(1.5, s * 0.2) * (st.owner === p ? 2 : 1);
        ctx.strokeStyle = 'rgba(0,0,0,.35)';
        ctx.beginPath();
        ctx.arc(X(x), Y(y), r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = p.k < 35 ? '#e5483f' : p.k < 55 ? css('--warn') : st.owner === p ? '#ffffff' : 'rgba(255,255,255,.8)';
        ctx.beginPath();
        ctx.arc(X(x), Y(y), r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.k / 100));
        ctx.stroke();
        ctx.fillStyle = p.pos === 'GK' ? '#fff' : M.kitText[p.side];
        ctx.font = `600 ${Math.round(r * 1.05)}px ${css('--font-body')}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (kp) {
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(2, r * 0.34);
            ctx.strokeStyle = M.kit[p.side];
            ctx.strokeText(String(p.num), X(x), Y(y) + r * 0.05);
        }
        ctx.fillText(String(p.num), X(x), Y(y) + r * 0.05);
        const showName = M.names === 'off' ? false : M.names === 'mine' ? (M.team ? i === cpi : p.side === M.side && r >= 9) : (C.mode === 'smart' ? r >= 9 : r >= 11);
        if (showName) {
            const fs = Math.max(11 * dprN, Math.round(r * 0.68));
            ctx.font = `500 ${Math.round(fs)}px ${css('--font-body')}`;
            ctx.lineWidth = Math.max(2 * dprN, fs * 0.22);
            ctx.strokeStyle = 'rgba(0,0,0,.5)';
            ctx.lineJoin = 'round';
            const ny = Y(y) + r + fs * 0.75;
            ctx.strokeText(p.name, X(x), ny);
            ctx.fillStyle = 'rgba(255,255,255,.92)';
            ctx.fillText(p.name, X(x), ny);
        }
        if (p.yellow > 0) {
            const cw = Math.max(5, r * 0.75), ch = cw * 1.35;
            ctx.save();
            ctx.translate(X(x) + r * 0.75, Y(y) - r * 0.85);
            ctx.rotate(0.2);
            ctx.fillStyle = '#f6d32d';
            ctx.strokeStyle = 'rgba(0,0,0,.55)';
            ctx.lineWidth = 1;
            ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
            ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);
            ctx.restore();
        }
    }
    for (const f of st.fx) {
        const age = st.t - f.t;
        const life = { clean: 0.9, foul: 0.9, card: 0.9, int: 0.6, kick: 0.45, save: 0.6, throw: 0.8, aim: 0.7, skill: 0.7 }[f.kind] ?? 0.8;
        if (age < -0.01 || age > life)
            continue;
        const fx = X(f.x), fy = Y(f.y);
        if (!Number.isFinite(fx) || !Number.isFinite(fy) || !Number.isFinite(r))
            continue;
        const fade = age < life * 0.4 ? 1 : 1 - (age - life * 0.4) / (life * 0.6);
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        if (f.kind === 'clean' || f.kind === 'foul' || f.kind === 'card') {
            ctx.strokeStyle = f.kind === 'clean' ? css('--good') : f.kind === 'foul' ? '#f6d32d' : '#e5483f';
            ctx.lineWidth = Math.max(2.5, s * 0.4);
            ctx.beginPath();
            ctx.arc(fx, fy, r * (2.2 + age * 0.6), 0, Math.PI * 2);
            ctx.stroke();
        }
        else if (f.kind === 'int') {
            const k = r * 0.9;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = Math.max(2, s * 0.3);
            ctx.beginPath();
            ctx.moveTo(fx - k, fy - k);
            ctx.lineTo(fx + k, fy + k);
            ctx.moveTo(fx + k, fy - k);
            ctx.lineTo(fx - k, fy + k);
            ctx.stroke();
        }
        else if (f.kind === 'kick') {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = Math.max(1.5, s * 0.25);
            const d0 = r * (0.9 + age * 6), d1 = d0 + r * 1.1;
            for (let i = 0; i < 8; i++) {
                const an = (i / 8) * Math.PI * 2 + 0.2;
                ctx.beginPath();
                ctx.moveTo(fx + Math.cos(an) * d0, fy + Math.sin(an) * d0);
                ctx.lineTo(fx + Math.cos(an) * d1, fy + Math.sin(an) * d1);
                ctx.stroke();
            }
        }
        else if (f.kind === 'save') {
            const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * 3.2);
            g.addColorStop(0, 'rgba(255,255,255,.95)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(fx, fy, r * 3.2, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (f.kind === 'throw') {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = Math.max(2, s * 0.3);
            ctx.lineCap = 'round';
            for (const sg of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(fx + sg * r * 0.6, fy - r * 0.6);
                ctx.lineTo(fx + sg * r * 0.9, fy - r * 2.1);
                ctx.stroke();
            }
        }
        else if (f.kind === 'skill') {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = Math.max(2, s * 0.3);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(fx, fy, r * (1.3 + age * 1.5), Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(fx, fy, r * (1.3 + age * 1.5), Math.PI * 0.1, Math.PI * 0.9);
            ctx.stroke();
        }
        ctx.restore();
    }
    const bk = st.ball.kind;
    const trailOn = !st.owner && (bk === 'shot' || bk === 'cross' || (st.ball.z > 0.3 && Math.hypot(st.ball.vx, st.ball.vy) > 12));
    const [bx, by, bz] = pos(cur.length - 1);
    if (trailOn)
        M.trail.push({ x: bx, y: by, z: bz, t: now, shot: bk === 'shot' });
    while (M.trail.length && now - M.trail[0].t > 450)
        M.trail.shift();
    if (M.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < M.trail.length; i++) {
            const q0 = M.trail[i - 1], q1 = M.trail[i];
            const a0 = 1 - (now - q1.t) / 450;
            ctx.globalAlpha = Math.max(0, a0) * (q1.shot ? 0.85 : 0.5);
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = Math.max(1.5, s * (q1.shot ? 0.45 : 0.25)) * a0;
            ctx.beginPath();
            ctx.moveTo(X(q0.x), Y(q0.y) - q0.z * s * 0.45);
            ctx.lineTo(X(q1.x), Y(q1.y) - q1.z * s * 0.45);
            ctx.stroke();
        }
        ctx.restore();
    }
    const br = Math.max(3.5, s * 0.55) * M.ball;
    ctx.beginPath();
    ctx.ellipse(X(bx), Y(by), br * (1 + bz * 0.05), br * 0.6 * (1 + bz * 0.05), 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.35 - bz * 0.03)})`;
    ctx.fill();
    const lift = bz * s * 0.45;
    ctx.beginPath();
    ctx.arc(X(bx), Y(by) - lift, br * (1 + bz * 0.13), 0, Math.PI * 2);
    ctx.fillStyle = wk === 'snow' ? SNOW_BALL : '#fff';
    ctx.fill();
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.strokeStyle = '#111';
    ctx.stroke();
    drawWeather(st, now, Wc, Hc, dprN);
    drawBanners(st, now, Wc, Hc, s);
    if (C.mode === 'smart')
        drawRadar(st, s, ox, oy, Wc, Hc, pos);
    if (M.team && !st.done)
        ctl.drawControls(ctx, st, M.side, s, X, Y, pos, Wc, Hc, css('--flood'), css('--font-body'), M.kit[M.side], C.mode === 'smart');
}
// taktik katmani: hat cizgileri (kendi takim belirgin), ev konumlari (kesikli daire), rotasyon oklari
function drawLayer(st, s, X, Y, pos) {
    const side = M.side, ph = st.phase[side];
    ctx.save();
    for (const sd of [side, 1 - side]) {
        ctx.strokeStyle = sd === side ? '#ffffff' : 'rgba(255,255,255,.5)';
        ctx.globalAlpha = sd === side ? 0.5 : 0.22;
        ctx.lineWidth = Math.max(1, s * 0.16);
        for (const g of [['CB', 'FB'], ['DM', 'CM'], ['W', 'ST']]) {
            const pts = st.players.map((p, i) => [p, i]).filter(([p]) => p.side === sd && !p.off && g.includes(p.pos)).map(([, i]) => pos(i)).sort((a, b) => a[1] - b[1]);
            if (pts.length < 2)
                continue;
            ctx.beginPath();
            pts.forEach(([x, y], k) => (k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 0.6;
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = Math.max(1, s * 0.14);
    ctx.strokeStyle = M.kit[side];
    for (const p of st.players) {
        if (p.side !== side || p.off || p.pos === 'GK')
            continue;
        const hm = st.rotHome.get(p) ?? p;
        const [hx, hy] = fromFrame(side, hm.ax + (hm.ox - hm.ax) * ph, hm.ay + (hm.oy - hm.ay) * ph);
        ctx.beginPath();
        ctx.arc(X(hx), Y(hy), Math.max(5, s * 0.8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.moveTo(X(hx), Y(hy));
        ctx.lineTo(X(p.x), Y(p.y));
        ctx.stroke();
        ctx.globalAlpha = 0.6;
    }
    ctx.setLineDash([]);
    for (const rt of st.rot[side]) {
        const n = rt.players.length;
        ctx.strokeStyle = css('--warn');
        ctx.fillStyle = css('--warn');
        ctx.globalAlpha = rt.shift ? 0.9 : 0.35;
        ctx.lineWidth = Math.max(1.5, s * 0.2);
        for (let i = 0; i < n; i++) {
            const a = rt.players[i], b = rt.players[(i + 1) % n];
            if (a.off || b.off)
                continue;
            const ax = X(a.x), ay = Y(a.y), bx = X(b.x), by = Y(b.y), dx = bx - ax, dy = by - ay, dd = Math.hypot(dx, dy) || 1, rr = Math.max(6, s) * 1.3;
            const ex = bx - (dx / dd) * rr, ey = by - (dy / dd) * rr, hl = Math.max(5, s * 0.7);
            ctx.beginPath();
            ctx.moveTo(ax + (dx / dd) * rr, ay + (dy / dd) * rr);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex - (dx / dd) * hl - (dy / dd) * hl * 0.5, ey - (dy / dd) * hl + (dx / dd) * hl * 0.5);
            ctx.lineTo(ex - (dx / dd) * hl + (dy / dd) * hl * 0.5, ey - (dy / dd) * hl - (dx / dd) * hl * 0.5);
            ctx.closePath();
            ctx.fill();
        }
    }
    ctx.restore();
}
// radar (akilli kamerada): sag ustte, dugmelerin altinda kucuk saha, gorunen alan cercevesi
function drawRadar(st, s, ox, oy, Wc, Hc, pos) {
    const u = Math.max(0.8, Math.min(1.6, cv.clientWidth / 852)) * (Wc / cv.clientWidth);
    const dpr = Wc / cv.clientWidth, sa = ctl.safeArea();
    const rw = 104 * u, rh = (rw * 68) / 105, rx = Wc - rw - 12 * u - sa.r * dpr, ry = 58 * u + sa.t * dpr;
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,16,.55)';
    ctx.fillRect(rx - 3 * u, ry - 3 * u, rw + 6 * u, rh + 6 * u);
    ctx.fillStyle = st.weather === 'snow' ? 'rgba(112,150,136,.92)' : 'rgba(60,120,60,.9)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.beginPath();
    ctx.moveTo(rx + rw / 2, ry);
    ctx.lineTo(rx + rw / 2, ry + rh);
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(rx + (Math.max(0, ox) / 105) * rw, ry + (Math.max(0, oy) / 68) * rh, (Math.min(105, M.cam.w) / 105) * rw, (Math.min(68, Hc / s) / 68) * rh);
    st.players.forEach((p, i) => { if (p.off)
        return; const [x, y] = pos(i); ctx.fillStyle = M.kit[p.side]; ctx.beginPath(); ctx.arc(rx + (x / 105) * rw, ry + (y / 68) * rh, 2.2 * u, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = st.weather === 'snow' ? SNOW_BALL : '#fff';
    ctx.beginPath();
    ctx.arc(rx + (st.ball.x / 105) * rw, ry + (st.ball.y / 68) * rh, 2 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
// ---- hava: zemin tonu (dunya uzayinda) ve parcaciklar (ekran uzayinda) ----
const SNOW_BALL = '#ee3a2d'; // karli havada top kirmizi (karar 18 Aralik 2026)
const hash = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
function drawGround(wk, s, X, Y, Wc, Hc) {
    if (wk === 'rain') {
        ctx.fillStyle = 'rgba(6,16,36,.3)';
        ctx.fillRect(0, 0, Wc, Hc); // islak, koyu zemin + su birikintisi parlamalari
        ctx.fillStyle = 'rgba(170,200,230,.09)';
        for (let i = 0; i < 26; i++) {
            ctx.beginPath();
            ctx.ellipse(X(4 + hash(i, 1) * 97), Y(3 + hash(i, 2) * 62), (1.6 + hash(i, 3) * 3.2) * s, (0.5 + hash(i, 4) * 0.9) * s, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    else if (wk === 'snow') {
        ctx.fillStyle = 'rgba(214,226,236,.42)';
        ctx.fillRect(0, 0, Wc, Hc); // karla ortulu zemin: soluk ton + kar obekleri; saha disi daha beyaz
        ctx.fillStyle = 'rgba(240,246,250,.34)';
        ctx.fillRect(0, 0, Wc, Math.max(0, Y(0)));
        ctx.fillRect(0, Y(68), Wc, Math.max(0, Hc - Y(68)));
        ctx.fillRect(0, Y(0), Math.max(0, X(0)), 68 * s);
        ctx.fillRect(X(105), Y(0), Math.max(0, Wc - X(105)), 68 * s);
        for (let i = 0; i < 120; i++) {
            ctx.fillStyle = `rgba(255,255,255,${(0.05 + hash(i, 5) * 0.09).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(X(hash(i, 1) * 105), Y(hash(i, 2) * 68), (0.7 + hash(i, 3) * 1.5) * s, (0.5 + hash(i, 4) * 0.9) * s, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    else if (wk === 'heat') {
        ctx.fillStyle = 'rgba(255,170,60,.09)';
        ctx.fillRect(0, 0, Wc, Hc);
    } // sicak: sarimsi ton
}
function drawWeather(st, now, Wc, Hc, dpr) {
    const wk = st.weather;
    if (wk === 'clear')
        return;
    const tt = M.reduce ? 0 : now / 1000; // hareket azaltma aciksa parcaciklar yerinde durur
    ctx.save();
    if (wk === 'rain') {
        ctx.strokeStyle = 'rgba(196,218,240,.36)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.lineCap = 'round';
        ctx.beginPath();
        const len = 17 * dpr, dx = -0.3, sp = 880 * dpr;
        for (let i = 0; i < 90; i++) {
            const y = ((hash(i, 3) * Hc + tt * sp * (0.8 + 0.4 * hash(i, 2))) % (Hc + len)) - len;
            const x = hash(i, 1) * (Wc + 0.3 * Hc) + dx * y;
            ctx.moveTo(x, y);
            ctx.lineTo(x + dx * len, y + len);
        }
        ctx.stroke();
    }
    else if (wk === 'snow') {
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 84; i++) {
            const y = ((hash(i, 3) * Hc + tt * (26 + 34 * hash(i, 2)) * dpr) % (Hc + 12 * dpr)) - 6 * dpr;
            const x = (hash(i, 1) * Wc + Math.sin(tt * (0.6 + hash(i, 5)) + i) * 9 * dpr + tt * 7 * dpr) % Wc;
            ctx.globalAlpha = 0.4 + 0.5 * hash(i, 6);
            ctx.beginPath();
            ctx.arc(x, y, (1 + 1.7 * hash(i, 4)) * dpr, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    else if (wk === 'wind') {
        const [wx, wy] = st.wx.wind;
        const wn = Math.hypot(wx, wy) || 1, ux = wx / wn, uy = wy / wn, D = Math.hypot(Wc, Hc);
        ctx.strokeStyle = 'rgba(255,255,255,.26)';
        ctx.lineWidth = Math.max(1, 1.3 * dpr);
        ctx.lineCap = 'round';
        for (let i = 0; i < 30; i++) {
            const len = (44 + 70 * hash(i, 2)) * dpr, off = (hash(i, 1) - 0.5) * D;
            const pr = ((hash(i, 3) * D + tt * 430 * dpr * (0.7 + 0.6 * hash(i, 4))) % (D + len)) - (D + len) / 2;
            const cx = Wc / 2 + ux * pr - uy * off, cy = Hc / 2 + uy * pr + ux * off;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx - ux * len, cy - uy * len);
            ctx.stroke();
        }
    }
    else if (wk === 'heat') {
        const g = ctx.createRadialGradient(Wc, 0, 0, Wc, 0, Hc * 1.15);
        g.addColorStop(0, 'rgba(255,220,150,.22)');
        g.addColorStop(1, 'rgba(255,220,150,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, Wc, Hc);
    }
    ctx.restore();
}
function drawBanners(st, now, Wc, Hc, s) {
    for (const b of M.banners) {
        const age = (now - b.t0) / 1000;
        const life = b.kind === 'goal' ? 2.2 : b.kind === 'rule' ? 1.6 : 1.1;
        if (age > life)
            continue;
        const k = age / life, cx = Wc / 2, cy = Hc / 2;
        if (b.kind === 'goal' && !M.reduce) {
            const tcol = st.teams[st.events.filter((e) => e.type === 'goal').slice(-1)[0]?.side ?? 0].color;
            ctx.save();
            ctx.globalAlpha = 0.55 * (1 - k);
            ctx.translate(cx, cy);
            ctx.rotate(age * 0.6);
            for (let i = 0; i < 16; i++) {
                ctx.rotate((Math.PI * 2) / 16);
                ctx.fillStyle = i % 2 ? tcol : css('--flood');
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Wc * 0.9, -s * 2.2);
                ctx.lineTo(Wc * 0.9, s * 2.2);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - k * 1.1);
            for (let i = 0; i < 48; i++) {
                const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.2;
                const dist = (age * (60 + (i % 7) * 18)) * s * 0.25;
                ctx.fillStyle = i % 3 === 0 ? tcol : i % 3 === 1 ? css('--flood') : '#fff';
                ctx.fillRect(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist + age * age * s * 3, s * 0.8, s * 0.8);
            }
            ctx.restore();
        }
        const big = b.kind === 'goal';
        const pop = big && age < 0.12 ? 1.15 - age : 1;
        ctx.save();
        ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) / 0.2;
        ctx.translate(cx, big ? cy : Hc * 0.22);
        ctx.scale(pop, pop);
        ctx.font = `700 ${Math.round(s * (big ? 11 : 4.2))}px ${css('--font-display')}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = s * (big ? 0.9 : 0.5);
        ctx.strokeStyle = '#1b1a0c';
        ctx.strokeText(b.text, 0, 0);
        ctx.fillStyle = b.kind === 'red' ? '#e5483f' : b.kind === 'rule' ? '#9fe3b0' : b.kind === 'yellow' || big ? css('--flood') : '#fff';
        ctx.fillText(b.text, 0, 0);
        if (b.sub) {
            ctx.font = `600 ${Math.round(s * 2.4)}px ${css('--font-body')}`;
            ctx.lineWidth = s * 0.4;
            ctx.strokeText(b.sub, 0, s * (big ? 7.5 : 3.6));
            ctx.fillStyle = '#fff';
            ctx.fillText(b.sub, 0, s * (big ? 7.5 : 3.6));
        }
        ctx.restore();
    }
}
