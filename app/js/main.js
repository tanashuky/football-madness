// Giris noktasi: kayit, dil, olcek/yon, hata kutusu, bulut, ekranlar, service worker.
import { $, html } from './core/html.js';
import { money, fmtNum, setLang, t } from './core/i18n.js';
import { back, bindNav, go, R, render, home } from './core/router.js';
import { load, save, store } from './core/store.js';
import { CLOUD } from './core/cloud.js';
import { initClock } from './core/clock.js';
import { fmtLeft, gameNow } from './model/clock.js';
import { tick } from './model/manage.js';
import { installErrorBox } from './core/errors.js';
import { installFit } from './core/fit.js';
import { announceDone, closeSheet, infoBox, tag } from './core/ui.js';
import { seasonDone } from './model/career.js';
import * as sim from './match/sim.js';
import './screens/auth.js';
import './screens/setup.js';
import './screens/home.js';
import './screens/side.js';
import './screens/career.js';
import './screens/team.js';
import './screens/match.js';
import { applySettings } from './screens/side.js';
import { enter, leave, needAuth, openNewPassword } from './screens/auth.js';
function init() {
    load();
    if (store.db.career)
        tick(store.db.career); // eski kayit tek takvime bir kez tasinir (bildirimler ilk kariyer ekraninda gosterilir)
    applySettings();
    setLang(store.db.settings.lang);
    installFit();
    installErrorBox(() => { if (sim.isOn())
        sim.exit(); render(); });
    bindNav($('aBody'));
    bindNav($('aFoot'));
    bindNav($('sheet'));
    $('aBack').onclick = () => back();
    R.guard = () => { const m = $('modal'); if (!m.hidden) {
        const b = (m.querySelector('#mNo') || m.querySelector('#mOk'));
        if (b)
            b.click();
        return true;
    } if (closeSheet())
        return true; if (sim.isOn()) {
        sim.requestExit();
        return true;
    } return false; };
    // ust seridin sagindaki gostergeler: odul puani ve guclendirme (ana menu, oduller, gorevler); kariyerde sezon/hafta ve kasa
    R.chips = (screen, hasTabs) => {
        const db = store.db;
        if (!db.account)
            return '';
        const k = db.career;
        const out = [];
        if (screen === 'home' || screen === 'rewards' || screen === 'missions')
            out.push(tag(html `${fmtNum(db.rewards.pp)} ${t('home.pp')}`, 'y'), tag(html `${db.rewards.boosts} ${t('home.boosts')}`));
        // takvim: sezon · ay · hafta (ay 4 haftadir; hazirlik ve devre arasi haftalari da sayilir)
        if (k && hasTabs)
            out.push(html `<span class="wk">${seasonDone(k.league) ? `${t('career.season', { n: k.league.season })} · ${t('career.seasonend')}` : t('cal.chip', { s: k.league.season, m: Math.floor(k.cal.w / 4) + 1, w: (k.cal.w % 4) + 1 })}</span>`);
        if (k && (hasTabs || screen === 'home'))
            out.push(tag(money(k.fm), k.fm < 0 ? 'r' : 'g')); // kasa eksideyse kirmizi
        return html `${out}`;
    };
    $('aHome').onclick = () => { if (store.db.account)
        home();
    else
        go('login', {}, false); };
    $('aSettings').onclick = () => { if (R.screen !== 'settings')
        go('settings'); };
    $('aProfile').onclick = () => { if (R.screen !== 'profile')
        go('profile'); };
    $('aExit').onclick = () => { leave(); };
    // bilgi dugmesi: aciklama metni ekranda durmaz, dokununca pencerede acilir
    document.addEventListener('click', (e) => { const b = e.target.closest('.info[data-info]'); if (!b)
        return; e.preventDefault(); e.stopPropagation(); infoBox(b.dataset.title || '', b.dataset.info || ''); }, true);
    // cevrimdisi gostergesi
    const net = () => document.body.classList.toggle('offline', !navigator.onLine);
    addEventListener('online', net);
    addEventListener('offline', net);
    net();
    CLOUD.onChange = () => {
        if (CLOUD.recovery && CLOUD.user) {
            CLOUD.recovery = false;
            openNewPassword();
        } // sifre sifirlama baglantisiyla gelindi
        if (R.screen === 'login') {
            if (CLOUD.user && CLOUD.state === 'ready') {
                const m = $('modal');
                if (!m.hidden && m.querySelector('.auth') && !m.querySelector('#aPw2')) {
                    m.hidden = true;
                    m.innerHTML = '';
                }
                enter();
            }
            else
                render();
        }
        else if (R.screen === 'settings' || R.screen === 'profile')
            render();
        else if (CLOUD.state === 'ready' && !CLOUD.user && needAuth() && !sim.isOn())
            go('login', {}); // oturum dusmus: giris ekranina
    };
    CLOUD.init();
    initClock(); // oyun saati: sunucuya esitlenir (cihaz saati degistirilse de sayaclar etkilenmez)
    if ('serviceWorker' in navigator && location.protocol === 'https:')
        navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
    // acilis: bu cihazda kayit ve oturum varsa dogrudan oyuna (cevrimdisi da calisir); yoksa acilis ekrani
    go(store.db.account && (CLOUD.hasStoredSession() || !CLOUD.cfg()) ? 'home' : 'login', {}, false);
    // sayaclar: saniyede bir canli guncellenir (oyun saatine gore). Suresi dolan is (insaat, antrenman, scout) hangi ekranda olunursa olunsun islenir ve
    // bildirilir; mac sirasinda bekler. Ekran, bir alana yazilirken ya da pencere / yan pano acikken yeniden cizilmez.
    setInterval(() => {
        const n = gameNow();
        for (const el of document.querySelectorAll('.cd[data-until]')) {
            const v = fmtLeft(+el.dataset.until - n, true);
            if (el.textContent !== v)
                el.textContent = v;
        }
        const k = store.db.career;
        if (!k || sim.isOn())
            return;
        if (R.screen === 'career' || R.screen === 'renew')
            return; // kariyer ekrani bildirimleri kendi ciziminde gosterir
        const done = tick(k, n);
        if (!done.length)
            return;
        save();
        announceDone(done);
        if ((R.screen !== 'career' && R.screen !== 'renew') || !$('modal').hidden || !$('sheet').hidden)
            return;
        const ae = document.activeElement;
        if (ae && (ae.tagName === 'SELECT' || ae.tagName === 'INPUT'))
            return;
        render();
    }, 1000);
    window.FM = { store, go, sim, CLOUD, R };
}
init();
