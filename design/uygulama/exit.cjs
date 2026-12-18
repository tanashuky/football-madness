// Çıkışlar: ana menü çarkında "Çıkış" girişi (oyundan çıkış; sahnesi onay sorar) ve Profil / Ayarlar / kurulumda "Hesaptan çık" (sahte bulutla)
const { chromium } = require('playwright'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const OUT = '/home/claude/design/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const errs = []; let fails = 0; const ok = (n, c, x = '') => { if (!c) fails++; console.log(c ? '  ✓' : '  ✗', n, x); };
  // sahte bulut: hesaplar ve kayıtlar sekmeler arası localStorage'da (__rows); __fail = '1' ise yazma hata verir
  const mock = () => {
    const S = { h: [], session: null }; window.__S = S; const rows = () => JSON.parse(localStorage.getItem('__rows') || '{}');
    const userOf = (email) => ({ id: 'u-' + email.split('@')[0], email, app_metadata: { provider: 'email' }, identities: [{}] });
    const fire = (ev) => setTimeout(() => S.h.forEach((f) => f(ev, S.session)), 30);
    try { const keep = JSON.parse(sessionStorage.getItem('__sess') || 'null'); if (keep) S.session = keep; } catch (e) {}
    const setSess = (s) => { S.session = s; sessionStorage.setItem('__sess', JSON.stringify(s)); if (s) localStorage.setItem('sb-mock-auth-token', '1'); else localStorage.removeItem('sb-mock-auth-token'); };
    window.__supabaseMock = { createClient: () => ({ auth: {
      getSession: async () => ({ data: { session: S.session } }), onAuthStateChange: (f) => { S.h.push(f); return {}; },
      signUp: async ({ email }) => { setSess({ user: userOf(email) }); fire('SIGNED_IN'); return { data: { user: userOf(email), session: S.session }, error: null }; },
      signInWithPassword: async ({ email, password }) => { if (password !== 'dogru-sifre') return { error: { message: 'Invalid login credentials' } }; setSess({ user: userOf(email) }); fire('SIGNED_IN'); return { error: null }; },
      signOut: async () => { setSess(null); fire('SIGNED_OUT'); return {}; }, updateUser: async () => ({ error: null }), resend: async () => ({ error: null }), resetPasswordForEmail: async () => ({ error: null }) },
      from: () => ({ select: () => ({ eq: (_c, id) => ({ maybeSingle: async () => ({ data: rows()[id] || null, error: null }) }) }),
        upsert: async (row) => { if (localStorage.getItem('__fail') === '1') return { error: { message: 'Failed to fetch' } }; const r = rows(); r[row.profile] = { data: JSON.parse(JSON.stringify(row.data)), updated_at: row.updated_at }; localStorage.setItem('__rows', JSON.stringify(r)); localStorage.setItem('__up', String(+(localStorage.getItem('__up') || 0) + 1)); return { error: null }; } }) }) };
  };
  const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('fm.cloud', '{"url":"https://example.invalid","anon":"x"}'); const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = 'html:root{--sil:59px !important;--sir:59px !important;--sib:21px !important}'; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } });
  await pg.addInitScript(mock);
  await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
  const scr = () => pg.evaluate(() => window.FM.R.screen); const snap = async (id) => { await sleep(300); await pg.screenshot({ path: `${OUT}/ex-${id}.png` }); };
  const clubOf = () => pg.evaluate(() => window.FM.store.db.account && window.FM.store.db.account.club.name); const rowsNow = () => pg.evaluate(() => JSON.parse(localStorage.getItem('__rows') || '{}'));
  const signup = async (email) => { await pg.click('#wSignup'); await pg.fill('#aEmail', email); await pg.fill('#aPw', 'dogru-sifre'); await pg.fill('#aPw2', 'dogru-sifre'); await pg.click('#aGo'); await sleep(900); };
  const login = async (email) => { await pg.click('#wLogin'); await pg.click('#aEmailBtn'); await pg.fill('#aEmail', email); await pg.fill('#aPw', 'dogru-sifre'); await pg.click('#aGo'); await sleep(1100); };
  const mkClub = async (name) => { await pg.fill('#cName', name); await pg.click('#cNext'); await sleep(150); await pg.click('#cNext'); await sleep(150); await pg.click('#cOk'); await sleep(3200); };
  console.log('A) hesap A: kayıt, kulüp, ana menü');
  await signup('a@example.com'); ok('yeni hesap: kulüp kurulumu', (await scr()) === 'setup'); await snap('setup');
  ok('kurulumda "Hesaptan çık" düğmesi var', await pg.evaluate(() => { const b = document.getElementById('aExit'); return b && !b.hidden && /Hesaptan çık/.test(b.textContent); }));
  await mkClub('A Spor'); ok('ana menü', (await scr()) === 'home'); await sleep(1900); await snap('home');
  ok('ana menüde üst şeritte hesap çıkışı yok', await pg.evaluate(() => document.getElementById('aExit').hidden));
  ok('sabit çıkış düğmesi yok', !(await pg.$('#hQuit')));
  ok('açılışta çark Kariyer\'de, "Çıkış" görünmüyor', await pg.evaluate(() => { const c = document.querySelector('.wcard[data-id="exit"]'); return document.querySelector('.wcard.on').dataset.id === 'career' && !!c && +getComputedStyle(c).opacity < 0.05; }));
  console.log('B) oyundan çıkış: çarkın girişi');
  const sel = () => pg.evaluate(() => document.querySelector('.wcard.on').dataset.id);
  const spin = async (id, key = 'ArrowDown') => { await pg.evaluate(() => document.getElementById('wheel').focus()); for (let i = 0; i < 8 && (await sel()) !== id; i++) { await pg.keyboard.press(key); await sleep(430); } };
  const order = []; await pg.evaluate(() => document.getElementById('wheel').focus()); for (let i = 0; i < 7; i++) { order.push(await sel()); await pg.keyboard.press('ArrowDown'); await sleep(430); }
  ok('çark sırası: Kariyer, Maç Modu, Online, Premium, Çıkış, Ödüller, Görevler', order.join(',') === 'career,mm,online,premium,exit,rewards,missions' && (await sel()) === 'career', order.join(','));
  // sürükleyerek: Premium'dan bir adım aşağı çevirince Çıkış kayarak gelir
  await spin('premium'); const box = await (await pg.$('#wheel')).boundingBox(); const PITCH = 250 * Math.sin(0.288); const cy = box.y + box.height / 2;
  await pg.mouse.move(box.x + 120, cy + PITCH / 2); await pg.mouse.down(); await pg.mouse.move(box.x + 120, cy - PITCH / 2, { steps: 8 }); await sleep(140); await pg.mouse.up(); await sleep(450);
  ok('sürükleyince "Çıkış" seçilir', (await sel()) === 'exit', await sel());
  ok('kart kırmızı yazılı ve çarkın içinde', await pg.evaluate(() => { const c = document.querySelector('.wcard.exit'), w = document.getElementById('wheel'); const b = c.querySelector('b'); const a = c.getBoundingClientRect(), r = w.getBoundingClientRect(); return /234, 93, 82/.test(getComputedStyle(b).color) && b.textContent.trim() === 'Çıkış' && a.top >= r.top && a.bottom <= r.bottom && c.parentElement === w; }));
  ok('sahne onay sorar, sağ altta "Evet, çık"', /emin misin/.test(await pg.evaluate(() => document.getElementById('hStage').innerText)) && (await pg.evaluate(() => document.getElementById('hGo').textContent.trim())) === 'Evet, çık' && await pg.evaluate(() => { const g = document.getElementById('hGo').getBoundingClientRect(); return g.right <= innerWidth - 59 + 1 && g.bottom <= innerHeight - 21 + 1 && g.left > innerWidth / 2; }), await pg.evaluate(() => document.getElementById('hStage').innerText.replace(/\n/g, ' | ')));
  await snap('quit-scene');
  // seçili karta yeniden dokunmak ya da Enter çıkmaz; yalnız düğme çıkar
  await pg.evaluate(() => { window.__native = []; window.webkit = { messageHandlers: { fmNative: { postMessage: (m) => window.__native.push(m) } } }; });
  await pg.evaluate(() => { const c = document.querySelector('.wcard.exit'); const r = c.getBoundingClientRect(); const o = { bubbles: true, clientX: r.left + 30, clientY: r.top + r.height / 2, pointerId: 1, button: 0 }; const w = document.getElementById('wheel'); w.dispatchEvent(new PointerEvent('pointerdown', o)); w.dispatchEvent(new PointerEvent('pointerup', o)); });
  await pg.evaluate(() => document.getElementById('wheel').focus()); await pg.keyboard.press('Enter'); await sleep(1600);
  ok('karta dokunmak ve Enter çıkmaz', await pg.evaluate(() => window.__native.length === 0) && (await sel()) === 'exit' && (await scr()) === 'home');
  await pg.evaluate(() => { delete window.webkit; });
  // başka girişe dönünce sahne ve düğme eski hâline gelir
  await spin('rewards'); ok('çark dönünce soru kalkar', !/emin misin/.test(await pg.evaluate(() => document.getElementById('hStage').innerText)) && !(await pg.evaluate(() => document.getElementById('hGo').classList.contains('bad'))));
  // tarayıcı: düğme sekmeyi kapatmayı dener, kapanmazsa bilgi verir; çark başa döner, oturum açık kalır
  await spin('exit', 'ArrowUp'); await pg.click('#hGo'); await sleep(1900);
  ok('tarayıcıda: bilgi verilir, oturum açık kalır, çark başa döner', (await scr()) === 'home' && /sekme/.test(await pg.evaluate(() => document.getElementById('toasts').innerText)) && (await pg.evaluate(() => !!window.FM.CLOUD.user)) && (await sel()) === 'career', await sel()); await snap('quit-web'); await sleep(2500);
  // iPhone paketi: köprüye "exit" gider; önce kayıt hesaba yazılır, çark başa dönmüş olur
  await pg.evaluate(() => { window.__native = []; window.__selAtExit = null; window.webkit = { messageHandlers: { fmNative: { postMessage: (m) => { window.__native.push(m); window.__selAtExit = document.querySelector('.wcard.on').dataset.id; } } } }; });
  await spin('exit'); await pg.click('#hGo'); await sleep(1700);
  ok('iPhone paketinde: köprüye "exit" gider', await pg.evaluate(() => window.__native.length === 1 && window.__native[0].cmd === 'exit'), await pg.evaluate(() => JSON.stringify(window.__native)));
  ok('köprü çağrılırken çark başa dönmüş', (await pg.evaluate(() => window.__selAtExit)) === 'career');
  ok('çıkıştan önce kayıt hesaba yazıldı', (await rowsNow())['u-a'].data.account.club.name === 'A Spor'); await pg.evaluate(() => { delete window.webkit; });
  // başka ekrandan dönünce çark "Çıkış"ta açılmaz
  await spin('exit'); await pg.evaluate(() => window.FM.go('profile')); await sleep(250); await pg.evaluate(() => window.FM.go('home')); await sleep(350);
  ok('menüye dönünce çark "Çıkış"ta açılmaz', (await sel()) === 'career', await sel());
  console.log('C) hesaptan çıkış: Profil');
  await pg.evaluate(() => window.FM.go('profile')); await sleep(300); await snap('profile'); ok('Profil\'de "Hesaptan çık"', !!(await pg.$('#pOut')));
  // yazma hatası: çıkış yapılmaz
  await pg.evaluate(() => { window.FM.store.db.mm.played = 7; localStorage.setItem('__fail', '1'); }); await pg.click('#pOut'); await sleep(200); await snap('signout-confirm'); await pg.click('#mOk'); await sleep(700);
  ok('kayıt yazılamazsa çıkış yapılmaz, kayıt durur', (await scr()) === 'profile' && (await clubOf()) === 'A Spor' && (await pg.evaluate(() => !!window.FM.CLOUD.user)), await pg.evaluate(() => document.getElementById('toasts').innerText.slice(0, 80)));
  await pg.evaluate(() => localStorage.removeItem('__fail')); await sleep(2600);
  await pg.click('#pOut'); await sleep(200); await pg.click('#mOk'); await sleep(900);
  ok('çıkış: açılış ekranı, cihazdaki kayıt silindi, ayarlar kaldı', (await scr()) === 'login' && (await clubOf()) === null && (await pg.evaluate(() => { const d = JSON.parse(localStorage.getItem('fm.save.v1')); return d.account === null && !!d.settings && localStorage.getItem('fm.owner') === null; })));
  ok('son değişiklik hesaba yazılmış', (await rowsNow())['u-a'].data.mm.played === 7);
  console.log('D) hesap B: A\'nın kaydını devralmaz');
  await signup('b@example.com'); ok('B için kulüp kurulumu açılır', (await scr()) === 'setup', await scr()); await mkClub('B Spor'); await sleep(1900);
  const r1 = await rowsNow(); ok('iki hesabın kaydı ayrı', r1['u-a'].data.account.club.name === 'A Spor' && r1['u-b'].data.account.club.name === 'B Spor');
  console.log('E) Ayarlar > Hesap\'tan çıkış ve A ile giriş');
  await pg.evaluate(() => window.FM.go('settings', { sub: 'account' })); await sleep(300); await snap('settings'); await pg.click('#cloudOut'); await sleep(200); await pg.click('#mOk'); await sleep(900); ok('çıkış yapıldı', (await scr()) === 'login');
  await login('a@example.com'); ok('A girince kendi kulübü gelir', (await scr()) === 'home' && (await clubOf()) === 'A Spor', await clubOf());
  console.log('F) oturum düşmüş, başka hesap giriyor (cihazda A\'nın kaydı duruyor)');
  await pg.evaluate(() => { sessionStorage.removeItem('__sess'); localStorage.removeItem('sb-mock-auth-token'); }); await pg.reload(); await pg.evaluate(() => document.fonts.ready); await sleep(700);
  ok('oturum yok: açılış ekranı (kayıt cihazda)', (await scr()) === 'login' && (await clubOf()) === 'A Spor', await scr());
  await login('b@example.com'); ok('B girince A\'nın yerel kaydı taşınmaz, B\'nin kulübü gelir', (await clubOf()) === 'B Spor', await clubOf());
  await sleep(1900); const r2 = await rowsNow(); ok('A\'nın buluttaki kaydı bozulmadı', r2['u-a'].data.account.club.name === 'A Spor' && r2['u-b'].data.account.club.name === 'B Spor');
  console.log('G) kurulumdan çıkış (yanlış hesapla giren)');
  await pg.evaluate(() => window.FM.go('profile')); await sleep(250); await pg.click('#pOut'); await sleep(200); await pg.click('#mOk'); await sleep(900);
  await signup('c@example.com'); ok('C: kurulum', (await scr()) === 'setup'); await pg.click('#aExit'); await sleep(250); await pg.click('#mOk'); await sleep(900); ok('kurulumdan çıkış: açılış ekranı', (await scr()) === 'login' && (await pg.evaluate(() => !window.FM.CLOUD.user)));
  await br.close(); console.log(fails ? `BAŞARISIZ: ${fails}` : 'HEPSİ GEÇTİ', '· sayfa hataları:', errs.length ? [...new Set(errs)].slice(0, 8) : 'yok');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
