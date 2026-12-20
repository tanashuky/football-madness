// Özel durumlar: transfer dönemi açık, teklifler, sezon sonu, İngilizce, dik telefon, masaüstü, giriş pencereleri
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design'; const OUT = DIR + '/shots2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8')); const br = await chromium.launch(); const errs = [];
  const open = async (o = {}) => {
    const ctx = await br.newContext({ viewport: o.vp || { width: 844, height: 390 }, deviceScaleFactor: o.dpr || 2, hasTouch: o.touch !== false, isMobile: o.touch !== false });
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.addInitScript(([s, cloud]) => { if (s) for (const k in s) localStorage.setItem(k, s[k]); if (cloud) localStorage.setItem('fm.cloud', cloud); }, [o.save === false ? null : save, o.cloud === undefined ? '{"off":true}' : o.cloud]);
    if (o.mock) await pg.addInitScript(() => { window.__supabaseMock = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({}), signUp: async () => ({ data: { user: { identities: [{}] } }, error: null }), signInWithPassword: async () => ({ error: { message: 'Invalid login credentials' } }), resetPasswordForEmail: async () => ({ error: null }), resend: async () => ({ error: null }) }, from: () => ({}) }) }; });
    await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400); return { ctx, pg };
  };
  const snap = async (pg, id) => { await sleep(300); await pg.screenshot({ path: `${OUT}/st-${id}.png` }); };
  const go = async (pg, s, c = {}) => { await pg.evaluate(([s, c]) => window.FM.go(s, c), [s, c]); await sleep(220); };
  // 1) transfer dönemi açık + teklifler
  { const { ctx, pg } = await open();
    await pg.evaluate(() => { const k = window.FM.store.db.career; k.tw.open = true; k.tw.kind = 'pre'; k.tw.week = 2; k.tw.weeks = 4; k.tw.closing = false;
      k.tw.offers.push({ id: 'x1', name: 'Kaplan', amount: 2450, state: 'counter', counter: 2700, week: 1 }, { id: 'x2', name: 'Zengin', amount: 3100, state: 'pending', week: 2 });
      const p = k.roster[3]; k.tw.listings.push({ id: p.id, ask: 6200, offer: { club: 'LFK', amount: 5900, name: 'x', gg: 60 } }); k.news = ['buy|Liman FK|Demirci|66', 'sell|Kartal SK|Aksoy|61']; });
    await go(pg, 'career', { tab: 'match', sub: 'fixture' }); await snap(pg, 'tw-match');
    await go(pg, 'career', { tab: 'renew' }); await pg.click('#aSubs [data-sub="pool"]'); await snap(pg, 'tw-pool');
    await pg.click('#aSubs [data-sub="offers"]'); await snap(pg, 'tw-offers');
    await pg.click('#aSubs [data-sub="pool"]'); await sleep(150); await pg.click('#tNews'); await snap(pg, 'tw-news'); await pg.click('#sheet .dim', { position: { x: 10, y: 10 } });
    await pg.click('tbody tr'); await snap(pg, 'tw-player');
    // bireysel antrenman seçimi
    await go(pg, 'career', { tab: 'team', sub: 'plan' }); await snap(pg, 'plan'); await pg.click('#plInd'); await sleep(250); await pg.click('#sheet .li[data-id]'); await snap(pg, 'pick');
    await pg.click('#trPickOk'); await snap(pg, 'pick-done');
    // sezon sonu
    await pg.evaluate(() => { const k = window.FM.store.db.career; k.tw.open = false; k.league.week = k.league.fixtures.length; }); await go(pg, 'career', { tab: 'match', sub: 'table' }); await snap(pg, 'season-end'); await go(pg, 'home'); await snap(pg, 'season-home');
    // İngilizce
    await pg.evaluate(() => { const k = window.FM.store.db.career; k.league.week = 3; }); await go(pg, 'settings'); await pg.click('.seg.opt[data-k="lang"] [data-v="en"]'); await sleep(300); await snap(pg, 'en-settings');
    await go(pg, 'home'); await snap(pg, 'en-home'); await go(pg, 'career', { tab: 'club', sub: 'staff' }); await snap(pg, 'en-staff'); await go(pg, 'career', { tab: 'team' }); await snap(pg, 'en-team'); await go(pg, 'career', { tab: 'renew' }); await snap(pg, 'en-pool');
    await pg.click('tbody tr'); await snap(pg, 'en-player'); await go(pg, 'tactics', { level: 'deep' }); await snap(pg, 'en-deep'); await go(pg, 'mm'); await snap(pg, 'en-mm');
    await ctx.close(); }
  // 2) dik telefon: yan çevir
  { const { ctx, pg } = await open({ vp: { width: 390, height: 844 } }); await snap(pg, 'portrait'); await ctx.close(); }
  // 3) masaüstü ve tablet: ölçek
  { const { ctx, pg } = await open({ vp: { width: 1440, height: 900 }, dpr: 1, touch: false }); await go(pg, 'home'); await snap(pg, 'desk-home'); await go(pg, 'career', { tab: 'renew' }); await snap(pg, 'desk-pool'); await pg.click('#tFilter'); await snap(pg, 'desk-filter'); await ctx.close(); }
  { const { ctx, pg } = await open({ vp: { width: 1024, height: 768 }, dpr: 1 }); await go(pg, 'home'); await snap(pg, 'ipad-home'); await go(pg, 'career', { tab: 'team' }); await snap(pg, 'ipad-team'); await ctx.close(); }
  // 4) giriş pencereleri (sahte bulut)
  { const { ctx, pg } = await open({ save: false, cloud: '{"url":"https://example.invalid","anon":"x"}', mock: true });
    await snap(pg, 'auth-welcome'); await pg.click('#wSignup'); await snap(pg, 'auth-signup'); await pg.click('#mNo'); await pg.click('#wLogin'); await snap(pg, 'auth-login'); await pg.click('#aEmailBtn'); await snap(pg, 'auth-email');
    await pg.fill('#aEmail', 'a@b.co'); await pg.fill('#aPw', 'x'); await pg.click('#aGo'); await snap(pg, 'auth-error'); await ctx.close(); }
  // 5) hesapla tam akış (sahte bulut): kayıt -> e-posta kodu -> kulüp kurulumu -> ana menü -> ayarlar/hesap; sonra aynı hesapla başka cihazdan giriş
  { const mock = () => { const S = { h: [], session: null, rows: JSON.parse(localStorage.getItem('__rows') || '{}'), up: +(localStorage.getItem('__up') || 0) };
      const user = { id: 'u-1', email: 'deneme@example.com', app_metadata: { provider: 'email' }, identities: [{}] };
      const fire = (ev) => setTimeout(() => S.h.forEach((f) => f(ev, S.session)), 30);
      window.__S = S;
      window.__supabaseMock = { createClient: () => ({ auth: {
        getSession: async () => ({ data: { session: S.session } }), onAuthStateChange: (f) => { S.h.push(f); return {}; },
        signUp: async () => ({ data: { user, session: null }, error: null }),
        verifyOtp: async ({ token }) => { if (token !== '123456') return { error: { message: 'Token has expired or is invalid', code: 'otp_expired' } }; S.session = { user }; fire('SIGNED_IN'); return { error: null }; },
        signInWithPassword: async ({ password }) => { if (password !== 'dogru-sifre') return { error: { message: 'Invalid login credentials' } }; S.session = { user }; fire('SIGNED_IN'); return { error: null }; },
        resetPasswordForEmail: async () => ({ error: null }), resend: async () => ({ error: null }), updateUser: async () => ({ error: null }),
        signOut: async () => { S.session = null; fire('SIGNED_OUT'); return {}; } },
        from: () => ({ select: () => ({ eq: (_c, id) => ({ maybeSingle: async () => ({ data: S.rows[id] || null, error: null }) }) }),
          upsert: async (row) => { S.rows[row.profile] = { data: JSON.parse(JSON.stringify(row.data)), updated_at: row.updated_at }; S.up++; localStorage.setItem('__rows', JSON.stringify(S.rows)); localStorage.setItem('__up', String(S.up)); return { error: null }; } }) }) }; };
    const ctx = await br.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.addInitScript(() => { localStorage.setItem('fm.cloud', '{"url":"https://example.invalid","anon":"x"}'); }); await pg.addInitScript(mock);
    await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
    const scr = () => pg.evaluate(() => window.FM.R.screen); const chk = (n, c, x = '') => { console.log(c ? '  ✓' : '  ✗', n, x); if (!c) errs.push('akış: ' + n); };
    await pg.click('#wSignup'); await pg.fill('#aEmail', 'deneme@example.com'); await pg.fill('#aPw', 'dogru-sifre'); await pg.fill('#aPw2', 'baska'); await pg.click('#aGo'); await sleep(250); await snap(pg, 'acc-mismatch');
    await pg.fill('#aPw2', 'dogru-sifre'); await pg.click('#aGo'); await sleep(350); await snap(pg, 'acc-verify'); chk('kayıt: doğrulama penceresi', !!(await pg.$('#aResend')));
    if (await pg.$('#aCode')) { await pg.fill('#aCode', '000000'); await pg.click('#aGo'); await sleep(300); await snap(pg, 'acc-badcode'); await pg.fill('#aCode', '123456'); }
    await pg.click('#aResend'); await sleep(300); await snap(pg, 'acc-resent'); await pg.click('#aGo'); await sleep(900); chk('doğrulama sonrası kulüp kurulumu', (await scr()) === 'setup', await scr());
    await pg.fill('#cName', 'Bulut Spor'); await pg.click('#cNext'); await sleep(150); await pg.click('#cNext'); await sleep(150); await pg.click('#cOk'); await sleep(3200); chk('kurulumdan sonra ana menü', (await scr()) === 'home', await scr());
    await sleep(1900); chk('kayıt buluta yazıldı', (await pg.evaluate(() => window.__S.up)) > 0 && (await pg.evaluate(() => window.__S.rows['u-1'].data.account.club.name)) === 'Bulut Spor');
    await go(pg, 'settings', { sub: 'account' }); await snap(pg, 'acc-settings'); chk('ayarlar/hesap: e-posta görünür', /deneme@example\.com/.test(await pg.evaluate(() => document.getElementById('aBody').innerText)));
    await go(pg, 'profile'); await snap(pg, 'acc-profile');
    // çıkış ve yeniden giriş (yerel kayıt silinmiş gibi: başka cihaz)
    await go(pg, 'settings', { sub: 'account' }); const out = await pg.$('#cloudOut'); chk('çıkış düğmesi var', !!out);
    if (out) { await out.click(); await sleep(300); const y = await pg.$('#mOk'); if (y) { await y.click(); await sleep(400); } chk('çıkıştan sonra açılış ekranı', (await scr()) === 'login', await scr()); }
    await pg.evaluate(() => { localStorage.removeItem('fm.save.v1'); }); await pg.reload(); await pg.evaluate(() => document.fonts.ready); await sleep(500); chk('başka cihaz: açılış ekranı', (await scr()) === 'login', await scr());
    await pg.click('#wLogin'); await pg.click('#aEmailBtn'); await pg.fill('#aEmail', 'deneme@example.com'); await pg.fill('#aPw', 'dogru-sifre'); await pg.click('#aGo'); await sleep(1200);
    chk('girişte bulut kaydı geri geldi', (await scr()) === 'home' && (await pg.evaluate(() => window.FM.store.db.account && window.FM.store.db.account.club.name)) === 'Bulut Spor', await scr()); await snap(pg, 'acc-back');
    // şifremi unuttum
    await pg.evaluate(() => window.__S.session = null); await pg.evaluate(() => { localStorage.removeItem('fm.save.v1'); }); await pg.reload(); await sleep(500);
    if (await pg.$('#wLogin')) { await pg.click('#wLogin'); await pg.click('#aForgot'); await sleep(250); await snap(pg, 'acc-forgot'); }
    await ctx.close(); }
  // 6) yazı ölçeği %130 ve yüksek kontrast
  { const { ctx, pg } = await open();
    await pg.evaluate(() => { const s = window.FM.store.db.settings; s.textScale = 1.3; s.contrast = true; }); await go(pg, 'settings', { sub: 'access' }); await pg.click('.seg.opt[data-k="textScale"] [data-v="1.3"]'); await sleep(250); await snap(pg, 'big-settings');
    await go(pg, 'home'); await snap(pg, 'big-home'); await go(pg, 'career', { tab: 'team' }); await snap(pg, 'big-team'); await go(pg, 'career', { tab: 'renew' }); await snap(pg, 'big-pool'); await pg.click('tbody tr'); await snap(pg, 'big-player');
    await go(pg, 'career', { tab: 'match', sub: 'fixture' }); { const g = await pg.$('#sGo'); if (g) { await g.click(); await sleep(300); } } await pg.click('#aFoot [data-go="room"]'); await sleep(300); await snap(pg, 'big-room'); await go(pg, 'tactics', { level: 'mid' }); await snap(pg, 'big-mid'); await go(pg, 'mm'); await snap(pg, 'big-mm');
    await ctx.close(); }
  await br.close(); console.log('states bitti; errors:', errs.length ? [...new Set(errs)].slice(0, 6) : 'none');
})().catch((e) => { console.error('FAIL', String(e).split('\n').slice(0, 8).join(' | ')); process.exit(1); });
