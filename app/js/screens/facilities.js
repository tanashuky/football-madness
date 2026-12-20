// Kulup > Tesisler (uc ana tesis, her birinin agaci), Ekipler (kur / yukselt / kov) ve Finans (ay sonu odemesi).
// Karar 19-20 Aralik 2026: tesisler govde + dal dugumleri; ekip seviyesi dusurulmez; giderler aylik odenir.
import { html, raw } from '../core/html.js';
import { fmtDate, fmtDec, fmtNum, money, t } from '../core/i18n.js';
import { ic } from '../core/icons.js';
import { card, confirmPay, infoBtn, lay, pane } from '../core/ui.js';
import { go } from '../core/router.js';
import { store } from '../core/store.js';
import { BRANCHES, NODE, SCHOOLS, SCHOOL_TIER, TREE_NODES, TRIBUNE, branchNodes } from '../model/tree.js';
import { ACADEMY, FAC_KEYS, FAC_MAX, STADIUM_CAP, STAFF, TRAIN_FAT, TRAIN_GAIN, academyUpkeep, building, coachWages, dueAtMonthEnd, eff, facUpkeep, has, inDebt, monthlyCosts, museumIncome, nodeInfo, occupancy, playerWagesM, schoolInfo, shopIncomeM, staffFire, staffNext, staffUp, staffWage, staffWages, startNode, startSchool, startUpgrade, tmNeutral, trainingUpkeep, tribune, ts, upgradeInfo, upkeepAt, useBoost, weeksToPay } from '../model/manage.js';
import { leftText } from './training.js';
const pct = (v, d = 1) => t('pct', { n: fmtDec(v * 100, d) });
const weeks = (n) => t('cal.w', { n });
const roman = (n) => ['', 'I', 'II', 'III'][n] || String(n);
const isFx = (occ, T) => 0.01 + 0.04 * occ * (0.5 + 0.1 * T);
const buildLabel = (k) => { const b = building(k); return !b ? '' : b.kind === 'fac' ? `${t('fac.' + b.id)} · ${t('fac.level', { n: b.to })}` : b.kind === 'node' ? t('node.' + b.id) : `${t('school.' + b.id)} · ${roman(b.to)}`; };
// insaat seridi: suren is, kalan sure, guclendirme
const jobStrip = (k) => {
    const b = building(k);
    return html `<section class="card px-job">${ic('build', 18)}${b ? html `<b>${buildLabel(k)}</b><span class="cdx">${t('cal.left', { x: leftText(b.left) })}</span><span class="sp"></span>${store.db.rewards.boosts > 0 ? html `<button class="btn sm ghost" data-boost="build">⚡ ${t('mng.boost')}</button>` : ''}` : html `<span class="muted">${t('fac.queue.empty')}</span>`}</section>`;
};
const done = (tree, br, k) => branchNodes(tree, br).filter((n) => has(k, n.id)).length;
// ---- Tesisler: uc ana tesis ----
function overview(k) {
    const cardOf = (f) => {
        const lv = k.facilities[f].level;
        const line = f === 'stadium' ? t('fac.cap', { cap: fmtNum(STADIUM_CAP[lv]) }) + ' · ' + t('fac.homefx', { p: pct(isFx(occupancy(k), tribune(k))) })
            : f === 'academy' ? (lv ? t('fac.academy.line', { n: ACADEMY[lv].youth, a: ACADEMY[lv].gg[0] + (has(k, 'bolge') ? 2 : 0), b: ACADEMY[lv].gg[1] }) : t('fac.academy.none.short'))
                : f === 'club' ? (lv ? t('fac.club.line', { n: lv }) : t('fac.club.none'))
                    : lv ? t('fac.training.line', { g: Math.round(TRAIN_GAIN * lv * 100) }) : t('fac.training.none');
        const brs = f === 'academy' ? html `<div><span>${t('br.school')}</span><b>${k.school ? `${t('school.' + k.school.id)} ${roman(k.school.tier)}` : t('school.none')}</b></div><div><span>${t('br.scout')}</span><b>${done('academy', 'scout', k)}/3</b></div>`
            : html `${BRANCHES[f].map((b) => html `<div><span>${t('br.' + b)}</span><b>${done(f, b, k)}/${branchNodes(f, b).length}</b></div>`)}`;
        const u = upgradeInfo(k, f);
        const next = html `<div><span>${u ? t('fac.level', { n: u.to }) : t('fac.level', { n: lv })}</span><b>${u ? money(u.cost) : t('fac.max')}</b></div>`;
        return html `<section class="card px-fc" data-fac="${f}"><h3><span>${t('fac.' + f)}</span><span class="lv">${lv}<small>/${FAC_MAX[f]}</small></span></h3><p class="px-ln">${line}</p><div class="brs">${brs}${next}</div><button class="btn soft" data-tree="${f}">${t('fac.open')}</button></section>`;
    };
    return html `<div class="px col">${jobStrip(k)}<div class="px-fac">${FAC_KEYS.map(cardOf)}</div></div>`;
}
// dugum aciklamasi: etkisi bugunku rakamlarla
function nodeText(k, id) {
    const occ = occupancy(k), T = tribune(k);
    const base = t('node.' + id + '.d', { shop: money(shopIncomeM(k)), mus: money(museumIncome(k)) });
    if (TRIBUNE.includes(id) && !has(k, id))
        return base + ' ' + t('node.trib.fx', { a: pct(isFx(occ, T)), b: pct(isFx(occ, T + 1)) });
    return base;
}
const unlocks = (_id) => ''; // ekip sartlari govde seviyesine baglandi (20 Aralik); binalar kendi etkisini verir
// agac gorunumu: satirlar dal, sutunlar govde seviyesi
function treeGrid(k, tree, sel) {
    const lv = k.facilities[tree].level;
    const brs = BRANCHES[tree];
    const cols = [...new Set(TREE_NODES[tree].map((id) => NODE[id].need))].sort((a, b) => a - b);
    let h = html `<span class="px-ax l">${t('fac.level.short')}</span>${cols.map((c) => html `<span class="px-ax ${c < lv ? 'on' : c === lv ? 'cur' : ''}"><span>${c}</span></span>`)}`;
    for (const br of brs) {
        const ns = branchNodes(tree, br);
        const first = ns[0].need, last = ns[ns.length - 1].need;
        h = html `${h}<span class="px-br">${t('br.' + br)}<small>${t('br.' + br + '.s')}</small></span>`;
        for (const c of cols) {
            const n = ns.find((x) => x.need === c);
            const nextDone = ns.filter((x) => x.need > c).some((x) => has(k, x.id));
            const lit = n ? has(k, n.id) : nextDone;
            const cls = c < first || c > last ? 'gone' : `${c === first ? 'first' : ''} ${c === last ? 'end' : ''} ${lit ? 'lit' : ''}`;
            if (!n) {
                h = html `${h}<span class="px-cell ${cls}"></span>`;
                continue;
            }
            const st = nodeInfo(k, n.id).st;
            const mark = st === 'done' ? ic('check', 14) : st === 'busy' ? ic('build', 14) : st === 'can' ? '' : ic('lock', 13);
            h = html `${h}<span class="px-cell ${cls}"><button type="button" class="px-n ${st} ${sel === n.id ? 'sel' : ''}" data-node="${n.id}" aria-pressed="${sel === n.id ? 'true' : 'false'}"><span class="top">${ic(n.id, 18)}${mark}</span><span class="lab">${t('node.' + n.id)}</span></button></span>`;
        }
    }
    return html `<div class="px-grid ${cols.length > 4 ? 'many' : ''}" style="grid-template-columns:var(--brw, 64px) repeat(${cols.length}, minmax(0, 1fr));grid-template-rows:22px repeat(${brs.length}, minmax(0, 1fr))">${h}</div>`;
}
const kvx = (rows) => html `<div class="kvx">${rows.map(([a, b, c]) => html `<div><span>${a}</span><b class="${c || ''}">${b}</b></div>`)}</div>`;
function nodeDetail(k, id) {
    const n = NODE[id];
    const i = nodeInfo(k, id);
    const b = building(k);
    const rows = [[t('pay.cost'), money(n.cost)], [t('pay.time'), weeks(n.weeks)]];
    if (n.prev)
        rows.push([t('node.' + n.prev), has(k, n.prev) ? t('node.ok') : t('node.need'), has(k, n.prev) ? 'ok' : 'no']);
    rows.push([`${t('fac.' + n.tree)} ${n.need}`, k.facilities[n.tree].level >= n.need ? t('node.ok') : t('node.need'), k.facilities[n.tree].level >= n.need ? 'ok' : 'no']);
    const why = i.st === 'done' ? t('node.done') : i.st === 'busy' ? t('node.busy') : i.st === 'lock' ? t('node.locked') : b ? t('fac.queue.full') : inDebt(k) ? t('mng.err.debt') : k.fm < n.cost ? t('mng.err.fm') : '';
    const un = unlocks(id);
    return html `<section class="card px-det"><span class="tag2">${t('br.' + n.branch)}</span><h3>${t('node.' + id)}</h3><p>${nodeText(k, id)}${un ? ' ' + un : ''}</p>${i.st === 'done' ? '' : kvx(rows)}
    <button class="btn prim" data-build="${id}" ${why ? raw('disabled') : ''}>${why || t('node.build')}</button></section>`;
}
function schoolDetail(k, id) {
    const s = schoolInfo(k, id);
    const cur = k.school && k.school.id === id ? k.school.tier : 0;
    const b = building(k);
    const busy = !!b && b.kind === 'school' && b.id === id;
    const rows = [1, 2, 3].map((tr) => { const td = SCHOOL_TIER[tr]; return [`${roman(tr)} · ${t('fac.academy')} ${td.need}`, tr <= cur ? t('node.ok') : money(td.cost), tr <= cur ? 'ok' : '']; });
    const why = !s ? t('school.max') : busy ? t('node.busy') : s.lock ? t('fac.need.lv', { name: t('fac.academy'), n: s.need }) : b ? t('fac.queue.full') : inDebt(k) ? t('mng.err.debt') : k.fm < s.cost ? t('mng.err.fm') : '';
    const cta = !s ? '' : s.sw ? t('school.switch') : s.to === 1 ? t('school.pick') : t('school.up', { n: roman(s.to) });
    const tier = Math.max(1, Math.min(3, cur || 1));
    return html `<section class="card px-det"><span class="tag2">${t('br.school')}</span><h3>${t('school.' + id)}</h3><p>${t('school.' + id + '.d', { v: t('school.' + id + '.v' + tier) })}</p>${kvx(rows)}
    <button class="btn prim" data-school="${id}" ${why ? raw('disabled') : ''}>${why || cta}</button></section>`;
}
function academyTree(k, sel) {
    const cur = k.school;
    const sc = (id) => {
        const mine = !!cur && cur.id === id;
        const tier = mine ? cur.tier : 0;
        return html `<button type="button" class="px-sc ${mine ? 'own' : ''} ${sel === 'school:' + id ? 'sel' : ''}" data-node="school:${id}"><h4>${t('school.' + id)}</h4><span class="mot">${t('school.' + id + '.m')}</span><span class="vals">${t('school.' + id + '.v' + Math.max(1, tier)).split(' · ').map((x) => html `<span>${x}</span>`)}</span><span class="tiers">${[1, 2, 3].map((x) => html `<i class="${x <= tier ? 'on' : ''}">${roman(x)}</i>`)}${mine ? html `<em>${t('school.own')}</em>` : ''}</span></button>`;
    };
    return html `<div class="px-lab first">${t('br.school')} · ${t('school.one')}</div><div class="px-sch">${SCHOOLS.map(sc)}</div>${treeGrid(k, 'academy', sel)}`;
}
function treeView(k, tree, c) {
    const lv = k.facilities[tree].level;
    const u = upgradeInfo(k, tree);
    const b = building(k);
    const mine = !!b && b.kind === 'fac' && b.id === tree;
    const ids = TREE_NODES[tree];
    const firstCan = ids.find((id) => nodeInfo(k, id).st === 'can');
    let sel = c.node || '';
    if (!sel || !(NODE[sel] ? NODE[sel].tree === tree : tree === 'academy' && sel.startsWith('school:')))
        sel = tree === 'academy' ? (k.school ? 'school:' + k.school.id : firstCan || 'school:' + SCHOOLS[0]) : firstCan || ids.find((id) => !has(k, id)) || ids[0];
    const sub = tree === 'stadium' ? t('fac.cap', { cap: fmtNum(STADIUM_CAP[lv]) })
        : tree === 'academy' ? (lv ? t('fac.upkeep', { up: money(academyUpkeep(k)) }) : t('fac.academy.none.short'))
            : tree === 'club' ? (lv ? t('fac.upkeep', { up: money(upkeepAt('club', lv)) }) : t('fac.club.none'))
                : lv ? t('fac.upkeep', { up: money(trainingUpkeep(k)) }) : t('fac.training.none');
    const upBtn = mine ? html `<span class="tag o">${ic('build', 14)} ${t('fac.level', { n: b.to })} · ${t('cal.left', { x: leftText(b.left) })}</span>`
        : !u ? html `<span class="tag g">${t('fac.max')}</span>` : html `<button class="btn soft" data-up="${tree}" ${b || inDebt(k) || k.fm < u.cost ? raw('disabled') : ''}>${t('fac.upgrade.to', { n: u.to })} · ${money(u.cost)}</button>`;
    const info = tree === 'stadium' ? t('fac.stadium.info', { cap: fmtNum(STADIUM_CAP[lv]), tm: Math.round(tmNeutral(k)) }) : tree === 'academy' ? t('fac.academy.info2') : tree === 'club' ? t('fac.club.info') : t('fac.training.info', { g: Math.round(TRAIN_GAIN * 100), f: Math.round(TRAIN_FAT * 100) });
    const grid = tree === 'academy' ? academyTree(k, sel) : treeGrid(k, tree, sel);
    const det = sel.startsWith('school:') ? schoolDetail(k, sel.slice(7)) : nodeDetail(k, sel);
    return html `<div class="px"><section class="card px-tree"><div class="px-h"><h3>${t('fac.' + tree)} <small>${lv}/${FAC_MAX[tree]}</small></h3>${infoBtn(t('fac.' + tree), info + ' ' + t('fac.rule'))}<span class="sub">${sub}</span><span class="sp"></span>${upBtn}</div>${grid}</section>${det}</div>`;
}
export function facView(k, c) { const tree = c.tree; return tree && FAC_KEYS.includes(tree) ? treeView(k, tree, c) : overview(k); }
// ---- Ekipler ----
const fxText = (k, sk) => {
    const lv = k.staff[sk] || 0, e = eff(k, sk);
    const n = lv ? e : 1;
    const cut = lv > 0 && e < lv;
    const P = (n) => t('pct', { n });
    const v = (x) => (sk === 'psych' ? '+' + 2 * x : sk === 'manager' ? P(3 * x) : sk === 'physio' ? '+' + P(10 * x) : '+' + 5 * x);
    if (cut && e === 0)
        return html `<b>${t('staff.fx.off')}</b>`;
    return html `${t('staff.fxl.' + sk)} ${cut ? html `${v(lv)} ${t('staff.fx.instead')} <b>${v(e)}</b>` : lv ? html `<b>${v(n)}</b>` : v(1)}`;
};
const pips = (lv, e) => html `<span class="px-pips">${[1, 2, 3, 4, 5].map((i) => html `<i class="${i <= e ? 'on' : i <= lv ? 'off' : ''}"></i>`)}</span>`;
export function staffView(k) {
    const debt = inDebt(k);
    const due = weeksToPay(k);
    const row = (sk) => {
        const lv = k.staff[sk] || 0, e = eff(k, sk);
        const nx = staffNext(k, sk);
        const lvl = html `<span class="px-lv">${pips(lv, e)}<span class="t">${lv ? html `<b>${t('fac.level', { n: lv })}</b>${e < lv ? ' · ' + t('staff.eff', { n: e }) : ''}` : t('staff.none')}</span></span>`;
        const cost = lv ? html `${money(staffWage(lv))}<small>${t('per.month')}</small>` : html `${money(nx.fee)}<small>${t('staff.setup', { m: money(nx.month) })}</small>`;
        const lab = nx.why === 'max' ? '' : nx.why === 'month' ? t('staff.why.month') : nx.why === 'fac' && nx.miss ? t('staff.why.fac', { name: t('fac.' + nx.miss.f + '.acc'), n: nx.miss.lv }) : nx.why === 'fm' ? t('staff.why.fm') : nx.why === 'reserve' ? t('staff.why.reserve') : nx.why === 'debt' ? t('staff.why.debt') : lv ? t('staff.up') : t('staff.hire');
        const need = nx.why !== 'max' && nx.reqs.length && nx.why !== 'reserve' ? html `<small class="needs rqs">${nx.reqs.map((r) => html `<span class="rq ${r.ok ? 'ok' : 'no'}">${t('fac.' + r.f)} ${r.lv} ${r.ok ? '✓' : '✗'}</span>`)}</small>` : nx.why === 'reserve' ? html `<small class="needs">${t('staff.reserve', { fm: money(nx.fee + nx.reserve) })}</small>` : '';
        const acts = html `${nx.why === 'max' ? html `<span class="tag g">${t('fac.max')}</span>` : nx.why === 'fac' && nx.miss ? html `<button class="btn soft req" data-tree="${nx.miss.f}">${lab}</button>` : html `<button class="btn ${lv ? 'soft' : 'prim'}" data-staff="${sk}" ${nx.ok ? '' : raw('disabled')}>${lab}</button>`}${lv ? html `<button class="btn kov" data-fire="${sk}">${t('staff.fire')}</button>` : ''}`;
        return html `<div class="px-row"><span class="nm">${t('staff.' + sk)}${infoBtn(t('staff.' + sk), t('staff.fx.' + sk))}</span>${lvl}<span class="fx">${fxText(k, sk)}${need}</span><span class="cost">${cost}</span><span class="acts">${acts}</span></div>`;
    };
    // borcluyken baslik yerine uyari seridi durur (kucuk ekranda bes satir sigsin)
    const head = debt ? html `<div class="px-ban">${ic('lock', 18)}<span><b>${t('debt.title')}</b> ${t('debt.line', { fm: money(-k.fm), n: k.debt || 0 })}</span>${infoBtn(t('club.staff'), t('staff.rule'))}</div>`
        : html `<div class="px-h"><h3>${t('club.staff')}</h3>${infoBtn(t('club.staff'), t('staff.rule'))}<span class="sub">${t('staff.sub', { w: money(staffWages(k)), ts: ts(k) })} · ${t(due <= 1 ? 'fin.due.now' : 'fin.due.in', { n: due - 1 })}</span></div>`;
    return html `<div class="px"><section class="card px-staff">${head}${STAFF.map(row)}</section></div>`;
}
// ---- Finans ----
export function finView(k, ledgerText) {
    const d = dueAtMonthEnd(k);
    const due = weeksToPay(k);
    const total = d.pw + d.st + d.co + d.up;
    const debt = inDebt(k);
    const inc = (has(k, 'magaza') ? shopIncomeM(k) : 0) + (has(k, 'muze') ? museumIncome(k) : 0);
    const rows = html `<div class="payline"><div><span>${t('wage.players')}</span><b>${money(playerWagesM(k))}</b></div><div><span>${t('staff.wages')}</span><b>${money(staffWages(k))}</b></div><div><span>${t('coach.title')}</span><b>${money(coachWages(k))}</b></div><div><span>${t('fin.facUpkeep')}</span><b>${money(facUpkeep(k))}</b></div>
    <div class="sum"><span>${t('fin.month.total')}</span><b>${money(monthlyCosts(k))}</b></div>${inc ? html `<div><span>${t('fin.month.inc')}</span><b class="pos">+${money(inc)}</b></div>` : ''}<div class="due"><span>${t('fin.due')}</span><b>${money(total)}</b></div></div>`;
    return lay('c2', pane('', card(html `${t('club.finance')} <small>${t(due <= 1 ? 'fin.due.now' : 'fin.due.in', { n: due - 1 })}</small>`, html `<div class="fin"><div class="total ${debt ? 'neg' : ''}">${money(k.fm)}</div></div>${debt ? html `<p class="small" style="color:#f3b6b0;margin:4px 0 0">${t('debt.line', { fm: money(-k.fm), n: k.debt || 0 })}</p>` : ''}${rows}`, 'grow', t('fin.month.info'))), pane('', card(t('fin.ledger'), k.ledger.length ? html `<div class="list compact">${k.ledger.slice(0, 20).map((e) => html `<div class="li static"><div><div class="nm">${ledgerText(e.text)}</div><div class="sub">${fmtDate(e.t)}</div></div><div class="gg ${e.fm >= 0 ? 'pos' : 'neg'}">${e.fm >= 0 ? '+' : ''}${money(e.fm)}</div></div>`)}</div>` : html `<p class="empty">${t('finance.empty.short')}</p>`, 'grow')));
}
// ---- olaylar ----
// guclendirme: insaattan ya da scouttan 1 takvim gunu duser (Kulup ve Transfer sekmelerinde ortak)
export function bindBoost(root, k, re) {
    for (const b of root.querySelectorAll('[data-boost]'))
        b.onclick = async () => {
            const what = b.dataset.boost;
            if (!(await confirmPay(t('mng.boost'), [[t('pay.boost.left'), String(store.db.rewards.boosts)]], t('pay.note.boost'))))
                return;
            const r = useBoost(k, store.db.rewards, what);
            if (r === false)
                return;
            re(r ? t('done.' + (r === 'scout' ? 'scout' : 'fac')) : t('mng.boosted'));
        };
}
export function bindClub(root, k, c, re, fail) {
    for (const b of root.querySelectorAll('[data-tree]'))
        b.onclick = () => go('career', { tab: 'club', sub: 'fac', tree: b.dataset.tree }, false);
    for (const b of root.querySelectorAll('[data-node]'))
        b.onclick = () => go('career', { ...c, node: b.dataset.node }, false);
    // para cikan ya da geri alinamayan islem once sorulur (karar 19 Aralik 2026)
    for (const b of root.querySelectorAll('[data-up]'))
        b.onclick = async () => {
            const f = b.dataset.up;
            const u = upgradeInfo(k, f);
            if (!u)
                return;
            const upk = upkeepAt(f, u.to), upk0 = upkeepAt(f, u.to - 1);
            const rows = [[t('pay.cost'), money(u.cost)], [t('pay.time'), weeks(u.weeks)]];
            if (upk)
                rows.push([t('pay.monthly'), upk0 ? `${money(upk0)} → ${money(upk)}` : money(upk)]);
            rows.push([t('pay.cash'), money(k.fm - u.cost)]);
            if (!(await confirmPay(`${t('fac.' + f)} → ${t('fac.level', { n: u.to })}`, rows, t('pay.note.build'))))
                return;
            const r = startUpgrade(k, f);
            if (r === 'ok')
                re(t('fac.started'));
            else
                fail(r);
        };
    for (const b of root.querySelectorAll('[data-build]'))
        b.onclick = async () => {
            const id = b.dataset.build;
            const n = NODE[id];
            if (!n)
                return;
            if (!(await confirmPay(t('node.' + id), [[t('pay.cost'), money(n.cost)], [t('pay.time'), weeks(n.weeks)], [t('pay.cash'), money(k.fm - n.cost)]], t('pay.note.build'))))
                return;
            const r = startNode(k, id);
            if (r === 'ok')
                re(t('fac.started'));
            else
                fail(r);
        };
    for (const b of root.querySelectorAll('[data-school]'))
        b.onclick = async () => {
            const id = b.dataset.school;
            const s = schoolInfo(k, id);
            if (!s)
                return;
            const note = s.sw && k.school ? t('school.switch.note', { old: t('school.' + k.school.id), tier: roman(k.school.tier), name: t('school.' + id) }) : t('pay.note.build');
            if (!(await confirmPay(`${t('school.' + id)} · ${roman(s.to)}`, [[t('pay.cost'), money(s.cost)], [t('pay.time'), weeks(s.weeks)], [t('pay.cash'), money(k.fm - s.cost)]], note, t('btn.confirm'), s.sw)))
                return;
            const r = startSchool(k, id);
            if (r === 'ok')
                re(t('fac.started'));
            else
                fail(r);
        };
    for (const b of root.querySelectorAll('[data-staff]'))
        b.onclick = async () => {
            const sk = b.dataset.staff;
            const nx = staffNext(k, sk);
            if (!nx.ok)
                return;
            const cur = k.staff[sk] || 0;
            const rows = [[t(cur ? 'pay.fee.up' : 'pay.fee.setup'), money(nx.fee)], [t('pay.monthly.cost'), cur ? `${money(staffWage(cur))} → ${money(nx.month)}` : money(nx.month)], [t('pay.cash'), money(k.fm - nx.fee)]];
            if (!(await confirmPay(`${t('staff.' + sk)} · ${cur ? t('fac.level', { n: nx.to }) : t('staff.hire')}`, rows, t('pay.note.staff.up'))))
                return;
            const r = staffUp(k, sk);
            if (r === 'ok')
                re(t(cur ? 'staff.upped' : 'staff.hired'));
            else
                re();
        };
    for (const b of root.querySelectorAll('[data-fire]'))
        b.onclick = async () => {
            const sk = b.dataset.fire;
            const cur = k.staff[sk] || 0;
            if (!cur)
                return;
            if (!(await confirmPay(`${t('staff.' + sk)} · ${t('staff.fire')}`, [[t('pay.monthly.cost'), `${money(staffWage(cur))} → ${money(0)}`]], t('pay.note.staff.fire'), t('staff.fire'), true)))
                return;
            staffFire(k, sk);
            re(t('staff.fired'));
        };
}
