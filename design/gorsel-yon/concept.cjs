// Derin taktik ekranı: bugünkü hali (tam boy) ve yeni düzen önerisi (liste + oyuncuya dokununca açılan alt pencere).
// Öneri, gerçek ekranın üstüne örnek işaretleme enjekte edilerek çizilir (istemci kodu değişmez).
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots';
const name = process.argv[2] || 'a'; const css = fs.readFileSync(`${DIR}/full-${name}.css`, 'utf8') + fs.readFileSync(`${DIR}/concept.css`, 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8'));
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
  await pg.goto(BASE); await pg.addStyleTag({ content: css }); if (await pg.$('#guest')) await pg.click('#guest');
  await pg.click('[data-go="career"]'); await pg.click('#aTabs button[data-tab="team"]'); await sleep(150);
  await pg.evaluate(() => document.getElementById('aBody').scrollTo(0, 9999)); await pg.click('[data-go="tactics"]'); await sleep(150); await pg.click('#lvl button[data-l="deep"]'); await sleep(250);
  const full = async (id) => { // içerik kadar uzun ekran: kaydırmadan tamamı görünsün
    const h = await pg.evaluate(() => { const b = document.getElementById('aBody'); return Math.ceil(document.getElementById('aTop').offsetHeight + document.getElementById('aTabs').offsetHeight + b.scrollHeight + (document.getElementById('aFoot').hidden ? 0 : document.getElementById('aFoot').offsetHeight)); });
    await pg.setViewportSize({ width: 390, height: Math.max(844, h) }); await sleep(250); await pg.evaluate(() => document.fonts.ready); await pg.screenshot({ path: `${OUT}/${id}.png` }); console.log(id, 'yükseklik', Math.max(844, h)); await pg.setViewportSize({ width: 390, height: 844 }); await sleep(150);
  };
  await full(`${name}-tactics-before`);
  // --- yeni düzen ---
  await pg.evaluate(() => {
    const body = document.getElementById('aBody'); const cards = body.querySelectorAll('.cards.two > .card'); const shapeCard = cards[0], right = cards[1];
    const players = [...right.querySelectorAll('.duty .who')].map((w) => ({ num: w.querySelector('b').textContent.trim(), pos: w.querySelector('.muted').textContent.trim(), name: w.childNodes[1].textContent.trim() }));
    // şekil kartı: yükle / sıfırla satırı tek düğmeye iner
    const loadRow = shapeCard.querySelector('#shLoad')?.closest('.row'); if (loadRow) loadRow.remove();
    const hint = [...shapeCard.querySelectorAll('p.muted')].pop(); if (hint) hint.textContent = 'Oyuncuya dokun: görevini ayarla. Sürükle: yerini değiştir.';
    const segRow = shapeCard.querySelector('#shp').closest('.row'); segRow.classList.add('between'); segRow.insertAdjacentHTML('beforeend', '<button class="btn sm ghost">Şekil seçenekleri</button>');
    const custom = { 9: ['Arkaya koşu', 'İlk basan'], 7: ['Arkaya koşu'], 6: ['Geride kal', 'Kısa pas'] };
    const rows = players.map((p) => { const c = custom[p.num]; return `<button class="li duty2" data-n="${p.num}"><div class="num">${p.num}</div><div><div class="nm">${p.name}</div><div class="sub">${p.pos}${c ? '' : ' · rol varsayılanı'}</div>${c ? `<div class="chips">${c.map((x) => `<span class="tag y">${x}</span>`).join('')}</div>` : ''}</div><div class="go" aria-hidden="true"></div></button>`; }).join('');
    right.outerHTML = `<section class="card"><h3>Oyuncu görevleri <small>3 oyuncuda özel görev</small></h3><div class="list compact">${rows}</div></section>
      <section class="card"><h3>Durum kuralları <small>2 / 4</small></h3><div class="tags"><span class="tag">Karşı pres</span><span class="tag">Sonucu koru</span></div><p class="muted small">Maçta koşul oluşunca takım kendiliğinden uyar.</p><div class="row"><button class="btn sm">Kuralları seç</button></div></section>`;
    const foot = document.getElementById('aFoot'); foot.hidden = false; foot.innerHTML = '<button class="btn prim">Kaydet</button>';
    body.scrollTo(0, 0);
  });
  await full(`${name}-tactics-new`);
  // --- oyuncuya dokununca: alt pencere ---
  await pg.evaluate(() => {
    const opt = (label, items, on, custom) => `<div class="opt"><span>${label}</span><div class="seg">${items.map((x, i) => `<button aria-pressed="${i === on}" class="${i === on && custom ? 'custom' : ''}">${x}</button>`).join('')}</div></div>`;
    document.body.insertAdjacentHTML('beforeend', `<div class="sheetbg"><div class="sheet" role="dialog" aria-label="Oyuncu görevleri">
      <div class="grab"></div>
      <div class="shead"><div class="disc">9</div><div><div class="nm">Öztürk</div><div class="sub">Forvet · GG 68</div></div><button class="btn sm ghost">Varsayılana dön</button></div>
      ${opt('Koşu', ['Geride kal', 'Dengeli', 'Arkaya koşu'], 2, true)}
      <p class="why">Birkaç metre önde durur, sık sık savunma arkasına koşar. Hızlı oyuncuya yakışır.</p>
      ${opt('Pres', ['Blokta kal', 'Normal', 'İlk basan'], 2, true)}
      ${opt('Pas', ['Kısa', 'Karışık', 'Uzun'], 1)}
      ${opt('Marke', ['Alan', 'Adam'], 0)}
      <p class="legend"><i></i> rolünün varsayılanından farklı seçim</p><div class="row gap"><button class="btn prim wide">Tamam</button></div>
    </div></div>`);
    document.getElementById('aBody').scrollTo(0, 0);
  });
  await sleep(250); await pg.screenshot({ path: `${OUT}/${name}-tactics-sheet.png` });
  await br.close(); console.log('bitti; errors:', errs.length ? errs.slice(0, 3) : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 6).join(' | ')); process.exit(1); });
