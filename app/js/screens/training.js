// Haftalik antrenman programi (Takim > Antrenman) ve hafta raporu (Mac > Hafta raporu). Karar 20 Aralik 2026: antrenman takvimden yonetilir;
// program "Maca git" ile haftanin gunleri islenirken uygulanir, sonucu hafta raporunda gorulur.
import { $, html, raw } from '../core/html.js';
import { fmtDec, sg, t } from '../core/i18n.js';
import { ic } from '../core/icons.js';
import { bindSeg, formBox, infoBtn, openSheet, toast } from '../core/ui.js';
import { nextFixture, seasonDone } from '../model/career.js';
import { DAYS, PLAN_IDS, building, emptyPlan, forecast, newPlan, planId, setSlot, slotFx, slotsPerDay, trainCap, weeksToPay } from '../model/manage.js';
const KINDS = ['cohesion', 'tactic', 'physical', 'individual', 'rest'];
const lvBars = (n) => raw(`<span class="pt-lv" aria-hidden="true">${[0, 1, 2].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`);
const buildName = (k) => { const b = building(k); return !b ? '' : b.kind === 'fac' ? `${t('fac.' + b.id)} ${b.to}` : b.kind === 'node' ? t('node.' + b.id) : `${t('school.' + b.id)} ${'I'.repeat(b.to)}`; };
export const leftText = (days) => { const w = Math.floor(days / 7), d = days % 7; return days <= 0 ? t('cal.thisweek') : w && d ? t('cal.wd', { w, d }) : w ? t('cal.w', { n: w }) : t('cal.d', { n: d }); };
// ---- haftalik program ----
export function planView(k) {
    const n = slotsPerDay(k);
    const f = forecast(k);
    const l = k.league;
    const nxt = nextFixture(l);
    const pid = planId(k);
    const cell = (d, i) => {
        const s = k.plan[d] ? k.plan[d][i] : null;
        const lab = `${t('dayl.' + d)} · ${t('plan.row.' + i)}`;
        if (!s)
            return html `<button type="button" class="pt-c free" data-d="${d}" data-i="${i}" aria-label="${lab}: ${t('plan.empty')}">${ic('plus', 16)}</button>`;
        if (s.k === 'rest')
            return html `<button type="button" class="pt-c rest" data-d="${d}" data-i="${i}" aria-label="${lab}: ${t('train.rest')}"><span class="top">${ic('rest', 16)}</span><span class="nm">${t('train.rest')}</span></button>`;
        return html `<button type="button" class="pt-c ${s.k}" data-d="${d}" data-i="${i}" aria-label="${lab}: ${t('train.' + s.k)}, ${t('train.lv.' + s.lv)}"><span class="top">${ic(s.k, 16)}</span><span class="nm">${t('train.' + s.k)}</span><span class="bot"><span>${t('train.lv.' + s.lv)}</span>${lvBars(s.lv)}</span></button>`;
    };
    const mcell = k.tw.open || seasonDone(l) || !nxt ? html `<span class="pt-m off" style="grid-row:2 / span ${n}"><span class="s">${t(k.tw.open ? 'tw.name' : seasonDone(l) ? 'career.seasonend' : 'career.bye.short')}</span><span class="t">${t('plan.nomatch')}</span></span>`
        : html `<span class="pt-m" style="grid-row:2 / span ${n}"><span class="mtop">${ic('match', 18)}<span class="s">${t(nxt.home ? 'career.home' : 'career.away')}</span></span><span><span class="t">${t('career.week', { n: l.week + 1 })}</span><br><span class="o">${l.teams[nxt.oppIdx].name}</span></span></span>`;
    const fat = (v, i) => html `<span class="pt-f ${v >= 45 ? 'hi' : ''} ${i === DAYS ? 'mt' : ''}"><b>${Math.round(v)}</b><i style="--w:${Math.round(Math.min(100, v))}%"></i></span>`;
    let grid = html `<span></span>${[0, 1, 2, 3, 4, 5, 6].map((d) => html `<span class="pt-d">${t('day.' + d)}</span>`)}`;
    for (let i = 0; i < n; i++)
        grid = html `${grid}<span class="pt-r">${t('plan.row.' + i)}</span>${[0, 1, 2, 3, 4, 5].map((d) => cell(d, i))}${i === 0 ? mcell : ''}`;
    grid = html `${grid}<span class="pt-r">${t('met.fat')}</span>${f.fat.map(fat)}`;
    const st = (lab, val, cls = '', small = '') => html `<span class="st"><span>${lab}</span><b class="${cls}">${val}${small ? html `<small>${small}</small>` : ''}</b></span>`;
    const dl = (a, b) => (Math.abs(a - b) < 0.05 ? '' : sg(a - b));
    const dcls = (a, b) => (a - b < -0.05 ? 'no' : '');
    const md = f.fat[DAYS];
    const needInd = k.plan.some((dd) => dd.slice(0, n).some((s) => s && s.k === 'individual')) && !k.planInd.some((id) => k.roster.some((p) => p.id === id && !p.inj));
    const strip = html `<section class="card pt-strip"><span class="hd">${t('plan.fore')}<small>${t('plan.fore.sub')}</small></span>
    ${st(t('met.fat'), String(Math.round(md)), md >= 45 ? 'no' : md < 30 ? 'ok' : '', t('plan.now', { n: Math.round(f.before.fat) }))}
    ${st(t('met.U'), fmtDec(f.after.U), dcls(f.after.U, f.before.U), dl(f.after.U, f.before.U))}${st(t('met.T'), fmtDec(f.after.T), dcls(f.after.T, f.before.T), dl(f.after.T, f.before.T))}${st(t('met.F'), fmtDec(f.after.F), dcls(f.after.F, f.before.F), dl(f.after.F, f.before.F))}
    ${st(t('met.M'), String(Math.round(f.after.M)), dcls(f.after.M, f.before.M), Math.round(f.after.M - f.before.M) ? sg(f.after.M - f.before.M, 0) : '')}${st(t('plan.risk'), t(f.risk ? 'plan.risk.hi' : 'plan.risk.lo'), f.risk ? 'no' : 'ok')}</section>`;
    const indNames = k.planInd.map((id) => k.roster.find((p) => p.id === id)).filter(Boolean).length;
    const body = html `<div class="px col"><section class="card pt-cal"><div class="px-h"><h3>${t('plan.title')}</h3>${infoBtn(t('plan.title'), t('plan.info'))}<span class="sub">${t(needInd ? 'plan.sub.ind' : k.weekDone ? 'plan.sub.done' : 'plan.sub')}</span><span class="sp"></span>
      <button type="button" class="btn ${needInd ? 'soft' : ''}" id="plInd">${t('train.individual')} ${indNames}/3</button>
      <button type="button" class="chk2 ${k.planKeep ? 'on' : ''}" id="plKeep" aria-pressed="${k.planKeep ? 'true' : 'false'}" aria-label="${t('plan.keep')}">${ic('check', 15)}<span class="l">${t('plan.keep')}</span><span class="s">${t('plan.keep.s')}</span></button>
      <button type="button" class="btn soft" id="plTpl">${t('plan.tpl')}: ${t(pid ? 'plan.tpl.' + pid : 'plan.tpl.custom')}</button></div>
    <div class="pt-grid ${n > 2 ? 'r3' : ''}" style="grid-template-rows:18px repeat(${n}, minmax(0, 1fr)) 26px">${grid}</div></section>${strip}</div>`;
    return { html: body };
}
// dilim penceresi: tur + yogunluk; secim degistikce etkisi bugunku degerlerle gosterilir
async function editSlot(k, d, i) {
    const cur = k.plan[d] ? k.plan[d][i] : null;
    let kind = (cur ? cur.k : 'cohesion');
    let lv = cur && cur.k !== 'rest' ? cur.lv : 1;
    const sat = d === DAYS - 1;
    const row = (a, b) => html `<div><span>${a}</span><b>${b}</b></div>`;
    const body = () => {
        if (sat && lv === 2)
            lv = 1;
        const kinds = html `<div class="seg opt six" data-k="sk" role="group">${[...KINDS, 'none'].map((x) => html `<button type="button" data-v="${x}" aria-pressed="${x === kind ? 'true' : 'false'}">${x === 'none' ? t('plan.empty') : t('train.' + x)}</button>`)}</div>`;
        const lvs = kind === 'rest' || kind === 'none' ? '' : html `<div class="seg opt" data-k="sl" role="group" style="margin-top:7px">${[0, 1, 2].map((x) => html `<button type="button" data-v="${x}" aria-pressed="${x === lv ? 'true' : 'false'}" ${sat && x === 2 ? raw('disabled') : ''}>${t('train.lv.' + x)}</button>`)}</div>`;
        let rows = html ``;
        const notes = [];
        if (kind === 'none')
            notes.push(t('plan.note.empty'));
        else {
            const fx = slotFx(k, { k: kind, lv: kind === 'rest' ? 0 : lv });
            if (kind === 'rest')
                rows = html `${row(t('met.fat'), sg(fx.fat, 0))}${row(t('met.M'), sg(fx.morale, 0))}`;
            else if (kind === 'individual') {
                rows = html `${row(t('plan.ind.gain'), 'GG ' + sg(fx.gain, 2))}${row(t('met.fat'), `${sg(fx.fat, 0)} · ${t('plan.ind.others', { n: sg(fx.fat / 3, 0) })}`)}${fx.morale ? row(t('met.M'), sg(fx.morale, 0)) : ''}`;
                notes.push(t('plan.note.ind'));
            }
            else
                rows = html `${row(t('met.' + fx.m), sg(fx.gain))}${row(t('met.fat'), sg(fx.fat, 0))}${fx.side ? row(t('met.' + fx.side.m), sg(fx.side.v)) : ''}${fx.morale ? row(t('met.M'), sg(fx.morale, 0)) : ''}`;
            if (fx.staff > 0)
                notes.push(t('plan.note.staff', { name: t('staff.' + kind), p: fx.staff }));
            if (sat && kind !== 'rest')
                notes.push(t('plan.note.sat'));
        }
        return html `${kinds}${lvs}<div class="payrows" style="margin-top:8px">${rows}</div>${notes.length ? html `<p class="muted small">${notes.join(' ')}</p>` : ''}`;
    };
    const ok = await formBox(`${t('dayl.' + d)} · ${t('plan.row.' + i)}`, body(), (root) => {
        const bind = () => bindSeg(root, (kk, v) => { if (kk === 'sk')
            kind = v;
        else
            lv = +v; root.innerHTML = String(body()); bind(); });
        bind();
    });
    if (!ok)
        return false;
    const r = setSlot(k, d, i, kind === 'none' ? null : { k: kind, lv: kind === 'rest' ? 0 : lv });
    if (r === 'heavy')
        toast(t('plan.note.sat'), 'err');
    return r === 'ok';
}
export function bindPlan(root, k, re) {
    for (const b of root.querySelectorAll('.pt-c[data-d]'))
        b.onclick = async () => { if (await editSlot(k, +b.dataset.d, +b.dataset.i))
            re(); };
    const keep = $('plKeep');
    if (keep)
        keep.onclick = () => { k.planKeep = !k.planKeep; re(t(k.planKeep ? 'plan.keep.on' : 'plan.keep.off')); };
    const tpl = $('plTpl');
    if (tpl)
        tpl.onclick = () => openSheet(t('plan.tpl'), html `<div class="list compact">${[...PLAN_IDS, 'none'].map((id) => html `<button class="li" data-id="${id}"><div><div class="nm">${t('plan.tpl.' + id)}</div><div class="sub">${t('plan.tpl.' + id + '.d')}</div></div><div class="gg">›</div></button>`)}</div>`, (sh, close) => {
            for (const b of sh.querySelectorAll('.li[data-id]'))
                b.onclick = () => { const id = b.dataset.id; k.plan = id === 'none' ? emptyPlan() : newPlan(id); close(); re(t('plan.tpl.set', { name: t('plan.tpl.' + id) })); };
        });
    const ind = $('plInd');
    if (ind)
        ind.onclick = () => {
            let sel = k.planInd.filter((id) => k.roster.some((p) => p.id === id));
            openSheet(t('train.pick'), html `<div class="list compact">${[...k.roster].sort((a, b) => a.age - b.age).map((p) => html `<button class="li ${sel.includes(p.id) ? 'sel' : ''}" data-id="${p.id}"><div class="num">${p.num}</div><div><div class="nm">${p.name}</div><div class="sub">${p.natPos} · ${p.age} ${t('squad.age')} · ${t('coach.info.short', { a: fmtDec(p.tg || 0), b: trainCap(p) })}</div></div><div class="gg">${Math.round(p.gg)}</div></button>`)}</div>`, (sh, close) => {
                for (const b of sh.querySelectorAll('.li[data-id]'))
                    b.onclick = () => { const id = b.dataset.id; if (sel.includes(id))
                        sel = sel.filter((x) => x !== id);
                    else if (sel.length >= 3) {
                        toast(t('train.pick.max'), 'err');
                        return;
                    }
                    else
                        sel.push(id); b.classList.toggle('sel', sel.includes(id)); };
                sh.querySelector('#trPickOk').onclick = () => { k.planInd = sel; close(); re(); };
            }, html `<button class="btn prim" id="trPickOk">${t('btn.ok')}</button>`);
        };
}
// ---- hafta raporu: islenen haftanin gunleri ve maca cikarken durum ----
export const rowValue = (r) => r.k === 'rest' ? `${t('met.fat')} ${sg(-(r.g ?? 20), 0)}` : r.k === 'individual' ? 'GG ' + sg(r.g ?? 0, 2) : `${r.k === 'cohesion' ? 'U' : r.k === 'tactic' ? 'T' : 'F'} ${sg(r.g ?? 0)}`;
export function reportView(k, rep) {
    const kvr = (a, b, cls = '', small = '') => html `<div><span>${a}</span><b class="${cls}">${b}${small ? html `<small>${small}</small>` : ''}</b></div>`;
    const d1 = (a, b) => (Math.abs(a - b) < 0.05 ? '' : sg(a - b));
    const rows = rep.rows.length ? html `<div class="pr-list">${rep.rows.map((r) => html `<div class="pr-row"><span class="d">${t('day.' + r.d)}</span><span class="${r.k}">${ic(r.k, 17)}</span><span class="n">${t('train.' + r.k)}<small>${r.k === 'rest' ? '' : r.who || t('train.lv.' + r.lv).toLocaleLowerCase()}</small></span><span class="v">${rowValue(r)}</span></div>`)}</div>` : html `<p class="empty">${t('rep.none')}</p>`;
    const main = html `<section class="card pt-cal grow"><div class="px-h"><h3>${t('rep.title')}</h3><span class="sub">${t('rep.sub')}</span></div>${rows}</section>`;
    const b = building(k);
    const due = weeksToPay(k);
    const extra = [];
    for (const x of rep.done) {
        const [a, id] = x.split(':');
        extra.push(kvr(a === 'scout' ? t('done.scout') : a === 'fac' ? t('fac.' + id) : a === 'node' ? t('node.' + id) : t('school.' + id), a === 'scout' ? t('rep.ready') : t('rep.built'), 'ok'));
    }
    if (b)
        extra.push(kvr(buildName(k), t('cal.left', { x: leftText(b.left) })));
    extra.push(kvr(t('fin.payday'), due <= 1 ? t('rep.pay.now') : t('rep.pay.in', { n: due - 1 })));
    const side = html `<section class="card pr-card"><div class="px-h"><h3>${t('rep.out')}</h3></div><div class="pr-kv">
      ${kvr(t('met.fat'), String(Math.round(rep.after.fat)), rep.after.fat >= 45 ? 'no' : rep.after.fat < 30 ? 'ok' : '', t('rep.was', { n: Math.round(rep.before.fat) }))}
      ${kvr(t('met.U'), fmtDec(rep.after.U), rep.after.U < rep.before.U - 0.05 ? 'no' : '', d1(rep.after.U, rep.before.U))}${kvr(t('met.T'), fmtDec(rep.after.T), rep.after.T < rep.before.T - 0.05 ? 'no' : '', d1(rep.after.T, rep.before.T))}${kvr(t('met.F'), fmtDec(rep.after.F), rep.after.F < rep.before.F - 0.05 ? 'no' : '', d1(rep.after.F, rep.before.F))}
      ${kvr(t('rep.inj'), rep.inj.length ? rep.inj.join(', ') : t('rep.inj.none'), rep.inj.length ? 'no' : '')}</div></section>
    <section class="card pr-card grow"><div class="pr-kv">${extra}</div></section>`;
    return { main, side };
}
// transfer donemi haftasi islenince kisa ozet (rapor ekrani yok)
export const weekToast = (rep) => { const p = (a, b, s) => (Math.abs(a - b) < 0.05 ? '' : `${s} ${sg(a - b)}`); const xs = [p(rep.after.U, rep.before.U, 'U'), p(rep.after.T, rep.before.T, 'T'), p(rep.after.F, rep.before.F, 'F')].filter(Boolean); return xs.length ? t('week.done', { x: xs.join(' · ') }) : ''; };
