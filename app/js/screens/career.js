// Kariyer: yeni kariyer kurulumu ve dort sekmeli kulup ekrani (Kulup · Takim · Mac · Transfer).
// Yatay duzen: sekmeler solda seritte; ikinci seviye sekmeler ust seritte; icerik yan yana panolarda; ana dugme sag altta.
import { $, html, raw } from '../core/html.js';
import { t, fmtNum, fmtDate, money } from '../core/i18n.js';
import { go, home, register, render } from '../core/router.js';
import { store, save, takePendingDemoSquad } from '../core/store.js';
import { announceDone, bindSeg, card, cd, confirmBox, confirmPay, infoBtn, kv, lay, openSheet, pane, segVal, segc, tag, toast } from '../core/ui.js';
import { crestSvg } from '../core/crest.js';
import { DIFFS } from '../model/templates.js';
import { closeSeason, form, newCareer, nextFixture, order, rank, seasonDone, skipWeek, weekSeed, STADIUM_CAP } from '../model/career.js';
import { CAFE_SPEND, FAC_KEYS, FAC_MAX, INTENSITY, PARK_DEMAND, SESSIONS_PER_DAY, TRAIN_FAT, TRAIN_GAIN, academyUpkeep, facUpkeep, shopIncome, trainFatK, trainingUpkeep, upkeepAt, STAFF, building, coachWages, fmtLeft, playerWages, setStaff, staffWage, staffWages, ts, sessionsToday, startTraining, startUpgrade, tick, tmNeutral, trainMs, upgradeInfo, useBoost } from '../model/manage.js';
import { DOCTRINES } from '../engine.js';
import { ROUNDS, cupDue } from '../model/cup.js';
import { track } from '../model/missions.js';
import { decisions, loanedOut } from '../model/contracts.js';
import { bindRenew, bindWindowBar, renewView, windowCard } from './transfer.js';
import { TICKET_BASE, TICKET_STEPS, occupancy } from '../model/manage.js';
import { grantCareer } from '../model/rewards.js';
import { userShapes, userTeamIn } from '../model/club.js';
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
const left = (until) => cd(until); // canli geri sayim (oyun saati)
const boostBtn = (what) => (store.db.rewards.boosts > 0 ? html `<button class="btn sm ghost" data-boost="${what}">⚡ ${t('mng.boost')}</button>` : html ``);
const ledgerText = (x) => { const [a, b, c2] = x.split(':'); return a === 'build' ? `${t('fac.' + b)} → ${t('fac.level', { n: c2 })}` : a === 'scout' ? `${t('renew.scout')} (${t('scout.' + b)})` : a === 'buy' ? `${t('mng.buy')}: ${b}` : a === 'sell' ? `${t('mng.sell')}: ${b}` : a === 'upkeep' ? t(b === 'training' ? 'mng.upkeep.training' : 'mng.upkeep') : a === 'cafe' ? t('fin.cafe') : a === 'shop' ? t('fac.shop') : a === 'wages' ? t('staff.wages') : a === 'pwages' ? t('wage.players') : a === 'coach' ? t('coach.title') : a === 'mission' ? t('missions.title') : a === 'staff' ? `${t('staff.' + b)} → ${t('fac.level', { n: c2 })}` : a === 'sponsor' ? t('fin.sponsor') : a === 'prize' ? `${t('fin.prize')} (${t('career.rank', { n: b })})` : a === 'cup' ? `${t('cup.title.short')} · ${b === 'entry' ? t('cup.entry') : t('cup.r.' + Math.max(0, ROUNDS.indexOf(b))) + ' ' + (c2 || '')}` : a === 'signfee' ? `${t('pool.signfee.long')}: ${b}` : a === 'release' ? `${t('pl.release.btn')}: ${b}` : a === 'clause' ? `${t('cl.title')}: ${b}` : a === 'loanfee' || a === 'loanout' ? `${t('loan.tag')}: ${b}` : a === 'option' || a === 'optsold' ? `${t('loan.opt')}: ${b}` : /^\d+\.\d+ [HA] /.test(x) ? x.replace(' H ', ` ${t('career.home')} `).replace(' A ', ` ${t('career.away')} `) : x; };
const subsOf = (tab, list, on) => ({ subs: list.map(([id, label, badge]) => ({ id, label, on: id === on, badge })), onSub: (id) => { LAST[tab] = id; go('career', { tab, sub: id }, false); } });
// ---- Kulup: Ozet · Tesisler · Ekipler · Finans · Bilet · Muze ----
function clubTab(k, sub) {
    const l = k.league;
    const c = store.db.account.club;
    const ds = decisions(k);
    const out = loanedOut(k);
    const mgr = (k.staff.manager || 0) > 0;
    const list = [['sum', t('club.sum'), ds.length || undefined], ['fac', t('club.facilities')], ['staff', t('club.staff')], ['fin', t('club.finance')], ['tk', t('tk.title')], ['mus', t('profile.trophies')]];
    let body;
    if (sub === 'fac') {
        const bld = building(k);
        // alti kalem, iki sira: ustte tesisler (stadyum, altyapi, antrenman tesisi), altta stadyum eklentileri (otopark, kafe, taraftar magazasi)
        const fac = (f) => {
            const lv = k.facilities[f].level;
            const u = upgradeInfo(k, f);
            const busy = k.facilities[f].busyUntil;
            const addon = f === 'parking' || f === 'cafe' || f === 'shop';
            const line = f === 'stadium' ? t('fac.cap', { cap: fmtNum(STADIUM_CAP[lv]) }) : f === 'academy' ? (lv ? t('fac.upkeep', { up: money(academyUpkeep(k)) }) : t('fac.academy.none.short'))
                : f === 'training' ? (lv ? t('fac.training.line', { g: Math.round(TRAIN_GAIN * lv * 100) }) : t('fac.training.none'))
                    : f === 'parking' ? (lv ? t('fac.parking.line', { p: Math.round(PARK_DEMAND * lv * 100) }) : t('fac.parking.none'))
                        : f === 'cafe' ? (lv ? t('fac.cafe.line', { fm: money(CAFE_SPEND * lv) }) : t('fac.cafe.none')) : lv ? t('fac.shop.line', { fm: money(shopIncome(lv, k.tm)) }) : t('fac.shop.none');
            const infoTxt = (f === 'stadium' ? t('fac.stadium.info', { cap: fmtNum(STADIUM_CAP[lv]), tm: Math.round(tmNeutral(k)) }) : f === 'academy' ? (lv ? t('fac.academy.info', { up: money(academyUpkeep(k)) }) : t('fac.academy.none'))
                : f === 'training' ? t('fac.training.info', { g: Math.round(TRAIN_GAIN * 100), f: Math.round(TRAIN_FAT * 100) }) + (lv ? ' ' + t('fac.upkeep', { up: money(trainingUpkeep(k)) }) + '.' : '') : f === 'parking' ? t('fac.parking.info', { p: Math.round(PARK_DEMAND * 100) }) : f === 'cafe' ? t('fac.cafe.info', { fm: money(CAFE_SPEND) }) : t('fac.shop.info'))
                + (addon ? ' ' + t('fac.addon.rule') : '') + ' ' + t('fac.rule');
            return html `<section class="card fcard${addon ? ' addon' : ''}" data-fac="${f}"><h3><span class="nm">${t('fac.' + f)}</span>${infoBtn(t('fac.' + f), infoTxt)}<span class="lv">${lv}<small>/${FAC_MAX[f]}</small></span></h3>
        <p class="muted small ln1">${line}</p>
        <div class="end">${busy ? html `<div class="row" style="margin:0"><span class="tag o">🏗 ${t('fac.level', { n: lv + 1 })} · ${left(busy)}</span>${boostBtn('build')}</div>`
                : !u ? html `<span class="tag g">${t('fac.max')}</span>`
                    : u.need ? html `<p class="muted small" style="margin:0">${money(u.cost)} · ${fmtLeft(u.ms)}</p><button class="btn" disabled>${t('fac.need', { n: u.need })}</button>`
                        : html `<p class="muted small" style="margin:0">${money(u.cost)} · ${fmtLeft(u.ms)}</p><button class="btn ${bld || k.fm < u.cost ? '' : 'soft'}" data-up="${f}" ${bld || k.fm < u.cost ? raw('disabled') : ''}>${t('fac.upgrade.to', { n: u.to })}</button>`}</div></section>`;
        };
        body = html `<div class="facs six">${FAC_KEYS.map(fac)}</div>`;
    }
    else if (sub === 'staff') {
        body = lay('c1', pane('', card(html `${t('club.staff')} <small>${t('staff.sub', { w: money(staffWages(k)), ts: ts(k) })}</small>`, html `<div class="staffgrid">${STAFF.map((sk) => html `<div class="srowx"><span class="who">${t('staff.' + sk)}${infoBtn(t('staff.' + sk), t('staff.fx.' + sk))}</span><select class="stf" data-k="${sk}" aria-label="${t('staff.' + sk)}">${[0, 1, 2, 3, 4, 5].map((lv) => html `<option value="${lv}" ${lv === k.staff[sk] ? raw('selected') : ''}>${lv ? `${t('fac.level', { n: lv })} · ${money(staffWage(lv))}` : t('fac.none')}</option>`)}</select></div>`)}</div>`, 'grow', t('staff.rule'))));
    }
    else if (sub === 'fin') {
        body = lay('c12', pane('', card(t('club.finance'), html `<div class="fin"><div class="total">${money(k.fm)}</div></div><div class="kvs">${kv(t('fin.tm'), '%' + Math.round(k.tm))}${kv(t('fin.occ.short'), '%' + Math.round(occupancy(k) * 100))}${kv(t('wage.players'), money(playerWages(k)))}${kv(t('staff.wages'), money(staffWages(k)))}${kv(t('coach.title'), money(coachWages(k)))}${kv(t('fin.facUpkeep'), money(facUpkeep(k)))}</div><p class="muted small">${t('fin.weekly.short')}</p>`, 'grow')), pane('', card(t('fin.ledger'), k.ledger.length ? html `<div class="list compact">${k.ledger.slice(0, 20).map((e) => html `<div class="li static"><div><div class="nm">${ledgerText(e.text)}</div><div class="sub">${fmtDate(e.t)}</div></div><div class="gg ${e.fm >= 0 ? 'pos' : 'neg'}">${e.fm >= 0 ? '+' : ''}${money(e.fm)}</div></div>`)}</div>` : html `<p class="empty">${t('finance.empty.short')}</p>`, 'grow')));
    }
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
// ---- Takim: durum · kadro (dizilisin kucuk sahasi) · antrenman ----
const TRAIN_KINDS = ['cohesion', 'tactic', 'physical', 'individual', 'rest'];
function teamTab(k, c) {
    const tt = k.team;
    const m = k.metrics;
    const job = k.train.job;
    const n = sessionsToday(k);
    const fat = Math.round(k.roster.reduce((a, p) => a + p.fatigue, 0) / k.roster.length);
    const bar = (lab, v) => html `<div class="meter"><span>${lab}</span><div class="k"><i style="width:${Math.round(v)}%"></i></div><b>${v.toFixed(1)}</b></div>`;
    const kind = c.tk || 'cohesion';
    const lv = c.tl ?? 1;
    const I = INTENSITY[lv];
    const picks = Array.isArray(c.tp) ? c.tp.filter((id) => k.roster.some((p) => p.id === id)) : [];
    const club = store.db.account.club;
    const team = userTeamIn(club, k.roster, tt);
    const shape = userShapes(tt).def;
    const mini = html `<div class="pitchmini ro">${shape.map(([x, y], i) => html `<div class="dot" style="left:${(x / 105) * 100}%;top:${(y / 68) * 100}%;background:${team.color}">${team.players[i].num}</div>`)}</div>`;
    const effect = `${t('train.effect.' + kind)} · ${fmtLeft(trainMs(kind, lv))}${kind === 'rest' ? '' : ` · ${t('squad.fatigue')} +${Math.round((kind === 'cohesion' ? I.fat / 2 : I.fat) * trainFatK(k) * 10) / 10}`}`;
    const train = job ? html `<div class="row" style="margin-top:0"><span class="tag o">${t('train.' + job.kind)}${job.kind === 'rest' ? '' : ' · ' + t('train.lv.' + job.level)} · ${left(job.until)}</span>${boostBtn('train')}</div>`
        : html `<div class="wz" style="gap:8px">${segc(t('train.kind'), 'trKind', TRAIN_KINDS.map((x) => [x, t('train.' + x)]), kind, 'wrap')}${kind === 'rest' ? '' : segc(t('train.level'), 'trLv', [0, 1, 2].map((x) => [x, t('train.lv.' + x)]), lv)}
        ${kind === 'individual' ? html `<button class="btn two wide" id="trPick"><span>${picks.length ? picks.map((id) => k.roster.find((p) => p.id === id)?.name || '').filter(Boolean).join(', ') : t('train.pick')}</span><small>${picks.length}/3</small></button>` : ''}</div>`;
    return { title: t('tab.team'), html: lay('c2a', pane('', card(t('team.metrics'), html `${bar(t('met.U'), m.U)}${bar(t('met.T'), m.T)}${bar(t('met.F'), m.F)}${bar(t('met.M'), m.M)}${bar(t('met.fat'), fat)}`, 'grow', t('met.desc'))), pane('fix', card(html `${t('team.squad')} <small>${k.roster.length}</small>`, html `${mini}<p class="muted small" style="margin-bottom:0">${tt.formation} → ${tt.formationAtt || tt.formation} · ${DOCTRINES[tt.doctrine].label}</p>`, 'grow'), html `<div class="pfoot"><button class="btn" data-go="squad">${t('team.squad')}</button><button class="btn" data-go="tactics">${t('match.tactic')}</button></div>`), pane('', card(html `${t('team.training')} <small>${t('train.today', { n, max: SESSIONS_PER_DAY })}</small>`, html `${train}${!job && k.train.last ? html `<p class="muted small">${t('train.last')}: ${t('train.' + k.train.last.kind)} ${k.train.last.text === 'rest' ? '' : k.train.last.text}</p>` : ''}`, 'grow', job ? t('train.running') : effect))),
        foot: job ? undefined : html `<button class="btn prim" id="trGo" ${n >= SESSIONS_PER_DAY ? raw('disabled') : ''}>${n >= SESSIONS_PER_DAY ? t('train.limit') : t('train.start')}</button>` };
}
// ---- Mac: Fikstur · Puan durumu · Kupa; sagda siradaki is ve ana dugme ----
function matchTab(k, sub) {
    const l = k.league;
    const done = seasonDone(l);
    const nxt = nextFixture(l);
    const ord = order(l);
    const cup = k.cup;
    const due = cupDue(k);
    const list = [['fixture', t('match.fixture')], ['table', t('match.table')]];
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
        side = html `<section class="card hero nextc grow"><span class="lab">${t('career.week', { n: l.week + 1 })} · ${nxt.home ? t('career.home') : t('career.away')}</span>${nxt.home ? fx(me, op) : fx(op, me)}<span class="muted small">${t('career.form')}: ${formTags(form(l, nxt.oppIdx))}</span></section>`;
        foot = html `<button class="btn prim" data-go="room" data-ctx='${JSON.stringify({ kind: 'career', oppIdx: nxt.oppIdx, home: nxt.home, week: l.week + 1, minutes: k.minutes, diff: k.diff, seed: weekSeed(l) })}'>${t('career.room')}</button>`;
    }
    else {
        side = html `<section class="card hero nextc grow"><span class="lab">${t('career.week', { n: l.week + 1 })}</span><div class="fxt"><span>${t('career.bye.short')}</span></div></section>`;
        foot = html `<button class="btn prim" id="sBye">${t('career.skipweek')}</button>`;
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
    const defSub = tab === 'club' ? 'sum' : tab === 'match' ? 'fixture' : '';
    let sub = c.sub || LAST[tab] || defSub;
    if (tab === 'match' && sub === 'cup' && !k.cup)
        sub = 'fixture';
    const part = tab === 'club' ? clubTab(k, sub) : tab === 'team' ? teamTab(k, c) : tab === 'renew' ? renewView(k) : matchTab(k, sub);
    return { ...part, back: false, tabs: careerTabs(tab), onTab: onCareerTab, after: () => {
            const bye = $('sBye');
            if (bye)
                bye.onclick = () => { skipWeek(k); save(); render(); };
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
            // para cikan ya da geri alinamayan islem once sorulur (karar 19 Aralik 2026)
            for (const b of root.querySelectorAll('[data-up]'))
                b.onclick = async () => {
                    const f = b.dataset.up;
                    const u = upgradeInfo(k, f);
                    if (!u)
                        return;
                    const upk = upkeepAt(f, u.to);
                    const rows = [[t('pay.cost'), money(u.cost)], [t('pay.time'), fmtLeft(u.ms)]];
                    if (upk)
                        rows.push([t('pay.weekly'), money(upk)]);
                    rows.push([t('pay.cash'), money(k.fm - u.cost)]);
                    if (!(await confirmPay(`${t('fac.' + f)} → ${t('fac.level', { n: u.to })}`, rows, t('pay.note.build'))))
                        return;
                    const r = startUpgrade(k, f);
                    if (r === 'ok')
                        re(t('fac.started'));
                    else
                        fail(r);
                };
            for (const b of root.querySelectorAll('[data-boost]'))
                b.onclick = async () => { if (!(await confirmPay(t('mng.boost'), [[t('pay.boost.left'), String(store.db.rewards.boosts)]], t('pay.note.boost'))))
                    return; if (useBoost(k, store.db.rewards, b.dataset.boost))
                    re(t('mng.boosted')); };
            for (const el of root.querySelectorAll('.stf'))
                el.onchange = async () => {
                    const sk = el.dataset.k;
                    const lv = +el.value, cur = k.staff[sk];
                    if (lv === cur)
                        return;
                    const title = `${t('staff.' + sk)} → ${lv ? t('fac.level', { n: lv }) : t('fac.none')}`;
                    const wages = [t('pay.wage'), `${money(staffWage(cur))} → ${money(staffWage(lv))}`];
                    const yes = lv > cur ? await confirmPay(title, [[t('pay.fee.sign'), money(2 * staffWage(lv))], wages, [t('pay.cash'), money(k.fm - 2 * staffWage(lv))]], t('pay.note.staff.up'))
                        : await confirmPay(title, [wages], t('pay.note.staff.down'), t('btn.confirm'), true);
                    if (!yes) {
                        render();
                        return;
                    } // vazgecildi: secim eski seviyeye doner
                    const r = setStaff(k, sk, lv);
                    if (r === 'ok')
                        re(t('toast.saved'));
                    else {
                        if (r === 'fm')
                            fail('fm');
                        render();
                    }
                };
            if (tab === 'team') {
                bindSeg(root, (kk, v) => { if (kk === 'trKind')
                    go('career', { ...c, tk: v }, false);
                else if (kk === 'trLv')
                    go('career', { ...c, tl: +v }, false); });
                const tp = $('trPick');
                if (tp)
                    tp.onclick = () => {
                        let sel = Array.isArray(c.tp) ? [...c.tp] : [];
                        openSheet(t('train.pick'), html `<div class="list compact">${[...k.roster].sort((a, b) => a.age - b.age).map((p) => html `<button class="li ${sel.includes(p.id) ? 'sel' : ''}" data-id="${p.id}"><div class="num">${p.num}</div><div><div class="nm">${p.name}</div><div class="sub">${p.natPos} · ${p.age} ${t('squad.age')}</div></div><div class="gg">${Math.round(p.gg)}</div></button>`)}</div>`, (sh, close) => {
                            for (const b of sh.querySelectorAll('.li[data-id]'))
                                b.onclick = () => { const id = b.dataset.id; if (sel.includes(id))
                                    sel = sel.filter((x) => x !== id);
                                else if (sel.length >= 3) {
                                    toast(t('train.pick.max'), 'err');
                                    return;
                                }
                                else
                                    sel.push(id); b.classList.toggle('sel', sel.includes(id)); };
                            sh.querySelector('#trPickOk').onclick = () => { close(); go('career', { ...c, tp: sel }, false); };
                        }, html `<button class="btn prim" id="trPickOk">${t('btn.ok')}</button>`);
                    };
                const tg = $('trGo');
                if (tg)
                    tg.onclick = () => { const r = startTraining(k, (segVal(root, 'trKind') || 'cohesion'), +(segVal(root, 'trLv') || 0), Array.isArray(c.tp) ? c.tp : []); if (r === 'ok')
                        track(store.db, { t: 'train' }); if (r === 'ok')
                        re(t('train.started'));
                    else
                        fail(r); };
            }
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
