// YATAY DÜZEN (öneri çizimi): gerçek ekranın içeriğini yatay panolara yerleştirir. İstemci kodu değişmez;
// ekran her çizildiğinde LAYOUT() yeniden çağrılır. Durum: window.__L = { sub, filter, deep, next }.
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
  const pane = (cls, ...nodes) => { const p = el(`<div class="pane ${cls}"></div>`); for (const n of nodes) if (n) p.appendChild(n); return p; };
  const cols = (cls, ...panes) => { const c = el(`<div class="cols ${cls}"></div>`); for (const p of panes) if (p) c.appendChild(p); return c; };
  const money = (fm) => Math.round(fm * 1000).toLocaleString('tr-TR') + ' €';
  const S = () => (window.__L = window.__L || {});
  // açılır kutu -> yan yana seçenekler (seçenek sayısı azsa)
  function segify(sel, cls = '') {
    if (!sel || sel.dataset.seg) return null; sel.dataset.seg = '1';
    const s = el(`<div class="seg opt ${cls}" role="group"></div>`);
    for (const o of sel.options) { const b = el(`<button type="button" aria-pressed="${o.selected}"></button>`); b.textContent = o.textContent; s.appendChild(b); }
    sel.hidden = true; sel.after(s); return s;
  }
  function device() { if (!$('#dev')) document.body.appendChild(el('<div id="dev" aria-hidden="true"><i class="notch"></i><i class="bar"></i></div>')); }
  // üst şerit: kasa ve ödül göstergeleri başlığın sağında
  function strip(scr) {
    const right = $('#aTop .right'); if (!right) return; $$('.swallet', right).forEach((n) => n.remove());
    const db = window.FM && window.FM.store && window.FM.store.db; if (!db || !db.account) return;
    const k = db.career; const chips = [];
    const inCareer = $('#app').classList.contains('hasTabs');
    if (scr === 'home' || scr === 'rewards' || scr === 'missions' || scr === 'mm') { chips.push(`<span class="tag y">${db.rewards.pp} PP</span>`, `<span class="tag">${db.rewards.boosts} güçlendirme</span>`); }
    if (k && (inCareer || scr === 'home')) chips.push(`<span class="tag g">${money(k.fm)}</span>`);
    if (chips.length) right.prepend(el(`<span class="swallet">${chips.join('')}</span>`));
  }
  const L = {};
  L.login = (body) => {
    const lg = $('.login', body); if (!lg) return;
    const logo = $('.logo', lg), tag = $('p.muted', lg), stack = $('.stack', lg), note = $('p.muted.small', lg);
    if (stack && $('#guest', stack)) { $('#guest', stack).hidden = true; stack.append(el('<button class="btn prim big" type="button">Hesap oluştur</button>'), el('<button class="btn big" type="button">Giriş yap</button>')); if (note) note.textContent = 'Kaydın hesabına bağlanır; her cihazdan devam edersin.'; }
    const brand = el('<div class="lg-brand"></div>'); brand.append(logo, tag); const act = el('<div class="lg-actions"></div>'); if (stack) act.append(stack); if (note) act.append(note);
    lg.append(brand, act); lg.classList.add('cols');
  };
  L.home = (body) => {
    const w = $('.wallet', body), modes = $('.cards.modes', body), small = $('.cards.small', body); if (!modes) return;
    const [hero, mm, online] = modes.children;
    if (S().next && !$('.next', hero)) hero.querySelector('.row').before(el(`<p class="next"><span>${S().nextSub || 'Sıradaki maç'}</span><b>${S().next}</b></p>`));
    body.append(cols('home', pane('p-hero fill', hero), pane('p-modes', mm, online, small)));
    modes.remove(); if (w) w.remove();
  };
  function retile(c) {
    const h = $('h3', c), sm = $('small', h); if (!sm) return; const parts = sm.textContent.split(' · '); const gg = (parts.pop() || '').replace('GG', '').trim(); sm.remove();
    h.after(el(`<div class="tmeta">${parts.join(' · ')}</div>`)); c.prepend(el(`<b class="tgg">${gg}<small>GG</small></b>`));
    const r = $('.row', c); if (r) r.hidden = true;
  }
  L.mm = (body) => {
    const opt = body.children[0], grid = $(':scope > .cards', body); if (!grid) return;
    segify($('#mDiff', opt), 'vert'); segify($('#mMin', opt));
    $$('.card.tpl', grid).forEach(retile);
    const mine = /Takım/.test($('#aTitle').textContent);
    opt.prepend(el(`<h3>${mine ? 'Takımını seç' : 'Rakibini seç'}</h3>`));
    body.append(cols('pick', pane('p-opt fill', opt), pane('p-grid', grid)));
  };
  L.careerNew = (body) => {
    const card = body.children[0]; if (!card) return; $$('select', card).forEach((s) => segify(s));
    const note = $(':scope > p.muted', card);
    const side = el('<section class="card side"><h3>Kariyer nedir?</h3></section>'); if (note) side.append(note);
    side.append(el('<ul class="pts"><li>Lig ve kupa, botlara karşı</li><li>Kendi kadron, kasan ve tesislerin</li><li>Her maçı oyna ya da anında simüle et</li></ul>'));
    body.append(cols('form', pane('p-main fill', card), pane('p-side fill', side)));
  };
  L.setup = (body) => {
    const card = body.children[0]; if (!card) return;
    const v = (id, d) => { const e = $('#' + id); return (e && e.value) || d; };
    const c1 = v('cCol', '#d2433d'), c2 = v('cCol2', '#ffffff'), nm = v('cName', 'Kulübün'), sh = v('cShort', 'KLB'), st = v('cStad', ''), city = v('cCity', '');
    const side = el(`<section class="card side preview"><h3>Önizleme</h3>
      <div class="pv"><i class="pvcrest" style="background:${c1};border-color:${c2}"></i><div><b>${nm}</b><span class="muted small">${[city, st].filter(Boolean).join(' · ')}</span></div></div>
      <div class="pvsc"><i style="background:${c1}"></i><span>${sh}</span><b>0 : 0</b><span>RKP</span><i style="background:#3b6fd6"></i></div>
      <div class="pvkit"><i class="disc" style="background:${c1};border-color:${c2}">9</i><i class="disc" style="background:${c1};border-color:${c2}">10</i><i class="disc gk" style="background:${c2};border-color:${c1};color:${c1}">1</i><span class="muted small">Sahada böyle görünür</span></div></section>`);
    body.append(cols('form', pane('p-main fill', card), pane('p-side fill', side)));
  };
  // Kulüp sekmesi: solda bugün özeti + bölüm listesi, sağda seçili bölüm
  L.career_club = (body) => {
    const cards = $$(':scope > .card', body); if (cards.length < 3) return; const today = cards[0], rest = cards.slice(1); const sel = S().sub || 0;
    const nav = el('<div class="subnav" role="tablist"></div>');
    const sum = (c, i) => { const h = $('h3', c); const sm = $('small', h); const t = (h.childNodes[0].textContent || '').trim();
      let s = '';
      if (i === 0) s = $$('.fac', c).map((f) => { const b = $('b', f); return (b.childNodes[0].textContent.trim() + ' ' + (($('small', b) || {}).textContent || '').replace('Seviye ', '')).trim(); }).join(' · ');
      else if (sm) s = sm.textContent.split(' · ')[0];
      else if ($('.wallet .tag', c)) s = $('.wallet .tag', c).textContent.trim();
      else if ($('select', c)) s = $('select', c).selectedOptions[0].textContent.trim() + ' bilet';
      else if ($('p', c)) s = $('p', c).textContent.trim();
      return { t, s }; };
    rest.forEach((c, i) => { const { t, s } = sum(c, i); const b = el(`<button role="tab" aria-selected="${i === sel}"><b>${t}</b><span>${s}</span></button>`); nav.append(b); c.hidden = i !== sel; });
    today.classList.add('today');
    const p1 = $('p', today); if (p1 && !$('.tline', today)) { const dot = $('.dot', p1), nm = $('b', p1); const rest = p1.textContent.replace(nm.textContent, '').split('·').map((x) => x.trim().replace(/\.$/, '').replace(' oynandı', '')).filter(Boolean).join(' · ');
      p1.replaceWith(el(`<p class="tline">${dot ? dot.outerHTML : ''}<b>${nm.textContent}</b></p>`), el(`<p class="muted">${rest}</p>`)); }
    body.append(cols('club', pane('p-nav', today, nav), pane('p-detail fill', ...rest)));
    body.dataset.sub = String(sel);
  };
  L.career_team = (body) => {
    const cards = $$(':scope > .card', body); if (cards.length < 3) return;
    const tr = cards[1]; segify($('#trKind', tr)); segify($('#trLv', tr));
    if (S().pitch && !$('.pitchmini', cards[2])) { const pm = el(S().pitch); pm.classList.add('ro'); $('p', cards[2]).after(pm); }
    body.append(cols('three', ...cards.map((c) => pane('fill', c))));
  };
  L.career_match = (body) => {
    const hero = $(':scope > .card.hero', body), sub = $('#mSub', body), rest = $$(':scope > .card:not(.hero)', body); if (!hero || !sub) return;
    body.append(cols('match', pane('p-next fill', hero), pane('p-list', sub, ...rest)));
  };
  L.career_renew = (body) => {
    const bar = $(':scope > .twbar', body), sub = $('#rSub', body), fil = $(':scope > .filters', body), tw = $(':scope > .tblwrap', body); if (!sub) return;
    const head = el('<div class="thead"></div>'); head.append(sub);
    const tools = el('<div class="ttools"></div>'); head.append(tools);
    if (bar) { const closed = bar.classList.contains('closed'); if (closed) { tools.append(el('<span class="tag wchip">Dönem kapalı</span>')); bar.remove(); } else { bar.classList.add('inline'); tools.append(bar); } }
    const wrap = el('<div class="tview"></div>'); wrap.append(head);
    if (tw) {
      const cnt = $$(':scope > p.muted', body).find((p) => /^\d+( \/ \d+)? futbolcu/.test(p.textContent.trim()));
      if (cnt) { cnt.classList.add('tcount'); cnt.textContent = cnt.textContent.replace(/^(\d+) \/ (\d+)/, (m, a, b) => (a === b ? a : a + ' / ' + b)); tools.prepend(cnt); }
      if (fil) { const fb = el('<button class="btn sm fbtn" type="button"><i></i>Filtre</button>'); (cnt ? cnt : tools.firstChild) ? tools.insertBefore(fb, cnt ? cnt.nextSibling : tools.firstChild) : tools.append(fb);
        if (S().filter) { const sh = el('<aside class="sidesheet"><div class="shh"><h3>Filtre</h3><button class="btn sm ghost" type="button">Temizle</button></div></aside>'); sh.append(fil); sh.append(el('<button class="btn prim" type="button">154 futbolcuyu göster</button>')); document.body.append(el('<div class="sheetdim tmp"></div>')); document.body.append(sh); sh.classList.add('tmp'); fb.setAttribute('aria-pressed', 'true'); }
        else fil.hidden = true; }
      wrap.append(tw);
    }
    const others = $$(':scope > *', body).filter((n) => n !== wrap);
    const scroll = el('<div class="tscroll"></div>'); for (const n of others) scroll.append(n); wrap.append(scroll);
    wrap.classList.add('cols'); body.append(wrap);
  };
  L.player = (body) => {
    const hero = $(':scope > .card.hero', body), two = $(':scope > .cards.two', body); if (!hero || !two) return; const [act, cmp] = two.children;
    body.append(cols('three player', pane('fill', hero), pane('fill', act), pane('fill', cmp))); two.remove();
  };
  L.room = (body) => {
    const sc = $(':scope > .card.score', body), two = $(':scope > .cards.two', body); if (!two) return; const cs = [...two.children];
    if (sc) { const names = $$('.tm', sc).map((t) => t.textContent.trim()); const dots = $$('.tm i', sc).map((i) => i.getAttribute('style') || ''); const mid = $(':scope > b', sc).textContent.trim();
      const title = $('#aTitle'); if (!$('.fx', title)) title.append(el(`<span class="fx"><em>${mid}</em><i class="dot" style="${dots[0] || ''}"></i>${names[0]} – ${names[1]}<i class="dot" style="${dots[1] || ''}"></i></span>`)); sc.remove(); }
    const tw = document.createTreeWalker(cs[0], NodeFilter.SHOW_TEXT); let tn; while ((tn = tw.nextNode())) tn.nodeValue = tn.nodeValue.replace(/(\d)-(?=\d)/g, '$1\u2011');
    body.append(cols('three room', ...cs.map((c, i) => pane(i === cs.length - 1 ? 'fill last' : 'fill', c)))); two.remove();
  };
  L.squad = (body) => {
    const hint = $(':scope > p.muted', body), g = $(':scope > .squadgrid', body); if (!g) return; const [list, card] = g.children;
    if (hint) { hint.classList.add('hint'); card.append(hint); }
    body.append(cols('two squad', pane('p-list', list), pane('fill p-card', card))); g.remove();
  };
  const toStrip = (node) => { if (!node) return; node.classList.add('tmp', 'striprow'); $('#aTitle').after(node); };
  function pitchCard(pitch) {
    const h = $('h3', pitch); if (h) h.hidden = true; $$(':scope > p.muted', pitch).forEach((x) => (x.hidden = true));
    const bar = el('<div class="pbar"></div>'); const seg = $('#shp', pitch), rot = $('#rotStart', pitch), load = $('#shLoad', pitch);
    if (seg) { const r = seg.closest('.row'); bar.append(seg); if (r) r.remove(); }
    if (rot) { const r = rot.closest('.row'); bar.append(rot); if (r) r.remove(); }
    if (load) { load.closest('.row').hidden = true; bar.append(el('<button class="btn sm ghost" type="button">Hazır şekil</button>')); }
    $('.pitchmini', pitch).after(bar);
  }
  L.tactics = (body) => {
    const top = $(':scope > .row.between', body), two = $(':scope > .cards.two', body); if (!two) return; const [pitch, ctl] = two.children;
    const deep = $('#lvl button[data-l="deep"]', top) && $('#lvl button[data-l="deep"]').getAttribute('aria-pressed') === 'true';
    if (deep) return L.deep(body, top, pitch, ctl, two);
    $$('select', ctl).forEach((s) => { if (s.options.length <= 3) segify(s); });
    pitchCard(pitch); toStrip(top);
    const fg = el('<div class="fgrid"></div>'); const first = $(':scope > label.f', ctl); if (first) { first.before(fg); $$(':scope > label.f', ctl).forEach((l) => fg.append(l)); } body.append(cols('two tac', pane('fill p-pitch', pitch), pane('p-ctl fill', ctl))); two.remove();
  };
  // Derin taktik önerisi: saha üstünde oyuncuya dokun, görevleri sağdaki panoda seç
  L.deep = (body, top, pitch, ctl, two) => {
    const who = $$('.duty .who', ctl).map((w) => ({ num: w.querySelector('b').textContent.trim(), pos: w.querySelector('.muted').textContent.trim(), name: w.childNodes[1].textContent.trim() }));
    const selN = '9'; const p = who.find((x) => x.num === selN) || who[0];
    const custom = { 9: 2, 7: 1, 6: 2 };
    $$('.pitchmini .dot', pitch).forEach((d) => { const n = d.textContent.trim(); if (custom[n]) d.classList.add('cust'); if (n === selN) d.classList.add('pick'); });
    pitchCard(pitch);
    pitch.append(el('<p class="legend"><i class="lg cust"></i>özel görevli<i class="lg pick"></i>seçili oyuncu</p>'));
    const opt = (label, items, on, cust, why) => `<div class="dopt"><span>${label}</span><div class="seg">${items.map((x, i) => `<button type="button" aria-pressed="${i === on}" class="${i === on && cust ? 'custom' : ''}">${x}</button>`).join('')}</div>${why ? `<p class="why">${why}</p>` : ''}</div>`;
    const panel = el(`<section class="card dpanel"><div class="dhead"><i class="disc">${p.num}</i><div><b>${p.name}</b><span class="muted small">${p.pos} · GG 68</span></div><button class="btn sm ghost" type="button">Varsayılana dön</button></div>
      ${opt('Koşu', ['Geride kal', 'Dengeli', 'Arkaya koşu'], 2, true, 'Birkaç metre önde durur, sık sık savunma arkasına koşar.')}
      ${opt('Pres', ['Blokta kal', 'Normal', 'İlk basan'], 2, true)}
      ${opt('Pas', ['Kısa', 'Karışık', 'Uzun'], 1)}
      ${opt('Marke', ['Alan', 'Adam'], 0)}
      <p class="legend"><i class="lg box"></i>rolünün varsayılanından farklı seçim</p></section>`);
    const tabs = el('<div class="seg dtabs"><button type="button" aria-pressed="true">Görevler <small>3 özel</small></button><button type="button" aria-pressed="false">Durum kuralları <small>2 / 4</small></button></div>');
    toStrip(top); const r = pane('p-ctl', tabs, panel); ctl.hidden = true; r.append(ctl);
    body.append(cols('two tac deep', pane('fill p-pitch', pitch), r)); two.remove();
  };
  L.report = (body) => {
    const sc = $(':scope > .card.score', body), two = $(':scope > .cards.two', body); if (!sc || !two) return; const cs = [...two.children];
    const p = $('p', sc); if (p && !$('.res', sc)) { const parts = p.textContent.split(' · ').map((x) => x.trim()); p.replaceWith(el(`<div class="res"><b>${parts[0]}</b>${parts.slice(1).map((x) => `<span>${x}</span>`).join('')}</div>`)); }
    body.append(cols('three report', pane('', cs[0], cs[2], cs[4]), pane('', cs[1], cs[3], cs[5]), pane('fill p-score', sc))); two.remove();
  };
  L.missions = (body) => { const cs = $$(':scope > .card', body); if (cs.length < 2) return; body.append(cols('two', ...cs.map((c) => pane('', c)))); };
  L.rewards = (body) => {
    const w = $(':scope > .wallet', body), d = $(':scope > p.muted', body), c = $(':scope > .card', body); if (!c) return;
    const info = el('<section class="card side"><h3>Ödüllerin</h3></section>'); if (w) info.append(w); if (d) info.append(d);
    body.append(cols('two rewards', pane('fill', info), pane('', c)));
  };
  L.profile = (body) => { const cs = $$(':scope > .card', body); if (cs.length < 2) return; body.append(cols('three', ...cs.map((c) => pane('fill', c)))); };
  L.settings = (body) => {
    const cards = $$(':scope > .card', body); if (cards.length < 3) return; const sel = S().sub || 0;
    const nav = el('<div class="subnav" role="tablist"></div>');
    cards.forEach((c, i) => { const t = ($('h3', c).childNodes[0].textContent || '').trim(); nav.append(el(`<button role="tab" aria-selected="${i === sel}"><b>${t}</b></button>`)); c.hidden = i !== sel; $$('select', c).forEach((s) => { if (s.options.length <= 3) segify(s); }); });
    body.append(cols('club settings', pane('p-nav', nav), pane('p-detail fill', ...cards)));
  };
  window.LAYOUT = function () {
    const B = document.body, body = document.getElementById('aBody'); if (!body) return;
    const scr = (B.className.match(/scr-(\S+)/) || [])[1] || ''; const tab = $('#aTabs button[aria-selected="true"]');
    B.dataset.tab = tab && scr === 'career' ? tab.dataset.tab : '';
    device(); strip(scr);
    if ($(':scope > .cols', body)) return;
    $$('.tmp').forEach((n) => n.remove());
    $$('#aTitle .fx').forEach((n) => n.remove());
    const f = scr === 'career' ? L['career_' + B.dataset.tab] : L[scr];
    if (f) try { f(body); } catch (e) { console.warn('LAYOUT', scr, e); }
  };
})();
