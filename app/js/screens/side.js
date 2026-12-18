// Yan ekranlar: gorevler, oduller, profil, muze, ayarlar. Aciklama metinleri ekranda durmaz (pano basligindaki bilgi dugmesi).
import { $, html, raw } from '../core/html.js';
import { t, fmtNum, fmtDate, money, setLang } from '../core/i18n.js';
import { go, register, render } from '../core/router.js';
import { store, save, reset, APP_VERSION } from '../core/store.js';
import { CLOUD } from '../core/cloud.js';
import { bindSeg, card, confirmBox, kv, lay, muted, pane, segc, tag, toast } from '../core/ui.js';
import { clearError, lastError } from '../core/errors.js';
import { leave, openLogin, openNewPassword, openSignup } from './auth.js';
import { editClub } from './setup.js';
import { crestSvg, kitSvg } from '../core/crest.js';
import { CAP, rollCaps } from '../model/rewards.js';
import { CONFIG } from '../config.js';
import { claimDaily, claimWeekly, roll } from '../model/missions.js';
register('missions', () => {
    const db = store.db;
    roll(db);
    const m = db.missions;
    const row = (title, sub, done, claimed, attr, reward) => html `<div class="li static"><div><div class="nm">${title}</div><div class="sub">${sub}</div></div><div class="acts"><span class="muted small">${reward}</span>${claimed ? tag('✓', 'g') : html `<button class="btn sm ${done ? 'soft' : ''}" ${raw(attr)} ${done ? '' : raw('disabled')}>${t('missions.claim')}</button>`}</div></div>`;
    return { title: t('missions.title'), html: lay('c2', pane('', card(html `${t('missions.daily')} <small>${t('missions.streak', { n: m.streak })}</small>`, html `<div class="list compact">${m.daily.map((d, i) => row(t('mis.d.' + d.id), d.done ? t('missions.done') : t('missions.todo'), d.done, d.claimed, `data-cd="${i}"`, d.id === 'login' ? money(63) + (m.streak === 7 ? ' + ⚡' : '') : '⚡ 1'))}</div>`, 'grow', t('missions.daily.desc'))), pane('', card(t('missions.weekly'), html `<div class="list compact">${m.weekly.map((w, i) => row(t('mis.w.' + w.id), `${w.prog}/${w.goal}`, w.prog >= w.goal, w.claimed, `data-cw="${i}"`, money(375)))}</div>`, 'grow', t('missions.weekly.desc')))),
        after: (root) => {
            const show = (r) => { if (!r)
                return; save(); toast(r.fm || r.boost ? `${r.fm ? '+' + money(r.fm) + ' ' : ''}${r.boost ? '+' + r.boost + ' ⚡' : ''}` : t('missions.capped'), r.fm || r.boost ? 'ok' : ''); render(); };
            for (const b of root.querySelectorAll('[data-cd]'))
                b.onclick = () => show(claimDaily(db, +b.dataset.cd));
            for (const b of root.querySelectorAll('[data-cw]'))
                b.onclick = () => show(claimWeekly(db, +b.dataset.cw));
        } };
});
const CUP = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 8h20v9c0 7-4 12-10 12s-10-5-10-12z"/><path d="M14 11H8c0 6 3 10 8 11M34 11h6c0 6-3 10-8 11M24 29v7M16 40h16"/></svg>';
register('profile', () => {
    const db = store.db;
    if (!db.account) {
        go('login', {}, false);
        return { html: '' };
    }
    const c = db.account.club;
    const k = db.career;
    const trophies = k ? k.trophies : [];
    return { title: t('profile.title'), html: lay('c3', pane('', html `<section class="card col grow"><div class="idc">${crestSvg(c, 58)}<div><div class="nm">${c.name}</div><div class="muted small">${[c.short, c.city, c.stadium].filter(Boolean).join(' · ')}</div></div></div>
      <div class="row nowrap" style="margin-top:10px">${kitSvg(c, 46, 10)}<div class="muted small">${k ? html `${t('home.career')}: ${k.stats.won}${t('th.w')} ${k.stats.drawn}${t('th.d')} ${k.stats.lost}${t('th.l')} · ${t('career.season', { n: k.league.season })}<br>` : ''}${t('home.mm')}: ${t('home.mm.played', { n: db.mm.played })}</div></div>
      <div class="end pacts"><button class="btn ghost wide" id="pEdit">${t('setup.edit')}</button>${CLOUD.user ? html `<button class="btn ghost wide" id="pOut">${t('exit.ok')}</button>` : ''}</div></section>`), pane('', html `<section class="card col grow link" data-go="museum" role="button" tabindex="0"><h3>${t('profile.trophies')}<span class="go" aria-hidden="true"></span></h3>
      ${trophies.length ? html `<div class="shelf">${trophies.slice(-4).map((tr) => html `<div class="trophy">${raw(CUP)}<b>${tr.name}</b><span>${t('career.season', { n: tr.season })}</span></div>`)}</div>` : html `<p class="empty">${t('profile.empty')}</p>`}
      ${k && k.history.length ? html `<p class="muted small end">${t('museum.seasons', { n: k.history.length })}</p>` : ''}</section>`), pane('', card(t('profile.achievements'), html `<p class="empty">${t('sys.soon')}</p>`, 'grow'))),
        after: () => { const e = $('pEdit'); if (e)
            e.onclick = () => editClub(); const o = $('pOut'); if (o)
            o.onclick = () => { leave(); }; } };
});
// Muze: kupalar, sezon gecmisi ve kariyer toplami (Kulup sekmesindeki eski "Kulup tarihi" ile ayni yer)
export function museumPanes() {
    const k = store.db.career;
    const trophies = k ? k.trophies : [];
    return [
        pane('', card(t('museum.trophies'), trophies.length ? html `<div class="shelf">${trophies.map((tr) => html `<div class="trophy">${raw(CUP)}<b>${tr.name}</b><span>${t('career.season', { n: tr.season })}</span></div>`)}</div>` : html `<p class="empty">${t('profile.empty')}</p>`, 'grow')),
        pane('', card(t('museum.history'), html `${k ? html `<div class="kvs" style="grid-template-columns:repeat(4,minmax(0,1fr));margin:0 0 8px">${kv(t('museum.played'), String(k.stats.played))}${kv(t('report.win'), String(k.stats.won))}${kv(t('report.draw'), String(k.stats.drawn))}${kv(t('report.loss'), String(k.stats.lost))}</div>` : ''}
      ${k && k.history.length ? html `<div class="list compact">${[...k.history].reverse().map((h) => html `<div class="li static"><div><div class="nm">${t('career.season', { n: h.season })}</div><div class="sub">${h.w}${t('th.w')} ${h.d}${t('th.d')} ${h.l}${t('th.l')}</div></div><div class="gg">${t('career.rank', { n: h.rank })}</div></div>`)}</div>` : html `<p class="empty">${t('museum.none')}</p>`}`, 'grow')),
    ];
}
register('museum', () => ({ title: t('profile.trophies'), html: lay('c2', ...museumPanes()) }));
register('rewards', () => {
    const r = store.db.rewards;
    rollCaps(r);
    const kindLabel = (k) => ({ win: t('reward.win'), draw: t('reward.draw'), cup: t('reward.cup'), cupTitle: t('reward.title'), title: t('reward.title'), boost: t('rewards.boost') }[k] || k);
    return { title: t('rewards.title'), html: lay('c12', pane('', card(t('rewards.mine'), html `<div class="wallet"><span>${tag(html `${fmtNum(r.pp)} ${t('rewards.pp')}`, 'y')}</span><span>${tag(html `${r.boosts} ${t('rewards.boost')}`)}</span></div>`, 'grow', t('rewards.desc'))), pane('', card(t('rewards.ledger'), html `<p class="muted small" style="margin-top:0">${t('rewards.cap', { d: r.day.pp, dcap: CAP.day, s: r.season.pp, scap: CAP.season })}</p>${r.entries.length ? html `<div class="list">${r.entries.slice(0, 30).map((e) => html `<div class="li static"><div><div class="nm">${kindLabel(e.kind)} <small class="muted">${e.src === 'career' ? t('rewards.source.career') : t('rewards.source.online')}</small></div><div class="sub">${fmtDate(e.t)}</div></div><div class="gg">${e.boost ? '+' + e.boost + ' ⚡' : '+' + e.pp + ' PP'}</div></div>`)}</div>` : html `<p class="empty">${t('rewards.empty.short')}</p>`}`, 'grow'))) };
});
const BOOL = ['reduceMotion', 'contrast', 'colorblind', 'vibration', 'spSlow', 'left', 'layer'];
register('settings', (c) => {
    const s = store.db.settings;
    const err = lastError();
    const sub = c.sub || 'game';
    const onoff = [['1', t('settings.on')], ['0', t('settings.off')]];
    const b = (v) => (v ? '1' : '0');
    let body;
    if (sub === 'game')
        body = card('', html `<div class="setgrid">
      ${segc(t('settings.lang'), 'lang', [['tr', 'Türkçe'], ['en', 'English']], s.lang)}
      ${segc(t('settings.minutes'), 'minutes', [[6, t('career.new.min', { n: 6 })], [10, t('career.new.min', { n: 10 })], [15, t('career.new.min', { n: 15 })]], s.minutes)}
      ${segc(t('settings.cam'), 'cam', [['full', t('cam.full')], ['length', t('cam.tall')], ['near', t('cam.near')]], s.cam)}
      ${segc(t('mm.mode'), 'mode', [['sim', t('mode.sim')], ['team', t('mode.team')]], s.mode)}
      ${segc(t('settings.controls'), 'keys', [['arrows', t('controls.arrows')], ['wasd', t('controls.wasd')]], s.keys)}
      ${segc(t('settings.names'), 'names', [['auto', t('names.auto')], ['mine', t('names.mine')], ['off', t('settings.off')]], s.names)}
      ${segc(t('settings.assistP'), 'assistP', [[0, t('assist.0')], [1, t('assist.1')], [2, t('assist.2')]], s.assistP)}
      ${segc(t('settings.assistS'), 'assistS', [[0, t('assist.0')], [1, t('assist.1')], [2, t('assist.2')]], s.assistS)}
      ${segc(t('settings.left'), 'left', onoff, b(s.left))}
      ${segc(t('settings.layer'), 'layer', onoff, b(s.layer))}</div>`, 'grow');
    else if (sub === 'access')
        body = card('', html `<div class="setgrid">
      ${segc(t('settings.textscale'), 'textScale', [[1, '100%'], [1.15, '115%'], [1.3, '130%']], s.textScale)}
      ${segc(t('settings.reducemotion'), 'reduceMotion', onoff, b(s.reduceMotion))}
      ${segc(t('settings.contrast'), 'contrast', onoff, b(s.contrast))}
      ${segc(t('settings.colorblind'), 'colorblind', onoff, b(s.colorblind))}
      ${segc(t('settings.vibration'), 'vibration', onoff, b(s.vibration))}
      ${segc(t('settings.sp'), 'spSlow', onoff, b(s.spSlow))}</div>`, 'grow');
    else if (sub === 'sound')
        body = card('', html `<p class="empty">${t('settings.soon.sound')}</p>`, 'grow');
    else if (sub === 'account')
        body = card('', html `<div class="idc">${store.db.account ? crestSvg(store.db.account.club, 44) : ''}<div><div class="nm">${store.db.account?.club.name || ''}</div><div class="muted small" id="cloudStatus">${CLOUD.statusText()}</div></div></div>
      <div class="row">${CLOUD.user ? html `<button class="btn sm" id="cloudSync">${t('settings.sync')}</button><button class="btn sm" id="pwChange">${t('auth.changepw')}</button><button class="btn sm ghost" id="cloudOut">${t('exit.ok')}</button>` : CLOUD.state !== 'off' ? html `<button class="btn sm soft" id="accNew">${t('auth.signup')}</button><button class="btn sm" id="accIn">${t('auth.login')}</button>` : ''}<button class="btn sm danger" id="resetAll">${t('settings.reset')}</button></div>`, 'grow');
    else
        body = card('', html `<p class="muted" style="margin-top:0">${t('settings.version')} ${APP_VERSION}</p><div class="row"><a class="btn sm ghost" href="${CONFIG.demoUrl}">${t('settings.demo')}</a></div>
      <h4>${t('settings.diag')}</h4>${err ? html `<p class="muted small">${fmtDate(err.t)} · ${err.build || ''}</p><pre class="errpre">${'[' + err.where + '] ' + err.msg}</pre><div class="row"><button class="btn sm" id="errClr">${t('settings.diag.clear')}</button></div>` : muted(t('settings.diag.none'))}`, 'grow');
    const subs = [['game', 'settings.game'], ['access', 'settings.access'], ['sound', 'settings.sound'], ['account', 'settings.tab.account'], ['about', 'settings.tab.about']];
    return { title: t('settings.title'), subs: subs.map(([id, key]) => ({ id, label: t(key), on: id === sub })), onSub: (id) => go('settings', { sub: id }, false), html: lay('c1', pane('', body)),
        after: (root) => {
            bindSeg(root, (k, raw_) => {
                let v = raw_;
                if (BOOL.includes(k))
                    v = raw_ === '1';
                else if (!isNaN(+raw_) && k !== 'keys' && k !== 'lang')
                    v = +raw_;
                store.db.settings[k] = v;
                save();
                applySettings();
                if (k === 'lang')
                    setLang(v);
            });
            const pc = $('pwChange');
            if (pc)
                pc.onclick = () => openNewPassword();
            const an = $('accNew');
            if (an)
                an.onclick = () => openSignup();
            const ai = $('accIn');
            if (ai)
                ai.onclick = () => openLogin();
            const cs = $('cloudSync');
            if (cs)
                cs.onclick = async () => { await CLOUD.push(); toast(t('toast.saved'), 'ok'); };
            const co = $('cloudOut');
            if (co)
                co.onclick = () => { leave(); };
            const ra = $('resetAll');
            if (ra)
                ra.onclick = async () => { if (await confirmBox(t('settings.reset.confirm'), t('settings.reset'), true)) {
                    reset();
                    location.reload();
                } };
            const ec = $('errClr');
            if (ec)
                ec.onclick = () => { clearError(); render(); };
        } };
});
// ayarlarin gorsel etkileri (yazi olcegi, hareket, kontrast, renk koru)
export function applySettings() {
    const s = store.db.settings;
    const r = document.documentElement;
    r.style.setProperty('--text-scale', String(s.textScale));
    document.body.classList.toggle('reduce', s.reduceMotion);
    document.body.classList.toggle('contrast', s.contrast);
    document.body.classList.toggle('cb', s.colorblind);
}
