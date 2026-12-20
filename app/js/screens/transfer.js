// Transfer sekmesi: Havuz (siralanabilir tablo + yandan acilan filtre) · Teklifler · Satis · Scout · Altyapi; futbolcu sayfasi ve kiyaslama.
// Ikinci seviye sekmeler ust seritte; transfer donemi acikken ustte ince bir serit, kapaliyken tablo basliginda etiket.
import { $, html, raw } from '../core/html.js';
import { t, money, sg as sgn } from '../core/i18n.js';
import { go, register, render } from '../core/router.js';
import { store, save } from '../core/store.js';
import { card, cd, chk, confirmBox, confirmPay, infoBtn, kv, lay, openSheet, pane, sel, tag, toast } from '../core/ui.js';
import { FREE_WAGE } from '../model/manage.js';
import { cohesionIf, ROSTER_MAX, SCOUTS, SCOUT_WEEKS, eff, marketValue, monthly, overpaid, planId, scoutCost, sellPrice, signFound, startScout, wageFor } from '../model/manage.js';
import { leftText, weekToast } from './training.js';
const mw = (u) => money(monthly(u)); // maas birimi -> aylik tutar (ekranda her yerde aylik maas gosterilir)
import { acceptBid, acceptCounter, buyNow, canDeal, declineBid, findMarket, listPlayer, market, nextWeek, offerOf, promoteYouth, quickSell, sendOffer, skipWindow, unlist, withdrawOffer } from '../model/transfer.js';
import { track } from '../model/missions.js';
import { CLAUSES, LOAN_FEES, clauseWage, exerciseOption, loanFee, maxYears, payClause, releasePlayer, renew, renewDemand } from '../model/contracts.js';
import { severance } from '../model/bots.js';
import { listLoan, sendLoanOffer } from '../model/transfer.js';
import { careerTabs, onCareerTab } from './career.js';
const POS_ORDER = ['GK', 'CB', 'FB', 'DM', 'CM', 'W', 'ST'];
// gorunum durumu (ekranlar arasi gecerken korunur)
const V = { sub: 'pool', sort: { pool: { k: 'gg', d: -1 }, sell: { k: 'gg', d: -1 } }, f: { pos: '', st: '', ggMin: 0, ggMax: 99, ageMax: 99, trait: false, budget: false } };
const COLS = {
    pos: { k: 'pos', label: 'col.pos', get: (r) => POS_ORDER.indexOf(r.p.natPos), show: (r) => html `<b class="ps">${r.p.natPos}</b>` },
    name: { k: 'name', label: 'col.name', wide: true, get: (r) => r.p.name, show: (r) => html `${r.p.name}${r.note || ''}` },
    age: { k: 'age', label: 'col.age', num: true, get: (r) => r.p.age, show: (r) => String(r.p.age) },
    gg: { k: 'gg', label: 'col.gg', num: true, get: (r) => r.p.gg, show: (r) => html `<b>${Math.round(r.p.gg)}</b>` },
    trait: { k: 'trait', label: 'col.trait', get: (r) => r.p.traits.length, show: (r) => r.p.traits.join(', ') || '–' },
    wage: { k: 'wage', label: 'col.wage', num: true, get: (r) => r.p.wage || 0, show: (r) => html `<span class="${overpaid(r.p) ? 'neg' : ''}">${mw(r.p.wage || 0)}</span>` },
    value: { k: 'value', label: 'col.value', num: true, get: (r) => marketValue(r.p), show: (r) => money(marketValue(r.p)) },
    price: { k: 'price', label: 'col.price', num: true, get: (r) => r.price || 0, show: (r) => r.price ? html `<b>${money(r.price)}</b>${r.club ? '' : html ` <small class="muted">${t('pool.signfee')}</small>`}` : html `<span class="muted">${t('pool.ask')}</span>` },
    end: { k: 'end', label: 'col.end', num: true, get: (r) => (r.p.loan ? r.p.loan.until : r.p.end || 0), show: (r) => r.p.loan ? tag(t('loan.tag'), 'o') : r.p.end ? t('con.until', { s: r.p.end }) : '–' },
    fat: { k: 'fat', label: 'col.fat', num: true, get: (r) => r.p.fatigue, show: (r) => String(Math.round(r.p.fatigue)) },
    club: { k: 'club', label: 'col.club', get: (r) => r.club || '', show: (r) => r.club || t('pool.free') },
    left: { k: 'left', label: 'col.left', num: true, get: (r) => r.left || 0, show: (r) => t('pool.weeks', { n: r.left || 0 }) },
};
// siralanabilir tablo: basliga dokun = sirala, tekrar dokun = ters cevir; satira dokun = futbolcu sayfasi
function table(id, cols, rows, src) {
    const s = V.sort[id];
    const c = COLS[s.k] || COLS.gg;
    const sorted = [...rows].sort((a, b) => { const x = c.get(a), y = c.get(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * s.d; });
    return html `<div class="tblwrap"><table class="grid" data-tbl="${id}"><thead><tr>${cols.map((k) => html `<th class="${COLS[k].num ? 'n' : ''} ${COLS[k].wide ? 'w' : ''}"><button data-sort="${k}">${t(COLS[k].label)}${s.k === k ? (s.d < 0 ? ' ▾' : ' ▴') : ''}</button></th>`)}</tr></thead>
    <tbody>${sorted.map((r) => html `<tr data-go="player" data-ctx='${JSON.stringify({ id: r.p.id, src })}'>${cols.map((k) => html `<td class="${COLS[k].num ? 'n' : ''} ${COLS[k].wide ? 'w' : ''}">${COLS[k].show(r)}</td>`)}</tr>`)}</tbody></table>${rows.length ? '' : html `<p class="empty" style="padding:10px 14px">${t('pool.nomatch')}</p>`}</div>`;
}
const winLabel = (k) => k.tw.open ? (k.tw.closing ? t('tw.closing') : t('tw.open', { kind: t('tw.' + k.tw.kind), w: k.tw.week, n: k.tw.weeks })) : t('tw.closed');
// transfer donemi: Mac sekmesinde sagdaki kart + ana dugme; Transfer sekmesinde ustte ince serit
const twNextLabel = (k) => (k.tw.closing ? t('tw.finish') : k.tw.week >= k.tw.weeks ? t('tw.toClosing') : t('tw.next'));
const twCounts = (k) => { const tw = k.tw; const pend = tw.offers.filter((o) => o.state === 'pending').length, wait = tw.offers.filter((o) => o.state === 'counter').length + tw.listings.filter((l) => !!l.offer).length; return [pend ? t('tw.pending', { n: pend }) : '', wait ? t('tw.waiting', { n: wait }) : ''].filter(Boolean).join(' · '); };
export function windowCard(k) {
    const tw = k.tw;
    return { card: html `<section class="card hero nextc col grow"><span class="lab">${t('tw.name')}${infoBtn(t('tw.name'), tw.closing ? t('tw.closing.desc') : t('tw.desc'))}</span><div class="fxt"><span>${tw.closing ? t('tw.closing.short') : `${t('tw.' + tw.kind)} · ${t('tw.weekof', { w: tw.week, n: tw.weeks })}`}</span></div><span class="muted small">${twCounts(k)}</span>${tw.closing ? '' : html `<span class="muted small gohint">${t('tw.cal.hint', { tpl: t(planId(k) ? 'plan.tpl.' + planId(k) : 'plan.tpl.custom') })}</span>`}
      ${tw.closing ? '' : html `<div class="end" style="padding-top:10px"><button class="btn ghost sm wide" id="twSkip">${t('tw.skip')}</button></div>`}</section>`,
        foot: html `<button class="btn prim" id="twNext">${twNextLabel(k)}</button>` };
}
function windowLine(k) {
    const tw = k.tw;
    return html `<div class="twline"><b>${tw.closing ? t('tw.closing.short') : `${t('tw.' + tw.kind)} · ${t('tw.weekof', { w: tw.week, n: tw.weeks })}`}</b>${infoBtn(t('tw.name'), tw.closing ? t('tw.closing.desc') : t('tw.desc'))}<span>${twCounts(k)}</span>
    ${tw.closing ? '' : html `<button class="btn sm ghost" id="twSkip">${t('tw.skip')}</button>`}<button class="btn sm soft" id="twNext">${twNextLabel(k)}</button></div>`;
}
export function bindWindowBar(k) {
    // donem haftasi takvim haftasidir: antrenman programi islenir (kisa ozet), ay sonu odemesi gibi bildirimler ekran cizilirken gosterilir
    const say = (r, w0) => { save(); toast(r === 'closed' ? t('tw.done') : r === 'closing' ? t('tw.closing') : t('tw.week', { w: k.tw.week }), 'ok'); if (k.report && w0 !== undefined && k.cal.w !== w0) {
        if (k.report.rows.some((r) => r.k !== 'rest'))
            track(store.db, { t: 'train' });
        const m = weekToast(k.report);
        if (m)
            toast(m);
    } render(); };
    const n = $('twNext');
    if (n)
        n.onclick = () => { const w0 = k.cal.w; say(nextWeek(k), w0); };
    const s = $('twSkip');
    if (s)
        s.onclick = async () => { if (await confirmBox(t('tw.skip.confirm'), t('tw.skip'))) {
            const w0 = k.cal.w;
            say(skipWindow(k), w0);
        } };
}
const left = (until) => cd(until); // canli geri sayim (oyun saati)
const poolRows = (k) => {
    const f = V.f;
    const all = market(k);
    const rows = all.filter((m) => (!f.pos || m.p.natPos === f.pos) && (!f.st || (f.st === 'free' ? m.ti < 0 : !!m.listed)) && m.p.gg >= f.ggMin && m.p.gg <= f.ggMax && m.p.age <= f.ageMax && (!f.trait || m.p.traits.length > 0) && (!f.budget || (m.ask ?? marketValue(m.p)) <= k.fm))
        .map((m) => { const o = offerOf(k, m.p.id); return { p: m.p, price: m.ask, club: m.club, note: o ? html ` ${tag(t('offer.' + o.state), o.state === 'counter' ? 'y' : '')}` : '' }; });
    return { rows, all: all.length };
};
const activeFilters = () => { const f = V.f; return (f.pos ? 1 : 0) + (f.st ? 1 : 0) + (f.ggMin > 0 ? 1 : 0) + (f.ggMax < 99 ? 1 : 0) + (f.ageMax < 99 ? 1 : 0) + (f.trait ? 1 : 0) + (f.budget ? 1 : 0); };
const countText = (n, all) => (n === all ? t('pool.count.all', { n }) : t('pool.count', { n, all }));
// filtre: yandan acilan panoda; secim aninda tabloya yansir
function openFilter(k) {
    const f = V.f;
    const opt = (vals, cur, any, lab) => vals.map((v) => html `<option value="${v}" ${v === cur ? raw('selected') : ''}>${v === any ? t('flt.any') : lab(v)}</option>`);
    const body = html `<div class="filters">
      <label>${t('col.pos')}<select data-f="pos"><option value="">${t('flt.any')}</option>${POS_ORDER.map((x) => html `<option value="${x}" ${f.pos === x ? raw('selected') : ''}>${t('pos.' + x)}</option>`)}</select></label>
      <label>${t('flt.st')}<select data-f="st">${[['', t('flt.any')], ['sale', t('flt.sale')], ['free', t('pool.free')]].map(([v, l]) => html `<option value="${v}" ${f.st === v ? raw('selected') : ''}>${l}</option>`)}</select></label>
      <label>${t('flt.age')}<select data-f="ageMax">${opt([99, 21, 24, 27, 30], f.ageMax, 99, (v) => '≤' + v)}</select></label>
      <label>${t('flt.ggMin')}<select data-f="ggMin">${opt([0, 45, 50, 55, 60, 65, 70, 75, 80], f.ggMin, 0, (v) => v + '+')}</select></label>
      <label>${t('flt.ggMax')}<select data-f="ggMax">${opt([99, 80, 75, 70, 65, 60, 55], f.ggMax, 99, (v) => '≤' + v)}</select></label><span></span>
      ${chk('', t('flt.trait'), f.trait, 'data-f="trait"')}${chk('', t('flt.budget', { fm: money(k.fm) }), f.budget, 'data-f="budget"')}</div>`;
    openSheet(t('flt.title'), body, (root, close) => {
        const show = root.querySelector('#fShow');
        const upd = () => { show.textContent = t('flt.show', { n: poolRows(k).rows.length }); };
        for (const el of root.querySelectorAll('[data-f]'))
            el.onchange = () => { const key = el.dataset.f; V.f[key] = el instanceof HTMLInputElement && el.type === 'checkbox' ? el.checked : key === 'pos' || key === 'st' ? el.value : +el.value; render(); upd(); };
        root.querySelector('#fClear').onclick = () => { V.f = { pos: '', st: '', ggMin: 0, ggMax: 99, ageMax: 99, trait: false, budget: false }; render(); close(); openFilter(k); };
        show.onclick = close;
        upd();
    }, html `<button class="btn ghost" id="fClear" style="flex:0 0 auto">${t('flt.clear')}</button><button class="btn prim" id="fShow"></button>`);
}
export function renewView(k) {
    const tw = k.tw;
    const open = tw.open;
    const nOff = tw.offers.length + tw.listings.filter((l) => !!l.offer).length;
    const subs = [['pool', t('mng.pool.short'), 0], ['offers', t('tw.offers'), nOff], ['sell', t('mng.sellTitle'), 0], ['scout', t('renew.scout'), k.scout.found ? 1 : 0], ['youth', t('renew.academy'), k.youth.length]].map(([id, label, badge]) => ({ id, label, on: V.sub === id, badge: badge || undefined }));
    const closedTag = open ? '' : html `<span class="tag">${t('tw.closed.short')}${infoBtn(t('tw.name'), t('tw.closed.desc'))}</span>`;
    const wrap = (inner) => html `<div class="lay tview ${open ? '' : 'one'}">${open ? windowLine(k) : ''}${inner}</div>`;
    let body;
    if (V.sub === 'pool') {
        const { rows, all } = poolRows(k);
        const nf = activeFilters();
        body = wrap(html `<div class="tcard"><div class="thead"><span class="tcount">${countText(rows.length, all)}</span><span class="sp"></span>${k.news.length ? html `<button class="btn sm ghost" id="tNews">${t('mng.news.short')}</button>` : ''}${closedTag}<button class="btn sm fbtn" id="tFilter"><i class="ic"></i>${t('flt.title')}${nf ? html `<i class="badge">${nf}</i>` : ''}</button></div>
      ${table('pool', ['name', 'pos', 'gg', 'age', 'club', 'price', 'value', 'wage', 'trait'], rows, 'pool')}</div>`);
    }
    else if (V.sub === 'sell') {
        const rows = k.roster.map((p) => { const l = tw.listings.find((x) => x.id === p.id); return { p, note: l ? html ` ${tag(t('list.listed'), 'y')}` : '' }; });
        body = wrap(html `<div class="tcard"><div class="thead"><span class="tcount">${t('pool.count.all', { n: rows.length })}</span>${infoBtn(t('mng.sellTitle'), t('sell.desc'))}<span class="sp"></span>${closedTag}</div>
      ${table('sell', ['name', 'pos', 'gg', 'age', 'value', 'wage', 'end', 'trait', 'fat'], rows, 'squad')}</div>`);
    }
    else if (V.sub === 'offers') {
        const mine = tw.offers.map((o) => html `<div class="li static"><div><div class="nm">${o.name} <small class="muted">${money(o.amount)}</small>${o.loan ? html ` ${tag(t('loan.tag'), 'o')}` : ''}</div><div class="sub">${t('offer.' + o.state)}${o.state === 'counter' ? ': ' + money(o.counter || 0) : ''}${(o.state === 'rejected' || o.why === 'wantclause') && o.why ? ' · ' + t('why.' + o.why) : ''}</div></div><div class="acts">${o.state === 'counter' ? html `<button class="btn sm soft" data-cacc="${o.id}">${t('offer.accept')}</button>` : ''}${o.state === 'pending' || o.state === 'counter' ? html `<button class="btn sm ghost" data-owd="${o.id}">${o.state === 'counter' ? t('offer.decline') : t('offer.withdraw')}</button>` : ''}</div></div>`);
        const bids = tw.listings.map((l) => { const p = k.roster.find((x) => x.id === l.id); if (!p)
            return html ``; return html `<div class="li static"><div><div class="nm">${p.name} <small class="muted">${l.loan ? t('loan.listed') + ' ' + money(l.ask) : l.ask > 0 ? t('list.ask') + ' ' + money(l.ask) : t('list.unlisted')}</small></div><div class="sub">${l.offer ? t('list.bid', { club: l.offer.club, fm: money(l.offer.amount) }) : t('list.wait')}</div></div><div class="acts">${l.offer ? html `<button class="btn sm soft" data-bacc="${l.id}">${t('offer.accept')}</button><button class="btn sm ghost" data-bdec="${l.id}">${t('offer.decline')}</button>` : html `<button class="btn sm ghost" data-unl="${l.id}">${t('list.remove')}</button>`}</div></div>`; });
        body = html `<div class="lay tview ${open ? '' : 'one'}">${open ? windowLine(k) : ''}${lay('c2', pane('', card(t('tw.myoffers'), mine.length ? html `<div class="list compact">${mine}</div>` : html `<p class="empty">${t('tw.myoffers.none.short')}</p>`, 'grow')), pane('', card(t('tw.mylist.short'), html `${bids.length ? html `<div class="list compact">${bids}</div>` : html `<p class="empty">${t('tw.mylist.none.short')}</p>`}<div class="end" style="padding-top:8px">${chk('noBids', t('bid.auto.short'), !!k.noBids)}</div>`, 'col grow', t('bid.auto.team'))))}</div>`;
    }
    else if (V.sub === 'scout') {
        const sc = k.scout;
        const full = k.roster.length >= ROSTER_MAX;
        body = wrap(lay('c1', pane('', card(html `${t('renew.scout')} <small>${t('mng.roster', { n: k.roster.length, max: ROSTER_MAX })}</small>`, sc.found ? html `<div class="li" data-go="player" data-ctx='{"id":"${sc.found.id}","src":"scout"}'><div class="num">${sc.found.natPos}</div><div><div class="nm">${sc.found.name}</div><div class="sub">${t('squad.gg')} ${Math.round(sc.found.gg)} · ${sc.found.age} ${t('squad.age')} · ${mw(sc.found.wage || 0)}${sc.found.traits.map((x) => ' · ' + x).join('')}</div></div><div class="gg">${money(marketValue(sc.found))}</div></div>
        <div class="row"><button class="btn soft" id="scSign" ${full || !canDeal(k) ? raw('disabled') : ''}>${t('scout.sign')}</button><button class="btn ghost" id="scDrop">${t('scout.drop')}</button>${canDeal(k) ? '' : html `<span class="muted small">${t('scout.wait.short')}</span>`}</div>`
            : sc.job ? html `<div class="row" style="margin-top:0"><span class="tag o">${t('scout.' + SCOUTS[sc.job.tier].id)} · ${t('cal.left', { x: leftText(sc.job.left ?? 7) })}</span>${store.db.rewards.boosts > 0 ? html `<button class="btn sm ghost" data-boost="scout">⚡ ${t('mng.boost')}</button>` : ''}</div>`
                : html `<div style="max-width:220px">${sel(t('scout.pos'), 'scPos', [['', t('scout.any')], ...POS_ORDER.map((x) => [x, t('pos.' + x)])], '')}</div>
        <div class="row">${SCOUTS.map((s2, i) => html `<button class="btn" data-scout="${i}" ${k.fm < scoutCost(i) && !(i === 0 && k.scoutFree > 0) ? raw('disabled') : ''}>${t('scout.' + s2.id)} · ${t('squad.gg')} ${s2.gg[0]}–${s2.gg[1]}<small>${i === 0 && k.scoutFree > 0 ? t('scout.free', { n: k.scoutFree }) : money(scoutCost(i))}</small></button>`)}</div>`, 'grow', t('scout.desc')))));
    }
    else {
        body = wrap(lay('c1', pane('', card(t('renew.academy'), html `${k.youth.length ? html `<div class="list compact">${k.youth.map((p) => html `<div class="li static"><div class="num">${p.natPos}</div><div><div class="nm">${p.name}</div><div class="sub">${t('squad.gg')} ${Math.round(p.gg)} · ${p.age} ${t('squad.age')}${p.traits.map((x) => ' · ' + x).join('')}</div></div><div class="acts"><button class="btn sm soft" data-promo="${p.id}" ${k.roster.length >= ROSTER_MAX ? raw('disabled') : ''}>${t('youth.promote')}</button></div></div>`)}</div>` : html `<p class="empty">${k.facilities.academy.level ? t('youth.none.short') : t('fac.academy.none.short')}</p>`}`, 'grow', t('youth.rule')))));
    }
    return { html: body, subs, onSub: (id) => { V.sub = id; go('career', { tab: 'renew' }, false); } };
}
export function bindRenew(root, k, re, fail) {
    bindWindowBar(k);
    const nb = $('noBids');
    if (nb)
        nb.onchange = () => { k.noBids = nb.checked; if (nb.checked)
            k.tw.listings = k.tw.listings.filter((l) => l.ask > 0 || l.loan); re(); };
    const fb = $('tFilter');
    if (fb)
        fb.onclick = () => openFilter(k);
    const nw = $('tNews');
    if (nw)
        nw.onclick = () => openSheet(t('mng.news'), html `${k.news.map((x) => { const [a, b, n, g] = x.split('|'); return html `<p class="muted" style="margin:0 0 8px">${t(['buy', 'free', 'clause', 'loan'].includes(a) ? 'news.' + a : 'news.sell', { club: b, name: n, gg: g })}</p>`; })}`, () => { });
    for (const b of root.querySelectorAll('[data-sort]'))
        b.onclick = (e) => { e.stopPropagation(); const id = b.closest('[data-tbl]').dataset.tbl; const s = V.sort[id]; if (s.k === b.dataset.sort)
            s.d = -s.d;
        else {
            s.k = b.dataset.sort;
            s.d = COLS[s.k].num ? -1 : 1;
        } render(); };
    // para cikan ya da geri alinamayan islem once sorulur (karar 19 Aralik 2026)
    for (const b of root.querySelectorAll('[data-scout]'))
        b.onclick = async () => {
            const i = +b.dataset.scout;
            const free = i === 0 && k.scoutFree > 0;
            const pos = ($('scPos').value || '');
            const rows = [[t('pay.cost'), free ? `${t('pay.free')} (${k.scoutFree})` : money(scoutCost(i))], [t('pay.time'), t('cal.w', { n: SCOUT_WEEKS })]];
            if (!free)
                rows.push([t('pay.cash'), money(k.fm - scoutCost(i))]);
            if (!(await confirmPay(t('scout.' + SCOUTS[i].id), rows, t('pay.note.scout'))))
                return;
            const r = startScout(k, i, pos);
            if (r === 'ok') {
                track(store.db, { t: 'scout' });
                re(t('scout.started'));
            }
            else
                fail(r);
        };
    const askSign = (p) => confirmPay(`${t('pl.sign')}: ${p.name}`, [[t('pay.wage'), mw(p.wage || wageFor(p.gg))]], t('pay.note.sign'));
    const ss = $('scSign');
    if (ss)
        ss.onclick = async () => { const f = k.scout.found; if (!f || !canDeal(k) || !(await askSign(f)))
            return; if (signFound(k))
            re(t('scout.signed')); };
    const sd = $('scDrop');
    if (sd)
        sd.onclick = () => { k.scout.found = null; re(); };
    for (const b of root.querySelectorAll('[data-cacc]'))
        b.onclick = async () => {
            const o = k.tw.offers.find((x) => x.id === b.dataset.cacc);
            if (!o)
                return;
            if (!(await confirmPay(`${t('pl.buy')}: ${o.name}`, [[t('pay.fee.transfer'), money(o.counter || 0)], [t('pay.cash'), money(k.fm - (o.counter || 0))]], t('pay.note.sign'))))
                return;
            const r = acceptCounter(k, o.id);
            if (r === 'ok') {
                track(store.db, { t: 'market' });
                re(t('mng.bought'));
            }
            else
                fail(r);
        };
    for (const b of root.querySelectorAll('[data-owd]'))
        b.onclick = () => { withdrawOffer(k, b.dataset.owd); re(); };
    for (const b of root.querySelectorAll('[data-bacc]'))
        b.onclick = async () => {
            const l = k.tw.listings.find((x) => x.id === b.dataset.bacc);
            const p = k.roster.find((x) => x.id === b.dataset.bacc);
            if (!l || !l.offer || !p)
                return;
            if (!(await confirmPay(`${t(l.loan ? 'loan.out' : 'mng.sell')}: ${p.name}`, [[t('pay.offer'), money(l.offer.amount)], [t('pay.buyer'), l.offer.club]], t(l.loan ? 'pay.note.loanout' : 'pay.note.sale'), t('btn.confirm'), !l.loan)))
                return;
            const r = acceptBid(k, l.id);
            if (r === 'ok') {
                track(store.db, { t: 'sale' });
                re(t('mng.sold'));
            }
            else
                fail(r);
        };
    for (const b of root.querySelectorAll('[data-bdec]'))
        b.onclick = () => { declineBid(k, b.dataset.bdec); re(); };
    for (const b of root.querySelectorAll('[data-unl]'))
        b.onclick = () => { unlist(k, b.dataset.unl); re(); };
    for (const b of root.querySelectorAll('[data-promo]'))
        b.onclick = async () => {
            const y = k.youth.find((x) => x.id === b.dataset.promo);
            if (!y)
                return;
            if (!(await confirmPay(`${t('youth.promote')}: ${y.name}`, [[t('pay.wage'), mw(y.wage || wageFor(y.gg))]], t('pay.note.sign'))))
                return;
            if (promoteYouth(k, y.id))
                re(k.tw.open ? t('youth.promoted') : t('youth.promoted.nocup'));
        };
}
const dr = (lab, val) => html `<div class="drow"><span>${lab}</span><b>${val}</b></div>`;
// ---- futbolcu sayfasi: kimlik | kiyas ve ek islemler | islemler (ana dugme sag altta) ----
register('player', (c) => {
    const k = store.db.career;
    if (!k) {
        go('home', {});
        return { html: '' };
    }
    const it = c.src === 'pool' ? findMarket(k, c.id) : null;
    const p = c.src === 'pool' ? it?.p : c.src === 'scout' ? (k.scout.found && k.scout.found.id === c.id ? k.scout.found : undefined) : k.roster.find((x) => x.id === c.id);
    if (!p) {
        go('career', { tab: 'renew' });
        return { html: '' };
    }
    const deal = canDeal(k);
    const full = k.roster.length >= ROSTER_MAX;
    const o = offerOf(k, p.id);
    const lst = k.tw.listings.find((l) => l.id === p.id);
    const pct = (base, list, id, def) => html `<select id="${id}">${list.map((x) => html `<option value="${x}" ${x === def ? raw('selected') : ''}>%${x} · ${money(Math.round((base * x) / 1000) * 10)}</option>`)}</select>`;
    const season = k.league.season;
    const v0 = marketValue(p);
    const terms = (pre, optBase) => html `<div class="filters"><label>${t('loan.years')}<select id="${pre}Y">${[0, 1, 2].map((y) => html `<option value="${y}">${y ? t('loan.y', { n: y }) : t('loan.y0')}</option>`)}</select></label>
      <label>${t('loan.share')}<select id="${pre}S">${[100, 50, 0].map((x) => html `<option value="${x}">${t('loan.share.' + x)}</option>`)}</select></label>
      <label>${t('loan.fee.short')}<select id="${pre}F">${LOAN_FEES.map((x) => html `<option value="${x}" ${x === 10 ? raw('selected') : ''}>%${x}</option>`)}</select></label>
      <label>${t('loan.opt')}<select id="${pre}O"><option value="0">${t('loan.opt.none')}</option>${[100, 120, 150, 200].map((x) => html `<option value="${x}">${money(Math.round((optBase * x) / 1000) * 10)}</option>`)}</select></label></div>`;
    const readTerms = (pre, optBase) => { const g = (x) => +$(pre + x).value; const y = g('Y'), o = g('O'); return { fee: loanFee(p, g('F'), y), terms: { years: y, share: g('S'), opt: o ? Math.round((optBase * o) / 1000) * 10 : undefined } }; };
    const closedNote = deal ? '' : html `<p class="muted small">${k.tw.open ? t('tw.closing.short') : t('tw.closed.short')}</p>`;
    let actions = html ``;
    let extra = html ``;
    let foot;
    const big = (id, label, sub, off) => html `<button class="btn prim two" id="${id}" ${off ? raw('disabled') : ''}><span>${label}</span>${sub ? html `<small>${sub}</small>` : ''}</button>`;
    if (c.src === 'pool' && it) {
        if (it.ask !== undefined)
            foot = big('pBuy', t(it.ti < 0 ? 'pl.sign' : 'pl.buy'), (it.ti < 0 ? t('pool.signfee.long') + ' ' : '') + money(it.ask), !deal || full || k.fm < it.ask);
        actions = card(t('pl.actions'), html `
      ${it.ask === undefined ? html `<p class="muted small">${t('pl.notlisted.short', { club: it.club })}</p>` : ''}
      <label class="f">${t('con.years')}<select id="sgY">${Array.from({ length: Math.min(maxYears(p), 5) }, (_, i) => i + 1).map((y) => html `<option value="${y}" ${y === Math.min(3, maxYears(p)) ? raw('selected') : ''}>${t('loan.y', { n: y })}</option>`)}</select></label>
      <label class="f">${t('cl.title')}<select id="sgC">${CLAUSES.map((x) => html `<option value="${x}" ${x === 3 ? raw('selected') : ''}>${x ? money(Math.round((marketValue(p) * x) / 10) * 10) : t('cl.none')} · ${mw(Math.max(1, Math.round((p.wage || 0) * (it.ti < 0 ? FREE_WAGE : 1) * clauseWage(x) * (1 - 0.03 * eff(k, 'manager')))))}${t('con.perweek')}</option>`)}</select></label>
      <label class="f">${t(it.ti < 0 ? 'pl.offer.free' : 'pl.offer')}${it.ti < 0 ? pct(it.ask, [50, 60, 70, 80, 90], 'pOfferPct', 80) : pct(marketValue(p), [0, 25, 50, 70, 80, 90, 100, 110, 125, 150, 200], 'pOfferPct', it.ask !== undefined ? Math.max(25, [25, 50, 70, 80, 90, 100, 110, 125].filter((x) => (marketValue(p) * x) / 100 <= it.ask * 0.92).pop() || 25) : 110)}</label>
      <button class="btn" id="pOffer" ${!deal ? raw('disabled') : ''}>${o ? t('pl.offer.update') : t('pl.offer.send')}</button>
      ${o ? html `<p class="muted small">${t('pl.offer.state', { fm: money(o.amount), s: t('offer.' + o.state) })}${o.state === 'counter' ? ` ${money(o.counter || 0)}` : ''}${(o.state === 'rejected' || o.why === 'wantclause') && o.why ? ' · ' + t('why.' + o.why) : ''}</p>${o.state === 'counter' ? html `<button class="btn soft" id="pCounter">${t('offer.accept')} · ${money(o.counter || 0)}</button>` : ''}` : ''}
      ${closedNote}`, 'grow', t(it.ti < 0 ? 'pl.free.hint' : 'pl.offer.hint'));
        if (it.ti >= 0)
            extra = html `${p.clause ? card(t('cl.title'), html `<div class="row nowrap" style="margin:0"><b style="flex:1">${money(p.clause)}</b><button class="btn sm" id="pClause" ${!deal || full || k.fm < p.clause ? raw('disabled') : ''}>${t('cl.pay.short')}</button></div>`, '', t('cl.desc', { fm: money(p.clause) })) : ''}
      ${card(t('loan.req'), html `${terms('lr', v0)}<div class="row end"><button class="btn sm" id="pLoan" ${!deal ? raw('disabled') : ''}>${t('loan.send')}</button></div>`, '', t('loan.req.hint'))}`;
    }
    else if (c.src === 'squad' && p.loan) {
        const own = k.league.teams[p.loan.from];
        actions = card(t('loan.tag'), html `<p class="muted small" style="margin-top:0">${t('loan.info', { club: own ? own.short : '', s: p.loan.until, share: p.loan.share })}</p>${p.loan.opt ? '' : html `<p class="muted small">${t('loan.noopt')}</p>`}`, 'grow', p.loan.opt ? t('loan.opt.hint') : '');
        if (p.loan.opt)
            foot = big('pOpt', t('loan.opt.use.short'), money(p.loan.opt), k.fm < p.loan.opt);
    }
    else if (c.src === 'squad') {
        const v = sellPrice(p) / 0.9;
        const my = Math.min(maxYears(p), 5);
        extra = html `${card(t('con.title'), html `<p class="muted small" style="margin-top:0">${t('con.now', { s: p.end || season, w: mw(p.wage || 0) })}${p.clause ? ' · ' + t('cl.short', { fm: money(p.clause) }) : ''}</p>
        <div class="filters"><label>${t('con.years')}<select id="cnY">${Array.from({ length: my }, (_, i) => i + 1).map((y) => html `<option value="${y}" ${y === Math.min(2, my) ? raw('selected') : ''}>${t('loan.y', { n: y })}</option>`)}</select></label>
        <label>${t('cl.title')}<select id="cnC">${CLAUSES.map((x) => html `<option value="${x}" ${x === 3 ? raw('selected') : ''}>${x ? money(Math.round((v0 * x) / 10) * 10) : t('cl.none')} · ${money(renewDemand(k, p, x))}${t('con.perweek')}</option>`)}</select></label></div>
        <div class="row end"><button class="btn sm" id="pRenew">${t('con.renew')}</button></div>`, '', t('con.hint'))}
      ${card(t('loan.out'), html `${terms('lo', v0)}<div class="row end"><button class="btn sm" id="pLoanList" ${!deal ? raw('disabled') : ''}>${t('loan.list')}</button></div>`, '', t('loan.out.hint'))}`;
        actions = card(t('pl.actions'), html `
      <label class="f">${t('list.ask')}${pct(v, [90, 100, 110, 120, 130], 'pAskPct', 110)}</label>
      <button class="btn" id="pList" ${!deal ? raw('disabled') : ''}>${lst ? t('pl.list.update') : t('pl.list')}</button>
      ${lst ? html `<p class="muted small">${t('list.listed')}: ${money(lst.ask)}${lst.offer ? ' · ' + t('list.bid', { club: lst.offer.club, fm: money(lst.offer.amount) }) : ''}</p><button class="btn ghost sm" id="pUnlist">${t('list.remove')}</button>` : ''}
      <button class="btn danger two" id="pQuick" ${!deal ? raw('disabled') : ''}><span>${t('pl.quick')}</span><small>${money(sellPrice(p))}</small></button>
      ${chk('pNfs', t('bid.nfs'), !!p.nfs)}
      <button class="btn ghost sm danger two" id="pRelease"><span>${t('pl.release.btn')}</span><small>${money(severance(k, p))}</small></button>
      ${closedNote}`, 'grow', t('pl.list.hint'));
    }
    else if (c.src === 'scout') {
        actions = card(t('pl.actions'), html `${deal ? '' : html `<p class="muted small" style="margin-top:0">${t('scout.wait.short')}</p>`}`, 'grow');
        foot = big('pSign', t('scout.sign'), '', !deal || full);
    }
    // kiyaslama: aday ile kendi futbolcum yan yana; iyi olan yesil
    let cmp = html ``;
    if (c.src !== 'squad') {
        const mineSorted = [...k.roster].sort((a, b) => (a.natPos === p.natPos ? 0 : 1) - (b.natPos === p.natPos ? 0 : 1) || b.gg - a.gg);
        const q = k.roster.find((x) => x.id === c.cmp) || mineSorted[0];
        const rowc = (lab, a, b, fmt, higherBetter = true) => { const better = a === b ? 0 : (a > b) === higherBetter ? 1 : -1; return html `<tr><td>${lab}</td><td class="n ${better > 0 ? 'pos' : better < 0 ? 'neg' : ''}">${fmt(a)}</td><td class="n ${better < 0 ? 'pos' : better > 0 ? 'neg' : ''}">${fmt(b)}</td><td class="n muted">${a === b ? '=' : (a > b ? '+' : '−') + fmt(Math.abs(a - b))}</td></tr>`; };
        if (q)
            cmp = card(t('pl.compare'), html `<select id="pCmp" aria-label="${t('pl.compare.with')}">${mineSorted.map((x) => html `<option value="${x.id}" ${x.id === q.id ? raw('selected') : ''}>${x.natPos} · ${x.name} · ${Math.round(x.gg)}</option>`)}</select>
      <table class="grid cmp" style="margin-top:6px"><thead><tr><th></th><th class="n">${p.name}</th><th class="n">${q.name}</th><th class="n">${t('pl.diff')}</th></tr></thead><tbody>
        ${rowc(t('col.gg'), Math.round(p.gg), Math.round(q.gg), String)}${rowc(t('col.age'), p.age, q.age, String, false)}${rowc(t('col.trait'), p.traits.length, q.traits.length, String)}
        ${rowc(t('col.wage'), p.wage || 0, q.wage || 0, money, false)}${rowc(t('col.value'), marketValue(p), marketValue(q), money)}</tbody></table>`);
    }
    const id = html `<section class="card hero pid grow"><h3>${p.name}<small>${t('pos.' + p.natPos)}${it && it.club ? ' · ' + it.club : it ? ' · ' + t('pool.free') : ''}</small></h3>
      <div class="kvs">${kv(t('col.gg'), String(Math.round(p.gg)))}${kv(t('col.age'), String(p.age))}</div>
      <div style="margin-top:6px">${dr(t('col.value'), money(marketValue(p)))}${dr(t('col.wage'), html `<span class="${overpaid(p) ? 'neg' : ''}">${mw(p.wage || 0)}</span>`)}${dr(t('pl.fairwage'), mw(wageFor(p.gg)))}${dr(t('col.trait'), p.traits.join(', ') || '–')}${p.end ? dr(t('col.end'), t('con.until', { s: p.end })) : ''}${p.clause ? dr(t('cl.title.short'), money(p.clause)) : ''}${c.src === 'squad' ? dr(t('col.fat'), String(Math.round(p.fatigue))) : ''}</div></section>`;
    return { title: p.name, tabs: careerTabs('renew'), onTab: onCareerTab, foot, html: html `<div class="lay player">${pane('', id)}${pane('', cmp, extra)}${pane('p-act', actions)}</div>`, after: () => {
            const back = (msg) => { save(); toast(msg, 'ok'); go('career', { tab: 'renew' }); };
            const fail = (r) => toast(t('mng.err.' + r), 'err');
            const sg = () => ({ y: +($('sgY')?.value || 3), c: +($('sgC')?.value || 3) });
            // para cikan ya da geri alinamayan islem once sorulur (karar 19 Aralik 2026)
            const uRow = (q) => [t('pay.cohesion'), sgn(cohesionIf(k, q))]; // yeni transfer sendromu: ilk 11'e girerse uyum ne kadar duser
            const seasons = (n) => t('pay.seasons', { n });
            const wageRow = [t('pay.wage'), mw(Math.round((p.wage || wageFor(p.gg)) * (it && it.ti < 0 ? FREE_WAGE : 1)))];
            const pb = $('pBuy');
            if (pb && it)
                pb.onclick = async () => {
                    const y = sg().y, cl = sg().c;
                    const fee = it.ask || 0;
                    if (!(await confirmPay(`${t(it.ti < 0 ? 'pl.sign' : 'pl.buy')}: ${p.name}`, [[t(it.ti < 0 ? 'pay.fee.sign' : 'pay.fee.transfer'), money(fee)], wageRow, [t('pay.years'), seasons(y)], uRow(p), [t('pay.cash'), money(k.fm - fee)]], t('pay.note.sign'))))
                        return;
                    const r = buyNow(k, p.id, y, cl);
                    if (r === 'ok') {
                        track(store.db, { t: 'market' });
                        back(t('mng.bought'));
                    }
                    else
                        fail(r);
                };
            const po = $('pOffer');
            if (po && it)
                po.onclick = async () => {
                    const amt = Math.round(((it.ti < 0 ? it.ask : marketValue(p)) * +$('pOfferPct').value) / 1000) * 10;
                    const y = sg().y, cl = sg().c;
                    if (!(await confirmPay(`${t('pl.offer')}: ${p.name}`, [[t('pay.offer'), money(amt)], wageRow, [t('pay.years'), seasons(y)]], t('pay.note.offer'))))
                        return;
                    if (sendOffer(k, p.id, amt, y, cl) === 'ok') {
                        track(store.db, { t: 'market' });
                        save();
                        toast(t('pl.offer.sent'), 'ok');
                        render();
                    }
                };
            const pc = $('pCounter');
            if (pc)
                pc.onclick = async () => {
                    const o = k.tw.offers.find((x) => x.id === p.id);
                    const fee = o && o.counter ? o.counter : 0;
                    if (!(await confirmPay(`${t('pl.buy')}: ${p.name}`, [[t('pay.fee.transfer'), money(fee)], wageRow, uRow(p), [t('pay.cash'), money(k.fm - fee)]], t('pay.note.sign'))))
                        return;
                    const r = acceptCounter(k, p.id);
                    if (r === 'ok')
                        back(t('mng.bought'));
                    else
                        fail(r);
                };
            const pq = $('pQuick');
            if (pq)
                pq.onclick = async () => { if (!(await confirmBox(t('mng.sell.confirm', { name: p.name, fm: money(sellPrice(p)) }), t('mng.sell'), true)))
                    return; const r = quickSell(k, p.id); if (r === 'ok') {
                    track(store.db, { t: 'sale' });
                    back(t('mng.sold'));
                }
                else
                    fail(r); };
            const pl = $('pList');
            if (pl)
                pl.onclick = () => { const v = sellPrice(p) / 0.9; if (listPlayer(k, p.id, Math.round((v * +$('pAskPct').value) / 1000) * 10) === 'ok') {
                    save();
                    toast(t('pl.listed'), 'ok');
                    render();
                } };
            const prl = $('pRelease');
            if (prl)
                prl.onclick = async () => { if (!(await confirmBox(t('pl.release.confirm', { name: p.name, fm: money(severance(k, p)) }), t('pl.release.btn'), true)))
                    return; const r = releasePlayer(k, p.id); if (r === 'ok')
                    back(t('pl.released'));
                else
                    fail(r); };
            const pn = $('pNfs');
            if (pn)
                pn.onchange = () => { p.nfs = pn.checked; if (p.nfs)
                    k.tw.listings = k.tw.listings.filter((l) => l.id !== p.id || l.ask > 0 || l.loan); save(); };
            const pu = $('pUnlist');
            if (pu)
                pu.onclick = () => { unlist(k, p.id); save(); render(); };
            const ps = $('pSign');
            if (ps)
                ps.onclick = async () => { if (!canDeal(k) || !(await confirmPay(`${t('pl.sign')}: ${p.name}`, [[t('pay.wage'), mw(p.wage || wageFor(p.gg))]], t('pay.note.sign'))))
                    return; if (signFound(k))
                    back(t('scout.signed')); };
            const pcl = $('pClause');
            if (pcl && it)
                pcl.onclick = async () => { if (!(await confirmBox(t('cl.confirm', { name: p.name, fm: money(p.clause || 0) }), t('cl.title'))))
                    return; const r = payClause(k, it.ti, p.id); if (r === 'ok') {
                    track(store.db, { t: 'market' });
                    back(t('mng.bought'));
                }
                else
                    fail(r); };
            const plo = $('pLoan');
            if (plo)
                plo.onclick = async () => {
                    const x = readTerms('lr', v0);
                    if (!(await confirmPay(`${t('loan.req')}: ${p.name}`, [[t('pay.loanfee'), money(x.fee)], [t('pay.wage'), mw(Math.round(((p.wage || 0) * x.terms.share) / 100))], [t('pay.years'), seasons(x.terms.years)]], t('pay.note.offer'))))
                        return;
                    if (sendLoanOffer(k, p.id, x.fee, x.terms) === 'ok') {
                        save();
                        toast(t('loan.sent', { fm: money(x.fee) }), 'ok');
                        render();
                    }
                };
            const pop = $('pOpt');
            if (pop)
                pop.onclick = async () => {
                    const fee = (p.loan && p.loan.opt) || 0;
                    if (!(await confirmPay(`${t('pl.buy')}: ${p.name}`, [[t('pay.option'), money(fee)], [t('pay.cash'), money(k.fm - fee)]], t('pay.note.sign'))))
                        return;
                    const r = exerciseOption(k, p.id);
                    if (r === 'ok') {
                        save();
                        toast(t('mng.bought'), 'ok');
                        render();
                    }
                    else
                        fail(r);
                };
            const prn = $('pRenew');
            if (prn)
                prn.onclick = async () => {
                    const y = +$('cnY').value, cl = +$('cnC').value;
                    if (!(await confirmPay(`${t('con.renew')}: ${p.name}`, [[t('pay.wage'), `${mw(p.wage || 0)} → ${mw(renewDemand(k, p, cl))}`], [t('pay.years'), seasons(y)]], t('pay.note.renew'))))
                        return;
                    if (renew(k, p.id, y, cl)) {
                        save();
                        toast(t('con.renewed'), 'ok');
                        render();
                    }
                };
            const pll = $('pLoanList');
            if (pll)
                pll.onclick = () => { const x = readTerms('lo', v0); if (listLoan(k, p.id, x.fee, x.terms) === 'ok') {
                    save();
                    toast(t('loan.listed.toast'), 'ok');
                    render();
                } };
            const pm = $('pCmp');
            if (pm)
                pm.onchange = () => go('player', { ...c, cmp: pm.value });
        } };
});
