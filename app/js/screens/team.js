// Takim: kadro (dizilis, forma no) ve taktik tahtasi (Kolay / Orta / Derin: sekiller, gorevler, durum kurallari, rotasyon).
// Seviye secimi ust seritte. Derin seviyede sahadaki oyuncuya dokunulur, gorevleri sagdaki panoda yan yana seceneklerle secilir.
import { DOCTRINES, DOCTRINE_LIST, FORMATION_LIST, FORM_POS, RULE_TEMPLATES, RULES_MAX } from '../engine.js';
import { $, html, raw } from '../core/html.js';
import { t, money, opts as iopts } from '../core/i18n.js';
import { go, register } from '../core/router.js';
import { store, save } from '../core/store.js';
import { bindSeg, card, lay, pane, seg, segVal, segc, tag, toast, confirmPay } from '../core/ui.js';
import { reslot, setShirtNumber, swapPlayers, userShapes, userTeamIn } from '../model/club.js';
import { careerTabs, onCareerTab } from './career.js';
import { mmLast, mmSave, teamSrc } from './teamsrc.js';
import { coachQuota, coachWage, coached, inDebt, monthly, overpaid, trainCap } from '../model/manage.js';
const posName = (p) => t('pos.' + p);
register('squad', (c) => {
    const S = teamSrc(c);
    if (!S) {
        go('home', {}, false);
        return { html: '' };
    }
    const { club, roster, tt } = S;
    const mm = !!S.mm;
    const team = userTeamIn(club, roster, tt); // Mac Modu'nda maas, antrenor, sakatlik, forma numarasi yok: yalniz ilk 11 secilir
    const sel = c.sel ?? null;
    const injOf = (id) => roster.find((p) => p.id === id)?.inj || 0;
    const rp = (id) => roster.find((p) => p.id === id);
    const all = [...team.players.map((p, i) => ({ ...p, xi: true, slot: i })), ...team.bench.map((p) => ({ ...p, xi: false, slot: -1 }))];
    const p = sel !== null ? all.find((q) => q.id === sel) : null;
    const row = (q) => html `<button class="li ${q.id === sel ? 'sel' : ''}" data-go="squad" data-push="0" data-ctx='${JSON.stringify(c.swap ? { ...c, target: q.id } : { sel: q.id })}'><div class="num">${q.num}</div><div><div class="nm">${q.name}</div><div class="sub">${q.xi ? posName(q.pos) : posName(q.natPos)} · ${q.age}${(q.traits || []).map((tr) => ` · ${tr}`).join('')}${injOf(q.id) ? html ` ${tag('✚ ' + t('inj.matches', { n: injOf(q.id) }), 'r')}` : ''}${!mm && rp(q.id).ten !== undefined && rp(q.id).ten < 8 ? html ` ${tag(t(rp(q.id).ten < 4 ? 'sq.new' : 'sq.settling'), 'o')}` : ''}${rp(q.id).reg === false ? html ` ${tag(t('reg.nocup'), 'o')}` : ''}${rp(q.id).susp ? html ` ${tag('🟥 ' + t('ban.matches', { n: rp(q.id).susp }), 'r')}` : ''}${rp(q.id).suspCup ? html ` ${tag('🟥 ' + t('ban.cup', { n: rp(q.id).suspCup }), 'r')}` : ''}${q.xi && q.natPos !== q.pos ? html ` ${tag(posName(q.natPos), 'o')}` : ''}</div></div><div class="gg">${q.gg}</div></button>`;
    const cardHtml = p ? card(html `${p.num} ${p.name} <small>${posName(p.natPos)}${p.xi ? ` · ${posName(p.pos)}` : ' · ' + t('squad.bench')}</small>`, html `
        <div class="tags">${tag(`${t('squad.gg')} ${p.gg}`, 'y')}${tag(`${p.age} ${t('squad.age')}`)}${(p.traits || []).map((tr) => tag(tr, 'g'))}${mm ? '' : html `${tag(`${t('squad.fatigue')} ${p.fatigue ?? 20}`)}${tag(t('wage.per', { n: money(monthly(rp(p.id).wage || 0)) }), overpaid(rp(p.id)) ? 'o' : '')}`}${rp(p.id).yel ? tag(`🟨 ${rp(p.id).yel}/5`) : ''}${rp(p.id).yelCup ? tag(`🟨 ${t('cup.title.short')} ${rp(p.id).yelCup}/3`) : ''}</div>
        ${mm ? '' : html `<label class="f gap">${t('coach.title')} · ${t('coach.info.short', { a: (rp(p.id).tg || 0).toFixed(1), b: trainCap(rp(p.id)) })}${store.db.career ? ' · ' + t('coach.quota', { a: coached(store.db.career), b: coachQuota(store.db.career) }) : ''}<select id="sqCoach">${[0, 1, 2, 3].map((lv) => html `<option value="${lv}" ${lv === (rp(p.id).coach || 0) ? raw('selected') : ''}>${lv ? `${t('coach.' + lv)} · ${money(coachWage(lv))}` : t('fac.none')}</option>`)}</select></label>`}
        ${c.swap ? html `<div class="row"><span class="muted">${t('squad.swap')}</span><button class="btn sm ghost" data-go="squad" data-push="0" data-ctx='${JSON.stringify({ sel: p.id })}'>${t('btn.cancel')}</button></div>`
        : html `${mm ? '' : html `<div class="row nowrap"><span class="muted small">${t('squad.number')}</span><input type="number" id="sqNum" min="1" max="99" value="${p.num}" inputmode="numeric"><button class="btn sm" id="sqNumOk">${t('btn.apply')}</button></div>`}
        <div class="end pfoot" style="padding-top:10px"><button class="btn ghost" id="sqReset">${t('squad.reset.short')}</button><button class="btn soft" data-go="squad" data-push="0" data-ctx='${JSON.stringify({ sel: p.id, swap: p.id })}'>${t('squad.swapBtn')}</button></div>`}`, 'col grow')
        : card(t('squad.card'), html `<p class="empty">${t('squad.pick')}</p>`, 'grow');
    return { title: t('team.squad'), tabs: mm ? undefined : careerTabs('team'), onTab: onCareerTab, html: lay('squad', pane('', card(html `${t('squad.xi')} <small>${tt.formation}</small>`, html `<div class="list">${all.filter((q) => q.xi).map(row)}</div><h3 style="margin-top:12px">${t('squad.bench')}</h3><div class="list">${all.filter((q) => !q.xi).map(row)}</div>`, '', c.swap ? '' : t('squad.hint', { f: tt.formation }))), pane('', cardHtml)),
        after: () => {
            if (c.swap && c.target && c.target !== c.swap) {
                const lu = tt.lineup;
                const bringIn = lu.includes(c.swap) && !lu.includes(c.target) ? c.target : lu.includes(c.target) && !lu.includes(c.swap) ? c.swap : null;
                if (bringIn && injOf(bringIn)) {
                    toast(t('inj.cant'), 'err');
                    go('squad', { sel: c.swap }, false);
                    return;
                }
                swapPlayers(tt, c.swap, c.target);
                save();
                toast(t('squad.updated'), 'ok');
                go('squad', { sel: c.target }, false);
                return;
            }
            const cs = $('sqCoach');
            if (cs)
                cs.onchange = async () => {
                    const lv = +cs.value, cur = rp(sel).coach || 0;
                    const kk = store.db.career; // surekli gider baslatan secim once sorulur
                    // kontenjan: ayni anda 1 + antrenman tesisi seviyesi kadar futbolcuya antrenor tutulur; borcluyken yeni gider baslatilamaz
                    if (kk && lv > cur && inDebt(kk)) {
                        toast(t('mng.err.debt'), 'err');
                        go('squad', { sel }, false);
                        return;
                    }
                    if (kk && lv > 0 && cur === 0 && coached(kk) >= coachQuota(kk)) {
                        toast(t('coach.quota.full', { n: coachQuota(kk) }), 'err');
                        go('squad', { sel }, false);
                        return;
                    }
                    if (lv > cur && !(await confirmPay(`${rp(sel).name}: ${t('coach.' + lv)}`, [[t('pay.wage'), `${money(coachWage(cur))} → ${money(coachWage(lv))}`]], t('pay.note.coach')))) {
                        go('squad', { sel }, false);
                        return;
                    }
                    rp(sel).coach = lv;
                    save();
                    toast(t('toast.saved'), 'ok');
                    go('squad', { sel }, false);
                };
            const r = $('sqReset');
            if (r)
                r.onclick = () => { delete tt.lineup; save(); go('squad', {}, false); };
            const nb = $('sqNumOk');
            if (nb)
                nb.onclick = () => { const res = setShirtNumber(roster, sel, +$('sqNum').value); if (res.err === 'range')
                    toast(t('squad.number.err.range'), 'err');
                else if (res.err === 'taken')
                    toast(t('squad.number.err.taken', { n: res.taken.num, name: res.taken.name }), 'err');
                else {
                    save();
                    toast(t('toast.saved'), 'ok');
                    go('squad', { sel }, false);
                } };
        } };
});
const INSTR = ['press', 'line', 'tempo', 'style', 'width', 'compact', 'fb', 'cm', 'runs'];
const DUTY_KEYS = ['runs', 'press', 'pass', 'mark', 'overlap'];
const LEVELS = ['easy', 'mid', 'deep'];
register('tactics', (c) => {
    const S = teamSrc(c);
    if (!S) {
        go('home', {}, false);
        return { html: '' };
    }
    const { club, roster, tt } = S;
    const mm = !!S.mm;
    // Mac Modu'nda dizilis ve oyun anlayisi mac odasinda da secilir; tahta burada son kullanilan seviyede (ilk seferde Orta) acilir
    const level = c.level || (mm ? (LEVELS.includes(mmLast().lv) ? mmLast().lv : 'mid') : 'easy');
    const team = userTeamIn(club, roster, tt);
    const show = c.shape || 'def';
    const sh = userShapes(tt);
    const shape = show === 'def' ? sh.def : sh.att;
    const rotMode = level === 'deep' && !!c.rot;
    const curRot = (c.rot && c.rot.cur) || [];
    const idOf = (i) => tt.lineup[i], idxOf = (id) => tt.lineup.indexOf(id);
    const players = team.players;
    const dutyCount = (id) => Object.keys((tt.duties || {})[id] || {}).length;
    const pickId = level === 'deep' ? (c.pick && idxOf(c.pick) > 0 ? c.pick : idOf(players.findIndex((p) => p.pos === 'ST') > 0 ? players.findIndex((p) => p.pos === 'ST') : 10)) : '';
    const arrow = (a, b, dashed) => { const [x1, y1] = shape[a], [x2, y2] = shape[b]; const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1; const sx = x1 + (dx / d) * 2.2, sy = y1 + (dy / d) * 2.2, ex = x2 - (dx / d) * 2.6, ey = y2 - (dy / d) * 2.6; return `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${dashed ? 'var(--warn)' : '#fff'}" stroke-width="0.7" ${dashed ? 'stroke-dasharray="1.5 1"' : ''} marker-end="url(#ah)"/>`; };
    let rotSvg = '';
    if (level === 'deep') {
        const parts = [];
        for (const cyc of tt.rotations || []) {
            const ix = cyc.map(idxOf).filter((i) => i >= 0);
            for (let q = 0; q < ix.length; q++)
                parts.push(arrow(ix[q], ix[(q + 1) % ix.length], false));
        }
        const ci = curRot.map(idxOf).filter((i) => i >= 0);
        for (let q = 0; q + 1 < ci.length; q++)
            parts.push(arrow(ci[q], ci[q + 1], true));
        rotSvg = `<svg class="rot" viewBox="0 0 105 68" preserveAspectRatio="none"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#fff"/></marker></defs>${parts.join('')}</svg>`;
    }
    const inRot = new Set([...(tt.rotations || []).flat(), ...curRot]);
    const dots = shape.map(([x, y], i) => html `<div class="dot ${show === 'att' ? 'att' : ''} ${inRot.has(idOf(i)) ? 'inrot' : ''} ${level === 'deep' && dutyCount(idOf(i)) ? 'cust' : ''} ${level === 'deep' && !rotMode && idOf(i) === pickId ? 'pick' : ''}" data-i="${i}" style="left:${(x / 105) * 100}%;top:${(y / 68) * 100}%;background:${team.color}">${team.players[i].num}</div>`);
    const rotList = level === 'deep' && ((tt.rotations || []).length || rotMode) ? html `<div class="tags">${(tt.rotations || []).map((cyc, q) => tag(html `↻ ${cyc.map((id) => { const i = idxOf(id); return i >= 0 ? team.players[i].num : '?'; }).join(' → ')} <button class="x rotDel" data-k="${q}" aria-label="${t('btn.delete')}">×</button>`))}${rotMode ? html `<span class="muted small">${curRot.length ? `${curRot.map((id) => team.players[idxOf(id)].num).join(' → ')}` : t('tactics.rotation.hint.short')}</span>` : ''}</div>` : html ``;
    const pitchCard = html `<section class="card grow"><div class="pitchmini ${rotMode ? 'rotmode' : ''}" id="mini">${raw(rotSvg)}${dots}</div>
    <div class="pbar">${seg('shp', [['def', t('tactics.shape.def')], ['att', t('tactics.shape.att')]], show, 'data-s')}<span class="sp"></span>${level === 'deep' ? (rotMode ? html `${curRot.length >= 2 ? html `<button class="btn sm soft" id="rotClose">${t('tactics.rotation.close')}</button>` : ''}<button class="btn sm ghost" id="rotCancel">${t('tactics.rotation.cancel')}</button>` : html `<button class="btn sm ghost" id="rotStart">${t('tactics.rotation.start')}</button>`) : ''}</div>
    ${rotList}
    ${level === 'deep' && !rotMode ? html `<div class="pbar"><select id="shLoad" aria-label="${t('tactics.load')}">${FORMATION_LIST.map((f) => html `<option ${f === (show === 'def' ? tt.formation : tt.formationAtt || tt.formation) ? raw('selected') : ''}>${f}</option>`)}</select><button class="btn sm" id="shLoadBtn">${t('tactics.load.short')}</button><span class="sp"></span><button class="btn sm ghost" id="shReset">${t('tactics.reset')}</button></div>` : ''}</section>`;
    let right;
    let foot = html `<button class="btn prim" id="tSave">${t('btn.save')}</button>`;
    const fsel = (label, id, list, cur, lab = (x) => x) => html `<label class="f">${label}<select id="${id}">${list.map((f) => html `<option value="${f}" ${f === cur ? raw('selected') : ''}>${lab(f)}</option>`)}</select></label>`;
    if (level !== 'deep') {
        const base = html `<div class="grid2">${fsel(t('tactics.formation'), 'tForm', FORMATION_LIST, tt.formation)}${fsel(t('tactics.formationAtt'), 'tFormAtt', FORMATION_LIST, tt.formationAtt || tt.formation)}</div>${fsel(t('tactics.doctrine.short'), 'tDoc', DOCTRINE_LIST, tt.doctrine, (d) => DOCTRINES[d].label)}`;
        const so = (kk, cur) => { const o = iopts('instr.' + kk); return segc(o.label, kk, o.opts.map((l, i) => [i, l]), cur); };
        right = level === 'easy' ? card('', html `<div class="ctl">${base}${so('compact', tt.tactic.compact ?? 1)}</div>`, 'grow')
            : card('', html `<div class="ctl">${base}<div class="grid2 igrid">${INSTR.map((kk) => so(kk, tt.tactic[kk] ?? 1))}${so('trap', tt.tactic.trap ? 1 : 0)}</div></div>`, 'grow');
    }
    else {
        foot = undefined; // derin seviyede her secim aninda kaydedilir
        const dtab = c.dtab === 'rules' ? 'rules' : 'duty';
        const nCust = players.filter((p) => dutyCount(p.id)).length;
        const nRules = (tt.rules || []).length;
        const tabs = html `<div class="seg dtabs" id="dtabs"><button type="button" data-t="duty" aria-pressed="${dtab === 'duty'}">${t('tactics.duties.short')}${nCust ? html ` <small>${t('tactics.custom.n', { n: nCust })}</small>` : ''}</button><button type="button" data-t="rules" aria-pressed="${dtab === 'rules'}">${t('tactics.rules.short')} <small>${nRules} / ${RULES_MAX}</small></button></div>`;
        let panel;
        if (dtab === 'rules')
            panel = html `<section class="card dpanel grow"><div class="rules">${RULE_TEMPLATES.map((r) => html `<label class="tag chk"><input type="checkbox" class="rl" value="${r.id}" ${(tt.rules || []).includes(r.id) ? raw('checked') : ''}> ${r.label}</label>`)}</div></section>`;
        else {
            const p = players[idxOf(pickId)] || players[10];
            const d = ((tt.duties || {})[p.id] || {});
            const opt = (key) => { const o = iopts('duty.' + key); return html `<div class="dopt"><span>${o.label}</span><div class="seg" data-duty="${key}">${o.opts.map((l, i) => html `<button type="button" data-v="${i}" aria-pressed="${d[key] === i}" class="${d[key] === i ? 'custom' : ''}">${l}</button>`)}</div></div>`; };
            panel = html `<section class="card dpanel grow"><div class="dhead"><i class="disc" style="background:${team.color}">${p.num}</i><div><b>${p.name}</b><span class="muted small">${posName(p.pos)} · ${t('squad.gg')} ${p.gg}</span></div>${dutyCount(p.id) ? html `<button class="btn sm ghost" id="duReset">${t('tactics.duty.reset')}</button>` : ''}</div>
        ${p.pos === 'GK' ? html `<p class="empty">${t('tactics.duty.gk')}</p>` : html `${DUTY_KEYS.filter((key) => key !== 'overlap' || p.pos === 'FB').map(opt)}`}</section>`;
        }
        right = html `${tabs}${panel}`;
    }
    const lv = (id, key) => ({ id, label: t(key), on: level === id });
    return { title: t('tactics.title'), tabs: mm ? undefined : careerTabs('team'), onTab: onCareerTab, subs: [lv('easy', 'tactics.level.easy'), lv('mid', 'tactics.level.mid'), lv('deep', 'tactics.level.deep')], onSub: (id) => { if (mm)
            mmSave({ lv: id }); go('tactics', { from: c.from, shape: c.shape, level: id }, false); }, foot,
        html: lay('tac', pane('p-pitch', pitchCard), pane('', right)),
        after: (root) => {
            $('shp').onclick = (e) => { const b = e.target.closest('button'); if (b)
                go('tactics', { ...c, shape: b.dataset.s }, false); };
            const rs = $('shReset');
            if (rs)
                rs.onclick = () => { if (show === 'def')
                    delete tt.shapeDef;
                else
                    delete tt.shapeAtt; save(); go('tactics', { ...c }, false); };
            const lb = $('shLoadBtn');
            if (lb)
                lb.onclick = () => { const f = $('shLoad').value; if (show === 'def') {
                    if (f !== tt.formation && Array.isArray(tt.lineup))
                        tt.lineup = reslot(roster, tt.lineup, FORM_POS[f]);
                    tt.formation = f;
                    delete tt.shapeDef;
                }
                else {
                    tt.formationAtt = f;
                    delete tt.shapeAtt;
                } save(); toast(f, 'ok'); go('tactics', { ...c }, false); };
            if (level !== 'deep')
                bindSeg(root, () => { });
            if (level === 'deep') {
                const dt = $('dtabs');
                if (dt)
                    dt.onclick = (e) => { const b = e.target.closest('button'); if (b)
                        go('tactics', { ...c, dtab: b.dataset.t }, false); };
                // gorevler: secime dokun = ozel gorev; ayni secime tekrar dokun = rol varsayilanina don. Aninda kaydedilir.
                for (const g of root.querySelectorAll('[data-duty]'))
                    g.onclick = (e) => {
                        const b = e.target.closest('button[data-v]');
                        if (!b)
                            return;
                        const key = g.dataset.duty;
                        const v = +b.dataset.v;
                        const all = (tt.duties = tt.duties || {});
                        const cur = (all[pickId] = all[pickId] || {});
                        if (cur[key] === v)
                            delete cur[key];
                        else
                            cur[key] = v;
                        if (!Object.keys(cur).length)
                            delete all[pickId];
                        save();
                        go('tactics', { ...c, pick: pickId }, false);
                    };
                const dr = $('duReset');
                if (dr)
                    dr.onclick = () => { if (tt.duties)
                        delete tt.duties[pickId]; save(); go('tactics', { ...c, pick: pickId }, false); };
                for (const cb of root.querySelectorAll('.rl'))
                    cb.onchange = () => {
                        const rl = [...root.querySelectorAll('.rl:checked')].map((x) => x.value);
                        if (rl.length > RULES_MAX) {
                            cb.checked = false;
                            toast(t('tactics.rules.max', { n: RULES_MAX }), 'err');
                            return;
                        }
                        tt.rules = rl;
                        save();
                        go('tactics', { ...c }, false);
                    };
                const r1 = $('rotStart');
                if (r1)
                    r1.onclick = () => go('tactics', { ...c, rot: { cur: [] } }, false);
                const rc = $('rotCancel');
                if (rc)
                    rc.onclick = () => { const c2 = { ...c }; delete c2.rot; go('tactics', c2, false); };
                const closeRot = () => { tt.rotations = [...(tt.rotations || []), curRot]; save(); const c2 = { ...c }; delete c2.rot; toast(t('tactics.saved'), 'ok'); go('tactics', c2, false); };
                const rk = $('rotClose');
                if (rk)
                    rk.onclick = closeRot;
                for (const b of document.querySelectorAll('.rotDel'))
                    b.onclick = () => { tt.rotations = (tt.rotations || []).filter((_, q) => q !== +b.dataset.k); save(); go('tactics', { ...c }, false); };
                const mini = $('mini');
                if (rotMode) {
                    mini.addEventListener('click', (ev) => {
                        const d = ev.target.closest('.dot');
                        if (!d)
                            return;
                        const i = +d.dataset.i;
                        const id = idOf(i);
                        if (team.players[i].pos === 'GK') {
                            toast(t('tactics.rotation.gk'), 'err');
                            return;
                        }
                        if ((tt.rotations || []).flat().includes(id)) {
                            toast(t('tactics.rotation.dup'), 'err');
                            return;
                        }
                        if (curRot.length >= 2 && id === curRot[0]) {
                            closeRot();
                            return;
                        }
                        if (curRot.includes(id))
                            return;
                        if (curRot.length >= 6) {
                            toast(t('tactics.rotation.max'), 'err');
                            return;
                        }
                        go('tactics', { ...c, rot: { cur: [...curRot, id] } }, false);
                    });
                }
                else {
                    // surukle = yer degistir (aninda kaydedilir); dokun = oyuncuyu sec (gorevleri sagda acilir)
                    let drag = null;
                    let moved = false;
                    let sx = 0, sy = 0;
                    const toXY = (ev) => { const r = mini.getBoundingClientRect(); return [Math.max(2, Math.min(103, ((ev.clientX - r.left) / r.width) * 105)), Math.max(2, Math.min(66, ((ev.clientY - r.top) / r.height) * 68))]; };
                    mini.addEventListener('pointerdown', (ev) => { const d = ev.target.closest('.dot'); if (!d)
                        return; drag = d; moved = false; sx = ev.clientX; sy = ev.clientY; try {
                        d.setPointerCapture(ev.pointerId);
                    }
                    catch (e) { } ev.preventDefault(); });
                    mini.addEventListener('pointermove', (ev) => { if (!drag)
                        return; if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6)
                        return; moved = true; const [x, y] = toXY(ev); drag.style.left = (x / 105) * 100 + '%'; drag.style.top = (y / 68) * 100 + '%'; });
                    const drop = (ev) => {
                        if (!drag)
                            return;
                        const i = +drag.dataset.i;
                        const d = drag;
                        drag = null;
                        if (!moved) {
                            go('tactics', { ...c, pick: idOf(i), dtab: 'duty' }, false);
                            return;
                        }
                        const [x0, y0] = toXY(ev);
                        const x = i === 0 ? Math.min(x0, 14) : x0;
                        const key = show === 'def' ? 'shapeDef' : 'shapeAtt';
                        const cur = (tt[key] || (show === 'def' ? sh.def : sh.att)).map((q) => [q[0], q[1]]);
                        cur[i] = [Math.round(x * 10) / 10, Math.round(y0 * 10) / 10];
                        tt[key] = cur;
                        save();
                        d.style.left = (cur[i][0] / 105) * 100 + '%';
                    };
                    mini.addEventListener('pointerup', drop);
                    mini.addEventListener('pointercancel', () => { drag = null; });
                }
            }
            const sv = $('tSave');
            if (sv)
                sv.onclick = () => {
                    const nf = $('tForm').value, nfa = $('tFormAtt').value, nd = $('tDoc').value;
                    const docChanged = nd !== tt.doctrine;
                    if (nf !== tt.formation) {
                        delete tt.shapeDef;
                        if (Array.isArray(tt.lineup))
                            tt.lineup = reslot(roster, tt.lineup, FORM_POS[nf]);
                    }
                    if (nfa !== (tt.formationAtt || tt.formation) || docChanged)
                        delete tt.shapeAtt;
                    tt.formation = nf;
                    tt.formationAtt = nfa;
                    tt.doctrine = nd;
                    if (level === 'easy')
                        tt.tactic = { ...DOCTRINES[nd].tactic, compact: +(segVal(root, 'compact') || 1) };
                    else {
                        if (docChanged)
                            tt.tactic = { ...DOCTRINES[nd].tactic };
                        for (const kk of [...INSTR, 'trap']) {
                            const v = segVal(root, kk);
                            if (v !== '')
                                tt.tactic[kk] = +v;
                        }
                    }
                    save();
                    toast(t('tactics.saved'), 'ok');
                    go('tactics', { ...c }, false);
                };
        } };
});
