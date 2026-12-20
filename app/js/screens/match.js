// Mac Modu (guc seviyesiyle takim secimi), mac odasi (tum modlarda ortak) ve mac raporu.
import { DOCTRINES, DOCTRINE_LIST, FORMATION_LIST, FORM_POS, NAMES_B, WEATHER_LIST } from '../engine.js';
import { $, html, raw } from '../core/html.js';
import { t, money } from '../core/i18n.js';
import { go, home, register, render } from '../core/router.js';
import { store, save } from '../core/store.js';
import { bindSeg, card, pane, segc, stars, stepper, tag, toast } from '../core/ui.js';
import { crestSvg } from '../core/crest.js';
import { DIFFS, MM_ORDER, botTeamIn, mmRoster, mmStrength, mmTeamIn, mmUserTeamIn, tplById } from '../model/templates.js';
import { botLeagueTeamIn } from '../model/bots.js';
import { applyMyResult, form, weekWeather } from '../model/career.js';
import { MATCH_MIN, matchLineup, syncMetrics, unavailable } from '../model/manage.js';
import { applyCupResult } from '../model/cup.js';
import { avgGG, ensureLineup, reslot, userTeamIn } from '../model/club.js';
import { track } from '../model/missions.js';
import { badgeOf, careerTabs, onCareerTab } from './career.js';
import { loadReplay, startMatchFlow, verifyLast, watchLastReplay } from './play.js';
import { mmLast, mmSave, mmSetup } from './teamsrc.js';
// ---- Mac Modu: sen ve rakip yan yana; oklarla takim degisir; sagda zorluk ve sure; "Devam" sag altta ----
const MINUTES = [4, 6, 10, 15];
const TIES = ['draw', 'golden', 'pens']; // beraberlikte: beraberlik / uzatmada altin gol / dogrudan penaltilar
register('mm', (c) => {
    const last = mmLast();
    const ok = (id) => (MM_ORDER.includes(id) ? id : null);
    let mine = ok(c.mine) || ok(last.mine) || 'kartal';
    let opp = ok(c.opp) || ok(last.opp) || 'liman';
    if (opp === mine)
        opp = MM_ORDER.find((x) => x !== mine);
    const diff = c.diff ?? last.diff ?? 2;
    const minutes = c.minutes ?? last.minutes ?? store.db.settings.minutes;
    const tie = TIES.includes(c.tie ?? last.tie) ? (c.tie ?? last.tie) : 'draw';
    const weather = WEATHER_LIST.includes(c.weather ?? last.weather) ? (c.weather ?? last.weather) : 'clear'; // hava yalniz Mac Modu'nda secilir
    const side = (who, id) => {
        const tp = tplById(id);
        const s = mmStrength(id);
        const ln = (n, v) => html `<div class="ln"><span>${n}</span><i style="--v:${Math.max(6, Math.min(100, (v - 45) * 3.2))}%"></i><b>${v}</b></div>`;
        return html `<section class="card tside" data-side="${who}">${who === 'opp' ? html `<span class="vsb" aria-hidden="true">VS</span>` : ''}<span class="who">${t(who === 'mine' ? 'mm.you' : 'mm.opponent')}</span>
      <div class="tpick"><button class="arr" type="button" data-d="-1" aria-label="${t('btn.prev')}"></button>${crestSvg(tp, 76)}<button class="arr r" type="button" data-d="1" aria-label="${t('btn.next')}"></button></div>
      <b class="tname">${tp.name}</b><div class="lvl">${stars(s.stars)}<b>${s.gg}</b></div>
      <div class="lines">${ln(t('line.att'), s.lines[0])}${ln(t('line.mid'), s.lines[1])}${ln(t('line.def'), s.lines[2])}</div>
      <div class="pager">${MM_ORDER.map((x) => html `<i class="${x === id ? 'on' : ''}"></i>`)}</div></section>`;
    };
    return { title: t('mm.title'), html: html `<div class="lay vs">${pane('', side('mine', mine))}${pane('', side('opp', opp))}${pane('', html `<section class="card vopt grow">${stepper('diff', t('mm.diff'), t('diff.' + diff))}${stepper('minutes', t('mm.minutes'), t('career.new.min', { n: minutes }))}${stepper('tie', t('mm.tie'), t('mm.tie.' + tie))}${stepper('weather', t('mm.weather'), t('wx.' + weather))}</section>`)}</div>`,
        foot: html `<button class="btn prim" id="mmGo">${t('btn.continue')}</button>`,
        after: (root) => {
            const re = (o) => { mmSave(o); go('mm', { mine, opp, diff, minutes, tie, weather, ...o }, false); };
            for (const s of root.querySelectorAll('.tside')) {
                const who = s.dataset.side;
                const move = (d) => { const cur = who === 'mine' ? mine : opp, other = who === 'mine' ? opp : mine; let i = MM_ORDER.indexOf(cur); do {
                    i = (i + d + MM_ORDER.length) % MM_ORDER.length;
                } while (MM_ORDER[i] === other); re({ [who]: MM_ORDER[i] }); };
                for (const b of s.querySelectorAll('.arr'))
                    b.onclick = () => move(+b.dataset.d);
                // yana kaydirma da takim degistirir
                let x0 = 0, on = false;
                s.addEventListener('pointerdown', (e) => { if (e.target.closest('.arr'))
                    return; x0 = e.clientX; on = true; });
                s.addEventListener('pointerup', (e) => { if (!on)
                    return; on = false; const dx = e.clientX - x0; if (Math.abs(dx) > 40)
                    move(dx < 0 ? 1 : -1); });
            }
            for (const st of root.querySelectorAll('.stp'))
                for (const b of st.querySelectorAll('.arr'))
                    b.onclick = () => {
                        const d = +b.dataset.d;
                        if (st.dataset.k === 'diff')
                            re({ diff: Math.max(DIFFS[0], Math.min(DIFFS[DIFFS.length - 1], diff + d)) });
                        else if (st.dataset.k === 'tie')
                            re({ tie: TIES[(TIES.indexOf(tie) + d + TIES.length) % TIES.length] });
                        else if (st.dataset.k === 'weather')
                            re({ weather: WEATHER_LIST[(WEATHER_LIST.indexOf(weather) + d + WEATHER_LIST.length) % WEATHER_LIST.length] });
                        else {
                            const i = Math.max(0, Math.min(MINUTES.length - 1, Math.max(0, MINUTES.indexOf(minutes)) + d));
                            re({ minutes: MINUTES[i] });
                        }
                    };
            $('mmGo').onclick = () => { mmSave({ mine, opp, diff, minutes, tie, weather }); go('room', { kind: 'mm', mine, tpl: opp, diff, minutes, tie, weather }); };
        } };
});
// Mac Modu'nda kullanicinin taktigi takima bagli degildir: kurulum kayitta durur (mmSetup). Mac odasinda dizilis ve oyun anlayisi
// hizlica secilir; "Kadro" ve "Detayli taktik" kariyerdeki ekranlari ayni kurulum uzerinde acar (ilk 11, talimatlar, gorevler, kurallar, rotasyon).
function roomTeams(c) {
    if (c.kind === 'mm')
        return { me: mmUserTeamIn(c.mine, mmSetup()), opp: mmTeamIn(c.tpl, { diff: c.diff, names: NAMES_B }) };
    const k = store.db.career;
    const club = store.db.account.club;
    if (ensureLineup(k.roster, k.team))
        save(); // kayitli dizilis her zaman gecerli olsun (yorgunluk, sakatlik ve ceza buna gore islenir)
    const tt = { ...k.team, lineup: matchLineup(k, !!c.cup) };
    const out = (p) => unavailable(p, !!c.cup);
    syncMetrics(k, tt.lineup); // uyum maca cikan ilk 11'e gore
    if (c.cup && k.cup)
        return { me: userTeamIn(club, k.roster, tt, k.metrics, 7, out), opp: botTeamIn(k.cup.opps[k.cup.round], k.diff, NAMES_B) };
    return { me: userTeamIn(club, k.roster, tt, k.metrics, 7, out), opp: botLeagueTeamIn(k, c.oppIdx) };
}
const dr = (lab, val) => html `<div class="drow"><span>${lab}</span><b>${val}</b></div>`;
register('room', (c) => {
    const { me, opp } = roomTeams(c);
    const s = store.db.settings;
    if (c.kind === 'career')
        track(store.db, { t: 'analysis' });
    const home_ = c.home !== false;
    const k = store.db.career;
    const tac = me.tactic;
    const mm = c.kind === 'mm';
    const meB = mm ? tplById(c.mine) : store.db.account.club;
    const oppB = mm ? tplById(c.tpl) : c.cup && k && k.cup ? k.cup.opps[k.cup.round] : k ? badgeOf(k.league, c.oppIdx) : opp;
    const label = mm ? t('mm.title') : c.cup && k && k.cup ? `${t('cup.title.short')} · ${t('cup.r.' + k.cup.round)}` : t('career.week', { n: c.week }); // ust serit dar: kupanin tam adi sagdaki kartta ve raporda yazar
    const a = home_ ? [meB, me.name] : [oppB, opp.name], b = home_ ? [oppB, opp.name] : [meB, me.name];
    const xi = html `<div class="tags">${me.players.map((p) => tag(html `${p.num} ${p.name} <b>${p.gg}</b>`))}</div>`;
    const instr = ['press', 'line', 'tempo'].map((kk) => t('instr.' + kk).split('|')[tac[kk] + 1]).join(' · ');
    const mtt = mm ? mmSetup() : null; // ozel ayar ozeti: tahtada yapilan ayarlar mac odasinda bir satirda gorunur
    const custom = mtt ? [Object.keys(mtt.duties || {}).length ? t('room.custom.duties', { n: Object.keys(mtt.duties).length }) : '', t('room.custom.rules', { n: (mtt.rules || []).length }), (mtt.rotations || []).length ? t('room.custom.rot', { n: mtt.rotations.length }) : '', mtt.shapeDef || mtt.shapeAtt ? t('room.custom.shape') : ''].filter(Boolean).join(' · ') : '';
    const mid = mm ? card(t('room.tactic'), html `<div class="grid2"><label class="f">${t('tactics.formation.short')}<select id="mmF">${FORMATION_LIST.map((f) => html `<option ${f === me.formation ? raw('selected') : ''}>${f}</option>`)}</select></label>
        <label class="f">${t('tactics.doctrine.short')}<select id="mmD">${DOCTRINE_LIST.map((d) => html `<option value="${d}" ${d === tac.doctrine ? raw('selected') : ''}>${DOCTRINES[d].label}</option>`)}</select></label></div>
        <p class="muted small" style="margin:8px 0 0">${instr}${custom ? ' · ' + custom : ''}</p><p class="muted small" style="margin:10px 0 4px">${t('squad.xi')}</p>${xi}`, 'grow')
        : card(t('squad.xi'), html `${xi}<p class="muted small">${me.formation} · ${DOCTRINES[tac.doctrine].label} · ${instr}</p>
        <div class="row"><button class="btn sm" data-go="squad" data-ctx='${JSON.stringify({ from: c })}'>${t('team.squad')}</button><button class="btn sm" data-go="tactics" data-ctx='${JSON.stringify({ from: c })}'>${t('team.tactics')}</button></div>`, 'grow');
    return { title: html `${t('room.title')}<span class="fx"><em>${label}</em>${crestSvg(a[0], 18)}${a[1]} – ${b[1]}${crestSvg(b[0], 18)}</span>`, tabs: c.kind === 'career' ? careerTabs('match') : undefined, onTab: onCareerTab,
        html: html `<div class="lay room">${pane('', card(t('room.opp'), html `<div class="idc">${crestSvg(oppB, 40)}<div><div class="nm" style="font-size:1.25em">${opp.name}</div>${mm ? stars(mmStrength(c.tpl).stars) : ''}</div></div>
        <div style="margin-top:8px">${dr(t('squad.gg'), String(avgGG(opp)))}${dr(t('tactics.formation.short'), opp.formation)}${dr(t('tactics.doctrine.short'), DOCTRINES[opp.tactic.doctrine].label)}${dr(t('mm.diff'), t('diff.' + c.diff))}${dr(t('mm.weather'), t('wx.' + (mm ? c.weather || 'clear' : k ? weekWeather(k, !!c.cup) : 'clear')))}${c.kind === 'career' && k && !c.cup ? dr(t('career.form'), form(k.league, c.oppIdx).map((x) => (x === 'W' ? t('th.w') : x === 'D' ? t('th.d') : t('th.l'))).join(' ') || '–') : ''}</div>`, 'grow', c.cup ? t('cup.knockout') : ''))}
      ${pane('fix', mid, c.kind === 'career' ? html `<div class="pfoot"><button class="btn" id="rSim">${t('room.instant')}</button></div>`
            : html `<div class="pfoot"><button class="btn" id="rSquad" data-go="squad" data-ctx='${JSON.stringify({ from: c })}'>${t('team.squad')}</button><button class="btn" id="rTactics" data-go="tactics" data-ctx='${JSON.stringify({ from: c })}'>${t('room.tactics.full')}</button></div>`)}
      ${pane('', card(t('mm.mode'), html `${segc('', 'mode', [['sim', t('mode.sim')], ['team', t('mode.team')]], s.mode)}<div style="height:10px"></div>${segc(t('room.camera'), 'cam', [['full', t('cam.full')], ['length', t('cam.tall')], ['near', t('cam.near')]], s.cam)}`, 'grow', t('room.mode.team') + ' ' + t('room.mode.sim')))}</div>`,
        foot: html `<button class="btn prim" id="rStart">${t('room.ready')}</button>`, after: (root) => {
            bindSeg(root, (kk, v) => { if (kk === 'mode')
                store.db.settings.mode = v;
            else if (kk === 'cam')
                store.db.settings.cam = v; save(); });
            const mf = $('mmF'), md = $('mmD');
            // hizli secim (Kolay seviyeyle ayni kural): dizilis degisince ilk 11 yeni mevkilere dagitilir ve ozel sekiller sifirlanir;
            // oyun anlayisi degisince talimatlar o anlayisin hazir ayarina doner. Gorevler, durum kurallari ve rotasyon kalir.
            if (mf && mtt)
                mf.onchange = () => { const nf = mf.value; if (nf !== mtt.formation) {
                    if (Array.isArray(mtt.lineup))
                        mtt.lineup = reslot(mmRoster(c.mine), mtt.lineup, FORM_POS[nf]);
                    mtt.formation = nf;
                    delete mtt.formationAtt;
                    delete mtt.shapeDef;
                    delete mtt.shapeAtt;
                    save();
                } render(); };
            if (md && mtt)
                md.onchange = () => { const nd = md.value; if (nd !== mtt.doctrine) {
                    mtt.doctrine = nd;
                    mtt.tactic = { ...DOCTRINES[nd].tactic };
                    delete mtt.shapeAtt;
                    save();
                } render(); };
            $('rStart').onclick = () => startMatchFlow(c, me, opp, home_, false);
            const sb = $('rSim');
            if (sb)
                sb.onclick = () => startMatchFlow(c, me, opp, home_, true);
            // IFAB Kural 3: sahaya 7 oyuncu cikaramayan takim maca cikamaz -> hukmen 0-3
            if (c.kind === 'career' && store.db.career && store.db.career.roster.filter((p) => !unavailable(p, !!c.cup)).length < MATCH_MIN) {
                const k2 = store.db.career;
                const rs = $('rStart');
                rs.textContent = t('room.forfeit.btn');
                if (sb)
                    sb.hidden = true;
                toast(t('room.forfeit'), 'err');
                rs.onclick = () => { if (c.cup)
                    applyCupResult(k2, home_ ? [0, 3] : [3, 0], home_, null);
                else
                    applyMyResult(k2, c.oppIdx, home_, home_ ? [0, 3] : [3, 0]); save(); go('career', { tab: 'match' }); };
            }
        } };
});
register('report', (c) => {
    const r = c.rep;
    const rep = loadReplay();
    const evText = (e) => e.type === 'goal' ? t('ev.goal') : e.type === 'yellow' ? t('ev.yellow') : e.type === 'red' ? t('ev.red') : e.type === 'penalty' ? t('ev.penalty') : e.type === 'miss' ? t('ev.post') : e.type === 'rule' ? e.text : e.type;
    const tacText = (x) => x === 'duties' ? t('tactics.duties') : x === 'instr' ? t('tactics.mid.desc') : x.startsWith('shape:') ? `${t('tactics.formation')}: ${x.slice(6)}` : x.startsWith('rule:') ? `${t('tactics.rules')}: ${x.slice(5)}` : x.startsWith('slider:') ? `${t('match.ment.0')} ↔ ${x.slice(7)}` : x;
    const club = store.db.account?.club;
    const bd = (i) => (r.kind === 'career' && i === r.side && club ? { ...r.teams[i], ...club, name: r.teams[i].name } : { ...r.teams[i], color2: r.teams[i].color2 || '#ffffff' });
    const lines = [];
    if (r.cup)
        lines.push(html `<span>${t('cup.' + r.cup.kind)} ${t('cup.r.' + r.cup.round)}: ${r.cup.title ? t('cup.title') : r.cup.win ? t('cup.through') : t('cup.out')}</span>`);
    if (r.rank)
        lines.push(html `<span>${t('report.table', { n: r.rank })}</span>`);
    if (r.fm)
        lines.push(html `<span>+${money(r.fm)}</span>`);
    if (r.pp)
        lines.push(html `<span>${t('report.reward', { pp: r.pp })}</span>`);
    if (r.weather && r.weather !== 'clear')
        lines.push(html `<span>${t('mm.weather')}: ${t('wx.' + r.weather)}</span>`);
    const absent = (r.injuries && r.injuries.length) || (r.bans && r.bans.length);
    return { title: t('report.title'), back: false, html: html `<div class="lay report">
      ${pane('', card(t('report.stats'), html `${r.stats.map(([l, a, b]) => html `<div class="stat"><div class="l">${a}</div><div class="c">${t(l)}</div><div class="r">${b}</div></div>`)}<p class="muted small">${t('report.potm')}: ${r.potm[0]} / ${r.potm[1]}</p>`), card(html `${t('report.players')} <small>${r.teams[r.side].short}</small>`, html `${r.players.map((p) => html `<div class="prow"><span><b>${p.num}</b> ${p.name} <span class="muted">${p.pos}</span>${p.goals ? ' ⚽'.repeat(p.goals) : ''}${p.yellow ? ' 🟨' : ''}${p.red ? ' 🟥' : ''}${p.injured ? ' ✚' : ''}${p.subbed ? ' ↩' : ''}</span><span class="muted">xG ${p.xg.toFixed(2)}</span></div>`)}`, 'grow'))}
      ${pane('', card(t('report.events'), r.events.length ? html `${r.events.map((e) => html `<div class="ev"><div class="t">${e.t}'</div><div>${e.type === 'half' ? tag(t('match.half')) : html `${tag(r.teams[e.side].short, e.type === 'goal' ? 'y' : e.type === 'red' ? 'r' : e.type === 'yellow' ? 'o' : '')} ${evText(e)}${e.who ? ' · ' + e.who : ''}`}</div></div>`)}` : html `<p class="empty">–</p>`), absent ? card(t('report.absent'), html `${(r.injuries || []).map((x) => html `<p>✚ ${x.name}: ${t('inj.matches', { n: x.n })}</p>`)}${(r.bans || []).map((x) => html `<p>🟥 ${x.name}: ${t('ban.matches', { n: x.n })}</p>`)}`) : '', card(t('report.tacticlog'), html `${r.tactics.length ? r.tactics.map((e) => html `<div class="ev"><div class="t">${e.t}'</div><div>${tacText(e.text)}</div></div>`) : html `<p class="empty">${t('report.noTactic.short')}</p>`}<p class="muted small">${r.ruleCounts.length ? r.ruleCounts.map(([kk, v]) => `${kk} ×${v}`).join(', ') + ' · ' : ''}${t('report.rot', { a: r.rotations.count, b: r.rotations.oppCount })}</p>`, 'grow'))}
      ${pane('', html `<section class="card hero scorec col grow"><span class="tm">${crestSvg(bd(0), 22)}<span>${r.teams[0].name}</span></span><div class="sc">${r.goals[0]} : ${r.goals[1]}${r.shootout ? html ` <small>(${r.shootout[0]}–${r.shootout[1]} ${t('cup.pens')})</small>` : ''}</div><span class="tm">${crestSvg(bd(1), 22)}<span>${r.teams[1].name}</span></span>
        <div class="res"><b class="${r.result}">${r.result === 'win' ? t('report.win') : r.result === 'loss' ? t('report.loss') : t('report.draw')}</b>${lines}</div>
        <div class="end" style="padding-top:8px;display:flex;flex-direction:column;gap:6px"><span class="muted small" id="rVerify">${rep && !r.instant ? '…' : ''}</span>${rep && !r.instant ? html `<button class="btn sm ghost wide" id="rReplay">${t('report.replay')}</button>` : ''}${r.kind === 'mm' ? html `<button class="btn sm ghost wide" id="rHome">${t('nav.home')}</button>` : ''}</div></section>`)}</div>`,
        foot: r.kind === 'mm' ? html `<button class="btn prim" data-go="mm" data-ctx='${JSON.stringify({ mine: c.c.mine, opp: c.c.tpl, diff: c.c.diff, minutes: c.c.minutes, tie: c.c.tie, weather: c.c.weather })}'>${t('report.again')}</button>` : html `<button class="btn prim" data-go="career" data-push="0" data-ctx='{"tab":"match"}'>${t('report.backleague')}</button>`,
        after: () => {
            const h = $('rHome');
            if (h)
                h.onclick = () => home();
            const rp = $('rReplay');
            if (rp)
                rp.onclick = () => watchLastReplay();
            const rv = $('rVerify');
            if (rv && rep && !r.instant)
                setTimeout(() => { try {
                    const v = verifyLast();
                    if (!v) {
                        rv.textContent = '';
                        return;
                    }
                    rv.textContent = v.ok ? t('report.verify.ok', { n: v.n, ms: v.ms }) : t('report.verify.fail');
                }
                catch (e) {
                    rv.textContent = String(e && e.message ? e.message : e);
                } }, 50);
        } };
});
