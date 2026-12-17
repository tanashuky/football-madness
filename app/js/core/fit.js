// Sanal tuval ve yon: arayuz yalniz yatay tutulan telefon icin cizildi (ornek 844x390; 360-460 px yukseklik arasi olceksiz).
// Daha alcak ekranda (tarayici cubuklari, kucuk telefon) kuculur; tablet ve masaustunde buyur. Dokunmatik cihaz dik tutulursa
// "yan cevir" uyarisi cikar (iOS paketinde ekran zaten yataya kilitlidir; tarayicida kilit olmadigi icin uyari gerekir).
// Ekran klavyesi acilinca olcek degismez; yazilan alan klavyenin altinda kalirsa sahne yukari kayar.
const MIN_H = 360, MAX_H = 460, MIN_W = 640;
const root = () => document.documentElement.style;
let lastW = 0;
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
    document.body.classList.toggle('short', h / s < 380); // alcak ekran (ornegin 800x360): secim kutulari biraz kuculur
    document.body.classList.toggle('narrow', w / s < 740); // kucuk telefon (ornegin 667x375): sutunlar ve dugme daralir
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
