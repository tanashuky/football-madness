// Kulubunu kur: solda uc kisa adim (ad ve yer, renkler, arma ve forma), sagda canli sahne (arma, forma, stat tabelasi).
// Her adim hazir secimle gelir; ad yazildiktan sonra uc dokunusla biter. Ayni ekran profilden "duzenle" olarak da acilir (ad ve kisaltma sabit).
import { $, html, raw } from '../core/html.js';
import { t } from '../core/i18n.js';
import { go, register, render } from '../core/router.js';
import { store, save } from '../core/store.js';
import { CLOUD } from '../core/cloud.js';
import { card, lay, pane, toast } from '../core/ui.js';
import { CREST_PATS, CREST_SHAPES, KIT_PATS, PALETTE, crestSvg, kitSvg } from '../core/crest.js';
let W = null;
const up = (s) => s.toLocaleUpperCase('tr');
// kisaltma onerisi: tek sozcuk -> ilk uc harf; iki sozcuk -> 1 + 2 harf; uc ve ustu -> bas harfler
export function shortOf(name) {
    const w = name.trim().split(/\s+/).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
    if (!w.length)
        return '';
    const s = w.length === 1 ? w[0].slice(0, 3) : w.length === 2 ? w[0].slice(0, 1) + w[1].slice(0, 2) : w[0][0] + w[1][0] + w[2][0];
    return up(s).slice(0, 3);
}
function draft(edit) {
    const c = edit ? store.db.account?.club : null;
    if (c)
        return { step: 0, edit: true, name: c.name, short: c.short, city: c.city || '', stadium: c.stadium || '', color: c.color, color2: c.color2, shape: c.crest?.shape ?? -1, pat: c.crest?.pat ?? -1, kit: c.kit?.pat ?? -1, shortSet: true, stadSet: true };
    return { step: 0, edit: false, name: '', short: '', city: '', stadium: '', color: PALETTE[0], color2: PALETTE[15], shape: 0, pat: 0, kit: 0, shortSet: false, stadSet: false };
}
const badge = (w) => ({ name: w.name || '?', short: w.short || shortOf(w.name), color: w.color, color2: w.color2, crest: w.shape >= 0 && w.pat >= 0 ? { shape: w.shape, pat: w.pat } : undefined, kit: w.kit >= 0 ? { pat: w.kit } : undefined });
function stage(w) {
    const b = badge(w);
    return html `${crestSvg(b, 104)}<div class="cname">${w.name || t('setup.name')}</div>
    <div class="board">${w.stadium || t('setup.stadium')}${w.city ? html ` <span>${w.city}</span>` : ''}</div>
    <div class="kits">${kitSvg(b, 62, 10)}</div>`;
}
const STEPS = ['setup.step.name', 'setup.step.colors', 'setup.step.crest'];
register('setup', (c) => {
    if (!W || W.edit !== !!(c.edit && store.db.account))
        W = draft(!!(c.edit && store.db.account));
    const w = W;
    const b = badge(w);
    const sw = (k) => html `<div class="sw" data-k="${k}">${PALETTE.map((col) => html `<button type="button" data-v="${col}" style="background:${col}" aria-pressed="${w[k].toLowerCase() === col ? 'true' : 'false'}" aria-label="${col}"></button>`)}</div>`;
    const picks = (k, n, draw) => html `<div class="picks" data-k="${k}">${Array.from({ length: n }, (_, i) => html `<button type="button" data-v="${i}" aria-pressed="${w[k] === i ? 'true' : 'false'}">${draw(i)}</button>`)}</div>`;
    let body;
    if (w.step === 0)
        body = html `<div class="two"><label class="f">${t('setup.name')}<input type="text" id="cName" maxlength="24" autocomplete="off" autocapitalize="words" value="${w.name}" ${w.edit ? raw('disabled') : ''}></label>
      <label class="f">${t('setup.short')}<input type="text" id="cShort" maxlength="3" autocomplete="off" autocapitalize="characters" value="${w.short}" ${w.edit ? raw('disabled') : ''}></label>
      <label class="f">${t('setup.stadium')}<input type="text" id="cStad" maxlength="24" autocomplete="off" value="${w.stadium}"></label>
      <label class="f">${t('setup.city')}<input type="text" id="cCity" maxlength="24" autocomplete="off" value="${w.city}"></label></div>`;
    else if (w.step === 1)
        body = html `<div class="f"><span>${t('setup.color1')}</span>${sw('color')}</div><div class="f"><span>${t('setup.color2')}</span>${sw('color2')}</div>`;
    else
        body = html `<div class="f"><span>${t('setup.crest.shape')}</span>${picks('shape', CREST_SHAPES, (i) => crestSvg({ ...b, crest: { shape: i, pat: Math.max(0, w.pat) } }, 32))}</div>
      <div class="f"><span>${t('setup.crest.pat')}</span>${picks('pat', CREST_PATS, (i) => crestSvg({ ...b, crest: { shape: Math.max(0, w.shape), pat: i } }, 32))}</div>
      <div class="f"><span>${t('setup.kit')}</span>${picks('kit', KIT_PATS, (i) => kitSvg({ ...b, kit: { pat: i } }, 34))}</div>`;
    const last = w.step === 2;
    return { title: w.edit ? t('setup.edit') : t('setup.title'), back: w.edit ? undefined : false, exit: !w.edit, html: lay('setup', pane('p-form fix', html `<div class="steps">${STEPS.map((_, i) => html `<i class="${i <= w.step ? 'on' : ''}"></i>`)}<b>${w.step + 1} / 3</b><span>${t(STEPS[w.step])}</span></div>`, card('', body, 'wz grow'), w.step > 0 ? html `<div class="pfoot"><button class="btn ghost" id="cPrev">${t('nav.back')}</button><span style="flex:2"></span></div>` : ''), pane('p-stage', html `<section class="card clubstage grow" id="cStage">${stage(w)}</section>`)),
        foot: html `<button class="btn prim" id="${last ? 'cOk' : 'cNext'}">${last ? (w.edit ? t('btn.save') : t('setup.create')) : t('btn.continue')}</button>`,
        after: (root) => {
            const redraw = () => { const st = $('cStage'); if (st)
                st.innerHTML = String(stage(w)); };
            const val = (id) => ($(id)?.value || '').trim();
            const read = () => { if (w.step !== 0)
                return; if (!w.edit) {
                w.name = val('cName');
                w.short = up(val('cShort')).slice(0, 3);
            } w.city = val('cCity'); w.stadium = val('cStad'); };
            const nm = $('cName'), sh = $('cShort'), stEl = $('cStad'), ct = $('cCity');
            if (nm)
                nm.oninput = () => { w.name = nm.value.trim(); if (!w.shortSet && sh) {
                    w.short = shortOf(w.name);
                    sh.value = w.short;
                } if (!w.stadSet && stEl) {
                    const first = w.name.split(/\s+/)[0] || '';
                    w.stadium = first.length >= 3 ? `${first} Arena` : '';
                    stEl.value = w.stadium;
                } redraw(); };
            if (sh)
                sh.oninput = () => { w.shortSet = sh.value.trim().length > 0; w.short = up(sh.value.trim()).slice(0, 3); redraw(); };
            if (stEl)
                stEl.oninput = () => { w.stadSet = stEl.value.trim().length > 0; w.stadium = stEl.value.trim(); redraw(); };
            if (ct)
                ct.oninput = () => { w.city = ct.value.trim(); redraw(); };
            // klavyedeki onay tusu klavyeyi kapatir (yatay ekranda klavye ekranin yarisini kaplar)
            for (const inp of [nm, sh, stEl, ct])
                if (inp) {
                    inp.setAttribute('enterkeyhint', 'done');
                    inp.onkeydown = (e) => { if (e.key === 'Enter') {
                        e.preventDefault();
                        inp.blur();
                    } };
                }
            for (const g of root.querySelectorAll('.sw, .picks'))
                g.onclick = (e) => {
                    const bt = e.target.closest('button[data-v]');
                    if (!bt)
                        return;
                    const k = g.dataset.k;
                    if (k === 'color' || k === 'color2')
                        w[k] = bt.dataset.v;
                    else
                        w[k] = +bt.dataset.v;
                    if (w.shape < 0)
                        w.shape = 0;
                    if (w.pat < 0)
                        w.pat = 0;
                    if (w.kit < 0)
                        w.kit = 0;
                    render();
                };
            const prev = $('cPrev');
            if (prev)
                prev.onclick = () => { read(); w.step = Math.max(0, w.step - 1); render(); };
            const check = () => {
                read();
                if (w.name.length < 3 || w.name.length > 24) {
                    toast(t('setup.err.name'), 'err');
                    w.step = 0;
                    render();
                    return false;
                }
                if (!w.short)
                    w.short = shortOf(w.name);
                if (w.short.length !== 3) {
                    toast(t('setup.err.short'), 'err');
                    w.step = 0;
                    render();
                    return false;
                }
                return true;
            };
            const nx = $('cNext');
            if (nx)
                nx.onclick = () => { if (w.step === 0 && !check())
                    return; read(); w.step++; render(); };
            const ok = $('cOk');
            if (ok)
                ok.onclick = () => {
                    if (!check())
                        return;
                    const spec = { crest: { shape: Math.max(0, w.shape), pat: Math.max(0, w.pat) }, kit: { pat: Math.max(0, w.kit) } };
                    if (w.edit && store.db.account) {
                        const club = store.db.account.club;
                        Object.assign(club, { city: w.city, stadium: w.stadium, color: w.color, color2: w.color2, ...spec });
                        const me = store.db.career?.league.teams[0];
                        if (me) {
                            me.color = w.color;
                            me.color2 = w.color2;
                        }
                        save();
                        W = null;
                        toast(t('toast.saved'), 'ok');
                        go('profile', {}, false);
                        return;
                    }
                    const club = { name: w.name, short: w.short, city: w.city, stadium: w.stadium || `${w.name.split(/\s+/)[0]} Arena`, color: w.color, color2: w.color2, gg: 62, createdAt: Date.now(), ...spec };
                    store.db.account = { guest: !CLOUD.user, club };
                    save();
                    W = null;
                    founded(club);
                };
        } };
});
// profilden duzenleme: her acilista kayitli kulupten baslar
export function editClub() { W = draft(true); go('setup', { edit: true }); }
// kurulus ani: arma yerine oturur, sonra ana menu
function founded(club) {
    const reduce = store.db.settings.reduceMotion;
    const app = $('app');
    const el = document.createElement('div');
    el.className = 'founded';
    el.innerHTML = String(html `${crestSvg(club, 132)}<b>${club.name}</b><span>${t('setup.founded', { y: new Date().getFullYear() })}</span>`);
    app.appendChild(el);
    let done = false;
    const end = () => { if (done)
        return; done = true; el.remove(); go('home', {}, false); };
    el.onclick = end;
    setTimeout(end, reduce ? 700 : 2100);
}
