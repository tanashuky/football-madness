// Ortak arayuz parcalari: bildirim (toast), onay penceresi, yan pano, panolar (lay/pane), kart, secim denetimleri.
// Tarayicinin hazir kutucugu / renk secicisi kullanilmaz: az secenekli secimler yan yana dugme (segc), ac-kapa secimler temali kutucuk (chk).
import { fmtLeft, gameNow } from '../model/clock.js';
import { $, Raw, esc, html, raw } from './html.js';
import { money, t } from './i18n.js';
export function toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 1900);
    setTimeout(() => el.remove(), 2300);
}
// canli geri sayim: metni main.ts'teki saniyelik sayac gunceller (oyun saatine gore, saniyesine kadar)
export const cd = (until) => html `<span class="cd" data-until="${until}">${fmtLeft(until - gameNow(), true)}</span>`;
// bir kez gosterilen bildirimler: biten insaat / scout, ay sonu odemesi, borc, ayrilan ekip (model: Career.notes)
export function announceDone(done) {
    for (const d of done) {
        const i = d.indexOf(':');
        const a = i < 0 ? d : d.slice(0, i), b = i < 0 ? '' : d.slice(i + 1);
        if (a === 'fac')
            toast(`${t('done.fac')}: ${t('fac.' + b)}`, 'ok');
        else if (a === 'node')
            toast(`${t('done.fac')}: ${t('node.' + b)}`, 'ok');
        else if (a === 'school')
            toast(`${t('done.fac')}: ${t('school.' + b)}`, 'ok');
        else if (a === 'pay')
            toast(t('note.pay', { fm: money(+b) }));
        else if (a === 'owed')
            toast(t('note.owed'), 'err');
        else if (a === 'debt')
            toast(t('note.debt', { n: b }), 'err');
        else if (a === 'debtfree')
            toast(t('note.debtfree'), 'ok');
        else if (a === 'staffleft')
            toast(t('note.staffleft', { name: t('staff.' + b) }), 'err');
        else if (a === 'inj')
            toast(t('note.inj', { name: b }), 'err');
        else
            toast(t('done.' + a), 'ok');
    }
}
// serbest govdeli pencere (dilim secimi gibi): govdeyi bind baglar ve gerektiginde yeniden cizer; Onay -> true
export function formBox(title, body, bind, okLabel = t('btn.apply')) {
    return new Promise((res) => {
        const m = $('modal');
        m.innerHTML = String(html `<div class="box pay form" role="dialog" aria-modal="true"><h3>${title}</h3><div class="fbody">${body instanceof Raw ? body : raw(body)}</div><div class="row end"><button class="btn ghost" id="mNo">${t('btn.cancel')}</button><button class="btn prim" id="mOk">${okLabel}</button></div></div>`);
        m.hidden = false;
        const done = (v) => { m.hidden = true; m.innerHTML = ''; document.removeEventListener('keydown', key); res(v); };
        const key = (e) => { if (e.key === 'Escape')
            done(false); };
        document.addEventListener('keydown', key);
        $('mNo').onclick = () => done(false);
        $('mOk').onclick = () => done(true);
        m.onclick = (e) => { if (e.target === m)
            done(false); };
        bind(m.querySelector('.fbody'));
    });
}
// odeme / geri alinamaz islem onayi (karar 19 Aralik 2026): para cikan, surekli gider baslatan ya da geri alinamayan her islem once sorulur.
// rows: [etiket, deger] satirlari (ne odenecek, haftalik gider, sure); note: geri alinamazlik ya da kural uyarisi.
export function confirmPay(title, rows, note = '', okLabel = t('btn.confirm'), danger = false) {
    return new Promise((res) => {
        const m = $('modal');
        m.innerHTML = String(html `<div class="box pay" role="dialog" aria-modal="true"><h3>${title}</h3>${rows.length ? html `<div class="payrows">${rows.map(([a, b]) => html `<div><span>${a}</span><b>${b}</b></div>`)}</div>` : ''}${note ? html `<p class="muted small">${note}</p>` : ''}<div class="row end"><button class="btn ghost" id="mNo">${t('btn.cancel')}</button><button class="btn ${danger ? 'danger' : 'prim'}" id="mOk">${okLabel}</button></div></div>`);
        m.hidden = false;
        const done = (v) => { m.hidden = true; m.innerHTML = ''; document.removeEventListener('keydown', key); res(v); };
        const key = (e) => { if (e.key === 'Escape')
            done(false); if (e.key === 'Enter')
            done(true); };
        document.addEventListener('keydown', key);
        $('mNo').onclick = () => done(false);
        $('mOk').onclick = () => done(true);
        m.onclick = (e) => { if (e.target === m)
            done(false); };
        $('mOk').focus();
    });
}
// onay penceresi: Promise<boolean>; Enter/Escape calisir. Onay dugmesi sagda (sag basparmak).
export function confirmBox(msg, okLabel = t('btn.ok'), danger = false) {
    return new Promise((res) => {
        const m = $('modal');
        m.innerHTML = String(html `<div class="box" role="dialog" aria-modal="true"><p>${msg}</p><div class="row end"><button class="btn ghost" id="mNo">${t('btn.cancel')}</button><button class="btn ${danger ? 'danger' : 'prim'}" id="mOk">${okLabel}</button></div></div>`);
        m.hidden = false;
        const done = (v) => { m.hidden = true; m.innerHTML = ''; document.removeEventListener('keydown', key); res(v); };
        const key = (e) => { if (e.key === 'Escape')
            done(false); if (e.key === 'Enter')
            done(true); };
        document.addEventListener('keydown', key);
        $('mNo').onclick = () => done(false);
        $('mOk').onclick = () => done(true);
        m.onclick = (e) => { if (e.target === m)
            done(false); };
        $('mOk').focus();
    });
}
// bilgi penceresi (tek tus)
export function infoBox(title, body) {
    return new Promise((res) => {
        const m = $('modal');
        m.innerHTML = String(html `<div class="box" role="dialog" aria-modal="true"><h3>${title}</h3><div class="body">${body instanceof Raw ? body : esc(body)}</div><div class="row end"><button class="btn prim" id="mOk">${t('btn.ok')}</button></div></div>`);
        m.hidden = false;
        const done = () => { m.hidden = true; m.innerHTML = ''; res(); };
        $('mOk').onclick = done;
        m.onclick = (e) => { if (e.target === m)
            done(); };
    });
}
// yandan acilan pano (filtre gibi ikincil secimler): sagdan gelir, disina dokununca kapanir
export function openSheet(title, body, bind, foot) {
    const s = $('sheet');
    s.innerHTML = String(html `<div class="dim" data-close="1"></div><aside class="side" role="dialog" aria-modal="true"><div class="shh"><h3>${title}</h3><button class="ib x" data-close="1" aria-label="${t('btn.close')}"></button></div><div class="shb scroll">${body instanceof Raw ? body : raw(body)}</div>${foot ? html `<div class="shf">${foot instanceof Raw ? foot : raw(foot)}</div>` : ''}</aside>`);
    s.hidden = false;
    const close = () => { s.hidden = true; s.innerHTML = ''; };
    s.onclick = (e) => { if (e.target.closest('[data-close]'))
        close(); };
    bind(s.querySelector('.side'), close);
}
export function closeSheet() { const s = $('sheet'); if (s && !s.hidden) {
    s.hidden = true;
    s.innerHTML = '';
    return true;
} return false; }
// panolar: lay = yan yana panolarin izgarasi (c1, c2, c3, c21, c12, ca, c2a ...); pane = kendi icinde kayan pano
export const lay = (cls, ...panes) => html `<div class="lay ${raw(cls)}">${panes.filter(Boolean)}</div>`;
export const pane = (cls, ...content) => html `<div class="pane ${raw(cls)}">${content.filter(Boolean)}</div>`;
// kart: info verilirse baslikta bilgi dugmesi cikar (aciklama metni ekranda durmaz)
export const infoBtn = (title, text) => html `<button class="info" type="button" data-info="${text}" data-title="${title}" aria-label="${t('btn.info')}"></button>`;
export const card = (title, body, extra = '', info = '') => html `<section class="card ${raw(extra)}">${title ? html `<h3>${title}${info ? infoBtn(title instanceof Raw ? title.s.replace(/<[^>]*>/g, '').trim() : title, info) : ''}</h3>` : ''}${body instanceof Raw ? body : raw(body)}</section>`;
// secim alani (uzun listeler icin): options [[deger, etiket]]
export function sel(label, id, options, value, attrs = '') {
    return html `<label class="f">${label}<select id="${id}" ${raw(attrs)}>${options.map(([v, l]) => html `<option value="${v}" ${String(v) === String(value) ? raw('selected') : ''}>${l}</option>`)}</select></label>`;
}
export function seg(id, items, on, attr = 'data-v') {
    return html `<div class="seg" id="${id}">${items.map(([v, l]) => html `<button type="button" ${raw(attr)}="${v}" aria-pressed="${v === on ? 'true' : 'false'}">${l}</button>`)}</div>`;
}
// yan yana secenekler (az secenekli secim): deger data-v, grup data-k ile okunur; etiket verilirse alan olarak sarilir
export function segc(label, k, options, value, cls = '') {
    const s = html `<div class="seg opt ${raw(cls)}" data-k="${k}" role="group">${options.map(([v, l]) => html `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(value) ? 'true' : 'false'}">${l}</button>`)}</div>`;
    return label ? html `<div class="f"><span>${label}</span>${s}</div>` : s;
}
// segc gruplarini baglar: tiklaninca secimi isaretler ve cb(k, v) cagirir
export function bindSeg(root, cb) {
    for (const g of root.querySelectorAll('.seg.opt[data-k]'))
        g.onclick = (e) => {
            const b = e.target.closest('button[data-v]');
            if (!b || b.disabled)
                return;
            for (const x of g.querySelectorAll('button'))
                x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
            cb(g.dataset.k, b.dataset.v, g);
        };
}
export const segVal = (root, k) => (root.querySelector(`.seg.opt[data-k="${k}"] [aria-pressed="true"]`)?.dataset.v ?? '');
// temali kutucuk
export const chk = (id, label, on, attrs = '') => html `<label class="chk"><input type="checkbox" id="${id}" ${raw(attrs)} ${on ? raw('checked') : ''}><span>${label}</span></label>`;
// ok tuslu secici (onceki / sonraki)
export const stepper = (k, label, value) => html `<div class="f"><span>${label}</span><div class="stp" data-k="${k}"><button type="button" class="arr" data-d="-1" aria-label="${label}: ${t('btn.prev')}"></button><b>${value}</b><button type="button" class="arr r" data-d="1" aria-label="${label}: ${t('btn.next')}"></button></div></div>`;
const STAR = (f) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" fill="${f === 1 ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>${f === 0.5 ? '<path d="M12 2.6 9.1 8.6l-6.5.9 4.7 4.6-1.1 6.5L12 17.5z" fill="currentColor"/>' : ''}</svg>`;
export const stars = (n) => raw(`<span class="stars" role="img" aria-label="${String(n).replace('.', ',')} / 5">${[1, 2, 3, 4, 5].map((i) => STAR(n >= i ? 1 : n >= i - 0.5 ? 0.5 : 0)).join('')}</span>`);
export function dot(color) { return html `<i class="dot" style="background:${color}"></i>`; }
export const muted = (s) => html `<p class="muted">${s}</p>`;
export const tag = (s, cls = '') => html `<span class="tag ${raw(cls)}">${s}</span>`;
export const kv = (lab, val, cls = '') => html `<div class="kv ${raw(cls)}"><span>${lab}</span><b>${val}</b></div>`;
