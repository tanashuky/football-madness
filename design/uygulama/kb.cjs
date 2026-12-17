// Ekran klavyesi taklidi: yatay iPhone'da klavye ~209 px yer kaplar; yazılan alan görünür kalmalı
const { chromium } = require('playwright'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const OUT = '/home/claude/design/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const errs = [];
  const mk = async (cloud) => { const ctx = await br.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.addInitScript((cloud) => { localStorage.clear(); localStorage.setItem('fm.cloud', cloud);
      if (cloud.includes('url')) window.__supabaseMock = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({}), signInWithPassword: async () => ({ error: { message: 'Invalid login credentials' } }), signUp: async () => ({ data: { user: { identities: [{}] } }, error: null }), resend: async () => ({ error: null }), resetPasswordForEmail: async () => ({ error: null }) }, from: () => ({}) }) };
      const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = 'html:root{--sil:59px !important;--sir:59px !important;--sib:21px !important}#__kb{position:fixed;left:0;right:0;bottom:0;height:209px;background:rgba(120,130,150,.82);z-index:99999;pointer-events:none;display:none;font:600 14px sans-serif;color:#111;align-items:center;justify-content:center}'; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); }
      window.__kb = (on) => { const vv = window.visualViewport; const h = on ? innerHeight - 209 : innerHeight; Object.defineProperty(vv, 'height', { configurable: true, get: () => h }); Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 }); let k = document.getElementById('__kb'); if (!k) { k = document.createElement('div'); k.id = '__kb'; k.textContent = 'klavye (209 px)'; document.body.appendChild(k); } k.style.display = on ? 'flex' : 'none'; vv.dispatchEvent(new Event('resize')); };
    }, cloud);
    await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400); return { ctx, pg }; };
  const vis = async (pg, sel) => pg.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), ok: r.top >= 0 && r.bottom <= innerHeight - 209 }; }, sel);
  const type = async (pg, sel, id) => { await pg.focus(sel); await pg.evaluate(() => window.__kb(true)); await sleep(700); const v = await vis(pg, sel); console.log(v.ok ? '  ✓' : '  ✗', id, sel, JSON.stringify(v)); if (!v.ok) errs.push('klavye altında: ' + id + ' ' + sel); await pg.screenshot({ path: `${OUT}/kb-${id}.png` }); };
  const done = async (pg) => { await pg.evaluate(() => { document.activeElement && document.activeElement.blur(); window.__kb(false); }); await sleep(400); };
  // kulüp kurulumu (sahne içi alanlar)
  { const { ctx, pg } = await mk('{"off":true}'); await pg.tap('#guest'); await sleep(250);
    for (const [sel, id] of [['#cName', 'setup-name'], ['#cShort', 'setup-short'], ['#cStad', 'setup-stad'], ['#cCity', 'setup-city']]) { await type(pg, sel, id); await pg.keyboard.type(id === 'setup-name' ? 'Kordon FK' : id === 'setup-city' ? 'İzmir' : ''); await done(pg); }
    const mt = await pg.evaluate(() => document.getElementById('stage').style.marginTop); console.log('  klavye kapanınca sahne yerinde:', mt === '' || mt === '0px', JSON.stringify(mt)); await pg.screenshot({ path: `${OUT}/kb-setup-after.png` });
    // Enter klavyeyi kapatır
    await pg.focus('#cName'); await pg.keyboard.press('Enter'); await sleep(100); console.log('  Enter alanı bırakır:', await pg.evaluate(() => document.activeElement.id !== 'cName'));
    await ctx.close(); }
  // giriş pencereleri (sahne dışı)
  { const { ctx, pg } = await mk('{"url":"https://example.invalid","anon":"x"}');
    await pg.tap('#wSignup'); await sleep(250); for (const [sel, id] of [['#aEmail', 'signup-email'], ['#aPw', 'signup-pw'], ['#aPw2', 'signup-pw2']]) { await type(pg, sel, id); }
    // Enter: sıradaki alan, sonda gönder
    await pg.focus('#aEmail'); await pg.keyboard.type('a@b.co'); await pg.keyboard.press('Enter'); await sleep(80); console.log('  Enter -> şifre alanı:', await pg.evaluate(() => document.activeElement.id === 'aPw')); await pg.keyboard.type('123456'); await pg.keyboard.press('Enter'); await sleep(80); await pg.keyboard.type('123456'); await pg.keyboard.press('Enter'); await sleep(500);
    console.log('  son alanda Enter gönderir (doğrulama penceresi):', !!(await pg.$('#aResend'))); await done(pg); await pg.screenshot({ path: `${OUT}/kb-verify.png` });
    await pg.tap('#mNo'); await sleep(150); await pg.tap('#wLogin'); await sleep(150); await pg.tap('#aEmailBtn'); await sleep(200); for (const [sel, id] of [['#aEmail', 'login-email'], ['#aPw', 'login-pw']]) { await type(pg, sel, id); }
    await ctx.close(); }
  await br.close(); console.log('klavye denemesi bitti; errors:', errs.length ? [...new Set(errs)] : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
