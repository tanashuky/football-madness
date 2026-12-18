// Ana menu: solda sonsuz donen cark (Kariyer, Mac Modu, Online, Premium, Cikis, Oduller, Gorevler), sagda secili girisin sahnesi,
// ana dugme sag altta. Sol basparmak cevirir, sag basparmak onaylar. Karta dokunmak dogrudan secer; cark son oynanan modla acilir.
// "Cikis" (oyundan cikis) carkin bir girisidir: kirmizi yazilir, sahnesi onay sorar, sag alttaki dugme cikar.
import { $, html, raw } from '../core/html.js';
import { t, fmtNum } from '../core/i18n.js';
import { go, register, R } from '../core/router.js';
import { store } from '../core/store.js';
import { confirmBox, lay, pane, toast } from '../core/ui.js';
import { CLOUD } from '../core/cloud.js';
import { crestSvg } from '../core/crest.js';
import { nextFixture, rank, seasonDone } from '../model/career.js';
import { CAP, rollCaps } from '../model/rewards.js';
import { claimable, roll } from '../model/missions.js';
// carkta komsuluk: Kariyer'in ustunde Gorevler ve Oduller, altinda Mac Modu ve Online.
// Cikis, Kariyer'in tam karsisindadir (Premium'dan sonra, Oduller'den once): acilista gorunmez, asagi cevirdikce kayarak gelir.
const ORDER = ['career', 'mm', 'online', 'premium', 'exit', 'rewards', 'missions'];
const MODE_KEY = 'fm.home.mode';
let cur = null; // bu oturumda carkin durdugu giris
export function playedMode(id) { cur = id; try {
    localStorage.setItem(MODE_KEY, id);
}
catch (e) { } }
function startId() { if (cur && cur !== 'exit')
    return cur; let m = null; try {
    m = localStorage.getItem(MODE_KEY);
}
catch (e) { } return m === 'mm' ? 'mm' : 'career'; }
// sahne motifleri: 320x220 tuvalde ince cizgi; sag uste yaslanir
const MOTIF = {
    career: '<circle cx="206" cy="0" r="112"/><line x1="206" y1="0" x2="206" y2="220"/>',
    mm: '<rect x="150" y="-4" width="174" height="150"/><rect x="236" y="-4" width="88" height="62"/><circle cx="196" cy="96" r="2.5" fill="currentColor"/><path d="M150 46 A46 46 0 0 0 150 100"/>',
    online: '<circle cx="250" cy="22" r="44"/><circle cx="250" cy="22" r="92"/><circle cx="250" cy="22" r="140"/><circle cx="250" cy="22" r="3" fill="currentColor"/>',
    missions: '<polyline points="156,40 170,54 198,24"/><rect x="214" y="32" width="88" height="12" rx="6"/><polyline points="156,88 170,102 198,72"/><rect x="214" y="80" width="62" height="12" rx="6"/><rect x="158" y="126" width="34" height="28" rx="6"/><rect x="214" y="134" width="76" height="12" rx="6"/>',
    rewards: '<path d="M198 22h76v30c0 24-16 40-38 40s-38-16-38-40z"/><path d="M198 32h-22c0 22 10 34 26 36"/><path d="M274 32h22c0 22-10 34-26 36"/><path d="M236 92v28"/><path d="M208 130h56"/>',
    premium: '<path d="M236 14l19 39 43 6-31 30 7 43-38-20-38 20 7-43-31-30 43-6z"/>',
    exit: '<path d="M236 16h-44a10 10 0 0 0-10 10v118a10 10 0 0 0 10 10h44"/><path d="M222 85h84"/><path d="M280 59l26 26-26 26"/>',
};
const motif = (id) => raw(`<svg class="motif" viewBox="0 0 320 220" preserveAspectRatio="xMaxYMin meet" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MOTIF[id]}</svg>`);
function lineOf(id) {
    const db = store.db;
    const k = db.career;
    if (id === 'career') {
        if (!k)
            return t('home.career.none');
        if (seasonDone(k.league))
            return t('career.seasonend');
        const n = nextFixture(k.league);
        return `${t('career.week', { n: k.league.week + 1 })}${n ? ' · ' + k.league.teams[n.oppIdx].name : ''}`;
    }
    if (id === 'mm')
        return db.mm.last ? lastMm() : t('home.mm.line');
    if (id === 'missions') {
        const n = claimable(db);
        return n ? t('missions.ready', { n }) : t('home.missions.line', { a: db.missions.daily.filter((d) => d.done).length, b: db.missions.daily.length });
    }
    if (id === 'rewards')
        return `${fmtNum(db.rewards.pp)} ${t('home.pp')} · ${db.rewards.boosts} ${t('home.boosts')}`;
    if (id === 'exit')
        return t('quit.line');
    return t('sys.soon');
}
// eski kayitlarda son sonucun sonunda Elo farki yazar; gosterilmez
const lastMm = () => String(store.db.mm.last || '').replace(/\s*\([+\-−]?\d+\)\s*$/, '');
const NAME = { career: 'home.career', mm: 'home.mm', online: 'home.online', missions: 'home.missions', rewards: 'home.rewards', premium: 'home.premium', exit: 'quit.title' };
function stageOf(id) {
    const db = store.db;
    const k = db.career;
    const club = db.account.club;
    let inner;
    if (id === 'career') {
        if (!k)
            inner = html `<h3>${t('home.career')}</h3><p class="sline">${t('home.career.none')}</p><div class="srow"></div>`;
        else {
            const l = k.league;
            const n = nextFixture(l);
            const done = seasonDone(l);
            const a = n ? (n.home ? [club, l.teams[n.oppIdx]] : [l.teams[n.oppIdx], club]) : null;
            inner = html `<h3>${t('home.career')}</h3><p class="sline">${t('career.season', { n: l.season })} · ${t('home.weeks', { w: l.week, total: l.fixtures.length })} · ${t('career.rank', { n: rank(l) })}</p>
        ${a ? html `<div class="next"><span>${t('career.next')} · ${t('career.week', { n: l.week + 1 })} · ${n.home ? t('career.home') : t('career.away')}</span>
          <div class="vs"><span class="tm">${crestSvg(a[0], 26)}<span>${a[0].name}</span></span><em>–</em><span class="tm">${crestSvg(a[1], 26)}<span>${a[1].name}</span></span></div></div>` : done ? html `<div class="next"><span>${t('career.seasonend')}</span></div>` : ''}
        <div class="srow"><button class="btn ghost sm" id="careerNew">${t('home.career.new')}</button></div>`;
        }
    }
    else if (id === 'mm')
        inner = html `<h3>${t('home.mm')}</h3><p class="sline">${t('home.mm.played', { n: db.mm.played })}</p>${db.mm.last ? html `<div class="next"><span>${t('mm.last')}</span><div class="vs">${lastMm()}</div></div>` : ''}<div class="srow"></div>`;
    else if (id === 'online')
        inner = html `<h3>${t('home.online')}</h3><p class="sline">${t('sys.soon')}</p><div class="srow"></div>`;
    else if (id === 'missions') {
        const m = db.missions;
        inner = html `<h3>${t('home.missions')}</h3><p class="sline">${t('missions.streak', { n: m.streak })}</p>
      <div class="mini">${m.daily.map((d) => html `<div class="ml ${d.claimed ? 'done' : d.done ? 'ready' : ''}"><i></i><span>${t('mis.d.' + d.id)}</span></div>`)}</div><div class="srow"></div>`;
    }
    else if (id === 'rewards') {
        const r = db.rewards;
        inner = html `<h3>${t('home.rewards')}</h3><p class="big">${fmtNum(r.pp)}<small>${t('home.pp')}</small> &nbsp;${r.boosts}<small>${t('home.boosts')}</small></p><p class="sline">${t('rewards.cap.short', { d: r.day.pp, dcap: CAP.day, s: r.season.pp, scap: CAP.season })}</p><div class="srow"></div>`;
    }
    else if (id === 'exit')
        inner = html `<h3>${t('quit.title')}</h3><p class="sline">${t('quit.confirm')}</p><div class="srow"></div>`;
    else
        inner = html `<h3>${t('home.premium')}</h3><p class="sline">${t('home.premium.desc')}</p><div class="srow"></div>`;
    return html `<i class="beam"></i>${motif(id)}${inner}`;
}
function footOf(id) {
    const k = store.db.career;
    const b = (label, off = false) => html `<button class="btn prim" id="hGo" ${off ? raw('disabled') : ''}>${label}</button>`;
    if (id === 'career')
        return b(k ? t('home.career.continue') : t('home.career.start'));
    if (id === 'mm')
        return b(t('btn.play'));
    if (id === 'missions')
        return b(t('home.missions.open'));
    if (id === 'rewards')
        return b(t('rewards.ledger'));
    if (id === 'exit')
        return html `<button class="btn prim bad" id="hGo">${t('quit.ok')}</button>`;
    return b(t('sys.soon'), true);
}
function enter(id) {
    if (id === 'career') {
        playedMode('career');
        if (store.db.career)
            go('career', { tab: 'match' });
        else
            go('careerNew');
    }
    else if (id === 'mm') {
        playedMode('mm');
        go('mm');
    }
    else if (id === 'missions')
        go('missions');
    else if (id === 'rewards')
        go('rewards');
}
register('home', () => {
    const db = store.db;
    if (!db.account) {
        go('login', {}, false);
        return { html: '' };
    }
    const c = db.account.club;
    rollCaps(db.rewards);
    roll(db);
    const start = startId();
    const n = claimable(db);
    return { title: html `${crestSvg(c, 26)}<span>${c.name}</span>`, back: false,
        html: lay('home', pane('wheelwrap', html `<div class="wheel" id="wheel" tabindex="0" role="listbox" aria-label="${t('nav.home')}">
        <svg class="arc" aria-hidden="true"><g id="wArc"></g><path id="wPtr" fill="var(--flood)"/></svg>
        ${ORDER.map((id, i) => html `<button class="wcard ${id === 'online' || id === 'premium' ? 'locked' : id === 'exit' ? 'exit' : ''}" data-i="${i}" data-id="${id}" role="option" tabindex="-1"><b>${id === 'exit' ? html `<i class="xi"></i>` : ''}${t(NAME[id])}${id === 'online' || id === 'premium' ? html `<i class="lock"></i>` : ''}${id === 'missions' && n ? html `<i class="badge">${n}</i>` : ''}</b><span>${lineOf(id)}</span></button>`)}
      </div>`), pane('p-stage', html `<section class="card stage grow" id="hStage">${stageOf(start)}</section>`)),
        foot: footOf(start),
        after: () => wheel(start) };
});
// Oyundan cikis: carkin "Cikis" girisi secilince sahne onay sorar, sag alttaki "Evet, cik" dugmesi cikar (ayri pencere yok).
// Hesaptan cikis degildir: oturum acik kalir, oyun kapanir. Karta ikinci kez dokunmak ya da Enter tusu cikmaz; yalniz dugme cikar.
// iPhone paketinde yerel kopru uygulamayi ana ekrana gonderir (iOS'ta uygulama kendini sonlandiramaz; arka planda kalir).
// Android paketinde (ileride) Capacitor App eklentisi uygulamayi kapatir. Tarayicida pencere kapatilmaya calisilir; tarayici izin vermezse bilgi verilir.
let quitting = false;
async function quitGame() {
    if (quitting)
        return;
    quitting = true;
    const g = $('hGo');
    if (g)
        g.disabled = true;
    // bekleyen kayit varsa hesaba simdi yazilir (en cok 1,2 sn beklenir; cihazdaki kayit zaten gunceldir)
    try {
        if (CLOUD.user && store.db.account)
            await Promise.race([CLOUD.push(), new Promise((r) => setTimeout(r, 1200))]);
    }
    catch (e) { }
    // cark baslangic girisine doner: oyuna geri donen kisi cikis sorusuyla degil, kaldigi modla karsilasir
    cur = null;
    if (R.screen === 'home')
        go('home', {});
    await new Promise((r) => setTimeout(r, 90)); // yeni ekran cizilsin: iOS arka plana gecerken ekranin goruntusunu alir
    quitting = false;
    const w = window;
    try {
        const h = w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.fmNative;
        if (h) {
            h.postMessage({ cmd: 'exit' });
            return;
        }
    }
    catch (e) { }
    try {
        const app = w.Capacitor && w.Capacitor.Plugins && w.Capacitor.Plugins.App;
        if (app && app.exitApp && w.Capacitor.getPlatform && w.Capacitor.getPlatform() === 'android') {
            app.exitApp();
            return;
        }
    }
    catch (e) { }
    try {
        window.close();
    }
    catch (e) { }
    setTimeout(() => { if (!window.closed)
        toast(t('quit.web')); }, 400);
}
// cark: kartlar, merkezi solda ekran disinda duran bir cemberin uzerinde durur; secili kart cemberin en sag noktasindadir.
// Liste sonsuzdur: konum mod N alinir, son karttan sonra ilk kart gelir.
function wheel(start) {
    const el = $('wheel');
    if (!el)
        return;
    const N = ORDER.length;
    const cards = [...el.querySelectorAll('.wcard')];
    const reduce = store.db.settings.reduceMotion;
    const RAD = 250, STEP = 0.288, X0 = 38;
    const PITCH = RAD * Math.sin(STEP);
    let pos = ORDER.indexOf(start);
    let sel = pos;
    let raf = 0;
    const wrap = (d) => { d = ((d + N / 2) % N + N) % N - N / 2; return d; };
    const arc = $('wArc'), ptr = $('wPtr');
    function drawArc() {
        const H = el.clientHeight, W = el.clientWidth;
        const svg = el.querySelector('svg.arc');
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        const cx = X0 - RAD - 4, cy = H / 2, r = RAD - 8;
        let ticks = '';
        for (let i = -14; i <= 14; i++) {
            const a = (i * STEP) / 2;
            const big = i % 2 === 0;
            const x1 = cx + r * Math.cos(a), y1 = cy + r * Math.sin(a), x2 = cx + (r - (big ? 9 : 5)) * Math.cos(a), y2 = cy + (r - (big ? 9 : 5)) * Math.sin(a);
            ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(232,238,232,${big ? 0.3 : 0.16})" stroke-width="2" stroke-linecap="round"/>`;
        }
        if (arc) {
            arc.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(232,238,232,.14)" stroke-width="2"/><g id="wTicks">${ticks}</g>`;
            arc.dataset.cx = String(cx);
            arc.dataset.cy = String(cy);
        }
        if (ptr)
            ptr.setAttribute('d', `M${X0 - 26} ${cy - 6} L${X0 - 17} ${cy} L${X0 - 26} ${cy + 6} Z`);
    }
    function place() {
        for (let i = 0; i < N; i++) {
            const d = wrap(i - pos), ad = Math.abs(d);
            const a = d * STEP;
            const x = X0 + RAD * (Math.cos(a) - 1), y = RAD * Math.sin(a);
            const sc = 1 - Math.min(ad, 1) * 0.16 - Math.max(0, Math.min(ad, 2) - 1) * 0.1;
            const op = ad >= 2.7 ? 0 : ad <= 1 ? 1 - ad * 0.22 : Math.max(0, 0.78 - (ad - 1) * 0.42);
            const c = cards[i];
            c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${sc.toFixed(3)})`;
            c.style.opacity = op.toFixed(2);
            c.style.zIndex = String(10 - Math.round(ad));
            c.style.pointerEvents = op < 0.12 ? 'none' : '';
            c.classList.toggle('on', ad < 0.5);
            c.setAttribute('aria-selected', ad < 0.5 ? 'true' : 'false');
        }
        const tk = document.getElementById('wTicks');
        if (tk && arc)
            tk.setAttribute('transform', `rotate(${((-(pos % 1) * STEP * 180) / Math.PI).toFixed(2)} ${arc.dataset.cx} ${arc.dataset.cy})`);
        const s = ((Math.round(pos) % N) + N) % N;
        if (s !== sel) {
            sel = s;
            changed();
        }
    }
    function changed() {
        const id = ORDER[sel];
        cur = id;
        const st = $('hStage');
        if (st) {
            st.innerHTML = String(stageOf(id));
            st.classList.toggle('exit', id === 'exit');
            st.classList.remove('swap');
            void st.offsetWidth;
            st.classList.add('swap');
        }
        const ft = $('aFoot');
        if (ft)
            ft.innerHTML = String(footOf(id));
        bindStage();
        try {
            if (store.db.settings.vibration && navigator.vibrate)
                navigator.vibrate(6);
        }
        catch (e) { }
    }
    function bindStage() {
        const g = $('hGo');
        if (g)
            g.onclick = () => { if (ORDER[sel] === 'exit')
                quitGame();
            else
                enter(ORDER[sel]); };
        const nw = $('careerNew');
        if (nw)
            nw.onclick = async () => { if (await confirmBox(t('career.endleague.confirm'), t('home.career.new'), true))
                go('careerNew'); };
    }
    function glide(to) {
        cancelAnimationFrame(raf);
        const from = pos;
        const dist = to - from;
        if (reduce || Math.abs(dist) < 0.001) {
            pos = to;
            place();
            return;
        }
        const dur = Math.min(320, 150 + Math.abs(dist) * 60);
        const t0 = performance.now();
        const stepf = (now) => { if (R.screen !== 'home' || !el.isConnected)
            return; const u = Math.min(1, (now - t0) / dur); pos = from + dist * (1 - Math.pow(1 - u, 3)); place(); if (u < 1)
            raf = requestAnimationFrame(stepf);
        else {
            pos = to;
            place();
        } };
        raf = requestAnimationFrame(stepf);
    }
    const by = (n) => glide(Math.round(pos) + n);
    // surukleme, dokunma
    let drag = null;
    el.addEventListener('pointerdown', (e) => { if (e.button)
        return; cancelAnimationFrame(raf); drag = { y: e.clientY, p: pos, moved: false, t: performance.now(), vy: 0, ly: e.clientY, lt: performance.now() }; try {
        el.setPointerCapture(e.pointerId);
    }
    catch (err) { } });
    el.addEventListener('pointermove', (e) => {
        if (!drag)
            return;
        const k = el.getBoundingClientRect().height / el.offsetHeight || 1;
        const dy = (e.clientY - drag.y) / k;
        if (!drag.moved && Math.abs(dy) < 7)
            return;
        drag.moved = true;
        el.classList.add('drag');
        const now = performance.now();
        if (now > drag.lt) {
            drag.vy = ((e.clientY - drag.ly) / k) / (now - drag.lt);
            drag.ly = e.clientY;
            drag.lt = now;
        }
        pos = drag.p - dy / PITCH;
        place();
    });
    const up = (e) => {
        if (!drag)
            return;
        const d = drag;
        drag = null;
        el.classList.remove('drag');
        if (!d.moved) { // dokunma: karta git; secili karta dokunmak girer
            const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.wcard');
            if (!hit || !el.contains(hit))
                return;
            const i = +hit.dataset.i;
            const dd = wrap(i - Math.round(pos));
            if (Math.abs(dd) < 0.5)
                enter(ORDER[sel]);
            else
                glide(Math.round(pos) + dd);
            return;
        }
        const vy = performance.now() - d.lt > 90 ? 0 : d.vy; // parmak durduktan sonra birakildiysa savurma yok
        const fling = Math.max(-2, Math.min(2, (-vy * 160) / PITCH));
        glide(Math.round(pos + fling));
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { if (drag) {
        drag = null;
        glide(Math.round(pos));
    } });
    let lastWheel = 0;
    el.addEventListener('wheel', (e) => { e.preventDefault(); const now = performance.now(); if (now - lastWheel < 140)
        return; lastWheel = now; by(e.deltaY > 0 ? 1 : -1); }, { passive: false });
    el.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') {
        e.preventDefault();
        by(1);
    }
    else if (e.key === 'ArrowUp') {
        e.preventDefault();
        by(-1);
    }
    else if (e.key === 'Enter')
        enter(ORDER[sel]); });
    drawArc();
    place();
    bindStage();
    const ro = new ResizeObserver(() => { if (!el.isConnected) {
        ro.disconnect();
        return;
    } drawArc(); place(); });
    ro.observe(el);
}
register('premium', () => ({ title: t('home.premium'), html: lay('c1', pane('', html `<section class="card stage grow">${motif('premium')}<h3>${t('home.premium')}</h3><p class="sline">${t('home.premium.desc')}</p><p class="sline">${t('sys.soon')}</p></section>`)) }));
