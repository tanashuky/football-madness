// Öneri çizimleri (20 Aralık 2026): zaman kavramı ve antrenman takvimi.
// Uygulama ekranları gerçek istemcinin çerçevesi ve stiliyle çizilir (gövde öneri ekranıyla değiştirilir); iki akış çizimi aynı stil dosyasını kullanan
// bağımsız sayfalardır. Oyunda henüz yok.
// Kullanım: node oneri2.cjs [ad,ad...]  -> shots2/oneri-<ad>.png   (adlar: zaman, sezon, takvim, dilim, rapor, online)
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = (process.argv[2] || '').split(',').filter(Boolean);

// ---- simgeler (24x24, çizgi) ----
const I = {
  coh: 'M5 12a3.600 3.600 0 1 0 7.200 0 3.600 3.600 0 1 0-7.200 0 M11.800 12a3.600 3.600 0 1 0 7.200 0 3.600 3.600 0 1 0-7.200 0',
  tac: 'M5 4.500h14v10.500H5z M9 19.500l3-4.500 3 4.500 M8.500 8l2.500 2-2.500 2 M14 12h2',
  phy: 'M4 10v4 M7 7.500v9 M17 7.500v9 M20 10v4 M7 12h10',
  ind: 'M12 11a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z M5.500 19.500c.600-3.600 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500',
  rest: 'M19 14.300A7.600 7.600 0 0 1 9.700 5a7.600 7.600 0 1 0 9.300 9.300z',
  plus: 'M12 7v10 M7 12h10',
  match: 'M3.500 6h17v12h-17z M12 6v12 M9.400 12a2.600 2.600 0 1 0 5.200 0 2.600 2.600 0 1 0-5.200 0',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  lock: 'M7 11V8.500a5 5 0 0 1 10 0V11 M6 11h12v8.500H6z',
  clock: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M12 7.500V12l3 2',
  hand: 'M8 11V6.500a1.500 1.500 0 0 1 3 0V10 M11 10V5.500a1.500 1.500 0 0 1 3 0V10 M14 10V7a1.500 1.500 0 0 1 3 0v6.500c0 3.600-2.200 6-5.500 6-2.600 0-4-1.200-5.300-3.400L4.500 13a1.400 1.400 0 0 1 2.400-1.400L8 13',
  build: 'M4 19.500h16 M6.500 19.500V9l5.500-4 5.500 4v10.500 M10 19.500v-5h4v5',
  pay: 'M4 7h16v10H4z M12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z M7 9.500v5 M17 9.500v5',
  arrow: 'M5 12h13 M13.500 7.500L18 12l-4.500 4.500',
};
const ic = (k, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[k]}"/></svg>`;

// ---- ortak stil (uygulama ekranları) ----
const CSS = `
.px{height:100%;display:flex;gap:8px;min-height:0}
.px.col{flex-direction:column}
.px *{box-sizing:border-box}
.px .card{margin:0}
.px-h{display:flex;align-items:center;gap:10px;margin:0 0 6px;min-height:30px}
.px-h h3{margin:0;font-size:1.28em;white-space:nowrap}
.px-h .sub{color:var(--muted);font-size:.9em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.px-h .sp{flex:1 1 auto}
.px-h .btn{min-height:30px;padding:3px 12px;white-space:nowrap}
.px-det{flex:0 0 206px;display:flex;flex-direction:column;gap:6px;min-width:0}
.px-det h3{margin:0;font-size:1.3em;line-height:1.05}
.px-det .tag2{align-self:flex-start;font:600 .76em var(--font-body);color:var(--flood);background:rgba(242,217,78,.12);border-radius:8px;padding:2px 8px}
.px-det p{margin:0;color:#b9c7be;font-size:.9em;line-height:1.3}
.px-det .kvx{display:flex;flex-direction:column;gap:0;margin-top:2px}
.px-det .kvx div{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:4px 0;border-top:1px solid var(--hair);font-size:.92em}
.px-det .kvx span{color:var(--muted)} .px-det .kvx b{font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
.px-det .kvx b small{font-weight:500;color:var(--dim);font-size:.9em;margin-right:5px}
.px-det .ok{color:var(--good)} .px-det .no{color:#e0a86a}
.px-det .btn{margin-top:auto;min-height:40px}
/* ---- haftalık program ---- */
.pt-cal{flex:1 1 auto;display:flex;flex-direction:column;min-width:0}
.pt-grid{flex:1 1 auto;display:grid;grid-template-columns:58px repeat(7,minmax(0,1fr));grid-template-rows:18px minmax(0,1fr) minmax(0,1fr) 26px;gap:5px 6px;min-height:0}
.pt-d{font:600 .86em var(--font-body);color:var(--muted);text-align:center;align-self:end;white-space:nowrap}
.pt-d b{color:var(--chalk);font-weight:600}
.pt-d.now{color:var(--flood)} .pt-d.now b{color:var(--flood)}
.pt-r{font:500 .78em/1.15 var(--font-body);color:var(--dim);align-self:center}
.pt-c{position:relative;border-radius:10px;padding:6px 8px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:2px;min-width:0;min-height:0;background:#0f1613;border:1px solid #223029;color:var(--muted)}
.pt-c .top{display:flex;align-items:center;justify-content:space-between;gap:4px}
.pt-c .nm{font:700 1.14em/1.05 var(--font-display);letter-spacing:.01em;color:var(--chalk);white-space:nowrap}
.pt-c .bot{display:flex;align-items:center;justify-content:space-between;gap:4px;font:500 .74em var(--font-body);white-space:nowrap}
.pt-c .res{font:600 .74em var(--font-body);font-variant-numeric:tabular-nums;white-space:nowrap}
.pt-lv{display:inline-flex;gap:2px;align-items:flex-end;height:11px}
.pt-lv i{width:4px;border-radius:1.500px;background:currentColor;opacity:.28} .pt-lv i:nth-child(1){height:5px} .pt-lv i:nth-child(2){height:8px} .pt-lv i:nth-child(3){height:11px} .pt-lv i.on{opacity:1}
.pt-c.coh{background:rgba(98,197,141,.09);border-color:rgba(98,197,141,.42);color:var(--good)}
.pt-c.tac{background:rgba(242,217,78,.09);border-color:rgba(242,217,78,.42);color:var(--flood)}
.pt-c.phy{background:rgba(226,167,66,.11);border-color:rgba(226,167,66,.5);color:var(--warn)}
.pt-c.ind{background:rgba(111,168,255,.1);border-color:rgba(111,168,255,.45);color:var(--info)}
.pt-c.rest{background:#141d1a;border-color:#2c3b35;color:#a9b9af}
.pt-c.free{background:transparent;border:1px dashed #2a3a32;color:#4c5d54;align-items:center;justify-content:center}
.pt-c.sel{box-shadow:0 0 0 3px rgba(242,217,78,.26)}
.pt-c.done{opacity:.56}
.pt-c.done .res{color:var(--chalk)}
.pt-c.next{box-shadow:0 0 0 2px rgba(242,217,78,.5)}
.pt-m{grid-column:8;grid-row:2 / span 2;border-radius:10px;padding:8px 8px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;min-width:0;background:radial-gradient(130% 90% at 100% 0,rgba(242,217,78,.2),rgba(242,217,78,0) 60%),linear-gradient(180deg,#18241d,#111815);box-shadow:inset 0 0 0 1px rgba(242,217,78,.3);color:var(--flood)}
.pt-m .t{font:700 1.22em/1.05 var(--font-display);color:var(--chalk);letter-spacing:.01em}
.pt-m .o{font:600 .84em/1.15 var(--font-body);color:var(--chalk)}
.pt-m .s{font:500 .76em var(--font-body);color:var(--muted)}
.pt-m.half{grid-column:auto;grid-row:auto;padding:6px 8px;justify-content:space-between}
.pt-f{display:flex;flex-direction:column;justify-content:center;gap:3px;padding:0 3px}
.pt-f b{font:600 .82em var(--font-body);color:#c5d2c9;text-align:center;font-variant-numeric:tabular-nums}
.pt-f i{display:block;height:4px;border-radius:2px;background:rgba(232,238,232,.08);overflow:hidden}
.pt-f i::after{content:"";display:block;height:100%;width:var(--w);background:#7f968a;border-radius:2px}
.pt-f.hi i::after{background:var(--warn)}
.pt-f.mt b{color:var(--flood)}
.pt-nowline{position:absolute;top:-4px;bottom:-4px;width:0;border-left:2px dotted rgba(242,217,78,.75);pointer-events:none}
.pt-strip{flex:0 0 auto;display:flex;align-items:stretch;gap:0;padding:7px 14px}
.pt-strip .hd{flex:0 0 auto;display:flex;flex-direction:column;justify-content:center;padding-right:16px;font:700 1.08em/1.1 var(--font-display);letter-spacing:.01em;white-space:nowrap}
.pt-strip .hd small{font:500 .74em var(--font-body);color:var(--muted);letter-spacing:0}
.pt-strip .st{flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:1px;padding:0 0 0 12px;border-left:1px solid var(--hair)}
.pt-strip .st span{font:500 .78em var(--font-body);color:var(--muted);white-space:nowrap}
.pt-strip .st b{font:600 1.16em/1.1 var(--font-display);font-variant-numeric:tabular-nums;white-space:nowrap}
.pt-strip .st b small{font:500 .74em var(--font-body);color:var(--dim);margin-left:5px}
.pt-strip .ok{color:var(--good)} .pt-strip .no{color:#e0a86a} .pt-strip .cd{color:var(--flood)}
.pt-strip .st.wide{flex:1.7 1 0}
.px-h .chk2{display:inline-flex;align-items:center;gap:6px;font:600 .9em var(--font-body);color:var(--chalk);background:rgba(232,238,232,.06);border-radius:999px;padding:4px 11px 4px 8px;white-space:nowrap}
.px-h .chk2 svg{color:var(--good)}
/* ---- hafta raporu ---- */
.pr-list{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
.pr-row{display:grid;grid-template-columns:34px 22px minmax(0,1fr) auto;align-items:center;gap:8px;border-top:1px solid var(--hair);flex:1 1 0;min-height:0;font-size:.95em}
.pr-row .d{color:var(--muted);font-weight:600}
.pr-row .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .pr-row .n small{color:var(--muted);font-size:.88em;margin-left:6px}
.pr-row .v{font:600 1.05em var(--font-display);font-variant-numeric:tabular-nums;white-space:nowrap}
.pr-row .coh{color:var(--good)} .pr-row .tac{color:var(--flood)} .pr-row .phy{color:var(--warn)} .pr-row .ind{color:var(--info)} .pr-row .rest{color:#a9b9af}
.pr-side{flex:0 0 226px;display:flex;flex-direction:column;gap:8px;min-width:0;margin-bottom:54px}
.pr-side .card{display:flex;flex-direction:column}
.pr-kv{display:flex;flex-direction:column}
.pr-kv div{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:4px 0;border-top:1px solid var(--hair);font-size:.93em}
.pr-kv div:first-child{border-top:0}
.pr-kv span{color:var(--muted);white-space:nowrap} .pr-kv b{font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
.pr-kv b small{font-weight:500;color:var(--dim);margin-left:6px;font-size:.9em}
.pr-kv .ok{color:var(--good)} .pr-kv .no{color:#e0a86a}
.pr-side .btn{min-height:42px}
`;

const lv = (n) => `<span class="pt-lv" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const LV = ['', 'Hafif', 'Orta', 'Ağır'];
const NAME = { coh: 'Uyum', tac: 'Taktik', phy: 'Fiziksel', ind: 'Bireysel', rest: 'Dinlenme' };
// hücre: [tür, yoğunluk, alt yazı, durum]
function cell(c) {
  if (!c) return `<span class="pt-c free" aria-label="Boş">${ic('plus', 16)}</span>`;
  const [k, n, note, st] = c;
  const done = st === 'done' ? ic('check', 13) : '';
  if (k === 'rest') return `<span class="pt-c rest ${st || ''}"><span class="top">${ic('rest', 16)}${done}</span><span class="nm">Dinlenme</span><span class="bot"><span>${note || ''}</span></span></span>`;
  return `<span class="pt-c ${k} ${st || ''}"><span class="top">${ic(k, 16)}${done}</span><span class="nm">${NAME[k]}</span><span class="bot"><span>${LV[n]}</span>${st === 'done' && note ? `<span class="res">${note}</span>` : lv(n)}</span></span>`;
}
const fat = (v, i) => `<span class="pt-f ${v >= 45 ? 'hi' : ''}"><b>${v}</b><i style="--w:${v}%"></i></span>`;

// ---- 1) Haftalık program (kariyer) ----
// Başlangıç: ilk 11 yorgunluğu 38, U 61,0 T 63,0 F 58,0, moral 70; Taktik ekibi 2. seviye. Rakamlar /tmp/fmq/time/week.py ile (oyunun kendi formülleri + öneri kuralları).
const WEEK = {
  am: [['rest', 0, '−20'], ['phy', 2], ['tac', 2], ['coh', 2], ['tac', 1], ['coh', 1]],
  pm: [null, null, ['ind', 1], null, null, null],
  fat: [38, 12, 16, 22, 21, 20, 16], // o sabahki yorgunluk; pazar: maça çıkarken
};
const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
function grid({ sel, days = DAYS, rows = ['Sabah', 'Öğleden sonra'], am = WEEK.am, pm = WEEK.pm, sun, fatRow = WEEK.fat, now }) {
  const mark = (c, i, r) => (sel && sel[0] === i && sel[1] === r && c ? [c[0], c[1], c[2], 'sel'] : c);
  let h = `<div class="pt-grid"><span></span>${days.map((d, i) => `<span class="pt-d ${now === i ? 'now' : ''}">${d}</span>`).join('')}`;
  h += `<span class="pt-r">${rows[0]}</span>${am.map((c, i) => cell(mark(c, i, 0))).join('')}${sun[0]}`;
  h += `<span class="pt-r">${rows[1]}</span>${pm.map((c, i) => cell(mark(c, i, 1))).join('')}${sun[1] || ''}`;
  h += `<span class="pt-r">Yorgunluk</span>${fatRow.map(fat).join('')}`;
  return h + '</div>';
}
const matchCell = (t, o, s, half) => `<span class="pt-m ${half ? 'half' : ''}"><span style="display:flex;align-items:center;justify-content:space-between;gap:4px">${ic('match', half ? 15 : 18)}<span class="s">${s}</span></span><span><span class="t">${t}</span>${o ? `<br><span class="o">${o}</span>` : ''}</span></span>`;
const strip = (hd, sub, stats) => `<section class="card pt-strip"><span class="hd">${hd}<small>${sub}</small></span>${stats.map(([a, b, c, d, w]) => `<span class="st ${w ? 'wide' : ''}"><span>${a}</span><b class="${c || ''}">${b}${d ? `<small>${d}</small>` : ''}</b></span>`).join('')}</section>`;
const FORE = [['Yorgunluk', '16', 'ok', '38\'di'], ['Takım uyumu', '61,3', '', '+0,3'], ['Taktik', '63,8', '', '+0,8'], ['Fiziksel', '57,8', 'no', '−0,2'], ['Moral', '71', '', '+1'], ['Sakatlık riski', 'düşük', 'ok']];
const head = (sub) => `<div class="px-h"><h3>Haftalık program</h3><span class="sub">${sub}</span><span class="sp"></span><span class="chk2">${ic('check', 15)}Her hafta tekrarla</span><button class="btn soft">Şablon: Dengeli</button></div>`;
const calendar = (sel) => `<div class="px col"><section class="card pt-cal">${head('Maça gidince sırayla uygulanır')}
  ${grid({ sel, sun: [matchCell('Lig 4. maç', 'Kale Spor', 'iç saha')] })}</section>
  ${strip('Maç günü tahmini', 'pazar, maça çıkarken', FORE)}</div>`;

// ---- 2) Dilim seçimi ----
const seg = (items, on, cls = '') => `<div class="seg opt ${cls}" role="group">${items.map((x) => `<button type="button" aria-pressed="${x === on}">${x}</button>`).join('')}</div>`;
const slotModal = `<div class="box pay" role="dialog" aria-modal="true" style="max-width:500px"><h3>Çarşamba sabah</h3>
  ${seg(['Uyum', 'Taktik', 'Fiziksel', 'Bireysel', 'Dinlenme', 'Boş'], 'Taktik')}<div style="height:7px"></div>${seg(['Hafif', 'Orta', 'Ağır'], 'Orta')}
  <div class="payrows" style="margin-top:8px"><div><span>Taktik kapasite</span><b>+1,4</b></div><div><span>Yorgunluk</span><b>+10</b></div><div><span>Fiziksel kapasite</span><b>−0,5</b></div></div>
  <p class="muted small">Taktik ekibi (seviye 2) kazanca %20 katıyor. Ağır antrenman cumartesi yapılamaz.</p>
  <div class="row end"><button class="btn ghost">Vazgeç</button><button class="btn prim">Uygula</button></div></div>`;

// ---- 3) Hafta raporu ----
const RROWS = [['Pzt', 'rest', 'Dinlenme', '', 'yorgunluk −20'], ['Sal', 'phy', 'Fiziksel', 'orta', 'F +1,3'], ['Çar', 'tac', 'Taktik', 'orta', 'T +1,4'], ['Çar', 'ind', 'Bireysel', 'Polat, Kılıç, Güneş', 'GG +0,2'], ['Per', 'coh', 'Uyum', 'orta', 'U +0,8'], ['Cum', 'tac', 'Taktik', 'hafif', 'T +0,7'], ['Cmt', 'coh', 'Uyum', 'hafif', 'U +0,4']];
const report = () => `<div class="px"><section class="card pt-cal"><div class="px-h"><h3>Hafta raporu</h3><span class="sub">Pazartesiden cumartesiye</span></div>
  <div class="pr-list">${RROWS.map(([d, k, n, s, v]) => `<div class="pr-row"><span class="d">${d}</span><span class="${k}">${ic(k, 17)}</span><span class="n">${n}${s ? `<small>${s}</small>` : ''}</span><span class="v">${v}</span></div>`).join('')}</div></section>
  <div class="pr-side"><section class="card"><div class="px-h" style="margin-bottom:2px"><h3>Maça çıkarken</h3></div><div class="pr-kv">
    <div><span>Yorgunluk</span><b class="ok">16<small>38'di</small></b></div><div><span>Takım uyumu</span><b>61,3<small>+0,3</small></b></div><div><span>Taktik</span><b>63,8<small>+0,8</small></b></div><div><span>Fiziksel</span><b class="no">57,8<small>−0,2</small></b></div><div><span>Sakatlık</span><b>yok</b></div></div></section>
  <section class="card" style="flex:1 1 auto;justify-content:center"><div class="pr-kv"><div><span>Ses sistemi</span><b>1 hafta kaldı</b></div><div><span>Ay sonu ödemesi</span><b>maçtan sonra</b></div></div></section></div></div>`;

// ---- 4) Haftalık program (online): aynı tablo, gerçek tarih ve saat ----
const ONDAYS = ['<b>21</b> Pzt', '<b>22</b> Sal', '<b>23</b> Çar', '<b>24</b> Per', '<b>25</b> Cum', '<b>26</b> Cmt', '<b>27</b> Paz'];
const online = () => `<div class="px col"><section class="card pt-cal">${head('Dilimler saatinde kendiliğinden işler')}
  ${grid({ days: ONDAYS, now: 2, rows: ['10:00', '16:00'], am: [['rest', 0, '−20', 'done'], ['phy', 2, 'F +1,3', 'done'], ['tac', 2, 'T +1,4', 'done'], ['coh', 2], ['tac', 1]], pm: [null, null, ['ind', 1, '', 'next'], null, null, ['rest', 0, '−20'], null],
    sun: [matchCell('Lig maçı', 'Kale Spor', '12:00', true) + matchCell('Lig maçı', 'Liman FK', '12:00', true), ''], fatRow: [38, 12, 16, 22, 21, 20, 3] })}</section>
  ${strip('Çarşamba 13:46', 'başlamış dilim değişmez', [['Sıradaki: Bireysel, hafif', '02:14:08', 'cd', 'sonra', 1], ['Maçta yorgunluk', '20', 'ok', 'pazar 3'], ['Takım uyumu', '60,8', 'no', '−0,2'], ['Taktik', '63,8', '', '+0,8'], ['Fiziksel', '57,8', 'no', '−0,2']])}</div>`;

// ---- akış çizimleri (bağımsız sayfa, uygulamanın stil dosyası) ----
const DCSS = `
html,body{margin:0;height:100%;background:var(--night);color:var(--chalk);font-family:var(--font-body);font-size:13px;overflow:hidden}
*{box-sizing:border-box}
.dg{width:844px;height:390px;padding:14px 18px 12px;display:flex;flex-direction:column;gap:9px}
.dg h1{margin:0;font:700 23px/1 var(--font-display);letter-spacing:.01em}
.dg h2{margin:0 0 6px;font:700 17px/1 var(--font-display);letter-spacing:.01em;display:flex;align-items:baseline;gap:8px}
.dg h2 small{font:500 12px var(--font-body);color:var(--muted)}
.dg .muted{color:var(--muted)} .dg .dim{color:var(--dim)}
.cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;flex:1 1 auto;min-height:0}
.pan{background:var(--stand);border-radius:14px;padding:11px 13px;display:flex;flex-direction:column;min-width:0}
.lane{display:grid;grid-template-columns:104px minmax(0,1fr);align-items:center;gap:8px;padding:5px 0;border-top:1px solid var(--hair)}
.lane:first-of-type{border-top:0}
.lane .k{font:600 12.500px/1.15 var(--font-body);display:flex;align-items:center;gap:6px}
.lane .k svg{flex:0 0 auto;color:var(--muted)}
.lane .k small{display:block;font:500 11px var(--font-body);color:var(--dim)}
.chips{display:flex;flex-wrap:wrap;gap:4px}
.chip{font:500 11.500px var(--font-body);padding:2px 8px;border-radius:999px;background:rgba(232,238,232,.07);color:#c5d2c9;white-space:nowrap}
.tbl{display:grid;grid-template-columns:minmax(0,1.5fr) .7fr 1.15fr .8fr;gap:0 8px;font-size:12px;margin-top:auto}
.tbl span{padding:4px 0;border-top:1px solid var(--hair);white-space:nowrap;font-variant-numeric:tabular-nums}
.tbl .h{color:var(--dim);font-size:11px;border-top:0;padding-top:0}
.tbl b{font-weight:600}
.nest{display:flex;align-items:center;gap:6px;font:600 13px var(--font-body);margin:2px 0 8px}
.nest span{padding:4px 10px;border-radius:9px;background:var(--raised)}
.nest span small{font-weight:500;color:var(--muted);margin-left:4px}
.nest svg{color:var(--dim)}
.eng{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.eng div{border-radius:11px;padding:8px 10px;background:#0f1613;border:1px solid #223029}
.eng div.on{background:#1b1c10;border-color:rgba(242,217,78,.55)}
.eng b{display:flex;align-items:center;gap:6px;font:700 15px/1 var(--font-display);letter-spacing:.01em;margin-bottom:4px}
.eng p{margin:0;font-size:12px;line-height:1.3;color:#b9c7be}
.lab{font:600 11.500px var(--font-body);color:var(--muted);margin:9px 0 5px}
.cnt{margin-top:auto;display:flex;flex-direction:column}
.cnt div{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-top:1px solid var(--hair);font-size:12.500px}
.cnt span{color:var(--muted)} .cnt b{font-weight:600;white-space:nowrap} .cnt i{font-style:normal;color:var(--flood);font-variant-numeric:tabular-nums}
.note{margin:8px 0 0;font-size:12px;line-height:1.35;color:#b9c7be}
/* sezon şeridi */
.strip{display:grid;grid-template-columns:repeat(20,minmax(0,1fr));gap:3px}
.mo{grid-column:span 4;font:600 11.500px var(--font-body);color:var(--muted);display:flex;justify-content:space-between;align-items:flex-end;padding:0 1px 2px}
.mo i{font-style:normal;color:var(--flood);font-weight:600;display:inline-flex;align-items:center;gap:3px}
.wkc{height:30px;border-radius:7px;display:flex;align-items:center;justify-content:center;font:700 14px var(--font-display);background:var(--raised);color:#c5d2c9;position:relative}
.wkc.prep,.wkc.brk{background:rgba(111,168,255,.12);color:var(--info);font:600 10.500px var(--font-body)}
.wkc.cur{box-shadow:0 0 0 2px var(--flood);color:var(--flood)}
.wkc.end::after{content:"";position:absolute;right:-3px;top:-3px;bottom:-3px;border-right:2px solid rgba(242,217,78,.55)}
.under{display:grid;grid-template-columns:repeat(20,minmax(0,1fr));gap:3px;font:500 11px var(--font-body);color:var(--dim);margin-top:3px}
.under span{white-space:nowrap}
.under .tw{color:var(--info)}
.week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
.dy{border-radius:10px;background:var(--stand);padding:6px 7px 7px;display:flex;flex-direction:column;gap:4px;min-width:0}
.dy b{font:600 12px var(--font-body);color:var(--muted)}
.dy .sl{height:17px;border-radius:5px;font:600 11px/17px var(--font-body);padding:0 6px;white-space:nowrap;overflow:hidden}
.sl.coh{background:rgba(98,197,141,.14);color:var(--good)} .sl.tac{background:rgba(242,217,78,.13);color:var(--flood)} .sl.phy{background:rgba(226,167,66,.15);color:var(--warn)} .sl.ind{background:rgba(111,168,255,.14);color:var(--info)} .sl.rest{background:#18221d;color:#a9b9af} .sl.free{border:1px dashed #2a3a32;background:transparent}
.dy.mt{background:radial-gradient(130% 90% at 100% 0,rgba(242,217,78,.2),rgba(242,217,78,0) 60%),linear-gradient(180deg,#18241d,#111815);box-shadow:inset 0 0 0 1px rgba(242,217,78,.3);justify-content:space-between}
.dy.mt b{color:var(--flood)} .dy.mt span{font:700 16px/1 var(--font-display)}
.week.on .dy{flex-direction:row;align-items:center;justify-content:space-between;padding:6px 8px}
.week.on .dy span{font:500 11.500px var(--font-body);color:#c5d2c9;white-space:nowrap}
.week.on .dy.mt span{font:700 13.500px/1 var(--font-display);color:var(--chalk)}
.pipe{display:flex;align-items:stretch;gap:0}
.pipe .go{flex:0 0 auto;display:flex;align-items:center;gap:6px;background:var(--flood);color:var(--on-flood);font:700 14px var(--font-display);border-radius:10px;padding:0 12px;letter-spacing:.01em}
.pipe .st{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;padding:6px 4px 6px 8px;font:500 11.500px/1.2 var(--font-body);color:#c5d2c9}
.pipe .st svg{flex:0 0 auto;color:var(--dim)}
.pipe .st b{display:block;font-weight:600;color:var(--chalk)}
.pipe .st.pay b{color:var(--flood)}
`;
const arrow = (s = 14) => ic('arrow', s);
const zaman = () => `<div class="dg"><h1>Oyunda zaman</h1><div class="cols">
  <section class="pan"><h2>Bugün <small>kariyerde üç ayrı saat</small></h2>
    <div class="lane"><span class="k">${ic('clock', 16)}<span>Gerçek saat</span></span><span class="chips"><span class="chip">Antrenman · günde 2 seans</span><span class="chip">İnşaat · 4–50 gün</span><span class="chip">Scout</span><span class="chip">Dinlenme</span></span></div>
    <div class="lane"><span class="k">${ic('match', 16)}<span>Lig maçı</span></span><span class="chips"><span class="chip">Maaş</span><span class="chip">Bakım</span><span class="chip">Sakatlık</span><span class="chip">Ceza</span><span class="chip">Taraftar</span></span></div>
    <div class="lane"><span class="k">${ic('hand', 16)}<span>Transfer haftası</span></span><span class="chips"><span class="chip">Teklifler</span><span class="chip">Bot hamleleri</span></span></div>
    <div class="lab">Aynı 80 maç, üç oynama temposu (simülasyon, 8 sezon)</div>
    <div class="tbl" style="margin-top:0"><span class="h">Tempo</span><span class="h">Stadyum</span><span class="h">Uyum / taktik / fizik</span><span class="h">Kasa</span>
      <span>Bir akşamda bir sezon</span><span><b>2</b></span><span>61 / 66 / 59</span><span>62,4 M €</span>
      <span>Günde bir maç</span><span><b>4</b></span><span>76 / 79 / 73</span><span>41,8 M €</span>
      <span>Haftada bir maç</span><span><b>5</b></span><span>100 / 100 / 98</span><span>26,6 M €</span></div>
    <p class="note">Kulüp, kadro ve maçlar aynı. Fark yalnız iki maç arasında kaç gün beklendiği.</p>
  </section>
  <section class="pan"><h2>Öneri <small>tek takvim, iki motor</small></h2>
    <div class="nest"><span>Gün</span>${arrow()}<span>Hafta<small>7 gün</small></span>${arrow()}<span>Ay<small>4 hafta</small></span>${arrow()}<span>Sezon</span></div>
    <div class="eng"><div class="on"><b>${ic('hand', 17)}Kariyer</b><p>Takvimi sen ilerletirsin. “Maça git” bir haftadır.</p></div><div><b>${ic('clock', 17)}Online</b><p>Takvimi gerçek saat ilerletir. Bir hafta yedi gündür.</p></div></div>
    <div class="lab">Takvime bağlananlar</div>
    <div class="chips"><span class="chip">Antrenman programı</span><span class="chip">Dinlenme</span><span class="chip">İnşaat</span><span class="chip">Scout</span><span class="chip">Sakatlık</span><span class="chip">Aylık ödeme</span><span class="chip">Ekip yükseltme</span></div>
    <div class="lab">İki modda da gerçek saatte kalanlar</div>
    <div class="chips"><span class="chip">Günlük görevler</span><span class="chip">Ödül tavanı</span></div>
    <div class="cnt"><div><span>Kariyerde süre</span><b>Ses sistemi · 2 hafta kaldı</b></div><div><span>Online'da süre</span><b>Ses sistemi · <i>2g 03:14:08</i></b></div></div>
  </section></div></div>`;

// 8 takımlı lig: 4 hazırlık + 14 lig + 2 devre arası = 20 hafta = 5 ay. Devre arası 7. lig maçından sonra.
function sezon() {
  const cells = []; let lig = 0;
  for (let w = 1; w <= 20; w++) {
    const prep = w <= 4, brk = w === 12 || w === 13; if (!prep && !brk) lig++;
    cells.push(`<span class="wkc ${prep ? 'prep' : brk ? 'brk' : ''} ${w === 8 ? 'cur' : ''} ${w % 4 === 0 && w < 20 ? 'end' : ''}">${prep ? 'H' : brk ? 'D' : lig}</span>`);
  }
  const sl = (k, t) => `<span class="sl ${k}">${t}</span>`;
  const days = [['Pzt', sl('rest', 'Dinlenme'), sl('free', '')], ['Sal', sl('phy', 'Fiziksel'), sl('free', '')], ['Çar', sl('tac', 'Taktik'), sl('ind', 'Bireysel')], ['Per', sl('coh', 'Uyum'), sl('free', '')], ['Cum', sl('tac', 'Taktik'), sl('free', '')], ['Cmt', sl('coh', 'Uyum'), sl('free', '')]];
  return `<div class="dg" style="gap:7px"><h1>Kariyer: bir sezon, bir hafta</h1>
    <div><div class="strip">${[1, 2, 3, 4, 5].map((m) => `<span class="mo"><span>${m}. ay</span><i>${ic('pay', 13)}ödeme</i></span>`).join('')}${cells.join('')}</div>
      <div class="under"><span class="tw" style="grid-column:1 / span 4">H: hazırlık kampı, transfer açık</span><span style="grid-column:5 / span 7">1–14: lig maçı olan hafta</span><span class="tw" style="grid-column:12 / span 5">D: devre arası, transfer açık</span><span style="grid-column:17 / span 4;text-align:right">8 takımlı lig: 20 hafta</span></div></div>
    <div><div class="lab" style="margin-top:2px">Bir hafta: günde iki antrenman dilimi, pazar maç</div><div class="week">${days.map(([d, a, b]) => `<div class="dy"><b>${d}</b>${a}${b}</div>`).join('')}<div class="dy mt"><b>Paz</b><span>Maç</span></div></div></div>
    <div><div class="lab" style="margin-top:2px">“Maça git” deyince sırayla</div><div class="pan" style="padding:6px 8px"><div class="pipe"><span class="go">Maça git</span>
      <span class="st">${arrow()}<span><b>Program uygulanır</b>kazanç, yorgunluk</span></span><span class="st">${arrow()}<span><b>7 gün işler</b>inşaat, scout, sakatlık</span></span><span class="st">${arrow()}<span><b>Hafta raporu</b>kadroyu düzelt</span></span><span class="st">${arrow()}<span><b>Maç</b>gelir, puan, botlar</span></span><span class="st pay">${arrow()}<span><b>Ay sonuysa ödeme</b>maaş, ekip, bakım</span></span></div></div></div>
    <div><div class="lab" style="margin-top:2px">Online'da aynı hafta gerçek saatle işler</div><div class="week on">${['Pzt', 'Sal', 'Çar', 'Per', 'Cum'].map((d) => `<div class="dy"><b>${d}</b><span>10:00 · 16:00</span></div>`).join('')}<div class="dy mt"><b>Cmt</b><span>Lig 12:00</span></div><div class="dy mt"><b>Paz</b><span>Lig 12:00</span></div></div></div></div>`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const br = await chromium.launch(); const errs = [];
  const ctx = await br.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const want = (id) => !only.length || only.includes(id);
  // --- akış çizimleri ---
  const dp = await ctx.newPage(); dp.on('pageerror', (e) => errs.push(e.message));
  for (const [id, fn] of [['zaman', zaman], ['sezon', sezon]]) {
    if (!want(id)) continue;
    await dp.goto(ROOT + 'manifest.webmanifest'); // aynı köken: yazı tipleri ve stil dosyası
    await dp.setContent(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${ROOT}"><link rel="stylesheet" href="style.css"><style>${DCSS}</style></head><body>${fn()}</body></html>`, { waitUntil: 'load' });
    await dp.evaluate(() => document.fonts.ready); await sleep(300);
    const over = await dp.evaluate(() => { const out = []; const b = document.querySelector('.dg').getBoundingClientRect(); for (const el of document.querySelectorAll('.dg *')) { if (el.closest('svg')) continue; const r = el.getBoundingClientRect(); if (!r.width) continue; if (r.right > b.right - 10 || r.bottom > b.bottom - 6) out.push('DIŞARI ' + (el.className || el.tagName) + ' ' + Math.round(r.right - b.right) + ',' + Math.round(r.bottom - b.bottom)); if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.push('TAŞMA ' + (el.className || el.tagName) + ' ' + (el.textContent || '').slice(0, 24)); } return out; });
    await dp.screenshot({ path: `${OUT}/oneri-${id}.png` });
    console.log(id, over.length ? over.slice(0, 8).join(' | ') : 'tamam');
  }
  await dp.close();
  // --- uygulama ekranları ---
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(ROOT); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  if (await pg.$('#guest')) await pg.click('#guest');
  await pg.addStyleTag({ content: CSS });
  const show = async (id, tab, html, opt = {}) => {
    if (!want(id)) return;
    await pg.evaluate(([tab]) => window.FM.go('career', { tab }), [tab]); await sleep(250);
    await pg.evaluate(([html, opt]) => {
      document.querySelector('#aBody').innerHTML = html;
      const back = document.querySelector('#aBack'), title = document.querySelector('#aTitle'), subs = document.querySelector('#aSubs');
      if (opt.title) { back.hidden = false; title.hidden = false; title.textContent = opt.title; subs.hidden = true; }
      const wk = document.querySelector('#aChips .wk'); if (opt.week && wk) wk.textContent = opt.week;
      const foot = document.querySelector('#aFoot'); if (opt.cta) { foot.innerHTML = '<button class="btn prim">' + opt.cta + '</button>'; foot.hidden = false; } else { foot.innerHTML = ''; foot.hidden = true; }
    }, [html, opt]);
    if (opt.modal) await pg.evaluate((m) => { const d = document.querySelector('#modal'); d.innerHTML = m; d.hidden = false; }, opt.modal);
    await pg.evaluate(() => document.fonts.ready); await sleep(250);
    const over = await pg.evaluate(() => { const out = []; const b = document.querySelector('#aBody').getBoundingClientRect(); for (const el of document.querySelectorAll('#aBody .px *, #modal .box *')) { if (el.closest('svg')) continue; const r = el.getBoundingClientRect(); if (!r.width) continue; const inModal = !!el.closest('#modal'); if (!inModal && (r.right > b.right + 0.5 || r.bottom > b.bottom + 0.5)) out.push('DIŞARI ' + el.className + ' ' + Math.round(r.right - b.right) + ',' + Math.round(r.bottom - b.bottom)); if (inModal && (r.bottom > innerHeight || r.top < 0)) out.push('PENCERE DIŞI ' + el.className); if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.push('TAŞMA ' + el.className + ' ' + (el.textContent || '').slice(0, 24)); } return out; });
    await pg.screenshot({ path: `${OUT}/oneri-${id}.png` });
    console.log(id, over.length ? over.slice(0, 8).join(' | ') : 'tamam');
    if (opt.modal) await pg.evaluate(() => { const d = document.querySelector('#modal'); d.innerHTML = ''; d.hidden = true; });
    if (opt.title) await pg.evaluate(() => { document.querySelector('#aBack').hidden = true; document.querySelector('#aTitle').hidden = true; document.querySelector('#aSubs').hidden = false; });
  };
  const WK = '1. sezon · 2. ay · 4. hafta';
  await show('takvim', 'team', calendar(), { title: 'Antrenman', week: WK });
  await show('dilim', 'team', calendar([2, 0]), { title: 'Antrenman', week: WK, modal: slotModal });
  await show('rapor', 'match', report(), { title: 'Maça hazırlık', week: WK, cta: 'Maç odası' });
  await show('online', 'team', online(), { title: 'Antrenman', week: '3. sezon · 9. hafta' });
  console.log('hatalar:', errs.length ? errs.slice(0, 3).join(' | ') : 'yok');
  await br.close();
})();
