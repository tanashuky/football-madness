// Sanal tuval ve yon: arayuz yalniz yatay tutulan telefon icin cizildi (ornek 844x390; 360-460 px yukseklik arasi olceksiz).
// Daha alcak ekranda (tarayici cubuklari, kucuk telefon) kuculur; tablet ve masaustunde buyur. Dokunmatik cihaz dik tutulursa
// "yan cevir" uyarisi cikar (iOS paketinde ekran zaten yataya kilitlidir; tarayicida kilit olmadigi icin uyari gerekir).
// Ekran klavyesi acilinca olcek degismez; yazilan alan klavyenin altinda kalirsa sahne yukari kayar.
const MIN_H = 360, MAX_H = 460, MIN_W = 640;
const root = () => document.documentElement.style;
let lastW = 0;
// guvenli alan degerleri (gercek piksel): CSS degiskenlerinden okunur (--sil, --sir, --sib)
let probe = null;
function insets() {
    try {
        if (!probe) {
            probe = document.createElement('div');
            probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:0 var(--sir) var(--sib) var(--sil)';
            document.body.appendChild(probe);
        }
        const c = getComputedStyle(probe);
        return [parseFloat(c.paddingLeft) || 0, parseFloat(c.paddingRight) || 0, parseFloat(c.paddingBottom) || 0];
    }
    catch (e) {
        return [0, 0, 0];
    }
}
function typing() {
    const a = document.activeElement;
    if (!a)
        return null;
    if (a.tagName === 'TEXTAREA')
        return a;
    if (a.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit', 'color'].includes(a.type))
        return a;
    return null;
}
export function fit(force = false) {
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h)
        return;
    const touch = window.matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('turn', h > w && touch);
    if (!force && typing() && Math.abs(w - lastW) < 2)
        return; // klavye acildi: yukseklik degisse de olcek ayni kalir
    lastW = w;
    let s = 1;
    if (h < MIN_H)
        s = h / MIN_H;
    else if (h > MAX_H)
        s = Math.max(1, Math.min(h / 390, w / 844)); // tablet, masaustu: 844x390 tasarim boyutu ekrana sigdirilir
    if (w / s < MIN_W)
        s = w / MIN_W; // dar pencere: genislige sigdir
    // kullanilabilir alan: centikli telefonda sag ve sol guvenli alan (47-62 px) ile alttaki cizgi (21 px) icerikten duser
    const [il, ir, ib] = insets();
    const uw = w / s - Math.max(il / s, 12) - Math.max(ir / s, 12), uh = h / s - Math.max(ib / s, 8);
    document.body.classList.toggle('short', uh < 372); // alcak ekran (ornegin 800x360 ya da 844x390 + alt cizgi): secim kutulari biraz kuculur
    document.body.classList.toggle('tight', uw < 700); // ust seritte sezon/hafta yazisi sigmaz (667x375)
    document.body.classList.toggle('narrow', uw < 760); // dar ekran (667x375 ya da centikli 844-874 px telefon): serit, sutunlar ve dugme daralir
    const r = root();
    r.setProperty('--s', s.toFixed(4));
    r.setProperty('--vw', (w / s).toFixed(2) + 'px');
    r.setProperty('--vh', (h / s).toFixed(2) + 'px');
}
function keyboard() {
    const vv = window.visualViewport;
    const stage = document.getElementById('stage');
    const el = typing();
    if (!vv || !el || !stage) {
        root().setProperty('--kb', '0px');
        if (stage)
            stage.style.marginTop = '';
        return;
    }
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    root().setProperty('--kb', kb.toFixed(0) + 'px');
    if (!stage.contains(el)) {
        stage.style.marginTop = '';
        return;
    }
    stage.style.marginTop = '';
    const d = el.getBoundingClientRect().bottom - (vv.offsetTop + vv.height - 10);
    stage.style.marginTop = d > 0 ? -Math.ceil(d) + 'px' : '';
}
export function installFit() {
    fit(true);
    window.addEventListener('resize', () => { fit(); keyboard(); });
    window.addEventListener('orientationchange', () => setTimeout(() => fit(true), 250));
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', keyboard);
        window.visualViewport.addEventListener('scroll', keyboard);
    }
    document.addEventListener('focusin', () => setTimeout(keyboard, 250));
    document.addEventListener('focusout', () => setTimeout(() => { keyboard(); if (!typing()) {
        window.scrollTo(0, 0);
        fit(true);
    } }, 120));
}
