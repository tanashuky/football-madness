// Öneri (20 Aralık akşam): maçta üst şerit yerine köşe blokları; saha tam yükseklikte. Gerçek istemci + öneri stili.
const { chromium } = require('playwright'); const fs = require('fs'); const BASE = 'http://127.0.0.1:8765/football-madness/app/'; const DIR = '/home/claude/design';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CSS = `
.mTop{display:contents}
.mTop .sc{position:absolute;top:calc(8px + var(--sit));left:calc(8px + var(--sil));flex-direction:column;gap:1px;padding:6px 8px;align-items:stretch;font-size:1.05em;width:76px;box-sizing:border-box}
.mTop .sc .tm{justify-content:flex-start}.mTop .sc .tm.b{flex-direction:row-reverse;justify-content:flex-end}
.mTop .sc b{text-align:center;font-size:1.5em;line-height:1.05}
.mTop .clk{position:absolute;top:calc(104px + var(--sit));left:calc(8px + var(--sil));width:76px;box-sizing:border-box;text-align:center;padding:4px 6px}
.mTop .wxc{position:absolute;top:calc(142px + var(--sit));left:calc(8px + var(--sil))}
.mTop .right{position:absolute;top:calc(8px + var(--sit));right:calc(8px + var(--sir));margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;width:92px}
.mTop .right #mPause{grid-column:1/3;grid-row:1;width:100%;height:44px;font-size:1.2em}
.mTop .right .ment{grid-column:1/3;grid-row:2;justify-content:space-between}
.mTop .right .ment span{min-width:0;flex:1;font-size:.86em}.mTop .right .ment .ib{width:24px}
.mTop .right #mLayer,.mTop .right #mCam{width:100%}
.mTicker{top:auto;bottom:calc(8px + var(--sib));left:50%;transform:translateX(-50%)}
`;
(async () => { const br = await chromium.launch(); const save = JSON.parse(fs.readFileSync(DIR + '/save.json', 'utf8')); const W = 896, H = 414, ins = [48, 48, 21];
  const shot = async (name, cam, css) => {
    const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await ctx.newPage();
    await pg.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('fm.cloud', '{"off":true}'); }, save);
    await pg.addInitScript((ins) => { const add = () => { if (!document.documentElement) return false; const st = document.createElement('style'); st.textContent = `html:root{--sil:${ins[0]}px !important;--sir:${ins[1]}px !important;--sib:${ins[2]}px !important}`; document.documentElement.appendChild(st); return true; }; if (!add()) { const mo = new MutationObserver(() => { if (add()) mo.disconnect(); }); mo.observe(document, { childList: true }); } }, ins);
    await pg.goto(BASE); await pg.evaluate(() => document.fonts.ready); await sleep(400);
    await pg.evaluate((cam) => { const s = window.FM.store.db.settings; s.mode = 'team'; s.cam = cam; window.FM.go('mm', {}); }, cam); await sleep(300);
    await pg.click('#mmGo'); await pg.waitForSelector('#rStart'); await pg.click('.seg.opt[data-k="mode"] [data-v="team"]'); await sleep(100); await pg.click('#rStart'); await pg.waitForSelector('#mPause');
    if (css) await pg.addStyleTag({ content: CSS });
    await sleep(6000); await pg.screenshot({ path: `${DIR}/shots3/oneri-saha-${name}.png` });
    console.log(name, await pg.evaluate(() => window.FM.sim.state().t.toFixed(1))); await ctx.close(); };
  await shot('bugun', 'full', false); await shot('oneri', 'full', true); await shot('oneri-yakin', 'near', true);
  await br.close(); })();
