// Öneri çizimleri (19 Aralık 2026): aylık ödeme, ekipler, tesis ağaçları.
// Gerçek istemci açılır (oyunun kendi stili ve çerçevesi), gövde öneri ekranının çizimiyle değiştirilir. Oyunda henüz yok.
// Kullanım: node oneri.cjs [ad,ad...]  -> shots2/oneri-<ad>.png
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = (process.argv[2] || '').split(',').filter(Boolean);

// ---- simgeler (24x24, çizgi) ----
const I = {
  cup: 'M6 8h10v5a5 5 0 0 1-10 0z M16 9.500h2a2 2 0 0 1 0 4h-2 M9 4v1.800 M13 4v1.800',
  park: 'M5.500 4h13v16h-13z M10 16.500V8h3.200a2.600 2.600 0 0 1 0 5.200H10',
  bag: 'M6 8.500h12l-1 11.500H7z M9 8.500V7a3 3 0 0 1 6 0v1.500',
  star: 'M12 4.200l2.300 4.700 5.200.800-3.800 3.700.900 5.200L12 16.100l-4.600 2.500.900-5.200-3.800-3.700 5.200-.800z',
  museum: 'M4 9.500l8-5 8 5 M6.500 10v7 M10.200 10v7 M13.800 10v7 M17.500 10v7 M4 19.500h16',
  flag: 'M6.500 20V4.500 M6.500 5h10.500l-2.200 3.500 2.200 3.500H6.500',
  speaker: 'M4.500 10v4h3l4.500 3.500V6.500L7.500 10z M15.500 9.500a3.500 3.500 0 0 1 0 5 M18 7a7 7 0 0 1 0 10',
  tifo: 'M4 8.500l4-3 4 3 4-3 4 3v9l-4-3-4 3-4-3-4 3z',
  roof: 'M3 11l9-6 9 6 M5.500 11v8.500 M18.500 11v8.500 M5.500 15.500h13',
  screen: 'M4 5.500h16v10.500H4z M9 20h6 M12 16v4',
  drop: 'M12 4c3 4 5.200 6.500 5.200 9.200a5.200 5.200 0 0 1-10.400 0C6.800 10.500 9 8 12 4z',
  grass: 'M5.500 19c0-5 1-8 2-10 0 4 1 6 2 10 M10.500 19c0-6 .800-10 1.800-13 1 3 1.800 7 1.800 13 M15.500 19c.800-4 1.600-6 2-9.500.800 2 1.200 5 1.200 9.500 M4 19.500h16',
  heat: 'M7.500 19c-2-3 2-4 0-7s2-4 0-6.500 M12 19c-2-3 2-4 0-7s2-4 0-6.500 M16.500 19c-2-3 2-4 0-7s2-4 0-6.500',
  pitch: 'M4 6h16v12H4z M12 6v12 M9.500 12a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0',
  board: 'M5 4.500h14v10.500H5z M9 19.500l3-4.500 3 4.500 M8.500 8l2.500 2-2.500 2 M14 12h2',
  chart: 'M5 19.500V4.500 M5 19.500h14.500 M9 15.500v-4 M13 15.500V8 M17 15.500v-6',
  bell: 'M4 10v4 M7 7.500v9 M17 7.500v9 M20 10v4 M7 12h10',
  wave: 'M4 14.500c2-2 4-2 6 0s4 2 6 0 3-1.500 4-.800 M4 18.500c2-2 4-2 6 0s4 2 6 0 3-1.500 4-.800 M12 10a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400',
  flask: 'M10 4h4 M11 4v5l-5 8.800a1.500 1.500 0 0 0 1.300 2.200h9.400a1.500 1.500 0 0 0 1.300-2.200L13 9V4 M8.300 15.500h7.400',
  cross: 'M10 4.500h4v5.500h5.500v4H14v5.500h-4V14H4.500v-4H10z',
  heart: 'M12 19s-7-4.300-7-9.300A4 4 0 0 1 12 7.200a4 4 0 0 1 7 2.500c0 5-7 9.300-7 9.300z',
  pool: 'M4 17c2-1.800 4-1.800 6 0s4 1.800 6 0 3-1.300 4-.600 M8 13V6.500a2 2 0 0 1 4 0 M14 13V6.500a2 2 0 0 1 4 0 M8 10h6',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13z M15.500 15.500L20 20',
  map: 'M4 6.500l5-2 6 2 5-2v13l-5 2-6-2-5 2z M9 4.500v13 M15 6.500v13',
  globe: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M4 12h16 M12 4c2.500 2.500 2.500 13.500 0 16 M12 4c-2.500 2.500-2.500 13.500 0 16',
  lock: 'M7 11V8.500a5 5 0 0 1 10 0V11 M6 11h12v8.500H6z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
};
const ic = (k, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[k]}"/></svg>`;

const CSS = `
.px{height:100%;display:flex;gap:8px;min-height:0}
.px *{box-sizing:border-box}
.px .card{margin:0}
.px-h{display:flex;align-items:center;gap:10px;margin:0 0 6px;min-height:30px}
.px-h h3{margin:0;font-size:1.28em;white-space:nowrap}
.px-h .sub{color:var(--muted);font-size:.9em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.px-h .sp{flex:1 1 auto}
.px-h .btn{min-height:30px;padding:3px 12px;white-space:nowrap}
/* ---- ekipler ---- */
.px-staff{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
.px-row{display:grid;grid-template-columns:176px 86px minmax(0,1fr) 126px 138px;align-items:center;gap:10px;padding:0 0;border-top:1px solid var(--hair);flex:1 1 0;min-height:0}
.px-row .nm{font-weight:600;line-height:1.15;display:flex;align-items:center;gap:6px}
.px-row .fx{color:var(--muted);font-size:.9em;line-height:1.2}
.px-row .fx b{color:var(--chalk);font-weight:600}
.px-row .cost{font:600 1.02em var(--font-body);text-align:right;white-space:nowrap}
.px-row .cost small{display:block;color:var(--muted);font-weight:500;font-size:.8em}
.px-row .acts{display:flex;gap:6px;justify-content:flex-end}
.px-row .btn{min-height:32px;padding:3px 12px;white-space:nowrap}
.px-row .btn.kov{background:transparent;color:#d98a83;border-color:transparent;padding:3px 8px}
.px-row .btn[disabled]{opacity:.45}
.px-lv{display:flex;flex-direction:column;gap:4px}
.px-lv .t{font-size:.82em;color:var(--muted);white-space:nowrap}
.px-lv .t b{color:var(--chalk)}
.px-pips{display:flex;gap:3px}
.px-pips i{width:14px;height:6px;border-radius:3px;background:#22302a}
.px-pips i.on{background:var(--flood)}
.px-pips i.off{background:transparent;box-shadow:inset 0 0 0 1.500px var(--warn)}
.px-ban{display:flex;align-items:center;gap:10px;background:rgba(234,93,82,.12);border:1px solid rgba(234,93,82,.45);color:#f3b6b0;border-radius:11px;padding:7px 11px;margin:0 0 7px;font-size:.93em;line-height:1.25}
.px-ban b{color:#ffd9d5}
/* ---- ağaç ---- */
.px-tree{flex:1 1 auto;display:flex;flex-direction:column;min-width:0}
.px-grid{display:grid;gap:5px 6px;flex:1 1 auto;align-content:stretch;position:relative}
.px-ax{font:600 .78em var(--font-body);color:var(--dim);text-align:center;align-self:end;padding-bottom:2px;white-space:nowrap}
.px-ax.on{color:var(--chalk)} .px-ax.cur{color:var(--flood)}
.px-ax span{display:inline-block;min-width:22px;padding:1px 7px;border-radius:9px;background:#18221d}
.px-ax.cur span{background:rgba(242,217,78,.16)}
.px-br{font:700 .98em/1.05 var(--font-display);letter-spacing:.01em;color:var(--chalk);align-self:center}
.px-br small{display:block;font:500 .7em var(--font-body);color:var(--muted);margin-top:3px;white-space:nowrap}
.px-cell{position:relative;display:flex;align-items:center}
.px-cell::before{content:"";position:absolute;left:-6px;right:0;top:50%;height:2px;background:#1c2822}
.px-cell.first::before{left:50%}
.px-cell.none::before{background:#1c2822}
.px-cell.lit::before{background:rgba(98,197,141,.55)}
.px-cell.end::before{right:50%}
.px-cell.gone::before{display:none}
.px-n{position:relative;z-index:1;width:100%;height:100%;max-height:66px;min-height:52px;border-radius:11px;padding:6px 7px 5px;display:flex;flex-direction:column;justify-content:space-between;gap:2px;background:#0f1613;border:1px dashed #2a3a32;color:var(--dim)}
.px-n .top{display:flex;align-items:center;justify-content:space-between}
.px-n .lab{font:600 .8em/1.12 var(--font-body)}
.px-n.done{background:#12211a;border:1px solid rgba(98,197,141,.5);color:var(--good)} .px-n.done .lab{color:#cfe9da}
.px-n.can{background:#1b1c10;border:1.500px solid var(--flood);color:var(--flood)} .px-n.can .lab{color:var(--chalk)}
.px-n.sel{box-shadow:0 0 0 3px rgba(242,217,78,.22)}
.px-n .req{font:500 .68em var(--font-body);color:var(--dim);white-space:nowrap}
.px-now{position:absolute;top:0;bottom:0;width:0;border-left:2px dotted rgba(242,217,78,.5);pointer-events:none}
.px-det{flex:0 0 204px;display:flex;flex-direction:column;gap:6px;min-width:0}
.px-det h3{margin:0;font-size:1.3em;line-height:1.05}
.px-det .tag2{align-self:flex-start;font:600 .76em var(--font-body);color:var(--flood);background:rgba(242,217,78,.12);border-radius:8px;padding:2px 8px}
.px-det p{margin:0;color:#b9c7be;font-size:.92em;line-height:1.3}
.px-det .kvx{display:flex;flex-direction:column;gap:0;margin-top:2px}
.px-det .kvx div{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid var(--hair);font-size:.92em}
.px-det .kvx span{color:var(--muted)} .px-det .kvx b{font-weight:600;white-space:nowrap}
.px-det .ok{color:var(--good)} .px-det .no{color:#d98a83}
.px-det .btn{margin-top:auto;min-height:40px}
/* ---- ana tesisler ---- */
.px-fac{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;flex:1 1 auto;min-height:0}
.px-fc{display:flex;flex-direction:column;gap:5px;padding:11px 13px}
.px-fc h3{display:flex;align-items:baseline;gap:8px;margin:0;font-size:1.38em}
.px-fc h3 .lv{margin-left:auto;font:700 1.25em/1 var(--font-display)} .px-fc h3 .lv small{font:500 .55em var(--font-body);color:var(--muted);margin-left:2px}
.px-fc .px-ln{color:var(--muted);font-size:.93em;margin:0;line-height:1.3}
.px-fc .brs{display:flex;flex-direction:column;gap:0;margin-top:4px}
.px-fc .brs div{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--hair);font-size:.95em}
.px-fc .brs span{color:#c5d2c9}
.px-fc .btn{margin-top:auto;min-height:36px}
.px-col{display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-width:0;min-height:0}
.px-job{display:flex;align-items:center;gap:10px;padding:7px 12px;font-size:.95em}
.px-job b{font-weight:600} .px-job .cd{color:var(--flood);font-variant-numeric:tabular-nums;font-weight:600}
.px-job .sp{flex:1 1 auto} .px-job .btn{min-height:30px;padding:3px 12px}
/* ---- ekoller ---- */
.px-sch{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.px-sc{border-radius:12px;padding:8px 9px 8px;background:#0f1613;border:1px solid #223029;display:flex;flex-direction:column;gap:3px;min-height:118px}
.px-sc h4{margin:0;font-size:1.12em;line-height:1.05;display:flex;align-items:center;justify-content:space-between;gap:4px}
.px-sc .mot{color:var(--muted);font-size:.8em;line-height:1.15}
.px-sc ul{margin:3px 0 0;padding:0;list-style:none;font-size:.82em;line-height:1.3;color:#b9c7be}
.px-sc .tiers{display:flex;gap:4px;margin-top:auto;align-items:center}
.px-sc .tiers i{font:700 .72em var(--font-body);font-style:normal;min-width:22px;text-align:center;padding:1px 0;border-radius:6px;background:#18221d;color:var(--dim)}
.px-sc .tiers i.on{background:var(--flood);color:var(--on-flood)}
.px-sc .tiers em{font:500 .74em var(--font-body);font-style:normal;color:var(--muted);margin-left:auto}
.px-sc.sel{background:#1b1c10;border:1.500px solid var(--flood)} .px-sc.sel .mot{color:#cfc79a}
.px-sc .chip{font:600 .66em var(--font-body);color:var(--on-flood);background:var(--flood);border-radius:6px;padding:1px 6px}
.px-lab{font:600 .8em var(--font-body);color:var(--muted);margin:7px 0 4px;display:flex;align-items:center;gap:8px}
.px-lab::after{content:"";flex:1 1 auto;height:1px;background:var(--hair)}
`;

const pips = (n, eff) => `<span class="px-pips">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= (eff ?? n) ? 'on' : i <= n ? 'off' : ''}"></i>`).join('')}</span>`;
const info = '<button class="info" type="button" aria-label="Bilgi"></button>';

// ---- 1) Ekipler ----
function staffRows(debt) {
  const R = (nm, lv, fx, cost, acts, eff) => `<div class="px-row"><span class="nm">${nm}${info}</span><span class="px-lv">${pips(lv, eff)}<span class="t">${lv ? (eff !== undefined && eff < lv ? `<b>Seviye ${lv}</b> · etki ${eff}` : `<b>Seviye ${lv}</b>`) : 'Kurulmadı'}</span></span><span class="fx">${fx}</span><span class="cost">${cost}</span><span class="acts">${acts}</span></div>`;
  const up = (dis, t = 'Yükselt') => `<button class="btn soft" ${dis ? 'disabled' : ''}>${t}</button><button class="btn kov">Kov</button>`;
  const set = `<button class="btn prim" ${debt ? 'disabled' : ''}>Ekibi kur</button>`;
  if (!debt) return [
    R('Taktik antrenman ekibi', 2, 'Taktik antrenman kazancı <b>+%20</b>', '320.000&nbsp;€<small>ayda</small>', up(false)),
    R('Fiziksel antrenman ekibi', 0, 'Fiziksel antrenman kazancı +%10', '320.000&nbsp;€<small>kurulum · ayda 160.000&nbsp;€</small>', set),
    R('Psikolojik destek ekibi', 1, 'Moral toparlanması <b>%18</b> (taban %15)', '160.000&nbsp;€<small>ayda</small>', up(true, 'Gelecek ay')),
    R('Fizyoterapist ekibi', 0, 'Dinlenirken toparlanma +%10', '320.000&nbsp;€<small>kurulum · ayda 160.000&nbsp;€</small>', set),
    R('Menajer', 1, 'Pazarlıkta <b>%3</b> avantaj', '160.000&nbsp;€<small>ayda</small>', up(false)),
  ].join('');
  return [
    R('Taktik antrenman ekibi', 3, 'Kazanç +%30 yerine <b>+%20</b>', '560.000&nbsp;€<small>ayda</small>', up(true), 2),
    R('Fiziksel antrenman ekibi', 0, 'Fiziksel antrenman kazancı +%10', '320.000&nbsp;€<small>kurulum · ayda 160.000&nbsp;€</small>', set),
    R('Psikolojik destek ekibi', 1, '<b>Etkisi durdu.</b> Gelecek hafta ayrılır', '160.000&nbsp;€<small>ayda</small>', up(true), 0),
    R('Fizyoterapist ekibi', 0, 'Dinlenirken toparlanma +%10', '320.000&nbsp;€<small>kurulum · ayda 160.000&nbsp;€</small>', set),
    R('Menajer', 2, 'Pazarlıkta %6 yerine <b>%3</b>', '320.000&nbsp;€<small>ayda</small>', up(true), 1),
  ].join('');
}
const staffScreen = (debt) => `<div class="px"><section class="card px-staff">${debt ? `<div class="px-ban"><span>${ic('lock', 18)}</span><span><b>Ay sonu ödemesi yapılamadı.</b> Borç 1.240.000&nbsp;€ · 1 hafta ödenmedi. Ekiplerin etkisi 1 seviye düştü, takım morali −3. Borç kapanınca etki geri gelir.</span></div>` : ''}
  <div class="px-h"><h3>Ekipler</h3><span class="sub">${debt ? 'ayda 1.040.000&nbsp;€ · borç kapanana kadar yeni harcama yok' : 'ayda 640.000&nbsp;€ · ay sonu ödemesi bu maçtan sonra'}</span>${info}</div>${staffRows(debt)}</section></div>`;

// ---- 2) ağaç ----
function tree({ cols, cur, rows, sel }) {
  // cols: [seviye...]; rows: [{name, sub, nodes: {seviye: {k, lab, st}}}]
  const colW = `repeat(${cols.length}, minmax(0, 1fr))`;
  let h = `<div class="px-grid" style="grid-template-columns: 70px ${colW}; grid-template-rows: 22px repeat(${rows.length}, minmax(0, 1fr))">`;
  h += `<span class="px-ax" style="text-align:left;color:var(--muted)">Seviye</span>` + cols.map((c) => `<span class="px-ax ${c < cur ? 'on' : c === cur ? 'cur' : ''}"><span>${c}</span></span>`).join('');
  for (const r of rows) {
    h += `<span class="px-br">${r.name}<small>${r.sub}</small></span>`;
    const lv = Object.keys(r.nodes).map(Number); const first = Math.min(...lv), last = Math.max(...lv);
    for (const c of cols) {
      const n = r.nodes[c];
      const prev = cols.filter((x) => x < c && r.nodes[x]).pop(); const lit = n && n.st === 'done' && (prev === undefined || r.nodes[prev].st === 'done');
      const cls = c < first || c > last ? 'gone' : `${c === first ? 'first' : ''} ${c === last ? 'end' : ''} ${lit || (!n && r.nodes[cols.filter((x) => x > c && r.nodes[x])[0]]?.st === 'done') ? 'lit' : ''}`;
      if (!n) { h += `<span class="px-cell ${cls}"></span>`; continue; }
      const mark = n.st === 'done' ? ic('check', 14) : n.st === 'can' ? '' : ic('lock', 13);
      h += `<span class="px-cell ${cls}"><span class="px-n ${n.st} ${sel === n.lab ? 'sel' : ''}"><span class="top">${ic(n.k, 18)}${mark}</span><span class="lab">${n.lab}</span></span></span>`;
    }
  }
  return h + '</div>';
}
const det = ({ title, tag, text, kv, cta, dis }) => `<section class="card px-det"><span class="tag2">${tag}</span><h3>${title}</h3><p>${text}</p><div class="kvx">${kv.map(([a, b, c]) => `<div><span>${a}</span><b class="${c || ''}">${b}</b></div>`).join('')}</div><button class="btn prim" ${dis ? 'disabled' : ''}>${cta}</button></section>`;

const stadium = () => `<div class="px"><section class="card px-tree"><div class="px-h"><h3>Stadyum</h3><span class="sub">Seviye 3/10 · 15.000 seyirci</span><span class="sp"></span><button class="btn soft">Seviye 4 yap · 9.280.000&nbsp;€</button></div>${tree({ cols: [2, 3, 4, 5, 6, 8], cur: 3, sel: 'Ses sistemi', rows: [
  { name: 'Ticari', sub: 'gelir', nodes: { 2: { k: 'cup', lab: 'Büfeler', st: 'done' }, 3: { k: 'park', lab: 'Otopark', st: 'done' }, 4: { k: 'bag', lab: 'Taraftar mağazası', st: 'lock' }, 6: { k: 'star', lab: 'Localar', st: 'lock' }, 8: { k: 'museum', lab: 'Müze ve stat turu', st: 'lock' } } },
  { name: 'Tribün', sub: 'iç saha etkisi', nodes: { 2: { k: 'flag', lab: 'Kale arkası', st: 'done' }, 3: { k: 'speaker', lab: 'Ses sistemi', st: 'can' }, 5: { k: 'tifo', lab: 'Koreografi', st: 'lock' }, 6: { k: 'roof', lab: 'Kapalı tribün', st: 'lock' }, 8: { k: 'screen', lab: 'Dev ekran', st: 'lock' } } },
  { name: 'Zemin', sub: 'saha', nodes: { 2: { k: 'drop', lab: 'Drenaj', st: 'done' }, 4: { k: 'grass', lab: 'Hibrit çim', st: 'lock' }, 5: { k: 'heat', lab: 'Zemin ısıtma', st: 'lock' } } },
] })}</section>${det({ tag: 'Tribün dalı', title: 'Ses sistemi', text: 'Kendi sahanda futbolcuların etkin gücü artar: dolu statta %3,4 yerine %3,8.', kv: [['Maliyet', '1.200.000&nbsp;€'], ['Süre', '1g 12s'], ['Kale arkası', 'yapıldı', 'ok'], ['Stadyum 3', 'tamam', 'ok']], cta: 'Yap' })}</div>`;

const training = () => `<div class="px"><section class="card px-tree"><div class="px-h"><h3>Antrenman tesisi</h3><span class="sub">Seviye 2/3 · kazanç +%10</span><span class="sp"></span><button class="btn soft">Seviye 3 yap · 8.000.000&nbsp;€</button></div>${tree({ cols: [1, 2, 3], cur: 2, sel: 'Rejenerasyon merkezi', rows: [
  { name: 'Saha', sub: 'takım çalışması', nodes: { 1: { k: 'pitch', lab: 'İkinci antrenman sahası', st: 'done' }, 2: { k: 'board', lab: 'Taktik odası', st: 'can' }, 3: { k: 'chart', lab: 'Veri merkezi', st: 'lock' } } },
  { name: 'Performans', sub: 'fizik', nodes: { 1: { k: 'bell', lab: 'Kondisyon salonu', st: 'done' }, 2: { k: 'wave', lab: 'Rejenerasyon merkezi', st: 'can' }, 3: { k: 'flask', lab: 'Performans laboratuvarı', st: 'lock' } } },
  { name: 'Sağlık', sub: 'sakatlık', nodes: { 1: { k: 'cross', lab: 'Fizyoterapi kliniği', st: 'can' }, 2: { k: 'heart', lab: 'Spor hekimliği', st: 'lock' }, 3: { k: 'pool', lab: 'Rehabilitasyon havuzu', st: 'lock' } } },
] })}</section>${det({ tag: 'Performans dalı', title: 'Rejenerasyon merkezi', text: 'Dinlenme seansı 20 yerine 30 yorgunluk siler. Fiziksel antrenman ekibinin 4. seviyesini açar.', kv: [['Maliyet', '3.000.000&nbsp;€'], ['Süre', '2g'], ['Kondisyon salonu', 'yapıldı', 'ok'], ['Tesis 2', 'tamam', 'ok']], cta: 'Yap' })}</div>`;

// ---- 3) altyapı ekolleri ----
const school = (nm, mot, lines, tier, sel) => `<div class="px-sc ${sel ? 'sel' : ''}"><h4>${nm}${sel ? '<span class="chip">Seçili</span>' : ''}</h4><span class="mot">${mot}</span><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul><span class="tiers">${['I', 'II', 'III'].map((x, i) => `<i class="${i < tier ? 'on' : ''}">${x}</i>`).join('')}</span></div>`;
const academy = () => `<div class="px"><section class="card px-tree"><div class="px-h"><h3>Altyapı</h3><span class="sub">Seviye 3/5 · dönem başına 1 genç · GG 40–52</span><span class="sp"></span><button class="btn soft">Seviye 4 yap · 12.800.000&nbsp;€</button></div>
  <div class="px-lab" style="margin-top:0">Ekol · yalnız biri seçilir</div>
  <div class="px-sch">
  ${school('Katalan', 'Teknik · az ama öz', ['GG +3 · 1 genç az', 'Oyun Kurucu, Çalımcı'], 2, true)}
  ${school('Alman', 'Disiplin · bol üretim', ['1 genç fazla · GG +1', 'Dayanıklı, Hava Hakimi'], 0, false)}
  ${school('Hollanda', 'Gelişim', ['Yılda +0,7 GG gelişim', 'Hızlı, Bitirici'], 0, false)}
  ${school('İtalyan', 'Savunma okulu', ['Savunmacıda GG +3', 'Duvar, Refleks'], 0, false)}
  </div>
  <div class="px-lab">Tarama ağı</div>
  ${tree({ cols: [1, 3, 5], cur: 3, sel: 'Ülke taraması', rows: [{ name: 'Tarama', sub: 'aday havuzu', nodes: { 1: { k: 'search', lab: 'Bölge taraması', st: 'done' }, 3: { k: 'map', lab: 'Ülke taraması', st: 'can' }, 5: { k: 'globe', lab: 'Yurt dışı bağlantısı', st: 'lock' } } }] })}
  </section>${det({ tag: 'Tarama ağı', title: 'Ülke taraması', text: 'Her dönem %25 ihtimalle altyapıdan bir genç fazla çıkar.', kv: [['Maliyet', '3.000.000&nbsp;€'], ['Süre', '2g'], ['Bölge taraması', 'yapıldı', 'ok'], ['Altyapı 3', 'tamam', 'ok']], cta: 'Yap' })}</div>`;

// ---- 4) ana tesisler ----
const fcard = (nm, lv, max, ln, brs, cta) => `<section class="card px-fc"><h3>${nm}<span class="lv">${lv}<small>/${max}</small></span></h3><div class="px-ln">${ln}</div><div class="brs">${brs.map(([a, n, m]) => `<div><span>${a}</span><span class="px-pips">${Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>`).join('')}</div><button class="btn soft">${cta}</button></section>`;
const facilities = () => `<div class="px"><div class="px-col"><div class="px-fac">
  ${fcard('Stadyum', 3, 10, '15.000 seyirci · iç saha etkisi %3,4', [['Ticari', 2, 5], ['Tribün', 1, 5], ['Zemin', 1, 3]], 'Ağacı aç')}
  ${fcard('Altyapı', 3, 5, 'Katalan ekolü · dönem başına 1 genç', [['Ekol', 2, 3], ['Tarama ağı', 1, 3]], 'Ağacı aç')}
  ${fcard('Antrenman tesisi', 2, 3, 'Antrenman kazancı +%10', [['Saha', 1, 3], ['Performans', 1, 3], ['Sağlık', 0, 3]], 'Ağacı aç')}
  </div><section class="card px-job"><span>İnşaat:</span><b>Ses sistemi</b><span class="cd">1g 04:12:08</span><span class="sp"></span><span class="muted small">Aynı anda tek inşaat</span><button class="btn soft">Hızlandır</button></section></div></div>`;

// ---- 5) finans: ay sonu ödemesi ----
const finance = () => `<div class="px"><section class="card" style="flex:1 1 0;display:flex;flex-direction:column;min-width:0"><div class="px-h"><h3>Ay sonu ödemesi</h3><span class="sub">bu maçtan sonra</span></div>
  <div class="fin"><div class="total" style="color:var(--chalk)">1.844.000&nbsp;€</div></div>
  <div class="px-det" style="flex:1 1 auto"><div class="kvx"><div><span>Futbolcu maaşları</span><b>1.204.000&nbsp;€</b></div><div><span>Ekipler</span><b>640.000&nbsp;€</b></div><div><span>Kişisel antrenörler</span><b>0&nbsp;€</b></div><div><span>Tesis bakımı</span><b>0&nbsp;€</b></div><div><span>Kasa</span><b class="ok">9.160.000&nbsp;€ · yeter</b></div></div></div>
  <p class="muted small" style="margin:6px 0 0">Bir ay 4 lig maçıdır. Sezonun son ödemesi yarım aydır.</p></section>
  <section class="card" style="flex:1 1 0;display:flex;flex-direction:column;min-width:0"><div class="px-h"><h3>Son hareketler</h3></div><div class="list compact">
  ${[['1.3 deplasman 1-0', '+625.000&nbsp;€', 'pos'], ['1.2 iç saha 1-3', '+400.000&nbsp;€', 'pos'], ['Taktik antrenman ekibi → Seviye 2', '−640.000&nbsp;€', 'neg'], ['1.1 deplasman 0-0', '+250.000&nbsp;€', 'pos'], ['Sponsor (sezonluk)', '+6.288.000&nbsp;€', 'pos']].map(([a, b, c]) => `<div class="li static"><div><div class="nm">${a}</div></div><div class="gg ${c}">${b}</div></div>`).join('')}
  </div></section></div>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const br = await chromium.launch(); const errs = [];
  const ctx = await br.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  if (await pg.$('#guest')) await pg.click('#guest');
  await pg.addStyleTag({ content: CSS });
  const show = async (id, sub, html, opt = {}) => {
    if (only.length && !only.includes(id)) return;
    await pg.evaluate(([sub]) => window.FM.go('career', { tab: 'club', sub }), [sub]); await sleep(250);
    await pg.evaluate(([html, opt]) => {
      document.querySelector('#aBody').innerHTML = html;
      const back = document.querySelector('#aBack'), title = document.querySelector('#aTitle'), subs = document.querySelector('#aSubs');
      if (opt.title) { back.hidden = false; title.hidden = false; title.textContent = opt.title; subs.hidden = true; }
      const chip = document.querySelector('#aChips .tag'); const wk = document.querySelector('#aChips .wk');
      if (opt.cash) { chip.innerHTML = opt.cash; if (opt.neg) { chip.style.background = 'rgba(234,93,82,.16)'; chip.style.color = '#ff9b92'; } }
      if (opt.week) wk.textContent = opt.week;
    }, [html, opt]);
    if (opt.modal) await pg.evaluate((m) => { const d = document.querySelector('#modal'); d.innerHTML = m; d.hidden = false; }, opt.modal);
    await pg.evaluate(() => document.fonts.ready); await sleep(250);
    const over = await pg.evaluate(() => { const out = []; const b = document.querySelector('#aBody').getBoundingClientRect(); for (const el of document.querySelectorAll('#aBody .px *')) { if (el.closest('svg')) continue; const r = el.getBoundingClientRect(); if (!r.width) continue; if (r.right > b.right + 0.5 || r.bottom > b.bottom + 0.5) out.push('DIŞARI ' + el.className + ' ' + Math.round(r.right - b.right) + ',' + Math.round(r.bottom - b.bottom)); if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible' && el.children.length === 0) out.push('KESİK ' + el.className + ' "' + el.textContent.slice(0, 30) + '"'); } return out.slice(0, 8); });
    await pg.screenshot({ path: `${OUT}/oneri-${id}.png` });
    console.log(id, over.length ? over.join(' | ') : 'tamam');
    if (opt.modal) await pg.evaluate(() => { const d = document.querySelector('#modal'); d.innerHTML = ''; d.hidden = true; });
    if (opt.title) await pg.evaluate(() => { document.querySelector('#aBack').hidden = true; document.querySelector('#aTitle').hidden = true; document.querySelector('#aSubs').hidden = false; });
  };
  const modal = `<div class="box pay" role="dialog" aria-modal="true"><h3>Taktik antrenman ekibi → Seviye 3</h3><div class="payrows"><div><span>Yükseltme ücreti</span><b>1.120.000&nbsp;€</b></div><div><span>Aylık maliyet</span><b>320.000&nbsp;€ → 560.000&nbsp;€</b></div><div><span>Taktik antrenman kazancı</span><b>+%20 → +%30</b></div><div><span>Kasada kalan</span><b>8.040.000&nbsp;€</b></div><div><span>Gereken yedek (2 aylık gider)</span><b>4.168.000&nbsp;€</b></div></div><p class="muted small">Ücret geri alınmaz. Seviye düşürülemez; ekip kovulursa yeniden 1. seviyeden kurulur.</p><div class="row end"><button class="btn ghost" id="mNo">Vazgeç</button><button class="btn prim" id="mOk">Onayla</button></div></div>`;
  await show('ekipler', 'staff', staffScreen(false));
  await show('yukselt', 'staff', staffScreen(false), { modal });
  await show('borc', 'staff', staffScreen(true), { cash: '−1.240.000&nbsp;€', neg: true, week: '1. sezon · 5. hafta' });
  await show('tesisler', 'fac', facilities());
  await show('stadyum', 'fac', stadium(), { title: 'Tesisler' });
  await show('altyapi', 'fac', academy(), { title: 'Tesisler' });
  await show('antrenman', 'fac', training(), { title: 'Tesisler' });
  await show('finans', 'fin', finance());
  console.log('hatalar:', errs.length ? errs.slice(0, 3).join(' | ') : 'yok');
  await br.close();
})();
