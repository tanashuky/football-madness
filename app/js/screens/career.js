// Kariyer: yeni kariyer kurulumu ve dort sekmeli kulup ekrani (Kulup · Takim · Mac · Transfer).
// Yatay duzen: sekmeler solda seritte; ikinci seviye sekmeler ust seritte; icerik yan yana panolarda; ana dugme sag altta.
import { $, html, raw } from '../core/html.js';
import { t, fmtDec, fmtNum, money } from '../core/i18n.js';
import { go, home, register, render } from '../core/router.js';
import { store, save, takePendingDemoSquad } from '../core/store.js';
import { announceDone, bindSeg, card, confirmBox, kv, lay, pane, segVal, segc, tag, toast } from '../core/ui.js';
import { crestSvg } from '../core/crest.js';
import { DIFFS } from '../model/templates.js';
import { closeSeason, form, newCareer, nextFixture, order, rank, seasonDone, skipWeek, weekSeed, STADIUM_CAP } from '../model/career.js';
import { DAYS, avgFat, forecast, metricParts, planId, slotsPerDay, tick, weekStart } from '../model/manage.js';
import { DOCTRINES } from '../engine.js';
import { ROUNDS, cupDue } from '../model/cup.js';
import { track } from '../model/missions.js';
import { decisions, loanedOut } from '../model/contracts.js';
import { bindRenew, bindWindowBar, renewView, windowCard } from './transfer.js';
import { TICKET_BASE, TICKET_STEPS } from '../model/manage.js';
import { grantCareer } from '../model/rewards.js';
import { userShapes, userTeamIn } from '../model/club.js';
import { bindBoost, bindClub, facView, finView, staffView } from './facilities.js';
import { bindPlan, planView, reportView, weekToast } from './training.js';
import { museumPanes } from './side.js';
// lig takiminin armasi: 0 = kullanicinin kulubu (kendi arma ve forma secimiyle)
export const badgeOf = (l, i) => (i === 0 && store.db.account ? { ...l.teams[0], ...store.db.account.club } : l.teams[i]);
export const teamChip = (l, i, size = 18, cls = '') => html `<span class="tm ${raw(cls)}">${crestSvg(badgeOf(l, i), size)}<span>${l.teams[i].name}</span></span>`;
register('careerNew', () => ({ title: t('career.new.title'), html: lay('c1', pane('', card('', html `<div class="wz" style="gap:14px">
    ${segc(t('career.new.size'), 'size', [[4, t('career.new.teams', { n: 4, w: 6 })], [6, t('career.new.teams', { n: 6, w: 10 })], [8, t('career.new.teams', { n: 8, w: 14 })]], 6)}
    ${segc(t('career.new.diff'), 'diff', DIFFS.map((d) => [d, t('diff.' + d)]), 2)}
    ${segc(t('career.new.minutes'), 'minutes', [4, 6, 10, 15].map((n) => [n, t('career.new.min.short', { n })]), store.db.settings.minutes)}</div>`, 'grow'))),
    foot: html `<button class="btn prim" id="sOk">${t('career.new.start')}</button>`, after: (root) => {
        bindSeg(root, () => { });
        $('sOk').onclick = () => {
            const size = +segVal(root, 'size') || 6, diff = +segVal(root, 'diff') || 2, minutes = +segVal(root, 'minutes') || 10;
            const club = store.db.account.club;
            const seed = takePendingDemoSquad(); // demodan tasinan kadro varsa ilk Kariyer onu kullanir
            store.db.career = newCareer(club, { size, diff, minutes }, seed);
            save();
            home();
            go('career', { tab: 'match' }, false);
        };
    } }));
export const careerTabs = (on) => [{ id: 'club', label: t('tab.club'), on: on === 'club' }, { id: 'team', label: t('tab.team'), on: on === 'team' }, { id: 'match', label: t('tab.match'), on: on === 'match' }, { id: 'renew', label: t('tab.renew'), on: on === 'renew' }];
export const onCareerTab = (id) => go('career', { tab: id }, false);
const LAST = {}; // sekmeye donunce son acik ikinci seviye sekme
const formTags = (f) => f.length ? html `${f.map((x) => tag(x === 'W' ? t('th.w') : x === 'D' ? t('th.d') : t('th.l'), x === 'W' ? 'g' : x === 'L' ? 'r' : ''))}` : html `<span class="muted">–</span>`;
const ROMAN = ['', 'I', 'II', 'III'];
const ledgerText = (x) => { const [a, b, c2] = x.split(':'); return a === 'build' ? `${t('fac.' + b)} → ${t('fac.level', { n: c2 })}` : a === 'node' ? t('node.' + b) : a === 'school' ? `${t('school.' + b)} · ${ROMAN[+c2] || c2}` : a === 'museum' ? t('node.muze') : a === 'refund' ? t('fin.refund') : a === 'scout' ? `${t('renew.scout')} (${t('scout.' + b)})` : a === 'buy' ? `${t('mng.buy')}: ${b}` : a === 'sell' ? `${t('mng.sell')}: ${b}` : a === 'upkeep' ? t(b === 'training' ? 'mng.upkeep.training' : b === 'club' ? 'mng.upkeep.club' : 'mng.upkeep') : a === 'cafe' ? t('fin.cafe') : a === 'shop' ? t('fac.shop') : a === 'wages' ? t('staff.wages') : a === 'pwages' ? t('wage.players') : a === 'coach' ? t('coach.title') : a === 'mission' ? t('missions.title') : a === 'staff' ? `${t('staff.' + b)} → ${t('fac.level', { n: c2 })}` : a === 'sponsor' ? t('fin.sponsor') : a === 'prize' ? `${t('fin.prize')} (${t('career.rank', { n: b })})` : a === 'cup' ? `${t('cup.title.short')} · ${b === 'entry' ? t('cup.entry') : t('cup.r.' + Math.max(0, ROUNDS.indexOf(b))) + ' ' + (c2 || '')}` : a === 'signfee' ? `${t('pool.signfee.long')}: ${b}` : a === 'release' ? `${t('pl.release.btn')}: ${b}` : a === 'clause' ? `${t('cl.title')}: ${b}` : a === 'loanfee' || a === 'loanout' ? `${t('loan.tag')}: ${b}` : a === 'option' || a === 'optsold' ? `${t('loan.opt')}: ${b}` : /^\d+\.\d+ [HA] /.test(x) ? x.replace(' H ', ` ${t('career.home')} `).replace(' A ', ` ${t('career.away')} `) : x; };
const subsOf = (tab, list, on) => ({ subs: list.map(([id, label, badge]) => ({ id, label, on: id === on, badge })), onSub: (id) => { LAST[tab] = id; go('career', { tab, sub: id }, false); } });
// ---- Kulup: Ozet · Tesisler · Ekipler · Finans · Bilet · Muze ----
function clubTab(k, sub, cx) {
    const l = k.league;
    const c = store.db.account.club;
    const ds = decisions(k);
    const out = loanedOut(k);
    const mgr = (k.staff.manager || 0) > 0;
    const list = [['sum', t('club.sum'), ds.length || undefined], ['fac', t('club.facilities')], ['staff', t('club.staff')], ['fin', t('club.finance')], ['tk', t('tk.title')], ['mus', t('profile.trophies')]];
    let body;
    if (sub === 'fac')
        body = facView(k, cx);
    else if (sub === 'staff')
        body = staffView(k);
    else if (sub === 'fin')
        body = finView(k, ledgerText);
    else if (sub === 'tk') {
        body = lay('c12', pane('', card(t('tk.price'), html `<select id="tkPrice" aria-label="${t('tk.price')}">${TICKET_STEPS.map((x) => html `<option value="${x}" ${x === k.ticket ? raw('selected') : ''}>${money(TICKET_BASE * x)}</option>`)}</select>
        <div class="kvs">${kv(t('fin.tm'), '%' + Math.round(k.tm))}${kv(t('fac.cap.short'), fmtNum(STADIUM_CAP[k.facilities.stadium.level]))}</div>`, 'grow', t('tk.desc'))), pane('', card(t('tk.last'), k.gates.length ? html `<table class="grid"><thead><tr><th>${t('tk.match')}</th><th class="n">${t('tk.price')}</th><th class="n">${t('tk.att')}</th><th class="n">${t('tk.income')}</th></tr></thead><tbody>${k.gates.map((g) => html `<tr><td>${g.season}.${g.week} · ${g.opp}</td><td class="n">${money(TICKET_BASE * g.price)}</td><td class="n">${fmtNum(g.att)} <span class="muted">/ ${fmtNum(g.cap)}</span></td><td class="n">${money(g.fm)}</td></tr>`)}</tbody></table>` : html `<p class="empty">${t('tk.none')}</p>`, 'grow')));
    }
    else if (sub === 'mus')
        body = lay('c2', ...museumPanes());
    else {
        const nxt = nextFixture(l);
        const today = html `<section class="card today grow"><p class="tline">${crestSvg(c, 30)}<span>${c.name}</span></p>
      <p class="muted">${t('career.season', { n: l.season })} · ${t('home.weeks', { w: l.week, total: l.fixtures.length })} · ${t('career.rank', { n: rank(l) })}</p>
      <p>${t('career.form')}: ${formTags(form(l, 0))}</p>
      ${nxt ? html `<p class="muted small" style="margin-bottom:2px">${t('career.next')} · ${nxt.home ? t('career.home') : t('career.away')}</p><p style="margin-top:0">${teamChip(l, nxt.oppIdx, 20)}</p>` : seasonDone(l) ? html `<p class="muted">${t('career.seasonend')}</p>` : ''}</section>`;
        const dec = card(html `${mgr ? t('mgr.title') : t('mgr.notes')} <small>${ds.length ? (mgr ? t('mgr.sub') : t('mgr.sub.none')) : ''}</small>`, ds.length || out.length ? html `<div class="list compact">${ds.map((d) => html `<div class="li" data-go="player" data-ctx='{"id":"${d.p.id}","src":"squad"}'><div class="num">${d.p.natPos}</div><div><div class="nm">${d.p.name} <small class="muted">${Math.round(d.p.gg)}</small></div><div class="sub">${t('dec.' + d.kind)}${mgr ? ' · ' + t(d.advise ? 'dec.yes.' + d.kind : 'dec.no.' + d.kind) : ''}</div></div><div class="gg">›</div></div>`)}
      ${out.map((o) => html `<div class="li static"><div><div class="nm">${o.p.name} <small class="muted">${o.p.natPos} · ${Math.round(o.p.gg)}</small></div><div class="sub">${t('loan.at', { club: o.club, s: o.p.loan.until })}${o.p.loan.opt ? ' · ' + t('loan.opt') + ' ' + money(o.p.loan.opt) : ''}</div></div></div>`)}</div>` : html `<p class="empty">${t('mgr.none')}</p>`, 'grow', mgr ? t('mgr.hint') : t('mgr.hint.none'));
        body = lay('c12', pane('', today), pane('', dec));
    }
    return { html: body, ...subsOf('club', list, sub) };
}
// ---- Takim: Durum (degerler, kadro, bu haftanin ozeti) · Antrenman (haftalik program) ----
function teamTab(k, sub) {
    const list = [['state', t('team.state')], ['plan', t('team.training')]];
    if (sub === 'plan')
        return { ...planView(k), ...subsOf('team', list, 'plan') };
    const tt = k.team;
    const m = k.metrics;
    const fat = Math.round(avgFat(k));
    const bar = (lab, v) => html `<div class="meter"><span>${lab}</span><div class="k"><i style="width:${Math.round(v)}%"></i></div><b>${fmtDec(v)}</b></div>`;
    // uyum / taktik / fizik: cubuk dort parcadan olusur (taban, antrenman payi, ekip, bina); parcalar cubugun altinda yazar
    const mbar = (key) => {
        const p = metricParts(k, key);
        const sh = Math.round(p.share * 10) / 10;
        const pos = Math.max(0, sh), baseW = p.base + Math.min(0, sh);
        return html `<div class="meter parts"><span>${t('met.' + key)}</span><div class="k"><i class="b" style="width:${baseW}%"></i><i class="s" style="width:${pos}%"></i><i class="e" style="width:${p.staff}%"></i><i class="n" style="width:${p.node}%"></i></div><b>${fmtDec(p.total)}</b><small>${t(key === 'U' ? 'met.parts.U' : 'met.parts', { base: fmtDec(p.base, key === 'U' ? 1 : 0), share: (sh >= 0 ? '+' : '−') + fmtDec(Math.abs(sh)), staff: p.staff, node: p.node })}</small></div>`;
    };
    const club = store.db.account.club;
    const team = userTeamIn(club, k.roster, tt);
    const shape = userShapes(tt).def;
    const mini = html `<div class="pitchmini ro">${shape.map(([x, y], i) => html `<div class="dot" style="left:${(x / 105) * 100}%;top:${(y / 68) * 100}%;background:${team.color}">${team.players[i].num}</div>`)}</div>`;
    const f = forecast(k);
    const pid = planId(k);
    const n = slotsPerDay(k);
    const slots = k.plan.flatMap((d) => d.slice(0, n)).filter(Boolean);
    const week = card(t('team.week'), html `<div class="kvs one">${kv(t('plan.tpl'), t(pid ? 'plan.tpl.' + pid : 'plan.tpl.custom'))}${kv(t('team.week.load'), t('team.week.n', { a: slots.filter((x) => x.k !== 'rest').length, r: slots.filter((x) => x.k === 'rest').length }))}${kv(t('plan.fore'), `${t('met.fat')} ${Math.round(f.fat[DAYS])}`)}</div>`, 'grow', t('plan.info'));
    return { html: lay('c2a', pane('', card(t('team.metrics'), html `${mbar('U')}${mbar('T')}${mbar('F')}${bar(t('met.M'), m.M)}${bar(t('met.fat'), fat)}`, 'grow', t('met.desc'))), pane('fix', card(html `${t('team.squad')} <small>${k.roster.length}</small>`, html `${mini}<p class="muted small" style="margin-bottom:0">${tt.formation} → ${tt.formationAtt || tt.formation} · ${DOCTRINES[tt.doctrine].label}</p>`, 'grow'), html `<div class="pfoot"><button class="btn" data-go="squad">${t('team.squad')}</button><button class="btn" data-go="tactics">${t('match.tactic')}</button></div>`), pane('', week)),
        foot: html `<button class="btn prim" id="tPlan">${t('plan.title')}</button>`, ...subsOf('team', list, 'state') };
}
// ---- Mac: Fikstur · Puan durumu · Kupa; sagda siradaki is ve ana dugme ----
function matchTab(k, sub) {
    const l = k.league;
    const done = seasonDone(l);
    const nxt = nextFixture(l);
    const ord = order(l);
    const cup = k.cup;
    const due = cupDue(k);
    const rep = k.weekDone && k.report && !k.tw.open && !done ? k.report : null; // haftanin gunleri islendi, mac bekleniyor
    const list = [];
    if (rep)
        list.push(['rep', t('rep.title')]);
    list.push(['fixture', t('match.fixture')], ['table', t('match.table')]);
    if (cup)
        list.push(['cup', t('cup.title.short')]);
    let side;
    let foot;
    const fx = (a, b) => html `<div class="fxt">${a}${b}</div>`;
    if (k.tw.open) {
        const w = windowCard(k);
        side = w.card;
        foot = w.foot;
    }
    else if (due && cup) {
        const me = teamChip(l, 0, 22, 'me'), op = html `<span class="tm">${crestSvg(cup.opps[cup.round], 22)}<span>${cup.opps[cup.round].name}</span></span>`;
        side = html `<section class="card hero nextc grow"><span class="lab">${t('cup.' + cup.kind)} · ${t('cup.r.' + cup.round)}</span>${cup.home[cup.round] ? fx(me, op) : fx(op, me)}<span class="muted small">${cup.home[cup.round] ? t('career.home') : t('career.away')}</span></section>`;
        foot = html `<button class="btn prim" data-go="room" data-ctx='${JSON.stringify({ kind: 'career', cup: true, home: cup.home[cup.round], week: l.week, minutes: k.minutes, diff: k.diff })}'>${t('career.room')}</button>`;
    }
    else if (done) {
        side = html `<section class="card hero nextc col grow"><span class="lab">${t('career.seasonend')}</span><div class="fxt"><span>${t('career.rank', { n: rank(l) })}</span></div><span class="muted small">${t('career.result', { w: l.table[0].w, d: l.table[0].d, l: l.table[0].l, gf: l.table[0].gf, ga: l.table[0].ga })}</span><div class="end" style="padding-top:10px"><button class="btn ghost danger sm wide" id="sDel">${t('career.endleague')}</button></div></section>`;
        foot = html `<button class="btn prim" id="sAgain">${t('career.newseason.short')}</button>`;
    }
    else if (nxt) {
        const me = teamChip(l, 0, 22, 'me'), op = teamChip(l, nxt.oppIdx, 22);
        const pid = planId(k);
        side = html `<section class="card hero nextc grow"><span class="lab">${t('career.week', { n: l.week + 1 })} · ${nxt.home ? t('career.home') : t('career.away')}</span>${nxt.home ? fx(me, op) : fx(op, me)}<span class="muted small">${t('career.form')}: ${formTags(form(l, nxt.oppIdx))}</span>${rep ? html `<span class="muted small gohint">${t('career.week.ready')}</span>` : html `<span class="muted small gohint">${t('career.go.hint', { tpl: t(pid ? 'plan.tpl.' + pid : 'plan.tpl.custom') })}</span>`}</section>`;
        // "Maca git": haftanin gunleri (antrenman programi, insaat, scout) islenir, hafta raporu acilir; mac odasi rapordan sonra
        foot = rep ? html `<button class="btn prim" data-go="room" data-ctx='${JSON.stringify({ kind: 'career', oppIdx: nxt.oppIdx, home: nxt.home, week: l.week + 1, minutes: k.minutes, diff: k.diff, seed: weekSeed(l) })}'>${t('career.tomatch')}</button>` : html `<button class="btn prim" id="sGo">${t('career.go')}</button>`;
    }
    else {
        side = html `<section class="card hero nextc grow"><span class="lab">${t('career.week', { n: l.week + 1 })}</span><div class="fxt"><span>${t('career.bye.short')}</span></div></section>`;
        foot = html `<button class="btn prim" id="sBye">${t('career.skipweek')}</button>`;
    }
    if (sub === 'rep' && rep) {
        const rv = reportView(k, rep);
        return { html: lay('ca', pane('', rv.main), pane('', rv.side)), foot, ...subsOf('match', list, sub) };
    }
    let main;
    if (sub === 'table')
        main = card('', html `<table class="tbl"><tr><th>#</th><th class="l">${t('th.team')}</th><th>${t('th.p')}</th><th>${t('th.w')}</th><th>${t('th.d')}</th><th>${t('th.l')}</th><th>${t('th.ga')}</th><th>${t('th.av')}</th><th>${t('th.pts')}</th></tr>${ord.map((i, r) => { const row = l.table[i]; return html `<tr class="${i === 0 ? 'me' : ''} ${r === 0 ? 'up' : ''}"><td>${r + 1}</td><td class="l">${crestSvg(badgeOf(l, i), 18)}${l.teams[i].name}</td><td>${row.p}</td><td>${row.w}</td><td>${row.d}</td><td>${row.l}</td><td>${row.gf}:${row.ga}</td><td>${row.gf - row.ga}</td><td><b>${row.pts}</b></td></tr>`; })}</table>`, 'grow');
    else if (sub === 'cup' && cup)
        main = card(html `${t('cup.' + cup.kind)} <small>${cup.done ? t('cup.title') : cup.alive ? t('cup.r.' + cup.round) : t('cup.out')}</small>`, html `${cup.log.length ? cup.log.map((g) => html `<div class="ev"><div class="t">${g.gf}–${g.ga}</div><div>${t('cup.r.' + g.round)} · ${g.opp}${g.pens ? ` (${g.pens[0]}–${g.pens[1]} ${t('cup.pens')})` : ''} ${tag(g.win ? t('th.w') : t('th.l'), g.win ? 'g' : 'r')}</div></div>`) : ''}${cup.alive && !cup.done ? html `<p class="muted">${t('career.next')}: ${cup.opps[cup.round].name} · ${due ? t('cup.now') : t('cup.later')}</p>` : ''}`, 'grow', t('cup.knockout'));
    else
        main = card('', html `${l.fixtures.map((rd, w) => html `<p class="wk"><b>${t('career.week', { n: w + 1 })}</b>${w === l.week && !done ? tag(t('career.nextup'), 'y') : ''}</p>${rd.map(([a, b]) => { const r = l.results.find((mm) => mm.week === w && mm.a === a && mm.b === b); const mine = a === 0 || b === 0; return html `<div class="ev"><div class="t">${r ? `${r.ga_}–${r.gb_}` : '–'}</div><div class="${mine ? 'me' : ''}">${l.teams[a].name} – ${l.teams[b].name}</div></div>`; })}`)}`, 'grow');
    return { html: lay('ca', pane('', main), pane('', side)), foot, ...subsOf('match', list, sub) };
}
register('career', (c) => {
    const k = store.db.career;
    if (!k) {
        go('home', {}, false);
        return { html: '' };
    }
    const tab = c.tab || 'match';
    const done = tick(k);
    if (done.length) {
        save();
        setTimeout(() => announceDone(done), 50);
    }
    const defSub = tab === 'club' ? 'sum' : tab === 'match' ? 'fixture' : tab === 'team' ? 'state' : '';
    let sub = c.sub || LAST[tab] || defSub;
    if (tab === 'match' && sub === 'cup' && !k.cup)
        sub = 'fixture';
    if (tab === 'match') {
        const pend = !!(k.weekDone && k.report && !k.tw.open && !seasonDone(k.league));
        if (sub === 'rep' && !pend) {
            sub = 'fixture';
            LAST.match = '';
        }
        else if (pend && !c.sub && !LAST.match)
            sub = 'rep';
    }
    const part = tab === 'club' ? clubTab(k, sub, c) : tab === 'team' ? teamTab(k, sub) : tab === 'renew' ? renewView(k) : matchTab(k, sub);
    return { ...part, back: tab === 'club' && sub === 'fac' && !!c.tree, tabs: careerTabs(tab), onTab: onCareerTab, after: () => {
            const bye = $('sBye');
            if (bye)
                bye.onclick = () => { skipWeek(k); save(); const msg = k.report ? weekToast(k.report) : ''; if (msg)
                    toast(msg, 'ok'); render(); };
            const goB = $('sGo');
            if (goB)
                goB.onclick = () => { const rep = weekStart(k); if (rep.rows.some((r) => r.k !== 'rest'))
                    track(store.db, { t: 'train' }); LAST.match = 'rep'; save(); go('career', { tab: 'match', sub: 'rep' }, false); };
            const tPlan = $('tPlan');
            if (tPlan)
                tPlan.onclick = () => { LAST.team = 'plan'; go('career', { tab: 'team', sub: 'plan' }, false); };
            const ag = $('sAgain');
            if (ag)
                ag.onclick = () => { const r = rank(k.league); const cs = closeSeason(k); const youths = cs.youths; setTimeout(() => { toast(t('fin.prize.toast', { fm: money(cs.prize), n: cs.scouts }), 'ok'); for (const x of cs.left.slice(0, 5)) {
                    const [a, n] = x.split('|');
                    toast(t('se.' + a, { name: n }), a === 'left' || a === 'back' ? '' : 'ok');
                } if (youths.length)
                    toast(t('academy.new', { n: youths.length }), 'ok'); toast(t('cup.entered', { cup: t('cup.' + k.cup.kind) }), 'ok'); }, 400); if (r === 1) {
                    const pp = grantCareer(store.db.rewards, 'title');
                    if (pp)
                        toast(t('report.reward', { pp }), 'ok');
                } save(); toast(t('career.season', { n: k.league.season }), 'ok'); render(); };
            const root = $('aBody');
            const re = (msg, kind = 'ok') => { save(); if (msg)
                toast(msg, kind); render(); };
            const fail = (r) => toast(t('mng.err.' + r), 'err');
            bindBoost(root, k, re);
            if (tab === 'club')
                bindClub(root, k, c, re, fail);
            if (tab === 'team' && sub === 'plan')
                bindPlan(root, k, re);
            if (tab === 'renew')
                bindRenew(root, k, re, fail);
            else
                bindWindowBar(k);
            const tp = $('tkPrice');
            if (tp)
                tp.onchange = () => { k.ticket = +tp.value; re(t('toast.saved')); };
            const del = $('sDel');
            if (del)
                del.onclick = async () => { if (await confirmBox(t('career.endleague.confirm'), t('career.endleague'), true)) {
                    store.db.career = null;
                    save();
                    home();
                } };
        } };
});
