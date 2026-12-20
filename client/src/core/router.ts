// Ekran yonlendirme: ad + baglam (ctx). go() gecer, back() mantiksal ust ekrana doner; tarayici/telefon geri tusu popstate ile baglidir.
// Her ekran bir fonksiyondur: ctx -> View. render() kabugu doldurur: sol gezinme seridi (tabs), ust serit (baslik, ikinci seviye
// sekmeler = subs, gostergeler = chips), govde (yan yana panolar) ve sag alttaki ana dugme (foot); after() ile olaylar baglanir.
import { Raw, $, html } from './html.js';
import { onLang, t } from './i18n.js';

export interface Tab { id: string; label: string | Raw; on?: boolean; badge?: number }
export interface View {
  title?: string | Raw; back?: boolean; html: Raw | string;
  tabs?: Tab[]; onTab?: (id: string) => void; // sol serit (kariyer)
  subs?: Tab[]; onSub?: (id: string) => void; // ust seritteki ikinci seviye sekmeler
  chips?: Raw | string; // ust seridin sagindaki gostergeler (verilmezse R.chips kancasi doldurur)
  foot?: Raw | string; // ana dugme: her ekranda sag altta, ayni boyda
  after?: (root: HTMLElement) => void; cls?: string;
  bare?: boolean; // ust serit yok (acilis)
  exit?: boolean; // ust seritte Cikis dugmesi (ana menu, ilk kulup kurulumu)
}
export type Screen = (ctx: any) => View;
const SCREENS: Record<string, Screen> = {};
// Gezinme modeli: gecmis yigini yok. Her ekranin mantiksal bir "ust" ekrani vardir (parentOf); Geri her zaman oraya gider.
// Yan ekranlar (Ayarlar, Profil, Oduller, Gorevler, Premium, Muze) nereden acildiysa oraya doner (R.ret).
export const R = { screen: '', ctx: {} as any, ret: null as null | { s: string; c: any }, guard: null as null | (() => boolean), key: '',
  chips: null as null | ((screen: string, hasTabs: boolean) => Raw | string) };
const SIDE = new Set(['settings', 'profile', 'rewards', 'missions', 'premium', 'museum']);
export function register(name: string, s: Screen) { SCREENS[name] = s; }
export function parentOf(s: string = R.screen, c: any = R.ctx): { s: string; c: any } | null {
  if (s === 'login' || s === 'home' || !s) return null;
  if (s === 'setup') return c && c.edit ? { s: 'profile', c: {} } : null;
  if (s === 'museum') return R.ret && R.ret.s !== 'museum' ? R.ret : { s: 'profile', c: {} };
  if (SIDE.has(s)) return R.ret || { s: 'home', c: {} };
  if (s === 'squad' || s === 'tactics') return c && c.from ? { s: 'room', c: c.from } : { s: 'career', c: { tab: 'team' } };
  if (s === 'player') return { s: 'career', c: { tab: 'renew' } };
  if (s === 'room') return c.kind === 'mm' ? { s: 'mm', c: { mine: c.mine, opp: c.tpl, diff: c.diff, minutes: c.minutes } } : { s: 'career', c: { tab: 'match' } };
  if (s === 'report') return c && c.rep && c.rep.kind === 'career' ? { s: 'career', c: { tab: 'match' } } : { s: 'home', c: {} };
  if (s === 'career' && c && c.tab === 'club' && c.sub === 'fac' && c.tree) return { s: 'career', c: { tab: 'club', sub: 'fac' } }; // tesis agaci -> tesisler
  return { s: 'home', c: {} }; // career, careerNew, mm
}
let armed = false; // tarayici gecmisinde tek nobetci kayit: telefonun geri tusu "ust ekran" olarak calisir
function arm() { if (armed) return; try { history.pushState({ fm: 1 }, ''); armed = true; } catch (e) {} }
// push parametresi eski cagrilarla uyum icin duruyor; gezinme modeli onu kullanmaz
export function go(name: string, ctx: any = {}, _push = true) {
  if (!SCREENS[name]) { console.warn('ekran yok', name); return; }
  if (SIDE.has(name) && !SIDE.has(R.screen) && R.screen) R.ret = { s: R.screen, c: R.ctx };
  if (name === R.screen && R.ctx && R.ctx.from && ctx.from === undefined) ctx = { ...ctx, from: R.ctx.from }; // ayni ekranda yeniden cizimde "nereden gelindi" korunur
  R.screen = name; R.ctx = ctx;
  if (parentOf()) arm();
  render();
}
export function back() { const p = parentOf(); if (p) go(p.s, p.c); }
export function home() { go('home', {}); }
window.addEventListener('popstate', () => {
  armed = false;
  if (R.guard && R.guard()) { arm(); return; } // mac, pencere ya da yan pano acik: geri tusu onu kapatir
  const p = parentOf(); if (p) go(p.s, p.c); // kok ekranda (ana menu) bir sonraki geri uygulamadan cikar
});
onLang(() => render());

const SCROLLERS = '.pane, .tblwrap, .scroll';
let token = 0;
export function render() {
  const sc = SCREENS[R.screen]; if (!sc) return;
  const mine = ++token;
  const v = sc(R.ctx);
  if (mine !== token) return; // ekran, cizim sirasinda baska ekrana yonlendirdi (ic ice render): eski gorunum yazilmaz
  const app = $('app')!; const B = document.body;
  B.className = B.className.replace(/\bscr-\S+/g, '').trim();
  B.classList.add('scr-' + R.screen);
  B.classList.toggle('bare', !!v.bare);
  if (v.cls) for (const c of v.cls.split(' ')) if (c) B.classList.add('scr-' + c);
  const hasTabs = !!(v.tabs && v.tabs.length);
  // sol serit
  const tabs = $('aTabs')!;
  if (hasTabs) {
    tabs.hidden = false;
    tabs.innerHTML = String(html`<button class="rhome" data-home="1" aria-label="Ana menü"></button><div class="rtabs">${v.tabs!.map((tb) => html`<button data-tab="${tb.id}" aria-selected="${tb.on ? 'true' : 'false'}"><span>${tb.label}</span>${tb.badge ? html`<i class="badge">${tb.badge}</i>` : ''}</button>`)}</div>`);
    tabs.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.dataset.home) home(); else if (v.onTab) v.onTab(b.dataset.tab!); };
  } else { tabs.hidden = true; tabs.innerHTML = ''; }
  app.classList.toggle('hasTabs', hasTabs);
  // ust serit: geri, baslik, ikinci seviye sekmeler, gostergeler
  const title = $('aTitle')!; if (v.title instanceof Raw) title.innerHTML = v.title.s; else title.textContent = v.title || ''; title.hidden = !v.title;
  ($('aBack') as HTMLButtonElement).hidden = v.back === false || !parentOf();
  const ex = $('aExit'); if (ex) { ex.hidden = !v.exit; const lab = ex.querySelector('span'); if (lab) lab.textContent = t('exit.title'); ex.setAttribute('aria-label', t('exit.title')); }
  const subs = $('aSubs')!;
  if (v.subs && v.subs.length) {
    subs.hidden = false;
    subs.innerHTML = String(html`${v.subs.map((tb) => html`<button role="tab" data-sub="${tb.id}" aria-pressed="${tb.on ? 'true' : 'false'}">${tb.label}${tb.badge ? html`<i class="badge">${tb.badge}</i>` : ''}</button>`)}`);
    subs.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b && v.onSub) v.onSub(b.dataset.sub!); };
  } else { subs.hidden = true; subs.innerHTML = ''; }
  $('aChips')!.innerHTML = String(v.chips !== undefined ? v.chips : R.chips ? R.chips(R.screen, hasTabs) : '');
  // sekmeler serite sigmiyorsa once sezon/hafta yazisi gizlenir; yine sigmazsa serit kayar ve secili sekme gorunur kalir
  const top = $('aTop')!; top.classList.remove('crowd'); subs.scrollLeft = 0;
  if (!subs.hidden) {
    if (subs.scrollWidth > subs.clientWidth + 1) top.classList.add('crowd');
    const on = subs.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on && subs.scrollWidth > subs.clientWidth + 1) subs.scrollLeft = Math.max(0, on.offsetLeft - 24); // .seg.subs konumlu: offsetLeft seride gore
  }
  // govde: ayni ekran (ve ayni sekme) yeniden cizilirken panolarin kaydirma konumu korunur; ekran degisince basa doner
  const key = R.screen + '|' + (R.ctx && R.ctx.tab || '') + '|' + (R.ctx && R.ctx.sub || '') + '|' + (R.ctx && R.ctx.level || '') + '|' + (R.ctx && R.ctx.id || '');
  const body = $('aBody')!;
  const keep = key === R.key ? [...body.querySelectorAll<HTMLElement>(SCROLLERS)].map((e) => [e.scrollTop, e.scrollLeft]) : null; R.key = key;
  body.innerHTML = String(v.html);
  if (keep) { const now = [...body.querySelectorAll<HTMLElement>(SCROLLERS)]; if (now.length === keep.length) now.forEach((e, i) => { e.scrollTop = keep[i][0]; e.scrollLeft = keep[i][1]; }); }
  const foot = $('aFoot')!; if (v.foot) { foot.hidden = false; foot.innerHTML = String(v.foot); } else { foot.hidden = true; foot.innerHTML = ''; }
  B.classList.toggle('hasFoot', !!v.foot);
  if (v.after) v.after(body);
}
// data-go="ekran" data-ctx='{"a":1}' ile basit gecisler (govde ve alt cubuk)
export function bindNav(root: HTMLElement) {
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-go]'); if (!b || !b.dataset.go) return;
    if ((b as HTMLButtonElement).disabled) return;
    e.preventDefault();
    let ctx = {}; try { ctx = b.dataset.ctx ? JSON.parse(b.dataset.ctx) : {}; } catch (err) { ctx = {}; }
    go(b.dataset.go, ctx, b.dataset.push !== '0');
  });
}
