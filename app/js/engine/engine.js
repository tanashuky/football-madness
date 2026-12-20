// Football Madness - mac motoru prototipi
// Bagimsiz, deterministik, ekrandan habersiz. Ayni kod sunucuda, tarayicida ve simulasyon aracinda calisir.
export const RULE_TEMPLATES = [
    { id: 'counterpress', label: 'Karşı pres', when: [{ kind: 'lost', where: 'oppHalf' }], then: { tactic: { press: 2 }, duration: 6 }, cooldown: 0 },
    { id: 'chase', label: 'Geriden gelme', when: [{ kind: 'score', rel: 'behind' }, { kind: 'minute', from: 70 }], then: { tactic: { line: 2, press: 2, fb: 2, cm: 2, runs: 2, tempo: 2 } } },
    { id: 'protect', label: 'Sonucu koru', when: [{ kind: 'score', rel: 'ahead' }, { kind: 'minute', from: 80 }], then: { tactic: { line: 0, press: 0, tempo: 0, fb: 0, cm: 0, compact: 0 } } },
    { id: 'tired', label: 'Yorgunluk: blok', when: [{ kind: 'stamina', below: 45 }], then: { tactic: { press: 0, tempo: 0 } } },
    { id: 'opp10', label: 'Rakip 10 kişi: yüklen', when: [{ kind: 'redCard', who: 'them' }], then: { tactic: { line: 2, width: 2, press: 2 } } },
    { id: 'us10', label: '10 kişi: derin blok', when: [{ kind: 'redCard', who: 'us' }], then: { tactic: { line: 0, press: 0, compact: 0, style: 2 } } },
    { id: 'secondball', label: 'İkinci top', when: [{ kind: 'oppGkLong' }], then: { tactic: { cm: 0 }, duration: 8 }, cooldown: 0 },
    { id: 'earlylead', label: 'Erken gol: sakin', when: [{ kind: 'score', rel: 'ahead' }, { kind: 'minute', to: 20 }], then: { tactic: { tempo: 0, press: 1 }, duration: 600 } },
    { id: 'late-level', label: 'Son 10 dk: risk', when: [{ kind: 'score', rel: 'level' }, { kind: 'minute', from: 80 }], then: { tactic: { runs: 2, cm: 2, fb: 2 } } },
    { id: 'h2tempo', label: 'İkinci yarı tempo', when: [{ kind: 'minute', from: 45 }, { kind: 'score', rel: 'level' }], then: { tactic: { tempo: 2 } } },
];
export const RULES_MAX = 4;
// bot: zorluga gore kural sayisi (Amator 0, Yari pro 1, Pro 2, Dunya klasi 3, Efsane 4)
export function botRules(n) { return ['counterpress', 'chase', 'protect', 'tired'].slice(0, clamp(n, 0, 4)).map((id) => RULE_TEMPLATES.find((r) => r.id === id)); }
// ---------- Ayar katsayilari (veri olarak; LiveOps'tan degistirilebilir) ----------
export const DBG = {};
const dbg = (k) => (DBG[k] = (DBG[k] ?? 0) + 1);
export const P = {
    dt: 0.1, // tick (fiziksel saniye); motor 2.0 ile tek adim suresi (izleme ve oynama ayni)
    clockRate: 6, // fiziksel saniye basina oyun saati saniyesi
    // --- fiziksel top ---
    ballFric: 0.45, // yerde hiz kaybi (1/s): hiz ustel azalir, v0 ile yaklasik v0/0,45 m yol
    ballAir: 0.04, // havada hafif direnc (1/s)
    ballRest: 0.55, // sekmede dikey hiz orani
    ballBounceFric: 0.8, // sekmede yatay hiz orani
    passEnd: 6, // pasin aliciya varis hizi (m/s); baslangic hizi = bu + surtunme x mesafe
    kickMax: 30, // en sert vurus (m/s)
    ctrlSpeed: 19, // bu hizin ustundeki top ayakla kontrol edilemez: sekerek uzaklasir (blok)
    reach: 0.9, // oyuncunun topa ulasma yaricapi (m)
    ballR: 0.11, // top yaricapi (m)
    postW: 0.12, // direk kalinligi (m)
    gkHoldR: 6, // elinde top tutan kaleciye rakip yaklasma mesafesi (m)
    rotGain: 6, // rotasyon: kaydirma icin gereken toplam mesafe kazanci (m)
    rotDelay: 0.6, // rotasyon kararinin uygulanma gecikmesi (s, U 100)
    rotBackDelay: 0.3, // top kaybinda tabana donus gecikmesi (s, U 100)
    rotPeriod: 7, // etkin rotasyon: en az bu kadar sure sonra yeni cevirme (s)
    rotProb: 0.5, // etkin rotasyon: periyot dolunca her 0,5 s kontrolde cevirme olasiligi
    rotHold: 6, // cevirmeden sonra tepkisel (mesafe) kuralin beklemesi (s)
    wideThreat: 0.02, // kanat kanalinin son ucteki pas degeri
    wideStretch: [1.0, 1.12, 1.2], // hucumda kanat/bek genislik carpani (dar/normal/genis)
    lineOutR: 9, // cizgiye bu kadar yakin mudahalede top disari dogru acilabilir (m)
    lineOutP: 0.7, // ... olasiligi
    wideHoldK: 0.08, // hucumda kanat/bek topa dogru yanal kayma orani (merkez 0,32)
    markReacq: 1.0, // adam markaji: adam bolgeden cikinca yeni adam aramadan once pesinden gitme suresi (s, okuma B ile 0,6-1,6x)
    gkHandVz: 7, // elden uzun vurusun en az dikey hizi (m/s)
    headZ: [1.2, 2.35], // kafa/gogus yuksekligi araligi (m): bunun ustu kimseye ulasmaz
    gkReach: 1.4, // kalecinin topa ulasma yaricapi (m); dalista uzar
    gkDive: 2.4, // kalecinin sut aninda en fazla uzanma (m)
    gkCatch: 17, // bu hizin altindaki topu kaleci tutar, ustunu cıkartir (celer)
    kickCd: 0.6, // vuran oyuncu bu sure topa yeniden dokunamaz (s)
    kickErr: 0.04, // vurus aci hatasi tabani (radyan, 1 sigma); guc orani ve baski ile olceklenir
    kickErrPress: 0.5, // baski basina ek hata orani
    shotErr: 0.13, // sut aci hatasi tabani (radyan)
    shotDistErr: 0.35, // mesafeyle buyuyen sut hatasi: 12 m otesinde her 10 m icin aci hatasi +%35, dikey hata da buyur (mimari 2.1)
    shotSpeed: 24, // sut hizi tabani (m/s)
    reactOpp: 0.5, // rakibin yeni vurulan topa tepki suresi (s)
    reactMate: 0.25, // hedeflenmemis takim arkadasinin tepki suresi
    tackleRate: 0.22, // temas mesafesinde mudahale denemesi (1/s), baskiyla artar
    accel: 12, // oyuncu ivmesi (m/s2): durdugu yerden tam hiza ~0,6 s, 180 derece donus hiz kaybi
    sprintDrain: 0.12, // sprintte (insan ve bot) saniye basina kondisyon kaybi, 15 dakikalik olcekte; baska surede sprintLoss olcekler
    contestWin: 0.25, // sahipsiz top mucadelesi penceresi (s): bu kadar yakin yetisenler mucadele eder
    contestLate: 0.8, // pencere icinde gec kalanin agirlik kaybi (penceren sonunda)
    contestTackle: 1.25, // pencerede Mudahale basanin agirlik carpani
    contestSlide: 1.4, // pencerede Kaydir basanin agirlik carpani (faul riski yuksek)
    contestSlope: 1.35, // agirlik oraninin etkisi (ln oran carpani)
    gkOutRange: 22, // kaleci birebirde tasiyici bu kadar yakinsa cikar (m)
    gkOutK: 0.4, // cikis mesafesi = tasiyici mesafesi x bu
    gkOutMax: 8, // en cok bu kadar acilir (m)
    gkRushZone: 35, // kullanici kaleci cikisi yalniz top kendi kalesine bu kadar yakinken (m)
    gkRushMax: 25, // kullanici kaleci cikisinda kale cizgisinden en cok bu kadar uzaklasir (m)
    leadBase: 0.6, // top surerken topun ayaktan onde durusu (m) + hizla artan pay
    leadSpeed: 0.09,
    tackleReach: 1.5, // mudahale icin azami mesafe (m)
    sepD: 2.0, // oyuncular arasi asgari mesafe (m); top sahibi-rakip haric
    offBallUrg: 0.65,
    thruRace: 2.5, // ara pasta kosu yarisinin keskinligi (sn farkina gore)
    thruReact: 0.4, // savunmacinin ara pasa tepki suresi (sn)
    transReact: 0.3, // gecis aninda (top yeni el degistirdiyse) ek tepki suresi
    transWin: 4, // gecis penceresi (fiziksel sn)
    thruMinX: 58, // ara pas hedefi en az bu kadar ileride olmali (hucum ucuncu bolgesine yakin)
    thruSpeed: 14,
    lobCost: 0.06, // havadan (asirtma) ara pasin isabet bedeli // ara pasin top hizi (m/s); kosucuya gore agirlik verilir
    thruV: 0.06, // ara pas hedefinin deger carpani (kosuda ilk kontrol riski)
    fatK: 0.15, // kondisyon tukendiginde en fazla guc/hiz kaybi
    fatPow: 1.4, // kaybin egriligi
    oneOnOne: 2.0,
    shakeM: 2.2, // topsuz oyuncunun markajdan siyrilma mesafesi (m) // kaleciyle karsi karsiya kalan oyuncunun gol beklentisi carpani
    gkSmother: 0.3, // kalecinin ceza sahasinda topa cikma denemesi (tick basina)
    gkSmotherBonus: 0.05, // kalecinin topa atlamada ek sansi (calimci forvet bunu asar)
    runsGap: [2.8, 1.8, 0.6], // forvetin son savunma cizgisine uzakligi (m), kosu tipine gore
    runsOff: [0.015, 0.045, 0.22], // ara pasta ofsayt riski, kosu tipine gore
    runsHead: [-0.05, 0, 0.2], // kosuya erken cikma avantaji (sn)
    passOff: 0.25, // normal paslarda ofsayt riski = runsOff x bu oran (cizgiye yakin forvete ileri pas)
    trapOff: 0.07, // ofsayt tuzaginin ek ofsayt riski (taktik kapasite 60'ta)
    trapReact: 0.35, // tuzak tutmazsa savunmanin gec kalmasi (sn)
    respect: 1.0,
    openGain: 9, // bos alanda top surmenin degerlendirilen ilerleme mesafesi (m)
    openDribble: 0.93, // onu bos oyuncu topla neredeyse tam hizda kosar
    transUrg: 0.85,
    lineMid: 0.5, // savunma hatti ayarinin orta sahaya yansima orani
    behindTry: 0.4, // arkadan mudahale deneme orani
    behindWin: 0.6, // arkadan mudahale basari orani
    behindFoul: 1.8, // arkadan mudahale faul orani // gecislerde kosu hizi orani // onu bos tasiyicinin hiz orani
    compactLen: [0.88, 1, 1.12], // hat arasi mesafe carpani
    fbUp: [3, 10, 16], // beklerin hucumda one cikisi (m)
    cmUp: [-4, 0, 9], // merkez orta sahanin hucumda one cikisi (m)
    roleFat: [0.92, 1, 1.12], // rol kosu miktarina gore yorulma // riskli kosulara karsi savunmanin geri cekilmesi (m)
    subsMax: 5, // mac basi degisiklik hakki
    adaptMin: 5, // mac ici taktik degisikliginden sonra uyum suresi (oyun dakikasi); bu surede T -10
    readEvery: 15, // rakibi okuma araligi (oyun dakikasi)
    readShift: 3, // okuma dogruysa savunmanin kanada kaymasi / hattin geri cekilmesi (m)
    reachT: 0.4, // ince adimda mudahale menzili zaman ufku (s): kaba adimdaki (0,5 s) erisimi korur
    fineAtt: 0.3, // ince adimda mudahale deneme olasiligi duzeltmesi (menzil genisleyince arkadan/yandan denemeler artar)
    userRestartLimit: 6, // kullanici duran topta / kaleci elinde bu kadar bekleyince yapay zeka oynar (s)
    userIdleLimit: 8, // acik oyunda girdisiz bekleme siniri (s)
    userSetPieceLimit: 10, // kullanici korner / serbest vurus / penaltida bu kadar bekleyince yapay zeka kullanir (s)
    subTiredK: 38, // bu kondisyonun altindaki oyuncu 60. dakikadan sonra degistirilir
    // dakikalik sakatlik riski: k>=60, 40-59, 20-39, <20. 20 Aralik 2026'da indirildi (eski: 0,0001 / 0,0004 / 0,0012 / 0,003: takim basina macta 0,22, kullanici
    // depar atinca daha cok); ayrica bir macta takim basina en cok injuryMax sakatlik
    injuryRisk: [0.00004, 0.00012, 0.0004, 0.001], injuryMax: 1,
    pressFat: [0.9, 1.0, 1.5], // pres seviyesine gore yorulma carpani
    tempoHold: [1.15, 1.0, 0.85], // tempoya gore top tutma suresi carpani
    crossShot: 0.5, // ceza sahasinda alinan ortanin dogrudan kafa/vole ile bitirilme orani
    headerK: 0.7, // kafa/vole bitirisin gol olasiligi carpani
    holdMin: 0.7, // top alan oyuncunun ilk dokunus/bakis suresi (fiziksel sn)
    holdVar: 0.5,
    duelSlope: 1.35, // ikili mucadelelerde guc oraninin etkisi (ln oran carpani)
    passSlope: 1.25, // pas isabetinde guc oraninin etkisi
    shotSlope: 0.75, // sut kalitesinde sutcu/kaleci oraninin etkisi
    xgScale: 1.11, // akan oyun gol olasiligi carpani (baseXg gercek xG olcegindedir)
    shotBias: 0.0,
    shotW: 0.85, // sut kararinin agirligi (hacim ayari)
    safePass: 0.011, // pas seciminde guvenlik egilimi (beklenen deger birimi, isabet olasiligi basina)
    playSpeed: 1, // oynama hizi (1,3 = %30 hizli): tepki pencereleri gercek saniye sabit kalsin diye oyun saniyesine bununla cevrilir
    gkSaveBase: 0.85, // kaleci kurtaris tabani
    gkFarSave: 0, // uzak suttan (18-32 m) ek kurtaris (kalibrasyon 2)
    pressLineUp: 4, // yuksek preste hattin yukari cikisi (m, uyum/100 ile)
    unfamiliarFat: 1.35, // aliskin olunmayan doktrinde 50. dk sonrasi yorulma carpani
    runsMask: 'bf', // etkin kosu turleri: 'b' arkaya, 'f' ayaga, 'w' kanada; bos = hepsi. 2 Kasim: ayaga acildi (100 mac: gol 2,43 -> 2,54, pas isabeti +0,5); kanada kosu pas yolu kosuluyla sinanacak
    thinkSim: 0, // dusunen bot adaylari ic simulasyonla dogrulasin mi (0: sezgisel puan; 1: kisa mac simulasyonu - sunucu/test)
    thinkSimMin: 12, // ic simulasyon suresi (oyun dk)
    thruAirPower: 0.7, // kullanici ara pasi bu gucun ustunde havadan (asirtma)
    thruAirDist: 28, // ya da nisan bu mesafeden uzunsa (m)
    tackleLoose: 0.5, // kazanilan mudahalede topun acilma (sahipsiz kalma) orani
    stepUp: 1.8, // ofsayt duellosunda savunmacinin erken adimi (m, G*B ile)
    timingErr: 1.5, // forvetin cizgi zamanlama hatasi (m, (1-B) ile)
    trackB: 0.55, // bu beklentinin altindaki savunmaci yem kosusunu takip eder
    shapeTrans: 2, // sekil gecisi taban suresi (s); savunmaya donus yarisi; 0 = aninda (test)
    letBallOut: 1, // cikan topu avantajli tarafin birakmasi (0 kapali)
    longShotMax: 36, // bu mesafeden uzaga akan oyunda sut dusunulmez (m)
    longShotBias: 0.05, // bos alanda uzaktan sut egilimi (EV puani; 28 m'ye kadar tam, longShotMax'ta sifir)
    minShotXg: 0.012, // bu ham xG'nin altindaki pozisyondan sut dusunulmez (~27 m merkez)
    maxShotP: 0.7, // akan oyunda tek sutun en yuksek gol olasiligi
    onTargetBase: 0.26, // blok olmayan sutun isabetli olma tabani (+1,2 x gol olasiligi)
    takeOnK: 1.6,
    takeOnFoul: 1.0, // birebirde kaybeden savunmacinin faul carpani (calim anında faul daha seyrek)
    pressXg: 0.25,
    blockP: 0.45, // sut yolundaki savunmacinin blok olasiligi (tam onundeyse)
    tackleBase: 0.07, // tick basina mudahale denemesi tabani
    tackleWin: -0.35, // esit gucte mudahale basarisinin logit tabani
    noise: 0.006, // karar hata payi tabani
    passSpeed: 19,
    passBase: 0.99, // pas isabeti tabani
    passD: 0.0045, // metre basina isabet kaybi
    interceptK: 0.62,
    outOfPlay: 0.45,
    foulBase: 0.06,
    cornerFromSave: 0.5, // kurtaristan korner (gerisi kalecide kalir)
    cornerFromMiss: 0.15, // isabetsiz sutun savunmaciya carpip kornere cikmasi
    cornerFromBlock: 0.25,
    cornerFromInt: 0.25, // hucum ucuncu bolgede kesilen pasin kornere cikmasi (oyun disina ciktiysa)
    inBoxFoul: 0.2, // ceza sahasinda faul olasiligi carpani (savunmacilar daha dikkatli)
    spBoxN: [3, 5, 7], // duran topta ceza sahasina giren oyuncu sayisi
    fkCrossHeader: 0.45, // ceza sahasina atilan serbest vurusta kafa sansi (korner gibi)
    cornerHeaderChance: 0.4,
    cornerHeaderP: 0.19, // kornerde kafa vurusunun gol olasiligi (esit hava gucunde, carpanlar oncesi)
    fkP: 0.08, // merkezden 22 m direkt serbest vurusun gol olasiligi
    penaltyP: 0.78,
};
// ---------- Yardimcilar ----------
export function mulberry32(a) {
    return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const L = 105;
const W = 68;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sigmoid = (z) => 1 / (1 + Math.exp(-z));
const hyp = Math.hypot;
function gauss(rng) {
    const u = Math.max(rng(), 1e-9);
    const v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
// Hucum cercevesi: takim her zaman x=105'e hucum ediyormus gibi
// ikinci yarida takimlar taraf degistirir: cerceve donusumu yariya gore yapilir
let FLIP = false;
let FACE_DT = 0.1; // bakis yonu yumusatmasi icin gecerli adim suresi (step() ayarlar)
const eff = (side) => (FLIP ? (1 - side) : side);
function toFrame(side, x, y) {
    return eff(side) === 0 ? [x, y] : [L - x, W - y];
}
function fromFrame(side, x, y) {
    return eff(side) === 0 ? [x, y] : [L - x, W - y];
}
// ---------- Metrik formulleri (Metrik sekmesi) ----------
export function teamFactor(t) {
    return 0.7 + (0.3 * (0.45 * t.U + 0.3 * t.T + 0.25 * t.F)) / 100;
}
export function moraleMult(t) {
    return 0.88 + (0.17 * clamp(t.M, 20, 100)) / 100;
}
export function fatigueMult(y) {
    return 1 - 0.25 * Math.pow(clamp(y, 0, 100) / 100, 1.5);
}
export function homeBonus(t) {
    if (!t.home)
        return 0;
    const tm = t.TM ?? 55;
    const lvl = t.stadium ?? 1;
    const dol = Math.min(1, 0.35 + (0.65 * tm) / 100);
    return 0.01 + 0.04 * dol * (0.5 + 0.05 * lvl);
}
export function playerEG(t, p) {
    return p.gg * teamFactor(t) * moraleMult(t) * fatigueMult(p.fatigue ?? 20) * (1 + homeBonus(t));
}
// ---------- Formasyonlar (hucum cercevesi, top merkezdeyken) ----------
const FORMATIONS = {
    '4-3-3': [
        [4, 34],
        [30, 9], [22, 26], [22, 42], [30, 59],
        [38, 34], [47, 21], [47, 47],
        [64, 10], [70, 34], [64, 58],
    ],
    '4-4-2': [
        [4, 34],
        [30, 9], [22, 26], [22, 42], [30, 59],
        [39, 27], [39, 41], [50, 10], [50, 58],
        [66, 28], [66, 40],
    ],
    '4-2-3-1': [
        [4, 34],
        [30, 9], [22, 26], [22, 42], [30, 59],
        [36, 27], [36, 41],
        [58, 10], [56, 34], [58, 58],
        [70, 34],
    ],
    '3-5-2': [
        [4, 34],
        [20, 18], [18, 34], [20, 50],
        [40, 7], [34, 34], [46, 22], [46, 46], [40, 61],
        [66, 28], [66, 40],
    ],
    '5-3-2': [
        [4, 34],
        [27, 6], [20, 21], [18, 34], [20, 47], [27, 62],
        [40, 23], [35, 34], [40, 45],
        [64, 28], [64, 40],
    ],
    // 1 Kasim: ek formasyonlar (Taktik 2.0; savunma sekli; hucum sekli doktrinden turetilir)
    '4-1-4-1': [
        [4, 34],
        [30, 9], [22, 26], [22, 42], [30, 59],
        [36, 34],
        [50, 10], [46, 25], [46, 43], [50, 58],
        [68, 34],
    ],
    '4-3-1-2': [
        [4, 34],
        [30, 9], [22, 26], [22, 42], [30, 59],
        [38, 34], [44, 21], [44, 47],
        [56, 34],
        [66, 27], [66, 41],
    ],
    '3-4-3': [
        [4, 34],
        [20, 18], [18, 34], [20, 50],
        [38, 7], [36, 25], [36, 43], [38, 61],
        [64, 12], [70, 34], [64, 56],
    ],
    '4-2-2-2': [
        [4, 34],
        [30, 9], [22, 26], [22, 42], [30, 59],
        [36, 26], [36, 42],
        [54, 16], [54, 52],
        [66, 27], [66, 41],
    ],
    '5-4-1': [
        [4, 34],
        [27, 6], [20, 21], [18, 34], [20, 47], [27, 62],
        [44, 10], [38, 26], [38, 42], [44, 58],
        [66, 34],
    ],
    '3-4-2-1': [
        [4, 34],
        [20, 18], [18, 34], [20, 50],
        [38, 7], [36, 25], [36, 43], [38, 61],
        [58, 22], [58, 46],
        [70, 34],
    ],
    '4-4-1-1': [
        [4, 34],
        [30, 9], [22, 26], [22, 42], [30, 59],
        [39, 27], [39, 41], [50, 10], [50, 58],
        [58, 34],
        [68, 34],
    ],
};
// formasyon -> mevkiler ve forma numaralari (sira FORMATIONS ile ayni)
const FORM_POS = {
    '4-3-3': ['GK', 'FB', 'CB', 'CB', 'FB', 'DM', 'CM', 'CM', 'W', 'ST', 'W'],
    '4-4-2': ['GK', 'FB', 'CB', 'CB', 'FB', 'CM', 'CM', 'W', 'W', 'ST', 'ST'],
    '4-2-3-1': ['GK', 'FB', 'CB', 'CB', 'FB', 'DM', 'DM', 'W', 'CM', 'W', 'ST'],
    '3-5-2': ['GK', 'CB', 'CB', 'CB', 'FB', 'DM', 'CM', 'CM', 'FB', 'ST', 'ST'],
    '5-3-2': ['GK', 'FB', 'CB', 'CB', 'CB', 'FB', 'CM', 'DM', 'CM', 'ST', 'ST'],
    '4-1-4-1': ['GK', 'FB', 'CB', 'CB', 'FB', 'DM', 'W', 'CM', 'CM', 'W', 'ST'],
    '4-3-1-2': ['GK', 'FB', 'CB', 'CB', 'FB', 'DM', 'CM', 'CM', 'CM', 'ST', 'ST'],
    '3-4-3': ['GK', 'CB', 'CB', 'CB', 'FB', 'CM', 'CM', 'FB', 'W', 'ST', 'W'],
    '4-2-2-2': ['GK', 'FB', 'CB', 'CB', 'FB', 'DM', 'DM', 'W', 'W', 'ST', 'ST'],
    '5-4-1': ['GK', 'FB', 'CB', 'CB', 'CB', 'FB', 'W', 'CM', 'CM', 'W', 'ST'],
    '3-4-2-1': ['GK', 'CB', 'CB', 'CB', 'FB', 'CM', 'CM', 'FB', 'CM', 'CM', 'ST'],
    '4-4-1-1': ['GK', 'FB', 'CB', 'CB', 'FB', 'CM', 'CM', 'W', 'W', 'CM', 'ST'],
};
const FORM_NUM = {
    '4-3-3': [1, 3, 4, 5, 2, 6, 8, 10, 11, 9, 7],
    '4-4-2': [1, 3, 4, 5, 2, 6, 8, 11, 7, 9, 10],
    '4-2-3-1': [1, 3, 4, 5, 2, 6, 8, 11, 10, 7, 9],
    '3-5-2': [1, 4, 5, 6, 3, 8, 10, 7, 2, 9, 11],
    '5-3-2': [1, 3, 4, 5, 6, 2, 8, 7, 10, 9, 11],
    '4-1-4-1': [1, 3, 4, 5, 2, 6, 11, 8, 10, 7, 9],
    '4-3-1-2': [1, 3, 4, 5, 2, 6, 8, 7, 10, 9, 11],
    '3-4-3': [1, 4, 5, 6, 3, 8, 10, 2, 11, 9, 7],
    '4-2-2-2': [1, 3, 4, 5, 2, 6, 8, 11, 7, 9, 10],
    '5-4-1': [1, 3, 4, 5, 6, 2, 11, 8, 10, 7, 9],
    '3-4-2-1': [1, 4, 5, 6, 3, 8, 7, 2, 10, 11, 9],
    '4-4-1-1': [1, 3, 4, 5, 2, 8, 6, 11, 7, 10, 9],
};
export const FORMATION_LIST = Object.keys(FORM_POS);
// Doktrinler: eksik talimatlari doldurur; attK hucum seklinin cesareti (1 = dengeli), wingIn kanatlarin ice katma orani, stUp forvetin ek cikisi
export const DOCTRINES = {
    gegenpress: { label: 'Gegenpress', tactic: { press: 2, line: 2, style: 1, tempo: 2, width: 1, compact: 0, fb: 2, cm: 2, wing: 1, runs: 1 }, attK: 1.1, wingIn: 0.75, stUp: 2 },
    bus: { label: 'Otobüs', tactic: { press: 0, line: 0, style: 2, tempo: 0, width: 0, compact: 0, fb: 0, cm: 0, wing: 0, runs: 0 }, attK: 0.6, wingIn: 0.9, stUp: 0 },
    possession: { label: 'Kısa pas', tactic: { press: 1, line: 1, style: 0, tempo: 0, width: 2, compact: 1, fb: 1, cm: 1, wing: 1, runs: 0 }, attK: 1.0, wingIn: 0.7, stUp: 0 },
    counter: { label: 'Kontra', tactic: { press: 0, line: 0, style: 2, tempo: 2, width: 1, compact: 0, fb: 0, cm: 1, wing: 0, runs: 2 }, attK: 0.8, wingIn: 0.85, stUp: 6 },
    direct: { label: 'Uzun top', tactic: { press: 1, line: 1, style: 2, tempo: 1, width: 1, compact: 1, fb: 1, cm: 2, wing: 0, runs: 1 }, attK: 0.9, wingIn: 0.9, stUp: 4 },
    wings: { label: 'Kanat oyunu', tactic: { press: 1, line: 1, style: 1, tempo: 1, width: 2, compact: 1, fb: 2, cm: 1, wing: 0, runs: 1 }, attK: 1.05, wingIn: 1.0, stUp: 2 },
    balanced: { label: 'Dengeli', tactic: { press: 1, line: 1, style: 1, tempo: 1, width: 1, compact: 1, fb: 1, cm: 1, wing: 0, runs: 1 }, attK: 1.0, wingIn: 0.85, stUp: 0 },
};
export const DOCTRINE_LIST = Object.keys(DOCTRINES);
// doktrin: tactic'teki bos alanlari doktrinin varsayilanlariyla doldurur (acik verilen degerler korunur)
export function applyDoctrine(t) {
    const d = t.doctrine ? DOCTRINES[t.doctrine] : null;
    if (!d)
        return t;
    const out = { ...d.tactic, ...t };
    for (const k of Object.keys(d.tactic))
        if (t[k] === undefined)
            out[k] = d.tactic[k];
    return out;
}
// hucum sekli: savunma seklinden mevkiye gore turetilir (dengeli doktrin); attK cesaret, wingIn kanat ice katma, stUp forvet
export function attackShapeOf(def, pos, doctrine) {
    const d = doctrine ? DOCTRINES[doctrine] : DOCTRINES.balanced;
    const up = { GK: 0, CB: 1, FB: 8, DM: 2, CM: 4, W: 4, ST: 3 };
    return def.map(([x, y], i) => {
        const p = pos[i];
        if (p === 'GK')
            return [x, y];
        let nx = x + up[p] * d.attK + (p === 'ST' ? d.stUp : 0);
        let ny = y;
        if (p === 'W')
            ny = 34 + (y - 34) * d.wingIn;
        if (p === 'FB')
            ny = 34 + (y - 34) * 1.08;
        return [clamp(nx, 4, 92), clamp(ny, 3, 65)];
    });
}
// takimin iki sekli (verilmemisse formasyon ve doktrinden)
export function shapesOf(t) {
    const def = t.tactic.shapeDef ?? FORMATIONS[t.formation];
    const att = t.tactic.shapeAtt ?? attackShapeOf(def, FORM_POS[t.formation], t.tactic.doctrine);
    return { def, att };
}
// iki sekil arasindaki ortalama uzaklik (m): gecis suresi bundan
export function shapeDist(def, att) {
    let s = 0;
    for (let i = 1; i < 11; i++)
        s += hyp(att[i][0] - def[i][0], att[i][1] - def[i][1]);
    return s / 10;
}
// UI izgarasi: 6 derinlik bandi x 5 serit -> cerceve koordinati (karar 1 Kasim)
export const GRID_X = [12, 25, 38, 51, 64, 77];
export const GRID_Y = [8, 21, 34, 47, 60];
export function gridToShape(cells) { return cells.map(([b, l]) => [GRID_X[clamp(b, 0, 5)], GRID_Y[clamp(l, 0, 4)]]); }
export function shapeToGrid(sh) { return sh.map(([x, y]) => { let bb = 0, bd = 1e9; GRID_X.forEach((gx, i) => { const d = Math.abs(gx - x); if (d < bd) {
    bd = d;
    bb = i;
} }); let bl = 0, ld = 1e9; GRID_Y.forEach((gy, i) => { const d = Math.abs(gy - y); if (d < ld) {
    ld = d;
    bl = i;
} }); return [bb, bl]; }); }
const tc = {
    press: (v) => (t) => t.tactic.press === v,
    line: (v) => (t) => t.tactic.line === v,
    style: (v) => (t) => t.tactic.style === v,
    tempo: (v) => (t) => t.tactic.tempo === v,
    runs: (v) => (t) => (t.tactic.runs ?? 1) === v,
    wing: (v) => (t) => (t.tactic.wing ?? 0) === v,
    fb: (v) => (t) => (t.tactic.fb ?? 1) === v,
    cm: (v) => (t) => (t.tactic.cm ?? 1) === v,
    trap: (v) => (t) => (t.tactic.trap ?? 0) === v,
    form: (...f) => (t) => f.includes(t.formation),
    any: ((_) => true),
};
export const EDGE_RULES = [
    // Her eslesme tek yonlu ve bir kez yazilir (karsi tarafa ayrica yazilmaz; etki orani zaten iki takimi birden kapsar).
    // pres
    { me: tc.press(2), op: tc.style(0), w: 1, note: 'Yuksek pres kisa pasa karsi guclu' },
    { me: tc.press(2), op: (t) => t.U < 55, w: 1, note: 'Yuksek pres uyumu dusuk rakibe karsi guclu' },
    { me: tc.press(2), op: tc.style(2), w: -1, note: 'Yuksek pres uzun topa karsi zayif' },
    { me: tc.press(0), op: tc.runs(2), w: 1, note: 'Dusuk pres arkasi kapali: riskli kosulara karsi guclu' },
    { me: tc.press(0), op: tc.tempo(2), w: 1, note: 'Dusuk pres hizli tempoyu kontraya cevirir' },
    { me: tc.press(0), op: tc.style(0), w: -1, note: 'Dusuk pres kisa pasla oyun kurana alan birakir' },
    // savunma hatti
    { me: tc.line(2), op: tc.style(0), w: 1, note: 'Onde hat yatay pasa karsi guclu' },
    { me: tc.line(2), op: tc.tempo(0), w: 1, note: 'Onde hat yavas oyuna karsi guclu' },
    { me: tc.line(2), op: tc.style(2), w: -1, note: 'Onde hat uzun topa karsi zayif' },
    { me: tc.line(2), op: tc.runs(2), w: -1, note: 'Onde hat derin kosuya karsi zayif' },
    { me: tc.line(2), op: tc.tempo(2), w: -1, note: 'Onde hat hizli tempoya karsi zayif' },
    { me: tc.line(0), op: tc.style(2), w: 1, note: 'Derin hat uzun topa karsi guclu' },
    { me: tc.line(0), op: tc.runs(2), w: 1, note: 'Derin hat kosu alanini kapatir' },
    { me: tc.line(0), op: tc.tempo(2), w: 1, note: 'Derin hat hizli hucuma karsi guclu' },
    { me: tc.line(0), op: tc.style(0), w: -1, note: 'Derin hat sabirli pas oyununa karsi zayif' },
    { me: tc.line(0), op: tc.cm(2), w: -0.5, note: 'Derin hat ceza sahasina kosan orta sahaya karsi zayif' },
    // stil, kanat, bek
    { me: tc.style(2), op: tc.form('5-3-2'), w: -1, note: 'Direkt oyun 5 stopere karsi zayif (hava toplari)' },
    { me: tc.wing(1), op: tc.fb(2), w: 0.5, note: 'Ice kat eden kanat bindiren bekin arkasini kullanir' },
    { me: tc.fb(2), op: tc.form('4-4-2', '4-2-3-1'), w: 0.5, note: 'Bindiren bek tek kanatcili savunmayi zorlar' },
    { me: tc.form('5-3-2'), op: tc.wing(0), w: 0.5, note: '5-3-2 ortalara karsi guclu' },
];
// formasyon eslesmeleri: satir = benim dizilisim, sutun = rakip; deger benim lehime (tas-kagit-makas dongusu)
export const FORM_EDGE = {
    '4-3-3': { '3-5-2': 1, '5-3-2': -0.5, '4-4-2': 0, '4-2-3-1': 1 },
    '4-4-2': { '4-3-3': 0, '3-5-2': 0.5, '4-2-3-1': -1, '5-3-2': -0.5 },
    '4-2-3-1': { '4-4-2': 1, '5-3-2': 0, '3-5-2': -1, '4-3-3': -1 },
    '3-5-2': { '4-2-3-1': 1, '5-3-2': 1, '4-3-3': -1, '4-4-2': -0.5 },
    '5-3-2': { '4-3-3': 0.5, '4-4-2': 1, '4-2-3-1': -0.5, '3-5-2': -1 },
};
// taban denge katsayilari: mekanik olarak fazla guclu/zayif kalan secenekler (havuz testinden; taktik kapasiteyle olceklenmez)
export const EDGE_BASE = [
    // 11. surum havuz testlerinden (her secenek rastgele rakiplere karsi 300 mac); isaret mekanik sapmanin tersidir
    { me: tc.line(1), w: 0.3, note: 'Orta hat' },
    { me: tc.line(0), w: -0.3, note: 'Derin hat: kontra avantaji mekanik olarak guclu' },
    { me: (t) => (t.tactic.compact ?? 1) === 0, w: 0.3, note: 'Kompakt' },
    { me: (t) => (t.tactic.compact ?? 1) === 2, w: -0.3, note: 'Acik' },
    { me: tc.fb(0), w: -0.3, note: 'Savunmada kalan bek' },
    { me: tc.runs(0), w: 0.4, note: 'Guvenli kosu: daha az pozisyon' },
    { me: tc.tempo(2), w: 0.4, note: 'Hizli tempo: top kaybi bedeli' },
    { me: tc.cm(1), w: -0.3, note: 'Dengeli orta saha' },
    { me: tc.wing(0), w: 0.6, note: 'Cizgide kalan kanat' },
    { me: (t) => (t.tactic.width ?? 1) === 2, w: 0.3, note: 'Genis oyun' },
    { me: (t) => (t.tactic.width ?? 1) === 0, w: 0.2, note: 'Dar oyun' },
    { me: tc.form('4-3-3'), w: 0.4, note: '4-3-3: kafa gucu dusuk (tek forvet, iki stoper)' },
    { me: tc.form('4-2-3-1'), w: -0.5, note: '4-2-3-1: hatlar arasi 10 numara mekanik olarak guclu' },
    { me: tc.form('3-5-2'), w: -0.3, note: '3-5-2' },
    { me: tc.form('5-3-2'), w: -0.3, note: '5-3-2: bes savunma ve iki forvet' },
];
export const EDGE_CAP = 2; // kural toplaminin siniri (birim)
export const EDGE_BASE_CAP = 1.5;
export function tacticEdge(me, op) {
    let sc = 0;
    for (const r of EDGE_RULES)
        if (r.me(me) && r.op(op))
            sc += r.w;
    sc += FORM_EDGE[me.formation]?.[op.formation] ?? 0;
    if (me.tactic.tempo === 2 && op.players.reduce((a, p) => a + (p.fatigue ?? 20), 0) / op.players.length > 40)
        sc += 1;
    sc = clamp(sc, -EDGE_CAP, EDGE_CAP);
    let base = 0;
    for (const r of EDGE_BASE)
        if (r.me(me))
            base += r.w;
    base = clamp(base, -EDGE_BASE_CAP, EDGE_BASE_CAP);
    const size = clamp(0.045 * (me.T / 60), 0.03, 0.06);
    return 1 + size * sc + 0.045 * base;
}
// ---------- Mac kurulumu ----------
// doktrin bedeli: ana taktikten sapma taktik kapasite verimini dusurur (Mac Motoru sekmesi)
export function doctrinePenalty(t) {
    if (!t.mainTactic)
        return 0;
    const m = t.mainTactic, c = t.tactic;
    let pen = 0;
    for (const k of ['style', 'press', 'line', 'tempo'])
        if (Math.abs((c[k] ?? 1) - (m[k] ?? 1)) >= 2)
            pen += 0.04;
    const back = (f) => +f.split('-')[0];
    const mf = t.mainFormation ?? t.formation;
    if (mf !== t.formation)
        pen += back(mf) === back(t.formation) ? 0.02 : 0.08;
    pen = Math.min(0.15, pen);
    return t.specialTraining ? pen / 2 : pen;
}
// takim girdisi dogrulama: eksik/bozuk oyuncu NaN olarak sahaya cikip ayrilma itmesiyle herkesi NaN yapiyordu (1 Kasim, 5-3-2 / forma no 14)
export function validateTeam(t, label) {
    if (!FORMATIONS[t.formation])
        throw new Error(`${label}: bilinmeyen formasyon ${t.formation}`);
    if (!t.players || t.players.length !== 11)
        throw new Error(`${label}: ilk 11 ${t.players ? t.players.length : 0} oyuncu`);
    // forma numarasi: 1-99 tam sayi, takimda (ilk 11 + yedekler) benzersiz; dizilimde rolu yok, motor icinde kimlik olarak kullanilir
    const nums = new Set();
    const all = [...t.players, ...(t.bench ?? [])];
    all.forEach((p, i) => {
        if (!p || !Number.isFinite(p.gg) || !Number.isInteger(p.num) || p.num < 1 || p.num > 99 || !p.pos)
            throw new Error(`${label}: ${i < 11 ? i + 1 + '. slotta' : 'yedekte'} gecersiz oyuncu (${p ? JSON.stringify({ num: p.num, gg: p.gg, pos: p.pos }) : 'yok'})`);
        if (nums.has(p.num))
            throw new Error(`${label}: forma numarasi ${p.num} iki kez`);
        nums.add(p.num);
    });
    for (const k of ['shapeDef', 'shapeAtt']) {
        const sh = t.tactic[k];
        if (sh && (sh.length !== 11 || sh.some((q) => !q || !Number.isFinite(q[0]) || !Number.isFinite(q[1]))))
            throw new Error(`${label}: ${k} bozuk`);
    }
    if (t.tactic.rotations) {
        const xi = new Set(t.players.map((p) => p.num));
        const seen = new Set();
        for (const c of t.tactic.rotations) {
            if (!Array.isArray(c) || c.length < 2 || c.length > 6)
                throw new Error(`${label}: rotasyon döngüsü 2–6 oyuncu olmalı`);
            for (const n of c) {
                if (!xi.has(n))
                    throw new Error(`${label}: rotasyonda ilk 11'de olmayan oyuncu (${n})`);
                if (seen.has(n))
                    throw new Error(`${label}: ${n} numara birden çok rotasyonda`);
                seen.add(n);
            }
        }
    }
}
function rec(st, op, side, a) { if (st.rec)
    st.rec.cmds.push({ k: st.stepN, op, s: side, a }); }
export function replayOf(st) {
    if (!st.rec)
        return null;
    const { v, seed, knockout, tie, weather, teams, P: pp, cmds } = st.rec;
    return { v, seed, knockout, tie, weather, teams, P: pp, cmds: cmds.slice(), steps: st.stepN, hash: stateHash(st), score: [st.stats[0].goals, st.stats[1].goals] };
}
// durum ozeti: top, oyuncular (konum, kondisyon), skor, saat; FNV-1a 32 bit (yuvarlanmis degerler: platformlar arasi ayni)
export function stateHash(st) {
    let h = 0x811c9dc5 >>> 0;
    const mix = (n) => { const v = Math.round(n * 100) | 0; for (let i = 0; i < 4; i++) {
        h ^= (v >>> (i * 8)) & 0xff;
        h = Math.imul(h, 0x01000193) >>> 0;
    } };
    mix(st.t);
    mix(st.clock);
    mix(st.ball.x);
    mix(st.ball.y);
    mix(st.ball.z);
    mix(st.ball.vx);
    mix(st.ball.vy);
    for (const p of st.players) {
        mix(p.x);
        mix(p.y);
        mix(p.k);
        mix(p.off ? 1 : 0);
    }
    mix(st.stats[0].goals);
    mix(st.stats[1].goals);
    mix(st.stats[0].shots);
    mix(st.stats[1].shots);
    mix(st.events.length);
    return h >>> 0;
}
export function applyCmd(st, c) {
    const s = c.s;
    switch (c.op) {
        case 'in':
            setInput(st, s, c.a[0]);
            break;
        case 'tac':
            setTactic(st, s, c.a[0], c.a[1]);
            break;
        case 'ment':
            setMentality(st, s, c.a[0]);
            break;
        case 'duty':
            setDuty(st, s, c.a[0], c.a[1]);
            break;
        case 'duties':
            setDuties(st, s, c.a[0]);
            break;
        case 'gorev':
            applyDutiesRules(st, s, c.a[0], c.a[1]);
            break;
        case 'rules':
            setRules(st, s, c.a[0]);
            break;
        case 'rot':
            setRotations(st, s, c.a[0]);
            break;
        case 'sub':
            userSub(st, s, c.a[0], c.a[1]);
            break;
        case 'auto':
            autoSubsFor(st, s);
            break;
        case 'ctl':
            setControl(st, s, c.a[0], c.a[1], c.a[2], c.a[3]);
            break;
        case 'asw':
            setAutoSwitch(st, s, c.a[0]);
            break;
    }
}
// tekrar: kaydi bastan oynatir; onStep her adimdan sonra cagrilir (izleyici icin); maxSteps ile kismi tekrar
export function replayMatch(r, onStep, maxSteps) {
    const savedP = JSON.parse(JSON.stringify(P));
    Object.assign(P, JSON.parse(JSON.stringify(r.P)));
    const teams = JSON.parse(JSON.stringify(r.teams));
    const st = createMatch(teams[0], teams[1], r.seed, { knockout: r.knockout, tie: r.tie, weather: r.weather });
    st.rec = null;
    const n = Math.min(r.steps, maxSteps ?? r.steps);
    let ci = 0;
    while (st.stepN < n && !st.done) {
        while (ci < r.cmds.length && r.cmds[ci].k <= st.stepN) {
            applyCmd(st, r.cmds[ci]);
            ci++;
        }
        step(st);
        if (onStep)
            onStep(st, st.stepN);
    }
    Object.assign(P, savedP);
    return st;
}
export function verifyReplay(r) {
    const st = replayMatch(r);
    const hash = stateHash(st);
    return { ok: hash === r.hash && st.stats[0].goals === r.score[0] && st.stats[1].goals === r.score[1], hash, score: [st.stats[0].goals, st.stats[1].goals] };
}
export function createMatch(a0, b0, seed, opts) {
    const wx0 = weatherOf(opts?.weather, seed);
    // ev sahibinin zemin yatirimi (drenaj, zemin isitma, hibrit cim): zemine bagli hava etkileri notre yaklasir; ruzgar, vurus hatasi ve kondisyon ayni kalir.
    // Takimlar kayda yazildigi icin tekrar oynatma ayni sonucu verir; alan yoksa hicbir sey degismez.
    {
        const pt = a0.home ? a0.pitch : b0.home ? b0.pitch : undefined;
        if (pt) {
            const k = wx0.kind === 'rain' ? pt.rain : wx0.kind === 'snow' ? pt.snow : undefined;
            if (k !== undefined && k >= 0 && k < 1) {
                for (const f of ['fric', 'rest', 'skid', 'ctrl', 'speed', 'accel'])
                    wx0[f] = 1 + (wx0[f] - 1) * k;
                wx0.ctrlV *= k;
            }
            if (pt.inj !== undefined && pt.inj > 0)
                wx0.injury *= pt.inj;
        }
    }
    WX = wx0;
    validateTeam(a0, a0.name ?? 'A');
    validateTeam(b0, b0.name ?? 'B');
    FLIP = false;
    // taktik kopyalanir (mac icinde degisebilir), doktrin bedeli T'ye uygulanir
    const a = { ...a0, tactic: applyDoctrine({ ...a0.tactic }), T: a0.T * (1 - doctrinePenalty(a0)) };
    const b = { ...b0, tactic: applyDoctrine({ ...b0.tactic }), T: b0.T * (1 - doctrinePenalty(b0)) };
    // rastgele sayi ureteci durumu mac durumunda tutulur (seri hale getirilebilir)
    const box = { rngState: seed | 0 };
    const rng = () => {
        box.rngState = (box.rngState + 0x6d2b79f5) | 0;
        let t = Math.imul(box.rngState ^ (box.rngState >>> 15), 1 | box.rngState);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const players = [];
    const teams = [a, b];
    for (let s = 0; s < 2; s = (s + 1)) {
        const t = teams[s];
        const { def: form, att: formAtt } = shapesOf(t);
        const edge = tacticEdge(t, teams[s === 0 ? 1 : 0]);
        t.players.forEach((p, i) => {
            const eg = Math.max(5, playerEG(t, p)) * edge;
            const egN = clamp((eg - 35) / 50, 0, 1);
            const fast = p.traits?.includes('Hızlı') ? 0.8 : 0;
            const kDropPerMin = 0.45 * (1.3 - (0.6 * t.F) / 100) * (p.traits?.includes('Dayanıklı') ? 0.8 : 1) * P.pressFat[t.tactic.press] * (p.pos === 'FB' ? P.roleFat[t.tactic.fb ?? 1] : p.pos === 'CM' ? P.roleFat[t.tactic.cm ?? 1] : 1) * (t.tactic.tempo === 2 && t.F < 55 ? 1.15 : 1);
            const [ax, ay] = form[i];
            const [ox, oy] = formAtt[i];
            const [wx, wy] = fromFrame(s, ax, ay);
            players.push({
                side: s,
                idx: i,
                num: p.num,
                name: p.name,
                pos: p.pos,
                traits: p.traits ?? [],
                egBase: eg,
                k: 100 - 0.5 * (p.fatigue ?? 20),
                kDrop: kDropPerMin,
                speedBase: (6.2 + 1.6 * egN + fast) * wx0.speed,
                x: wx,
                y: wy,
                ax,
                ay,
                ox,
                oy,
                yellow: 0,
                off: !!p.absent,
                hx: s === 0 ? 1 : -1,
                hy: 0,
            });
        });
        if (s === 1)
            break;
    }
    const benchOf = (s) => {
        const t = teams[s];
        const edge = tacticEdge(t, teams[s === 0 ? 1 : 0]);
        return (t.bench ?? []).map((p, i) => {
            const eg = Math.max(5, playerEG(t, p)) * edge;
            const egN = clamp((eg - 35) / 50, 0, 1);
            const fast = p.traits?.includes('Hızlı') ? 0.8 : 0;
            return {
                side: s, idx: 11 + i, num: p.num, name: p.name, pos: p.pos, traits: p.traits ?? [], egBase: eg, k: 100 - 0.5 * (p.fatigue ?? 20),
                kDrop: 0.45 * (1.3 - (0.6 * t.F) / 100) * (p.traits?.includes('Dayanıklı') ? 0.8 : 1) * P.pressFat[t.tactic.press],
                speedBase: (6.2 + 1.6 * egN + fast) * wx0.speed, x: -10, y: -10, ax: 0, ay: 34, ox: 0, oy: 34, yellow: 0, off: true, hx: 1, hy: 0,
            };
        });
    };
    const emptyStats = () => ({ goals: 0, shots: 0, onTarget: 0, xg: 0, passes: 0, passesOk: 0, possTicks: 0, fouls: 0, yellows: 0, reds: 0, corners: 0, setPieceGoals: 0, duels: 0, turnovers: 0, offsides: 0, subs: 0, injuries: 0, woodwork: 0 });
    const st = {
        teams,
        players,
        t: 0,
        clock: 0,
        half: 1,
        halfEnd: 45 * 60,
        hclock: 0,
        extra: [1, 3, 1, 1],
        ball: { x: L / 2, y: W / 2, z: 0, vx: 0, vy: 0, vz: 0, sw: 0, kind: 'none', kicker: null, kickT: -9, touch: null, intended: null, tx: 0, ty: 0, shot: null, offside: null, dip: 0 },
        ballZ: 0,
        pending: null,
        celebrate: null,
        deadStart: 0,
        keyUntil: 0,
        fx: [],
        log: [],
        owner: null,
        holdUntil: 0,
        restartUntil: 0,
        deadReason: '',
        restartKind: '',
        lastRestartT: -99,
        lastTurnoverT: -99,
        bench: [benchOf(0), benchOf(1)],
        subsLeft: [P.subsMax, P.subsMax],
        subQueue: [],
        minuteMark: 0,
        subWindowsLeft: [3, 3],
        adaptUntil: [-1, -1],
        tacticChanges: [0, 0],
        phase: [0, 0],
        rot: [[], []],
        rotHome: new Map(),
        stepN: 0,
        rec: { v: 1, seed, knockout: !!opts?.knockout, tie: opts?.tie, weather: wx0.kind === 'clear' ? undefined : wx0.kind, teams: JSON.parse(JSON.stringify([a0, b0])), P: JSON.parse(JSON.stringify(P)), cmds: [], last: ['', ''] },
        reads: [null, null],
        zoneShots: [[0, 0, 0], [0, 0, 0]],
        zoneEntries: [[0, 0, 0], [0, 0, 0]],
        dribbling: false,
        control: [null, null],
        contest: null,
        restartTaker: null,
        takerKind: '',
        lastGoalKickT: -99,
        spWait: null,
        gkFeet: false,
        nextDec: 0,
        lastThird: [false, false],
        playerXg: [{}, {}],
        knockout: !!opts?.knockout,
        tie: opts?.tie ?? 'extra',
        weather: wx0.kind, wx: wx0,
        shootout: null,
        ruleSt: [{ last: {}, active: [], lastTurnoverSeen: -1, gkLongT: -1, reds: [0, 0] }, { last: {}, active: [], lastTurnoverSeen: -1, gkLongT: -1, reds: [0, 0] }],
        ruleLog: [],
        mentality: [0, 0],
        thinkSt: [{ nextMin: 10, last: { xg: 0, xga: 0, shotsA: 0, turnOwn: 0 }, tried: {} }, { nextMin: 10, last: { xg: 0, xga: 0, shotsA: 0, turnOwn: 0 }, tried: {} }],
        thinkLog: [],
        baseTactic: [null, null],
        lastPossSide: 0,
        stats: [emptyStats(), emptyStats()],
        events: [],
        done: false,
        rng,
        get rngState() {
            return box.rngState;
        },
        set rngState(v) {
            box.rngState = v;
        },
        seed,
        dt: P.dt,
    };
    st._inTac = true;
    for (const sd of [0, 1])
        if (st.teams[sd].tactic.rotations)
            setRotations(st, sd, st.teams[sd].tactic.rotations);
    st._inTac = false;
    kickoff(st, 0);
    return st;
}
// bakis yonu: hareket yonune dogru yumusakca doner
function face(p, dx, dy, w0 = 0.45) {
    const d = Math.hypot(dx, dy);
    if (d < 0.02)
        return;
    const w = 1 - Math.pow(1 - w0, FACE_DT / 0.1); // donus hizi adim suresinden bagimsiz
    let hx = p.hx * (1 - w) + (dx / d) * w;
    let hy = p.hy * (1 - w) + (dy / d) * w;
    const n = Math.hypot(hx, hy) || 1;
    p.hx = hx / n;
    p.hy = hy / n;
}
// hareket: istenen hiz vektorune ivme siniriyla yaklasir (atalet ve donus bedeli); yeni konum ve hiz
function moveToward(p, tx, ty, sp, dt, accel = P.accel) {
    const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy);
    const vd = d > 0.01 ? Math.min(sp, d / dt) : 0;
    const vdx = d > 0.01 ? (dx / d) * vd : 0, vdy = d > 0.01 ? (dy / d) * vd : 0;
    const vx0 = p.vx ?? 0, vy0 = p.vy ?? 0;
    const ax = vdx - vx0, ay = vdy - vy0, an = hyp(ax, ay);
    const amax = accel * WX.accel * dt;
    const k = an > amax ? amax / an : 1;
    const vx = vx0 + ax * k, vy = vy0 + ay * k;
    return [p.x + vx * dt, p.y + vy * dt, vx, vy];
}
// top, tasiyanin onunde, baktigi yonde durur; hizlandikca (ve sprintte) daha onde
function ballAt(st, c, sprint = false) {
    const b = st.ball;
    const lead = P.leadBase + P.leadSpeed * hyp(c.vx ?? 0, c.vy ?? 0) + (sprint ? 0.4 : 0);
    b.x = Math.min(L - 0.3, Math.max(0.3, c.x + c.hx * lead));
    b.y = Math.min(W - 0.3, Math.max(0.3, c.y + c.hy * lead));
    b.z = 0;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.sw = 0;
    st.ballZ = 0;
}
// topu durdurup bir noktaya koyar (duran toplar)
function placeBall(st, x, y) {
    const b = st.ball;
    b.x = x;
    b.y = y;
    b.z = 0;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.sw = 0;
    b.kind = 'none';
    b.kicker = null;
    b.intended = null;
    b.shot = null;
    b.offside = null;
    b.dip = 0;
    b.pkY = undefined;
    b.noTouch = null;
    b.fromRestart = undefined;
    st.ballZ = 0;
}
const ballSpeed = (st) => hyp(st.ball.vx, st.ball.vy);
// top hareket halinde mi (kimsede degil ve bir vurustan sonra yolda)
export function ballMoving(st) {
    const b = st.ball;
    return !st.owner && (b.z > 0.02 || hyp(b.vx, b.vy) > 0.5);
}
const s_stats = (st, side) => st.stats[side];
// etkin taktik kapasite: uyum suresinde -10
const NO_DUTY = {};
function dutyOf(st, p) { return st.teams[p.side].duties?.[p.num] ?? NO_DUTY; }
export function setRotations(st, side, cycles) {
    if (st.rec && !st._inTac)
        rec(st, 'rot', side, [cycles ? cycles.map((c) => [...c]) : undefined]);
    const t = st.teams[side];
    t.tactic = { ...t.tactic, rotations: cycles && cycles.length ? cycles.map((c) => [...c]) : undefined };
    const live = st.players.filter((p) => p.side === side && !p.off);
    const used = new Set();
    st.rot[side] = [];
    for (const c of cycles ?? []) {
        const ps = [];
        for (const n of c) {
            const p = live.find((q) => q.num === n);
            if (p && !used.has(p) && p.pos !== 'GK') {
                ps.push(p);
                used.add(p);
            }
        }
        if (ps.length >= 2)
            st.rot[side].push({ players: ps, shift: 0, pending: null, pendingAt: 0, lastT: -99 });
    }
    applyRot(st, side);
}
function applyRot(st, side) {
    for (const [p, q] of [...st.rotHome])
        if (p.side === side)
            st.rotHome.delete(p);
    for (const r of st.rot[side]) {
        const n = r.players.length;
        for (let i = 0; i < n; i++) {
            const q = r.players[(i + r.shift) % n];
            if (q !== r.players[i])
                st.rotHome.set(r.players[i], q);
        }
    }
}
export function rotHomeOf(st, p) { return st.rotHome.get(p) ?? p; }
function rotStep(st) {
    for (let s = 0; s < 2; s = (s + 1)) {
        const rs = st.rot[s];
        if (!rs.length)
            continue;
        const t = st.teams[s];
        const ph = st.phase[s];
        const dead = st.t < st.restartUntil || !!st.pending;
        const inPoss = st.owner ? st.owner.side === s : st.lastPossSide === s;
        let changed = false;
        for (const r of rs) {
            const n = r.players.length;
            if (r.players.some((p) => p.off)) { // degisiklik: cikan oyuncunun yerine gireni koy
                for (let i = 0; i < n; i++)
                    if (r.players[i].off) {
                        const rep = st.players.find((q) => q.side === s && !q.off && q.idx === r.players[i].idx);
                        if (rep)
                            r.players[i] = rep;
                    }
                if (r.players.some((p) => p.off)) {
                    r.shift = 0;
                    r.pending = null;
                    changed = true;
                    continue;
                }
            }
            let target = r.shift;
            if (dead) {
                target = 0;
                if (r.shift !== 0) {
                    r.shift = 0;
                    r.pending = null;
                    changed = true;
                    dbg('rotasyon_sifir_olutop');
                }
                continue;
            }
            if (inPoss && ph > 0.6) {
                // en az toplam mesafeli dairesel kaydirma (mevcut kaydirmaya P.rotGain m histerezis)
                const cost = (k) => { let c = 0; for (let i = 0; i < n; i++) {
                    const q = r.players[(i + k) % n];
                    const [hx, hy] = fromFrame(s, q.ax + (q.ox - q.ax) * ph, q.ay + (q.oy - q.ay) * ph);
                    c += hyp(r.players[i].x - hx, r.players[i].y - hy);
                } return c; };
                let best = r.shift, bc = cost(r.shift) - P.rotGain;
                if (st.t - r.lastT > P.rotHold)
                    for (let k = 0; k < n; k++) {
                        if (k === r.shift)
                            continue;
                        const c = cost(k);
                        if (c < bc) {
                            bc = c;
                            best = k;
                        }
                    } // yeni cevirmeden sonra oyuncular yeni evlere varana kadar tepkisel kural beklemez
                target = best;
                // etkin rotasyon: top rakip yarida ve donguye yakinken, P.rotPeriod s'de bir donguyu bir adim cevir (markaji dagitir);
                // tasiyici dongudeyse beklenir
                if (target === r.shift && st.t - r.lastT > P.rotPeriod && r.pending === null) {
                    const [bxf] = toFrame(s, st.ball.x, st.ball.y);
                    const nearBall = r.players.some((p) => hyp(p.x - st.ball.x, p.y - st.ball.y) < 30);
                    const carrierIn = st.owner ? r.players.includes(st.owner) : false;
                    if (bxf > 55 && nearBall && !carrierIn && st.rng() < P.rotProb)
                        target = (r.shift + 1) % n;
                }
                if (target === r.shift && r.pending !== null && r.pending !== 0)
                    target = r.pending; // verilen karar hucum surdukce gecerli
            }
            else if (!inPoss || ph < 0.4)
                target = 0;
            if (target === r.shift) {
                r.pending = null;
                continue;
            }
            if (r.pending !== target) {
                r.pending = target;
                const slow = 1 + Math.max(0, 100 - t.U) / 60; // U 100 -> 1x, U 60 -> 1.67x, U 40 -> 2x
                r.pendingAt = st.t + (target === 0 ? P.rotBackDelay : P.rotDelay) * slow;
            }
            else if (st.t >= r.pendingAt) {
                r.shift = target;
                r.pending = null;
                changed = true;
                r.lastT = st.t;
                dbg(target === 0 ? 'rotasyon_eve' : 'rotasyon');
                st.events.push({ t: st.clock, type: 'adjust', side: s, text: target === 0 ? 'rotasyon eve' : 'rotasyon' });
            }
        }
        if (changed)
            applyRot(st, s);
    }
}
export function setDuties(st, side, du) { rec(st, 'duties', side, [JSON.parse(JSON.stringify(du))]); st.teams[side].duties = JSON.parse(JSON.stringify(du)); }
// mac ici panel: gorev kartlari + kurallar tek uygulama = 1 degisiklik hakki, 1 dk uyum (kayda tek komut olarak girer)
export function applyDutiesRules(st, side, du, rules) {
    if (st.tacticChanges[side] >= 3)
        return false;
    rec(st, 'gorev', side, [JSON.parse(JSON.stringify(du)), JSON.parse(JSON.stringify(rules))]);
    const wasRec = st.rec;
    st.rec = null; // ic cagrilar ayrica kaydedilmesin
    st.teams[side].duties = JSON.parse(JSON.stringify(du));
    st.teams[side].rules = rules.slice(0, RULES_MAX);
    st.rec = wasRec;
    st.tacticChanges[side]++;
    st.adaptUntil[side] = st.clock + (st.teams[side].adaptMin ?? P.adaptMin) * 60;
    st.events.push({ t: st.clock, type: 'tactic', side, text: 'görev' });
    return true;
}
export function setDuty(st, side, num, d) { rec(st, 'duty', side, [num, { ...d }]); const t = st.teams[side]; t.duties = { ...(t.duties ?? {}), [num]: { ...(t.duties?.[num] ?? {}), ...d } }; }
function tEff(st, side) {
    return st.teams[side].T - (st.clock < st.adaptUntil[side] ? 10 : 0);
}
function liveTeam(st, side) {
    return st.players.filter((p) => p.side === side && !p.off);
}
// kondisyon etkisi: 100'den dustukce guc ve hiz kademeli azalir (k=56'da ~%5, k=35'te ~%8)
function kf(k) {
    return 1 - P.fatK * Math.pow(clamp((100 - k) / 100, 0, 1), P.fatPow);
}
function eg(p) {
    return p.egBase * kf(p.k);
}
// Algi katmani (mimari 2.1, Metrik sekmesi): gorunur stat yok; EG, ozellik, rol ve kondisyondan turetilir
// G gorme (0-1): olayi ne kadar erken fark eder; R tepki (s); B beklenti (0-1): pasi/kosuyu onceden okuma
export function percOf(p, defending) {
    const egn = clamp((eg(p) - 35) / 50, 0, 1);
    const tr = p.traits;
    let G = 0.45 + 0.45 * egn;
    if (defending && (tr.includes('Duvar') || tr.includes('Hava Hakimi')))
        G += 0.1;
    if (!defending && tr.includes('Oyun Kurucu'))
        G += 0.1;
    if (p.k < 50)
        G -= 0.1;
    let R = 0.55 - 0.25 * egn;
    if (tr.includes('Hızlı'))
        R -= 0.05;
    if (p.k < 40)
        R += 0.1;
    let B = 0.35 + 0.5 * egn;
    if (tr.includes('Oyun Kurucu') || tr.includes('Bitirici'))
        B += 0.15;
    if (defending && tr.includes('Duvar'))
        B += 0.1;
    return { G: clamp(G, 0.1, 1), R: clamp(R, 0.15, 0.9), B: clamp(B, 0.1, 1) };
}
// forvetin ofsayt zamanlama hatasi (m): beklentisi dusuk oyuncu cizgiyi kacirir; her 0,5 s'de bir yenilenir, oyuncuya baglidir
function timingErr(st, p) {
    const slot = Math.floor(st.t * 2);
    const c = p._te;
    if (c && c.slot === slot)
        return c.v;
    const B = percOf(p, false).B;
    const v = (1 - B) * gauss(st.rng) * P.timingErr;
    p._te = { slot, v };
    return v;
}
// rakip tasiyici ileri oynayabilir mi: cizgiye yakin (6 m icinde) ve one bakan bir rakip kosucu var mi (savunan taraf s)
function threatRunner(st, s) {
    const c = st.owner;
    if (!c || c.side === s)
        return false;
    const line = offsideLine(st, c.side);
    for (const q of st.players) {
        if (q.side === s || q.off || q === c || q.pos === 'GK')
            continue;
        const [qxf] = toFrame(c.side, q.x, q.y);
        if (qxf > line - 6 && qxf > 60)
            return true;
    }
    return false;
}
function spaceAt(st, side, x, y) {
    let d = 9;
    for (const o of st.players) {
        if (o.side === side || o.off)
            continue;
        const dd = hyp(o.x - x, o.y - y);
        if (dd < d)
            d = dd;
    }
    return d / 9; // 0..1
}
function laneFree(st, side, x0, y0, x1, y1, r) {
    const dx = x1 - x0, dy = y1 - y0, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d;
    for (const o of st.players) {
        if (o.side === side || o.off)
            continue;
        const u = (o.x - x0) * ux + (o.y - y0) * uy;
        if (u < 0.5 || u > d)
            continue;
        if (Math.abs((o.x - x0) * uy - (o.y - y0) * ux) < r)
            return false;
    }
    return true;
}
function runChoice(st, p, carrier, offL, homeXf, homeYf, count) {
    const cur = p._run;
    if (cur && st.t < cur.until)
        return cur;
    const slot = Math.floor(st.t * 2);
    if (p._runSlot === slot)
        return null;
    p._runSlot = slot;
    const s = p.side;
    const duty = dutyOf(st, p);
    const [cxf, cyf] = toFrame(s, carrier.x, carrier.y);
    const [pxf, pyf] = toFrame(s, p.x, p.y);
    // rol agirliklari (gorev karti ustune yazar)
    const w = { behind: p.pos === 'ST' ? 1.0 : p.pos === 'W' ? 0.7 : p.pos === 'CM' ? 0.35 : p.pos === 'FB' ? 0.25 : 0, feet: p.pos === 'ST' ? 0.5 : p.pos === 'CM' || p.pos === 'DM' ? 0.8 : p.pos === 'W' ? 0.5 : 0.3, wide: p.pos === 'W' ? 0.5 : p.pos === 'FB' ? 0.4 : 0.1 };
    if (duty.runs === 2)
        w.behind += 0.4;
    if (duty.runs === 0) {
        w.behind *= 0.3;
        w.feet += 0.3;
    }
    if (duty.overlap === 2 && p.pos === 'FB')
        w.wide += 0.4;
    const t = st.teams[s];
    if ((t.tactic.runs ?? 1) === 2)
        w.behind *= 1.2;
    if ((t.tactic.runs ?? 1) === 0)
        w.behind *= 0.7;
    if (t.tactic.width === 2)
        w.wide *= 1.3;
    const B = percOf(p, false).B;
    const opts = [];
    // kosular tasiyicinin durumuna cevaptir: arkaya kosu tasiyici rahat ve one bakarken (pas gelebilir), ayaga kosu tasiyici sikisikken (destek),
    // kanada kosu top diger kanattayken (oyunu cevirme)
    const cPress = pressureOn(st, carrier, carrier.x, carrier.y, 4);
    const cFwd = carrier.hx * (fromFrame(s, 1, 0)[0] - fromFrame(s, 0, 0)[0]) + carrier.hy * (fromFrame(s, 1, 0)[1] - fromFrame(s, 0, 0)[1]) > 0.2;
    // arkaya: cizginin hemen gerisinde, savunmacilarin arasindaki bosluga; tasiyici rahat, one bakiyor ve 35 m icindeyse
    if (w.behind > 0 && count.behind < 2 && cxf > 35 && cxf < 78 && cPress < 0.5 && cFwd && hyp(cxf - pxf, cyf - pyf) < 35 && pxf > cxf - 8) {
        for (const dy of [-10, -4, 4, 10]) {
            const tyf = clamp(pyf + dy, 6, 62), txf = Math.min(offL - 1.8, 98);
            const [wx, wy] = fromFrame(s, txf + 6, tyf);
            const sp = spaceAt(st, s, wx, wy);
            const v = w.behind * (0.4 + 0.6 * sp) * (0.6 + 0.4 * B) * (txf > pxf + 3 ? 1 : 0.5);
            opts.push({ kind: 'behind', txf, tyf, v, urg: 1 });
        }
    }
    // ayaga: tasiyiciya 8-12 m, bos ve pas yolu acik bir nokta
    if (count.feet < 2 && cPress >= 0.5 && cxf < 70 && hyp(cxf - pxf, cyf - pyf) > 6) {
        for (const ang of [-0.9, -0.45, 0, 0.45, 0.9]) {
            const txf = clamp(cxf + Math.cos(ang) * 10, 8, Math.min(offL - 0.6, 100)), tyf = clamp(cyf + Math.sin(ang) * 10, 4, 64);
            const [wx, wy] = fromFrame(s, txf, tyf);
            if (!laneFree(st, s, carrier.x, carrier.y, wx, wy, 1.6))
                continue;
            const sp = spaceAt(st, s, wx, wy);
            const near = hyp(txf - homeXf, tyf - homeYf) < 18 ? 1 : 0.5; // kendi bolgesinden cok uzaklasmaz
            opts.push({ kind: 'feet', txf, tyf, v: w.feet * (0.3 + 0.7 * sp) * near, urg: 0.85 });
        }
    }
    // kanada: cizgiye yakin, kendi evinin onunde
    if (w.wide > 0.2 && count.wide < 2 && cxf < 70 && (pyf - 34) * (cyf - 34) < 0 && Math.abs(cyf - 34) > 10) {
        const tyf = pyf < 34 ? 7 : 61, txf = clamp(Math.max(homeXf, cxf + 5), 20, Math.min(offL - 0.6, 96));
        const [wx, wy] = fromFrame(s, txf, tyf);
        // pas yolu acik degilse kanada kosunun degeri yok (top oraya gelemez)
        if (laneFree(st, s, carrier.x, carrier.y, wx, wy, 1.6))
            opts.push({ kind: 'wide', txf, tyf, v: w.wide * (0.3 + 0.7 * spaceAt(st, s, wx, wy)) * (Math.abs(pyf - 34) > 14 ? 1 : 0.6), urg: 0.8 });
    }
    if (!opts.length)
        return null;
    if (P.runsMask) {
        for (let i = opts.length - 1; i >= 0; i--)
            if (!P.runsMask.includes(opts[i].kind[0]))
                opts.splice(i, 1);
        if (!opts.length)
            return null;
    }
    let best = opts[0];
    for (const o of opts)
        if (o.v > best.v)
            best = o;
    // evde kalma degeri: bosluk ve rol; kosu ancak evden belirgin iyiyse
    const [hx, hy] = fromFrame(s, homeXf, homeYf);
    const homeV = 0.62 * (0.4 + 0.6 * spaceAt(st, s, hx, hy)) + gauss(st.rng) * 0.08;
    if (best.v <= homeV) {
        p._run = undefined;
        return null;
    }
    const plan = { kind: best.kind, txf: best.txf, tyf: best.tyf, until: st.t + (best.kind === 'behind' ? 1.2 : 1.5) + st.rng() * 0.8, urg: best.urg };
    p._run = plan;
    dbg('kosu_' + best.kind);
    return plan;
}
// savunmacinin 7 m yakininda kaleye dogru kosan topsuz rakip (yem kosusu)
function decoyNear(st, p) {
    const [gx, gy] = fromFrame(p.side, 0, 34);
    for (const q of st.players) {
        if (q.side === p.side || q.off || q === st.owner || q.pos === 'GK')
            continue;
        const d = hyp(q.x - p.x, q.y - p.y);
        if (d > 7)
            continue;
        const sp = hyp(q.vx ?? 0, q.vy ?? 0);
        if (sp < 3.5)
            continue;
        const tg = ((gx - q.x) * (q.vx ?? 0) + (gy - q.y) * (q.vy ?? 0)) / (hyp(gx - q.x, gy - q.y) || 1) / sp;
        if (tg > 0.6)
            return q;
    }
    return null;
}
function gk(st, side) {
    return (st.players.find((p) => p.side === side && p.pos === 'GK' && !p.off) ?? st.players.find((p) => p.side === side && !p.off));
}
function resetShape(st) {
    for (const p of st.players) {
        if (p.off)
            continue;
        const [fx0, fy0] = kickoffSpot(p.ax * 0.92, p.ay);
        const [wx, wy] = fromFrame(p.side, fx0, fy0);
        p.x = wx;
        p.y = wy;
        p.hx = eff(p.side) === 0 ? 1 : -1;
        p.hy = 0;
        p.beatenUntil = undefined;
        p.thruT = undefined;
    }
}
// santra dizilisi (oyuncunun kendi cercevesinde): kendi yarisinda ve orta yuvarlagin disinda (Kural 8)
function kickoffSpot(xf, yf) {
    let x = Math.min(xf, 51.5), y = yf;
    const dx = x - 52.5, dy = y - 34, d = hyp(dx, dy);
    if (d < 10) {
        // yuvarlagin disina, kendi yarisi tarafina it
        const ux = d > 0.1 ? dx / d : -1, uy = d > 0.1 ? dy / d : 0;
        x = 52.5 + ux * 10;
        y = 34 + uy * 10;
        if (x > 51.5) {
            x = 51.5;
            y = 34 + (dy >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, 100 - 1));
        }
    }
    return [x, y];
}
function kickoff(st, side) {
    resetShape(st);
    placeBall(st, L / 2, W / 2);
    let team = liveTeam(st, side).filter((p) => p.pos !== 'GK');
    if (team.length === 0)
        team = liveTeam(st, side);
    // en ileri oyuncu baslar
    let best = team[0];
    for (const p of team)
        if (toFrame(side, p.x, p.y)[0] > toFrame(side, best.x, best.y)[0])
            best = p;
    best.x = st.ball.x - (eff(side) === 0 ? 0.7 : -0.7);
    best.y = st.ball.y;
    best.hx = eff(side) === 0 ? 1 : -1;
    best.hy = 0;
    st.owner = best;
    st.lastPossSide = side;
    st.restartKind = 'kickoff';
    st.restartTaker = best;
    st.takerKind = 'kickoff';
    st.gkFeet = false;
    st.holdUntil = st.t + 1.0;
    st.restartUntil = st.t + 1.0;
    st.events.push({ t: st.clock, type: 'kickoff', side });
}
// ---------- Tehdit ve sut modeli ----------
function goalAngle(xf, yf) {
    const a1 = Math.atan2(34 - 3.66 - yf, 105 - xf);
    const a2 = Math.atan2(34 + 3.66 - yf, 105 - xf);
    return Math.abs(a2 - a1);
}
export function baseXg(xf, yf) {
    if (xf >= 105)
        return 0;
    const d = hyp(105 - xf, 34 - yf);
    const ang = goalAngle(xf, yf) / 0.642; // 11 m'de merkezden aci = 1
    return clamp(0.9 * Math.exp(-0.13 * d) * clamp(Math.pow(ang, 0.8), 0, 1.35), 0, 0.75);
}
// sut yolundaki savunmacilar ve blok olasiligi
function shotBlockers(st, c) {
    const side = c.side;
    const [gx, gy] = fromFrame(side, 105, 34);
    const vx = gx - c.x;
    const vy = gy - c.y;
    const len2 = vx * vx + vy * vy || 1;
    const out = [];
    for (const o of st.players) {
        if (o.side === side || o.off || o.pos === 'GK')
            continue;
        const u = ((o.x - c.x) * vx + (o.y - c.y) * vy) / len2;
        if (u < 0.02 || u > 0.9)
            continue;
        const perp = hyp(o.x - (c.x + vx * u), o.y - (c.y + vy * u));
        if (perp < 1.4)
            out.push({ p: o, bp: P.blockP * (1 - perp / 1.4) });
    }
    out.sort((a, b) => hyp(a.p.x - c.x, a.p.y - c.y) - hyp(b.p.x - c.x, b.p.y - c.y));
    return out;
}
// akan oyun sutu: gol olasiligi (blok haric), blok olasiligi ve etkin xG (= gol olasiligi x blok olmama)
function shotModel(st, c, xf, yf, press, oneOnOne) {
    const keeper = gk(st, c.side === 0 ? 1 : 0);
    const raw = baseXg(xf, yf);
    const finisher = c.traits.includes('Bitirici') ? 1.08 : 1;
    const refl = keeper && keeper.traits.includes('Refleks') ? 0.92 : 1;
    const q = keeper ? Math.exp(P.shotSlope * Math.log(eg(c) / eg(keeper))) * (keeper.emergencyGk ? 1.6 : 1) : 1.5;
    const pGoal = clamp(raw * (1 - P.pressXg * press) * (oneOnOne ? P.oneOnOne : 1) * q * finisher * refl * P.xgScale, 0.003, P.maxShotP);
    const blockers = shotBlockers(st, c);
    let noBlock = 1;
    for (const b of blockers)
        noBlock *= 1 - b.bp;
    return { raw, pGoal, pBlock: 1 - noBlock, xg: pGoal * noBlock, blockers };
}
function threat(xf, yf) {
    const centr = Math.exp(-Math.pow((yf - 34) / 24, 2));
    // kanat kanali: son ucte kenar bolgeler (orta / kesme pasi icin) ayrica degerlidir; yoksa butun paslar merkeze akar
    const wide = Math.max(0, (Math.abs(yf - 34) - 14) / 20);
    return 0.004 + 0.45 * baseXg(xf, yf) + 0.05 * Math.exp((xf - 105) / 22) * (0.5 + 0.5 * centr) + P.wideThreat * Math.exp((xf - 105) / 18) * wide;
}
function pressureOn(st, p, x, y, radius = 6) {
    let s = 0;
    for (const o of st.players) {
        if (o.side === p.side || o.off)
            continue;
        const d = hyp(o.x - x, o.y - y);
        if (d < radius)
            s += 1 - d / radius;
    }
    return Math.min(s, 2);
}
export const WEATHER = {
    clear: { fric: 1, rest: 1, skid: 1, wind: 0, ctrl: 1, ctrlV: 0, sigma: 1, speed: 1, accel: 1, drain: 1, injury: 1 },
    rain: { fric: 0.88, rest: 0.9, skid: 1.05, wind: 0, ctrl: 1.3, ctrlV: 3, sigma: 1.06, speed: 0.98, accel: 0.92, drain: 1.05, injury: 1.25 }, // islak zemin: top kayar, kontrol zor
    snow: { fric: 1.3, rest: 0.6, skid: 0.85, wind: 0, ctrl: 1.2, ctrlV: 1, sigma: 1.06, speed: 0.95, accel: 0.9, drain: 1.1, injury: 1.1 }, // agir zemin: top tutar, kosu yavas
    wind: { fric: 1, rest: 1, skid: 1, wind: 8, ctrl: 1, ctrlV: 0, sigma: 1.03, speed: 1, accel: 1, drain: 1, injury: 1 }, // havadaki top suruklenir (falsoya eklenir ya da onu keser)
    // sicak: kondisyon hizli duser. Sakatlik riski kondisyona bagli oldugu icin yorgunluk tek basina riski ~%80 artirir; dogrudan carpan bunu dengeler ki
    // sicak, yagmur ve kardan daha cok sakatlik cikarmasin (kullanici istegi: sakatlik yagmur ve karda artar; karar 19 Aralik 2026)
    heat: { fric: 1, rest: 1, skid: 1, wind: 0, ctrl: 1, ctrlV: 0, sigma: 1, speed: 1, accel: 1, drain: 1.25, injury: 0.65 },
};
export const WEATHER_LIST = ['clear', 'rain', 'snow', 'wind', 'heat'];
export function weatherOf(kind, seed) {
    const k = kind && WEATHER[kind] ? kind : 'clear';
    const w = WEATHER[k];
    // ruzgar yonu tohumdan turetilir (macin rastgele sayi dizisine dokunmaz); dunya koordinatinda sabittir, takimlar yari degistirince yon degismez
    let h = (seed | 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16; // tam karistirma: yakin tohumlar benzer yon vermesin
    const a = ((h >>> 0) / 4294967296) * Math.PI * 2;
    return { kind: k, fric: w.fric, rest: w.rest, skid: w.skid, wind: w.wind ? [Math.cos(a) * w.wind, Math.sin(a) * w.wind] : [0, 0], ctrl: w.ctrl, ctrlV: w.ctrlV, sigma: w.sigma, speed: w.speed, accel: w.accel, drain: w.drain, injury: w.injury };
}
let WX = weatherOf('clear', 0); // gecerli macin havasi: her adimin basinda (ve disaridan cagrilan top tahminlerinde) st.wx'ten alinir
const WIND_K = 0.18; // ruzgarin havadaki topa ivmesi: hiz (m/s) x bu (8 m/s ruzgar ~1,4 m/s2; guclu bir falso kadar: 2 s havada kalan top ~3 m suruklenir)
// oyuncular zemine kismen uyum saglar: pas siddetini hesaplarken surtunme farkinin yarisini hesaba katarlar
const planFric = () => P.ballFric * (1 + (WX.fric - 1) * 0.5);
// Sprint kaybi mac saatine gore islenir (karar 19 Aralik 2026: oyun metrikleri, mac suresi ne secilirse secilsin 90 dakika uzerinden calisir).
// P.sprintDrain 15 dakikalik olcekteki (saat hizi 6) saniye basina kayiptir; baska surede saat hiziyla olceklenir: kisa macta saniye basina
// daha cok, macin tamaminda ayni toplam. (Temel kondisyon dususu ve sakatlik zaten mac saatine gore isliyordu.)
const sprintLoss = (dt) => P.sprintDrain * (P.clockRate / 6) * WX.drain * dt;
// ---------- Top fizigi ----------
const G = 9.81;
// bir adim ileri: havada yercekimi ve hafif direnc, yerde ustel surtunme, inişte sekme, falso yana ivme
function integrateBall(b, dt) {
    if (b.z > 0 || b.vz > 0) {
        b.vz -= (G + b.dip) * dt;
        const k = Math.exp(-P.ballAir * dt);
        b.vx *= k;
        b.vy *= k;
        // ruzgar: havadaki topu surukler; yere yakin topta zayif (1,5 m'de tam)
        if (WX.wind[0] !== 0 || WX.wind[1] !== 0) {
            const f = WIND_K * clamp(b.z / 1.5, 0.25, 1) * dt;
            b.vx += WX.wind[0] * f;
            b.vy += WX.wind[1] * f;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.z <= 0) {
            b.z = 0;
            b.vz = -b.vz * P.ballRest * WX.rest;
            const bf = Math.min(0.95, P.ballBounceFric * WX.skid);
            b.vx *= bf;
            b.vy *= bf;
            if (b.vz < 1.2)
                b.vz = 0;
        }
    }
    else {
        const mu = P.ballFric * WX.fric;
        const k = Math.exp(-mu * dt);
        const s = hyp(b.vx, b.vy);
        if (s < 0.25) {
            b.vx = 0;
            b.vy = 0;
        }
        else {
            // konum: hizin adim boyunca integrali (ustel azalma icin kapali form)
            const f = (1 - k) / mu;
            b.x += b.vx * f;
            b.y += b.vy * f;
            b.vx *= k;
            b.vy *= k;
        }
    }
    if (b.sw !== 0) {
        const s = hyp(b.vx, b.vy);
        if (s > 2) {
            const ax = (-b.vy / s) * b.sw, ay = (b.vx / s) * b.sw;
            b.vx += ax * dt;
            b.vy += ay * dt;
            b.sw *= Math.exp(-0.35 * dt);
        }
        else
            b.sw = 0;
    }
}
// topun tahmini yolu (0,1 s ornekleme): hareket eden topa kim ne zaman yetisir sorusu icin; tum oyuncular ayni tahmini kullanir
function ballPath(st, maxT = 5) {
    const cache = st._path;
    const b = st.ball;
    if (cache && cache.t === st.t && cache.k === b.kickT)
        return cache.pts;
    const s = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, sw: b.sw, dip: b.dip };
    const pts = [{ t: 0, x: s.x, y: s.y, z: s.z, v: hyp(s.vx, s.vy) }];
    const h = 0.1;
    for (let t = h; t <= maxT + 1e-9; t += h) {
        integrateBall(s, h);
        pts.push({ t, x: s.x, y: s.y, z: s.z, v: hyp(s.vx, s.vy) });
        if (s.x < -0.5 || s.x > L + 0.5 || s.y < -0.5 || s.y > W + 0.5)
            break;
        if (s.z <= 0 && s.vz === 0 && hyp(s.vx, s.vy) < 0.5)
            break;
    }
    st._path = { t: st.t, k: b.kickT, pts };
    return pts;
}
// havadaki topun ilk yere degecegi nokta: motorun kendi adim suresiyle (st.dt) ve ayni denklemlerle - gercek inisle ayni.
// Yalniz belirgin havalanan topta (tepe >= 1,5 m) ve top henuz havadayken; yoksa null.
export function predictLanding(st) {
    WX = st.wx;
    const b = st.ball;
    if (st.owner || (b.z <= 0.02 && b.vz <= 0))
        return null;
    const s = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, sw: b.sw, dip: b.dip };
    let apex = s.z, t = 0;
    const h = st.dt;
    for (let i = 0; i < 200; i++) {
        integrateBall(s, h);
        t += h;
        if (s.z > apex)
            apex = s.z;
        if (s.z <= 0)
            return apex >= 1.5 ? { x: s.x, y: s.y, t, apex } : null;
    }
    return null;
}
// oyuncunun topa yetisebilecegi ilk nokta: tepki suresinden sonra tam hizla kosar; cok yuksek top ulasilmaz
function interceptPt(p, pts, react, speed, maxZ = P.headZ[1], maxV = 99) {
    for (const pt of pts) {
        if (pt.z > maxZ || pt.v > maxV)
            continue;
        const d = hyp(pt.x - p.x, pt.y - p.y);
        if (d <= speed * Math.max(0, pt.t - react) + P.reach)
            return { pt, t: pt.t };
    }
    return null;
}
// yetisemiyorsa: topun duracagi yere kosar
function chaseTarget(p, pts, react, speed, maxV = 99) {
    const ip = interceptPt(p, pts, react, speed, P.headZ[1], maxV);
    if (ip)
        return { x: ip.pt.x, y: ip.pt.y, t: ip.t };
    const last = pts[pts.length - 1];
    return { x: last.x, y: last.y, t: Math.max(last.t, hyp(last.x - p.x, last.y - p.y) / speed + react) };
}
const playerSpeed = (p) => p.speedBase * kf(p.k) * (p.injured ? 0.5 : 1);
// takim icin tepki suresi: hedeflenen alici hemen, takim arkadaslari kisa, rakip daha gec (gecis aninda daha da gec)
function reactOf(st, p) {
    const b = st.ball;
    if (!b.kicker)
        return 0;
    if (p === b.intended)
        return 0;
    if (p.side === b.kicker.side)
        return P.reactMate;
    // oyuncunun kendi tepki suresi (algi); bot zorlugu tablo degerinin 0,5 s'ye gore farkini ekler (Amator +0,2 .. Efsane -0,15)
    const botOff = st.teams[p.side].ai?.react !== undefined ? st.teams[p.side].ai.react - 0.5 : 0;
    return RT(Math.max(0.1, percOf(p, true).R + botOff) + (b.kickT - st.lastTurnoverT < P.transWin ? P.transReact : 0));
}
// duran topta rakip mesafesi (Kural 13, 15, 17, 8, 14): kullanilmamis duran topta rakip oyuncu topa bu kadar yaklasamaz
function restartGuard(st) {
    const pd = st.pending ?? (st.restartTaker && st.owner === st.restartTaker ? st.spWait : null);
    let kind = pd?.kind, side = pd?.side;
    if (!pd && st.restartTaker && st.owner === st.restartTaker) {
        kind = st.takerKind;
        side = st.restartTaker.side;
    }
    if (!kind || side === undefined || kind === 'goalkick')
        return null; // aut: ceza sahasi kurali ayri
    if (kind === 'kickoff')
        return null; // santra: orta yuvarlak dizilisi ayri
    return { side, r: kind === 'throw' ? 2.5 : 9.15, x: st.ball.x, y: st.ball.y };
}
function keepAway(g, p, tx, ty) {
    if (!g || p.side === g.side)
        return [tx, ty, false];
    const r = g.r + 0.3;
    const dT = hyp(tx - g.x, ty - g.y), dP = hyp(p.x - g.x, p.y - g.y);
    if (dT >= r && dP >= r)
        return [tx, ty, false];
    // oyuncu cemberin icindeyse: en kisa yoldan (kendi tarafindan, radyal) disari; disaridaysa ve hedefi icerideyse
    // cemberin kendi tarafindaki noktasinda bekler (cemberin icinden gecmez)
    let ux = p.x - g.x, uy = p.y - g.y;
    if (hyp(ux, uy) < 0.1) {
        ux = tx - g.x;
        uy = ty - g.y;
    }
    if (hyp(ux, uy) < 0.1) {
        ux = 1;
        uy = 0;
    }
    let n2 = hyp(ux, uy);
    let ex = g.x + (ux / n2) * (r + 0.2), ey = g.y + (uy / n2) * (r + 0.2);
    if (ex < 0.5 || ex > L - 0.5 || ey < 0.5 || ey > W - 0.5) {
        // saha disina dusuyorsa: sahanin icine dogru (orta noktaya yonelen) cikis
        ux = L / 2 - g.x;
        uy = W / 2 - g.y;
        n2 = hyp(ux, uy) || 1;
        ex = g.x + (ux / n2) * (r + 0.2);
        ey = g.y + (uy / n2) * (r + 0.2);
    }
    if (dP < r || dT < r) {
        tx = ex;
        ty = ey;
    }
    else {
        // oyuncu disarida, hedef disarida ama yol cemberden geciyorsa: cemberin etrafindan dolas (yakin teget noktasina yuru)
        const dx = tx - p.x, dy = ty - p.y, dd = hyp(dx, dy) || 1;
        const u = ((g.x - p.x) * dx + (g.y - p.y) * dy) / (dd * dd);
        if (u > 0 && u < 1) {
            const cx = p.x + dx * u, cy = p.y + dy * u, perp = hyp(cx - g.x, cy - g.y);
            if (perp < r) {
                const sgn = ((cx - g.x) * dy - (cy - g.y) * dx) >= 0 ? 1 : -1; // hangi taraftan dolasilacak: merkezin uzak kaldigi taraf
                const nx = dy / dd * sgn, ny = -dx / dd * sgn; // yola dik, merkezden yolun gectigi tarafa dogru
                tx = g.x + nx * (r + 0.8);
                ty = g.y + ny * (r + 0.8);
            }
        }
    }
    return [clamp(tx, 0.5, L - 0.5), clamp(ty, 0.5, W - 0.5), dP < r];
}
// gercek saniye -> oyun saniyesi (tepki pencereleri oynama hizindan bagimsiz kalsin)
const RT = (sec) => sec * P.playSpeed;
const nearGuard = (g, p) => !!g && p.side !== g.side && hyp(p.x - g.x, p.y - g.y) < g.r + 3;
// ---------- Takim sekli ----------
function updateAnchorsAndMove(st) {
    const dt = st.dt;
    const possSide = st.owner ? st.owner.side : st.lastPossSide;
    const carrier = st.owner;
    // tum hareketler once hesaplanir, sonra birlikte uygulanir: islem sirasi bir tarafa avantaj vermez
    const moves = new Map();
    // elinde top tutan kaleci: rakip P.gkHoldR m'den yakina gelmez, pres yapmaz (gercekte de kimse eldeki topa basmaz; pas yollarini kapatir)
    const gkHoldGuard = carrier && carrier.pos === 'GK' && !st.gkFeet && toFrame(carrier.side, carrier.x, carrier.y)[0] < 16.5 ? { side: carrier.side, r: P.gkHoldR, x: carrier.x, y: carrier.y } : null;
    const guard = restartGuard(st) ?? gkHoldGuard;
    // sahipsiz / yolda top: her takimdan topa en erken yetisebilecek oyuncular topa kosar (hedeflenen alici her zaman)
    const chase = new Map();
    const loose = !carrier && !st.pending && !st.celebrate && st.t >= st.restartUntil;
    st.contest = st.contest && st.t < st.contest.until ? st.contest : null;
    if (loose) {
        const pts = ballPath(st);
        const b = st.ball;
        const toGoal = b.kind === 'shot';
        const lists = [[], []];
        const gks = [null, null];
        for (let s = 0; s < 2; s = (s + 1)) {
            const ownKick = !!b.kicker && b.kicker.side === s;
            for (const q of liveTeam(st, s)) {
                if (q.injured || q === b.noTouch)
                    continue;
                const c = chaseTarget(q, pts, reactOf(st, q), playerSpeed(q), ownKick ? P.ctrlSpeed - 1 : 99);
                if (q.pos === 'GK') {
                    // kaleci yalniz kendi ceza sahasina dusecek topa, acik farkla once yetisecekse cikar (asagida karar); suta ayri kural
                    const [cxf, cyf] = toFrame(s, c.x, c.y);
                    if (cxf < 16.5 && Math.abs(cyf - 34) < 20.16 && !toGoal)
                        gks[s] = { p: q, c };
                    continue;
                }
                lists[s].push({ p: q, c });
            }
            lists[s].sort((a, b2) => a.c.t - b2.c.t);
        }
        // top oyun disina cikiyor mu (kale agzindan degil): cikis ani
        const lastPt = pts[pts.length - 1];
        const exiting = pts.length > 1 && (lastPt.x < -0.5 || lastPt.x > L + 0.5 || lastPt.y < -0.5 || lastPt.y > W + 0.5) && !((lastPt.x < -0.5 || lastPt.x > L + 0.5) && Math.abs(lastPt.y - 34) < 4.2 && lastPt.z < 2.8);
        for (let s = 0; s < 2; s = (s + 1)) {
            const cands = lists[s];
            const oppBest = lists[1 - s].length ? lists[1 - s][0].c.t : 9;
            const g = gks[s];
            // topu disari birakma: son dokunan rakipse (tac/aut/korner bize), rakip cikmadan yetisemiyorsa ve bizim yetismemiz de riskliyse kovalamayiz
            if (P.letBallOut && exiting && b.touch && b.touch.side !== s && oppBest >= lastPt.t - 0.05 && !(b.intended && b.intended.side === s)) {
                const ourBest = cands.length ? cands[0].c.t : 9;
                if (ourBest > lastPt.t - 0.6) {
                    dbg('topu_birakti');
                    continue;
                }
            }
            // kaleci: rakipten en az 0,3 s once ve takim arkadasindan once yetisecekse cikar
            if (g && g.c.t + 0.3 < oppBest && (!cands.length || g.c.t < cands[0].c.t))
                chase.set(g.p, g.c);
            // kendi vurusumuzda 1, rakipte 2 kovalayan; top yavas ve sahipsiz kaldiysa (>0,8 s) her iki takimdan 2'ser (sahipsiz topta bekleme olmasin)
            const stale = hyp(b.vx, b.vy) < 1.5 && b.z < 0.2 && st.t - b.kickT > 0.8;
            const n = stale ? 2 : b.kicker && b.kicker.side === s ? 1 : 2;
            for (let i = 0; i < Math.min(n, cands.length); i++)
                chase.set(cands[i].p, cands[i].c);
            if (b.intended && b.intended.side === s && !b.intended.off && !chase.has(b.intended))
                chase.set(b.intended, chaseTarget(b.intended, pts, 0, playerSpeed(b.intended), P.ctrlSpeed - 1));
        }
        // yaklasan mucadele isareti: iki takimin en erken yetisecekleri pencere icindeyse (ekran icin)
        if (lists[0].length && lists[1].length) {
            const a = lists[0][0], c2 = lists[1][0];
            if (Math.abs(a.c.t - c2.c.t) <= RT(P.contestWin) && Math.min(a.c.t, c2.c.t) <= 0.7) {
                const first = a.c.t <= c2.c.t ? a : c2;
                st.contest = { x: first.c.x, y: first.c.y, until: st.t + 0.3, a: a.p, b: c2.p };
            }
        }
    }
    st._chase = chase;
    for (let s = 0; s < 2; s = (s + 1)) {
        const t = st.teams[s];
        const live = liveTeam(st, s);
        const inPoss = possSide === s;
        const [bxf, byf] = toFrame(s, st.ball.x, st.ball.y);
        // savunma hatti derinligi esas olarak topsuz oyunda gecerlidir; topa sahipken takim yine ileri cikar
        // sekil fazi: topu kazaninca hucum sekline, kaybedince savunma sekline kademeli gecis (2-4 s; iki sekil uzaksa ve uyum dusukse daha yavas)
        const shp = shapesOf(t);
        const trans = P.shapeTrans > 0 ? clamp(P.shapeTrans + shapeDist(shp.def, shp.att) / 8, P.shapeTrans, P.shapeTrans * 2) * clamp(1 + (60 - t.U) / 100, 0.7, 1.4) : 1e-6; // uyum: U 100 -> 0,7x (hizli gecis), U 60 -> 1x, U 40 -> 1,2x
        // duran top beklenirken topu kullanacak takim hucum sekline, digeri savunma sekline gecer (eskiden son sahiplik esas alindigi icin
        // tac/serbest vurus kullanacak takim savunma seklinde bekliyordu)
        const restartSide = st.pending ? st.pending.side : (st.restartTaker && st.owner === st.restartTaker ? st.restartTaker.side : null);
        const phTarget = (restartSide !== null ? restartSide === s : inPoss) ? 1 : 0;
        // savunmaya donus daha acil (yarisi surede)
        st.phase[s] += clamp(phTarget - st.phase[s], -dt / (trans * 0.4), dt / trans);
        const ph = st.phase[s];
        const lineOff = [-7, 0, 6][t.tactic.line] + ([-2, 0, 2][t.tactic.line] - [-7, 0, 6][t.tactic.line]) * ph;
        const targetLen = [30, 35, 40][t.tactic.line] + ([34, 35, 37][t.tactic.line] - [30, 35, 40][t.tactic.line]) * ph;
        const avgK = live.reduce((a, p) => a + p.k, 0) / live.length;
        const stretch = (1.1 + (0.125 * (60 - t.U)) / 100) * (avgK < 40 ? 1.1 : 1);
        const lenF = (targetLen / 44) * stretch * (1 + 0.1 * ph) * P.compactLen[t.tactic.compact ?? 1];
        const widthF = [0.85, 1, 1.12][t.tactic.width ?? 1] * (0.85 + 0.25 * ph);
        const shiftX = (bxf - 52.5) * 0.5 + (-5 + 9 * ph) + lineOff;
        const centerX = 45;
        const noDM = !live.some((q) => q.pos === 'DM');
        const threeBack = live.filter((q) => q.pos === 'CB').length >= 3 && live.filter((q) => q.pos === 'FB').length === 2 && t.formation.startsWith('3-');
        const offL = inPoss ? offsideLine(st, s) : 0;
        // baskida en yakin 1-2 oyuncu topa gider
        const pressers = [];
        const deadBall = st.t < st.restartUntil; // yeniden baslatma bekleniyor: rakip 9,15 m uzakta durur, pres yok
        if (!inPoss && !deadBall && carrier && st.restartTaker !== carrier && !gkHoldGuard) { // duran topu kullanacak oyuncuya pres yok (Kural 13-17 mesafe)
            const tx = carrier.x;
            const ty = carrier.y;
            // gorev karti: ilk basan 6 m yakin sayilir, blokta kalan yalniz 5 m icindeyse basar
            const pd = (p) => { const d = hyp(p.x - tx, p.y - ty), du = dutyOf(st, p).press ?? 1; return du === 2 ? d - 6 : du === 0 ? (d < 5 ? d : d + 40) : d; };
            const sorted = live.filter((p) => p.pos !== 'GK').sort((a, b) => pd(a) - pd(b));
            const nPress = t.tactic.press === 2 ? 2 : 1;
            const [cxf] = toFrame(s, tx, ty);
            // dusuk pres: yalniz kendi yarisinda ilk adam bastirir
            // aut kullanildiktan sonraki 6 s: rakip, ceza sahasindaki kisa oyunu (orta ve yuksek preste) hemen sikistirir
            const afterGk = st.t - st.lastGoalKickT < 6 && t.tactic.press >= 1;
            const engage = afterGk || (t.tactic.press === 0 ? cxf < 60 : t.tactic.press === 1 ? cxf < 78 : true);
            if (engage)
                pressers.push(...sorted.slice(0, nPress));
            else
                pressers.push(...sorted.slice(0, 1).filter((p) => hyp(p.x - tx, p.y - ty) < 12));
        }
        // kaleciyle karsi karsiya: kaleci cikar (onunde kendi savunmacisi yoksa)
        let gkOut = null;
        if (!inPoss && carrier && bxf < P.gkOutRange && Math.abs(byf - 34) < 18 && bxf > 3) { // dar acidan (korner bayragi yakini) cikmaz
            const [, cyfA] = [0, byf];
            const blocked = live.some((q) => {
                if (q.pos === 'GK')
                    return false;
                const [qxf, qyf] = toFrame(s, q.x, q.y);
                return qxf < bxf + 0.5 && Math.abs(qyf - cyfA) < 5 + (bxf - qxf) * 0.4;
            });
            // birebir: taşıyıcıya oranli ve en cok 8 m aciya kapatir, cizgisinden kopmaz
            // kullanici takimi (karar 18 Aralik): kontrol edilen savunmaci tasiyiciya yakinken (6 m) ya da Baski basiliyken kaleci kendiliginden cikmaz
            // (Baski basiliyken 12 m'ye kadar; kullanicinin baskisiyla karismasin); kaleci cikisi (Degistir uzun basis) birakildiktan sonra 2,5 s de cikmaz, kalesine doner
            const uc = st.control[s];
            const ud = uc && uc.player && !uc.player.off ? hyp(uc.player.x - carrier.x, uc.player.y - carrier.y) : 99;
            const userNear = !!uc && (st.t < uc.gkBackUntil || ud < 6 || (uc.input.press && ud < 12));
            if (!blocked && !userNear)
                gkOut = fromFrame(s, Math.min(bxf * P.gkOutK, P.gkOutMax), byf + (34 - byf) * 0.35);
        }
        // kendi ucuncu bolgesinde 1-2 savunmaci top ile kale arasina girer (derin blokta 2)
        const coverMap = new Map();
        const runCount = { behind: 0, feet: 0, wide: 0 };
        for (const q of live) {
            const r = q._run;
            if (r && st.t < r.until && inPoss)
                runCount[r.kind]++;
        }
        if (!inPoss && carrier && bxf < 40) {
            const nCover = t.tactic.line === 0 ? 2 : 1;
            const cands = live.filter((p) => !pressers.includes(p) && (p.pos === 'CB' || p.pos === 'DM' || p.pos === 'FB' || (p.pos === 'CM' && noDM)));
            const gdist = hyp(bxf, byf - 34);
            const used = new Set();
            for (let r = 0; r < nCover && r < cands.length; r++) {
                const k = Math.min(0.8, (3.5 + r * 3) / Math.max(1, gdist));
                const pxf = bxf + (0 - bxf) * k;
                const pyf = byf + (34 - byf) * k;
                const [px, py] = fromFrame(s, pxf, pyf);
                let best = null, bd = 1e9;
                for (const q of cands) {
                    if (used.has(q))
                        continue;
                    const dq = hyp(q.x - px, q.y - py);
                    if (dq < bd) {
                        bd = dq;
                        best = q;
                    }
                }
                if (best) {
                    used.add(best);
                    coverMap.set(best, [px, py]);
                }
            }
        }
        for (const p of live) {
            if (p === carrier)
                continue;
            let sp0 = setPieceTarget(st, p);
            // barajdakiler 9,15 m kuralindan muaf (hedefleri zaten 9,45 m'de; iki hedef birbirini itince salinim oluyordu)
            const inWall = !!(st.pending ?? st.spWait)?.wallSet?.includes(p);
            if (sp0 && !inWall) {
                const [kx, ky, inside] = keepAway(guard, p, sp0[0], sp0[1]);
                sp0 = [kx, ky, inside ? 1 : sp0[2]];
            }
            if (sp0) {
                const [tx0, ty0, urg0] = sp0;
                const sp = p.speedBase * kf(p.k) * urg0;
                const dx = tx0 - p.x;
                const dy = ty0 - p.y;
                const d = hyp(dx, dy);
                if (d > 0.05) {
                    moves.set(p, moveToward(p, tx0, ty0, sp, dt, nearGuard(guard, p) ? P.accel * 4 : P.accel));
                    face(p, dx, dy, 0.4);
                }
                else
                    face(p, st.ball.x - p.x, st.ball.y - p.y, 0.3);
                continue;
            }
            let txf;
            let tyf;
            if (p.pos === 'GK') {
                txf = clamp(2.5 + Math.max(0, bxf - 40) * 0.1 + (t.tactic.line === 2 ? 3 : 0), 1.5, 12);
                tyf = 34 + (byf - 34) * 0.15;
            }
            else {
                // ev: savunma ve hucum sekli arasinda faza gore
                const hm = st.rotHome.get(p) ?? p; // rotasyonda baskasinin evi
                let ax = hm.ax + (hm.ox - hm.ax) * ph;
                let ay = hm.ay + (hm.oy - hm.ay) * ph;
                // 3'lu savunmada kanat bekleri topsuz oyunda savunmaya donup 5'li hat olusturur
                if (!inPoss && threeBack && p.pos === 'FB')
                    ax -= 13 * (1 - ph);
                // gorev kartlari (sekle ek): bekler bindirir / kalir, merkez orta saha ceza sahasina kosar / geride kalir, kanat ice kat
                const duty = dutyOf(st, p);
                if (inPoss && p.pos === 'FB' && bxf > 50)
                    ax += (P.fbUp[duty.overlap ?? t.tactic.fb ?? 1] - P.fbUp[1]) * ph;
                if (inPoss && p.pos === 'CM' && bxf > 55)
                    ax += P.cmUp[t.tactic.cm ?? 1] * ph;
                if (inPoss && p.pos === 'W' && t.tactic.wing === 1 && bxf > 60)
                    ay = 34 + (ay - 34) * 0.7;
                if (duty.runs !== undefined)
                    ax += [-4, 0, 4][duty.runs] * ph;
                // savunma hatti ayari esas olarak defans hattini oynatir; orta saha yarisi kadar, forvetler hic etkilenmez
                const lineW = p.pos === 'CB' || p.pos === 'FB' ? 1 : p.pos === 'DM' || p.pos === 'CM' ? P.lineMid : 0;
                txf = centerX + (ax - centerX) * lenF + shiftX - lineOff * (1 - lineW);
                // topa dogru yanal kayma: savunmada herkes top tarafina daralir; hucumda kanat ve bekler genisligi korur (ters kanat acik kalir, oyun cevrilebilir)
                const ballK = inPoss && (p.pos === 'W' || p.pos === 'FB') ? P.wideHoldK : 0.32;
                // hucumda kanat ve bekler cizgiye yaslanir (ice katma talimati yoksa): sahayi genis tutar, oyun cevrilir
                const wideF = inPoss && (p.pos === 'W' || p.pos === 'FB') && t.tactic.wing !== 1 ? P.wideStretch[t.tactic.width ?? 1] : 1;
                tyf = 34 + (ay - 34) * widthF * (1 + (wideF - 1) * ph) + (byf - 34) * ballK;
                // taktik sadakati: dusuk T'de oyuncu topa bakar (top yonune kayar)
                const loyal = 0.6 + (0.5 * (tEff(st, s) - 60)) / 100;
                txf = txf * loyal + bxf * (1 - loyal) * 0.5 + txf * (1 - loyal) * 0.5;
                if (!inPoss) {
                    // rakibi okuma: savunma baskin kanada kayar, hizli forvete karsi hat geri ceker
                    const rd = st.reads[s];
                    if (rd && st.clock < rd.until && p.pos !== 'ST' && p.pos !== 'W') {
                        tyf += rd.bias * P.readShift;
                        if (rd.dropLine && (p.pos === 'CB' || p.pos === 'FB'))
                            txf -= P.readShift;
                        // tehlikeli oyuncuya siki markaj: kendi yarisahamizdayken ona en yakin stoper kale tarafinda 1,5 m'de durur
                        if (rd.mark !== undefined && p.pos === 'CB') {
                            const dg = st.players.find((q) => q.side !== s && q.num === rd.mark && !q.off);
                            if (dg) {
                                const [dxf, dyf] = toFrame(s, dg.x, dg.y);
                                if (dxf < 45) {
                                    let marker = null, md = 1e9;
                                    for (const q of live)
                                        if (q.pos === 'CB') {
                                            const dq = hyp(q.x - dg.x, q.y - dg.y);
                                            if (dq < md) {
                                                md = dq;
                                                marker = q;
                                            }
                                        }
                                    if (marker === p) {
                                        txf = Math.max(2, dxf - 1.5);
                                        tyf = dyf;
                                    }
                                }
                            }
                        }
                    }
                    if (p.pos === 'CB' || p.pos === 'FB') {
                        // riskli kosulara karsi geri cekil; ofsayt tuzaginda hatti yuksek tut
                        if ((st.teams[s === 0 ? 1 : 0].tactic.runs ?? 1) === 2)
                            txf -= P.respect;
                        if (t.tactic.trap)
                            txf += 1.5;
                        // ofsayt duellosu (algi): rakip tasiyici one bakiyor ve cizgide bir kosucu varsa, iyi goren/okuyan savunmaci erken adim atar (en cok 1,8 m)
                        if (carrier && threatRunner(st, s)) {
                            const pc = percOf(p, true);
                            txf += P.stepUp * pc.G * pc.B * (t.tactic.trap ? 1.3 : 1);
                        }
                        // kademe bozma: beklentisi dusuk savunmaci yakinindaki bos kosuyu takip eder (hatti bozar)
                        const dec = decoyNear(st, p);
                        if (dec && percOf(p, true).B < P.trackB) {
                            const [dxf, dyf] = toFrame(s, dec.x, dec.y);
                            txf = Math.max(2, dxf - 1.0);
                            tyf = dyf;
                        }
                    }
                    // adam markaji: evinin 12 m yakinindaki en yakin rakip hucumcuyu kale tarafindan 1,5 m'de tutar
                    if (dutyOf(st, p).mark === 1) {
                        // adamini tutar: 16 m icinde kaldikca birakmaz; bolgeden cikinca (rotasyon, cizgi degisimi) tepki gecikmesi kadar daha pesinden gider,
                        // sonra yeni adam arar; okumasi (B) iyi savunmaci daha cabuk birakir. Bu gecikme rotasyonun markaji sasirtma payidir.
                        const pa = p;
                        const pc = percOf(p, true);
                        let mk = null;
                        const cur = pa._mk;
                        if (cur && !cur.off && cur !== carrier && cur.side !== s) {
                            const [cxf2, cyf2] = toFrame(s, cur.x, cur.y);
                            const dc = hyp(cxf2 - txf, cyf2 - tyf);
                            if (dc < 16) {
                                mk = cur;
                                pa._mkLost = undefined;
                            }
                            else {
                                if (pa._mkLost === undefined)
                                    pa._mkLost = st.t;
                                if (st.t - pa._mkLost < P.markReacq * (1.6 - pc.B)) {
                                    mk = cur;
                                    dbg('markaj_pesinde');
                                }
                            }
                        }
                        if (!mk) {
                            let md = 12;
                            for (const q of st.players) {
                                if (q.side === s || q.off || q.pos === 'GK' || q === carrier)
                                    continue;
                                const [qxf, qyf] = toFrame(s, q.x, q.y);
                                const dq = hyp(qxf - txf, qyf - tyf);
                                if (dq < md) {
                                    md = dq;
                                    mk = q;
                                }
                            }
                            if (mk && mk !== cur)
                                dbg('markaj_yeni_adam');
                            pa._mk = mk ?? undefined;
                            pa._mkLost = undefined;
                        }
                        if (mk) {
                            const [qxf, qyf] = toFrame(s, mk.x, mk.y);
                            txf = Math.max(2, qxf - 1.5);
                            tyf = qyf;
                        }
                    }
                    // yuksek preste hat uyumla birlikte yukari cikar; uyumu dusuk takimda pres ile hat arasinda bosluk acilir (pres boslugu)
                    if (t.tactic.press === 2 && pressers.length && bxf > 50 && (p.pos === 'CB' || p.pos === 'FB' || p.pos === 'DM'))
                        txf += P.pressLineUp * (t.U / 100);
                    txf = Math.min(txf, bxf + 2); // savunmada topun onune gecme
                    // top kendi kalesine yakinsa savunma kale onunde daralir
                    // defansif orta sahasi olmayan dizilislerde (4-4-2) merkez orta sahalar bu gorevi ustlenir
                    const screen = p.pos === 'DM' || (p.pos === 'CM' && noDM);
                    if (bxf < 35 && (p.pos === 'CB' || p.pos === 'FB' || screen)) {
                        const k = (35 - bxf) / 35;
                        txf = txf * (1 - k) + Math.max(6, Math.min(txf, bxf - 3)) * k;
                        tyf = 34 + (tyf - 34) * (1 - 0.35 * k) + (byf - 34) * 0.15 * k;
                    }
                }
                // derin blokta bile bir santrfor kontra icin onde bekler (iki forvetli dizilislerde digeri savunmaya yardim eder)
                if (!inPoss && p.pos === 'ST' && p === live.find((q) => q.pos === 'ST'))
                    txf = Math.max(txf, t.tactic.line === 0 ? 50 : 45);
                // hucumda ofsayta dusmemek icin son savunma cizgisinde bekle
                // hucumcular topa sahipken son savunma cizgisine yaslanir (ara pas kosusu icin)
                if (inPoss && (p.pos === 'ST' || (p.pos === 'W' && p.ax >= 58 && bxf > 35)))
                    txf = Math.max(txf, offL - P.runsGap[dutyOf(st, p).runs ?? t.tactic.runs ?? 1] + timingErr(st, p));
                if (inPoss && txf > offL - 0.4 + Math.max(0, timingErr(st, p)))
                    txf = offL - 0.4 + Math.max(0, timingErr(st, p)); // beklentisi dusuk forvet cizgiyi kacirabilir
                txf = clamp(txf, 6, 101);
                tyf = clamp(tyf, 2, 66);
            }
            let [tx, ty] = fromFrame(s, txf, tyf);
            let urg = P.offBallUrg;
            // topsuz kosular (mimari 2.1, 3. katman): hucumcu birkac kosu secenegini (arkaya, ayaga, kanada) rolu, gorev karti ve bosluga gore tartar;
            // secilen kosu 1,5-2,5 s surer. Sekil iskelet, kosular ustundeki kas.
            if (inPoss && p.pos !== 'GK' && carrier && carrier.side === s && ph > 0.4) {
                const run = runChoice(st, p, carrier, offL, txf, tyf, runCount);
                if (run) {
                    const lim = offL - 0.4 + Math.max(0, timingErr(st, p));
                    [tx, ty] = fromFrame(s, Math.min(run.txf, lim), run.tyf);
                    urg = Math.max(urg, run.urg);
                }
            }
            // topsuz hucum oyuncusu markajdan siyrilir: yakin rakipten 2 m uzaga kayar
            if (inPoss && p.pos !== 'GK') {
                const mk = nearestOpp(st, p);
                if (mk && mk.d < 2.5 && P.shakeM > 0) {
                    const ux = (p.x - mk.p.x) / (mk.d || 1), uy = (p.y - mk.p.y) / (mk.d || 1);
                    tx += ux * P.shakeM;
                    ty += uy * P.shakeM;
                    urg = Math.max(urg, 0.8);
                }
            }
            // hucumcular cizgiye kosarken, savunmacilar geriye donerken (gecis) daha hizli hareket eder
            if (inPoss && (p.pos === 'ST' || p.pos === 'W'))
                urg = P.transUrg;
            if (!inPoss && toFrame(s, p.x, p.y)[0] - txf > 8)
                urg = P.transUrg;
            if (p.pos === 'GK' && gkOut) {
                [tx, ty] = gkOut;
                urg = 1;
            }
            const cov = coverMap.get(p);
            if (cov) {
                [tx, ty] = cov;
                urg = 0.85;
            }
            // kaleci: kendi kalesine gelen sut - topun yolunu keser (dalis hizi), tepkiden sonra
            if (p.pos === 'GK' && loose && st.ball.kind === 'shot' && st.ball.kicker && st.ball.kicker.side !== s) {
                // sut: kaleci cizgisinden cok acilmaz; topun yolunda kendisine en yakin noktaya (yana) atilir
                const pts = ballPath(st);
                if (st.ball.pkY !== undefined) {
                    [tx, ty] = fromFrame(s, 0.8, toFrame(s, 0, st.ball.pkY)[1]);
                } // penalti: tahmin ettigi koseye dalar
                else {
                    let best = null, bd = 1e9;
                    for (const pt of pts) {
                        if (pt.z > 2.6)
                            continue;
                        const dd = hyp(pt.x - p.x, pt.y - p.y);
                        if (dd < bd) {
                            bd = dd;
                            best = pt;
                        }
                    }
                    if (best) {
                        tx = best.x;
                        ty = best.y;
                    }
                    else {
                        const last = pts[pts.length - 1];
                        const [, lyf] = toFrame(s, last.x, last.y);
                        [tx, ty] = fromFrame(s, 1.0, clamp(lyf, 29.5, 38.5));
                    }
                }
                urg = 1.25; // dalis
            }
            const ch = chase.get(p);
            if (ch) {
                tx = ch.x;
                ty = ch.y;
                urg = 1;
                // tepki suresi dolmadiysa oyuncu henuz donmemistir: yerinde kalir
                if (st.ball.kicker && st.t - st.ball.kickT < reactOf(st, p)) {
                    tx = p.x;
                    ty = p.y;
                }
            }
            if (pressers.includes(p) && carrier) {
                // pres yapan, tasiyicinin kale tarafinda durur (yolu kapatir)
                const [gx, gy] = fromFrame(s, 0, 34);
                const gd = hyp(gx - carrier.x, gy - carrier.y) || 1;
                tx = carrier.x + ((gx - carrier.x) / gd) * 1.2;
                ty = carrier.y + ((gy - carrier.y) / gd) * 1.2;
                // tasiyici gecmisse (kendi kalesine daha yakinsa) tam hizla geri kosar
                if (toFrame(s, carrier.x, carrier.y)[0] < toFrame(s, p.x, p.y)[0] - 1)
                    urg = 0.95;
                if (urg < 0.9)
                    urg = 0.9;
            }
            // kullanici kontrolu: joystick varsa hedef o yondedir (pas yoldayken alici da yonlendirilir); baski tusu basiliysa tasiyiciya kosar
            const ctl = st.control[s];
            if (ctl && ctl.player === p) {
                const inp = ctl.input;
                const mag = hyp(inp.mx, inp.my);
                if (inp.press && carrier && carrier.side !== s) {
                    // baski: tasiyiciya kosar; sprintle tam hiz (kondisyon yakar), sprintsiz kosu hizi
                    tx = carrier.x;
                    ty = carrier.y;
                    urg = inp.sprint ? 1 : 0.8;
                    if (inp.sprint)
                        p.k = Math.max(0, p.k - sprintLoss(st.dt));
                }
                else if (mag > 0.15) {
                    const k = Math.min(1, mag);
                    let homed = false;
                    if (ch && p === st.ball.intended) {
                        // kendi pasinin alicisi: topa kendisi kosar (joystick ilk dokunustan sonra devreye girer)
                        tx = ch.x;
                        ty = ch.y;
                        urg = 1;
                        homed = true;
                    }
                    else if (loose && p.pos !== 'GK') {
                        // bos topa yonelme (ana dinamik, karar 18 Aralik): top sahipsizken joystick kabaca topun varacagi noktayi gosteriyorsa
                        // futbolcu o noktaya kendisi kosar (dokunmatikte 0,9 m'lik temas alanini elle tutturmak zor). Joystick baska yone
                        // itiliyse (60 dereceden cok) kullanici ne diyorsa o. Rakibin hedefli pasinda yalniz top cok yakinken (3 m) yardim eder.
                        const bb = st.ball;
                        const c0 = ch ?? chaseTarget(p, ballPath(st), 0, playerSpeed(p), bb.kicker && bb.kicker.side === s ? P.ctrlSpeed - 1 : 99);
                        const hx = c0.x - p.x, hy = c0.y - p.y, hd = hyp(hx, hy);
                        const cosA = hd > 0.05 ? (hx * inp.mx + hy * inp.my) / (hd * mag) : 1;
                        const rival = !!bb.kicker && bb.kicker.side !== s && !!bb.intended && bb.kind !== 'loose';
                        if (c0.t < 4 && ((hd < 3 && cosA > 0.2) || (!rival && cosA > 0.5))) {
                            tx = c0.x;
                            ty = c0.y;
                            urg = inp.sprint ? 1 : 0.88;
                            homed = true;
                            if (st.t % 1 < dt)
                                dbg('bos_top_yonelme');
                        }
                    }
                    if (!homed) {
                        tx = p.x + (inp.mx / mag) * 6 * k;
                        ty = p.y + (inp.my / mag) * 6 * k;
                        urg = (inp.sprint ? 1.0 : 0.72) * k;
                    }
                    if (inp.sprint)
                        p.k = Math.max(0, p.k - sprintLoss(st.dt));
                }
            }
            // ver-kac (karar 18 Aralik): kullanici kendi pasi yoldayken Ara'ya bastiysa pasi veren ileri kosar; ofsayt cizgisini gecmez,
            // top ona atilinca hedeflenen alici olarak devam eder (asagidaki genel kural)
            if (ctl && ctl.oneTwo && ctl.oneTwo.runner === p && ctl.player !== p && st.t < ctl.oneTwo.until && inPoss && !deadBall) {
                const [rxf0, ryf0] = toFrame(s, p.x, p.y);
                const lim = Math.max(rxf0, offL - 0.6);
                [tx, ty] = fromFrame(s, clamp(Math.min(rxf0 + 16, lim), 4, 101), clamp(ryf0 + clamp((34 - ryf0) * 0.12, -2.5, 2.5), 3, 65));
                urg = 1;
            }
            // kullanici kaleci cikisi (Degistir basili): kaleci topa / tasiyiciya kosar, birakinca normal kurallara doner
            if (ctl && ctl.input.gkRush && p.pos === 'GK' && !inPoss && !deadBall && bxf < P.gkRushZone) {
                // kullanici kaleci cikisi: yalniz top kendi son ucte birimizdeyken; kale cizgisinden en cok gkRushMax uzaklasir
                if (carrier) {
                    tx = carrier.x;
                    ty = carrier.y;
                }
                else {
                    const c0 = chaseTarget(p, ballPath(st), 0, playerSpeed(p));
                    tx = c0.x;
                    ty = c0.y;
                }
                const [rxf, ryf] = toFrame(s, tx, ty);
                if (rxf > P.gkRushMax)
                    [tx, ty] = fromFrame(s, P.gkRushMax, ryf);
                urg = 1.15;
                if (st.t % 1 < dt)
                    dbg('kaleci_cikisi_kullanici');
            }
            // yarisi kaybeden savunmaci kisa sure yavas
            if (p.beatenUntil !== undefined && st.t < p.beatenUntil)
                urg = Math.min(urg, 0.35);
            // yeniden baslatmada rakip topa 9,15 m'den fazla yaklasamaz
            if (deadBall && carrier && carrier.side !== s) {
                const dbx = p.x - st.ball.x, dby = p.y - st.ball.y;
                const db = hyp(dbx, dby);
                const dt2 = hyp(tx - st.ball.x, ty - st.ball.y);
                if (db < 9.15 || dt2 < 9.15) {
                    const nx = db > 0.1 ? dbx / db : (eff(s) === 0 ? -1 : 1), ny = db > 0.1 ? dby / db : 0;
                    tx = st.ball.x + nx * 9.6;
                    ty = st.ball.y + ny * 9.6;
                    urg = 0.8;
                }
            }
            {
                const [kx, ky, inside] = keepAway(guard, p, tx, ty);
                tx = kx;
                ty = ky;
                if (inside)
                    urg = Math.max(urg, 1);
            }
            const sp = p.speedBase * kf(p.k) * urg * (p.injured ? 0.5 : 1);
            if (urg >= 0.98 && p.pos !== 'GK' && !(ctl && ctl.player === p))
                p.k = Math.max(0, p.k - sprintLoss(dt)); // botun tam hiz kosusu da kondisyon yakar
            moves.set(p, moveToward(p, tx, ty, sp, dt, p.pos === 'GK' ? P.accel * 2.5 : nearGuard(guard, p) ? P.accel * 4 : P.accel)); // kaleci patlayici; duran top cemberinde sert fren
            face(p, st.ball.x - p.x, st.ball.y - p.y, 0.3);
        }
    }
    for (const p of st.players)
        if (p !== carrier && !moves.has(p)) {
            p.vx = 0;
            p.vy = 0;
        }
    for (const [p, [x, y, vx, vy]] of moves) {
        p.vx = vx;
        p.vy = vy;
        p.x = clamp(x, -1, L + 1);
        p.y = clamp(y, -1, W + 1);
    }
}
// futbolcular birbirinin icine girmez
function separate(st) {
    // Jacobi: once tum itmeler hesaplanir, sonra birlikte uygulanir (sira/yan bagimsiz)
    const ps = st.players;
    const minD = P.sepD;
    const sameD = P.sepD;
    const mx = new Array(ps.length).fill(0), my = new Array(ps.length).fill(0);
    const wpd = st.pending ?? st.spWait;
    const wall = wpd && (wpd.kind === 'fk' || wpd.kind === 'fkshot') ? wpd.wallSet : undefined;
    for (let i = 0; i < ps.length; i++) {
        const a = ps[i];
        if (a.off)
            continue;
        for (let j = i + 1; j < ps.length; j++) {
            const b = ps[j];
            if (b.off)
                continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (!(d < (a.side === b.side ? sameD : minD)))
                continue; // NaN dahil: uzak ya da gecersiz ciftte itme yok
            // barajdakiler omuz omuza durur (ayrilma itmesi yok)
            if (a.side === b.side && wall && wall.includes(a) && wall.includes(b))
                continue;
            // top sahibi ile rakibi arasinda itme yok: mudahale/omuz omuza mucadele temasi gerekir
            if (a.side !== b.side && (st.owner === a || st.owner === b))
                continue;
            let nx, ny;
            if (d > 0.01) {
                nx = dx / d;
                ny = dy / d;
            }
            else if (a.side !== b.side) {
                nx = eff(a.side) === 0 ? 1 : -1;
                ny = 0;
            } // herkes kendi kalesine dogru
            else {
                nx = 0;
                ny = 1;
            }
            // itme adim suresiyle olceklenir (saniye basina ayni etki)
            const push = (((a.side === b.side ? sameD : minD) - d) / 2) * Math.min(1, st.dt / 0.1);
            // barajdaki oyuncu yerinden itilmez (rakip baraja yaslaninca baraj topa dogru kaymasin); iten taraf geri gider
            const inWa = !!wall && wall.includes(a), inWb = !!wall && wall.includes(b);
            const wa = st.owner === a || inWa ? (inWa ? 0 : 0.3) : 1;
            const wb = st.owner === b || inWb ? (inWb ? 0 : 0.3) : 1;
            mx[i] -= nx * push * wa;
            my[i] -= ny * push * wa;
            mx[j] += nx * push * wb;
            my[j] += ny * push * wb;
        }
    }
    for (let i = 0; i < ps.length; i++) {
        ps[i].x += mx[i];
        ps[i].y += my[i];
    }
    if (st.owner)
        ballAt(st, st.owner);
}
// ---------- Mac ici taktik degisikligi, durum taktikleri, rakibi okuma ----------
// Taktik degisikligi hemen uygulanir; 5 oyun dakikasi uyum suresi boyunca T -10. Mac basina en fazla 3 degisiklik.
export function setTactic(st, side, patch, formation) {
    if (st.tacticChanges[side] >= 3)
        return false;
    rec(st, 'tac', side, [JSON.parse(JSON.stringify(patch)), formation]);
    const t = st.teams[side];
    const formChange = !!formation && formation !== t.formation;
    if (formChange) {
        t.formation = formation;
        patch = { ...patch };
        if (patch.shapeDef === undefined)
            patch.shapeDef = undefined;
    }
    t.tactic = applyDoctrine({ ...t.tactic, ...patch });
    if (formChange || patch.shapeDef !== undefined || patch.shapeAtt !== undefined || patch.doctrine !== undefined) {
        if (formChange) {
            t.tactic.shapeDef = patch.shapeDef;
            t.tactic.shapeAtt = patch.shapeAtt;
        }
        const { def: form, att } = shapesOf(t);
        const pos = FORM_POS[t.formation];
        for (const p of st.players) {
            if (p.side !== side || p.off || p.idx >= 11)
                continue;
            if (p.pos === 'GK' || pos[p.idx] === 'GK')
                continue;
            p.ax = form[p.idx][0];
            p.ay = form[p.idx][1];
            p.ox = att[p.idx][0];
            p.oy = att[p.idx][1];
            p.pos = pos[p.idx];
        }
    }
    if (formChange || patch.rotations !== undefined) {
        st._inTac = true;
        setRotations(st, side, patch.rotations ?? t.tactic.rotations);
        st._inTac = false;
    }
    st.tacticChanges[side]++;
    st.adaptUntil[side] = st.clock + (st.teams[side].adaptMin ?? P.adaptMin) * 60;
    st.events.push({ t: st.clock, type: 'tactic', side, text: formation ?? '' });
    return true;
}
// kosullu kurallar: her adimda tetikler kontrol edilir; eylem taktik yamasi (sureli ya da kalici), 1 oyun dk uyum bedeli, bekleme suresi
function applyRuleAction(st, side, r) {
    const t = st.teams[side];
    const a = r.then;
    const revert = {};
    if (a.tactic) {
        for (const k of Object.keys(a.tactic))
            revert[k] = t.tactic[k];
        t.tactic = { ...t.tactic, ...a.tactic };
    }
    if (a.duties)
        for (const [num, d] of Object.entries(a.duties))
            setDuty(st, side, +num, d);
    if (a.formation && a.formation !== t.formation) {
        const n0 = st.tacticChanges[side];
        setTactic(st, side, {}, a.formation);
        st.tacticChanges[side] = n0;
    }
    if (a.duration)
        st.ruleSt[side].active.push({ id: r.id, until: st.t + a.duration, revert, set: a.tactic ?? {} });
    st.adaptUntil[side] = Math.max(st.adaptUntil[side], st.clock + 60); // 1 oyun dakikasi uyum
    st.ruleSt[side].last[r.id] = st.clock;
    st.ruleLog.push({ t: st.t, side, label: r.label });
    if (st.ruleLog.length > 20)
        st.ruleLog.shift();
    st.events.push({ t: st.clock, type: 'rule', side, text: r.label });
    dbg('kural_' + r.id);
}
function rulesStep(st) {
    const minute = st.clock / 60;
    for (const side of [0, 1]) {
        const rs = st.ruleSt[side];
        // sureli eylemlerin sonu
        for (let i = rs.active.length - 1; i >= 0; i--) {
            const a = rs.active[i];
            if (st.t >= a.until) {
                // yalniz bu kuralin koydugu deger hala duruyorsa geri al (arada kalici bir kural degistirdiyse dokunma)
                const t = st.teams[side];
                const patch = {};
                for (const k of Object.keys(a.revert))
                    if (t.tactic[k] === a.set[k])
                        patch[k] = a.revert[k];
                t.tactic = { ...t.tactic, ...patch };
                rs.active.splice(i, 1);
            }
        }
        const rules = st.teams[side].rules;
        if (!rules)
            continue;
        const gf = st.stats[side].goals, ga = st.stats[1 - side].goals;
        const live = liveTeam(st, side);
        const avgK = live.reduce((a, p) => a + p.k, 0) / Math.max(1, live.length);
        const lostNow = st.lastTurnoverT !== rs.lastTurnoverSeen && st.lastPossSide !== side && st.t - st.lastTurnoverT < 0.2;
        if (st.lastTurnoverT !== rs.lastTurnoverSeen && st.t - st.lastTurnoverT >= 0.2)
            rs.lastTurnoverSeen = st.lastTurnoverT;
        const gkLongNow = st.ruleSt[side].gkLongT >= 0 && st.t - st.ruleSt[side].gkLongT < 0.2;
        const reds = [st.stats[0].reds, st.stats[1].reds];
        for (const r of rules.slice(0, RULES_MAX)) {
            const last = rs.last[r.id];
            if (last !== undefined && minute - last / 60 < (r.cooldown ?? 5))
                continue;
            if (rs.active.some((a) => a.id === r.id))
                continue;
            let ok = true;
            for (const w of r.when) {
                if (w.kind === 'score') {
                    const d = gf - ga, by = w.by ?? 1;
                    ok = w.rel === 'level' ? d === 0 : w.rel === 'behind' ? d <= -by : d >= by;
                }
                else if (w.kind === 'minute')
                    ok = (w.from === undefined || minute >= w.from) && (w.to === undefined || minute < w.to);
                else if (w.kind === 'lost') {
                    const [bxf] = toFrame(side, st.ball.x, st.ball.y);
                    ok = lostNow && (w.where === undefined || (w.where === 'oppHalf' ? bxf > 52.5 : bxf <= 52.5));
                }
                else if (w.kind === 'oppGkLong')
                    ok = gkLongNow;
                else if (w.kind === 'stamina')
                    ok = avgK < w.below;
                else if (w.kind === 'redCard')
                    ok = (w.who === 'us' ? reds[side] : reds[1 - side]) > 0;
                if (!ok)
                    break;
            }
            if (!ok)
                continue;
            if (lostNow)
                rs.lastTurnoverSeen = st.lastTurnoverT;
            applyRuleAction(st, side, r);
        }
    }
}
export function setRules(st, side, rules) { rec(st, 'rules', side, [JSON.parse(JSON.stringify(rules))]); st.teams[side].rules = rules.slice(0, RULES_MAX); }
// Kolay seviye kaydiricisi: savunma (-2) .. hucum (+2); hat, pres, bek/orta saha cikisi, kosu ve tempo birlikte kayar; 1 oyun dk uyum, degisiklik hakkindan dusmez
// ---------- Dusunen bot (mimari 2.1, 4. katman): gozlem -> hipotez -> (ic simulasyon) -> ayar ----------
// Derinlik: 1 (Yari pro) 20 dk pencere / 2 aday, 2 (Pro) 15 dk / 3, 3 (Dunya) 10 dk / 5, 4 (Efsane) 8 dk / 8. Amator dusunmez.
const THINK_WIN = [0, 20, 15, 10, 8], THINK_CANDS = [0, 2, 3, 5, 8];
function thinkObserve(st, side) {
    const opp = (1 - side);
    const S = st.stats[side], O = st.stats[opp];
    return { xg: S.xg, xga: O.xg, shotsA: O.shots, turnOwn: S.turnovers, duels: S.duels, duelsA: O.duels, passAcc: S.passes ? S.passesOk / S.passes : 0.8 };
}
function thinkCandidates(st, side) {
    const opp = (1 - side);
    const t = st.teams[side], tac = t.tactic;
    const ob = thinkObserve(st, side), last = st.thinkSt[side].last;
    const dxg = ob.xg - last.xg, dxga = ob.xga - last.xga, dShotsA = ob.shotsA - last.shotsA;
    const gf = st.stats[side].goals, ga = st.stats[opp].goals, minute = st.clock / 60;
    const live = liveTeam(st, side), avgK = live.reduce((a, p) => a + p.k, 0) / Math.max(1, live.length);
    const z = st.zoneShots[opp];
    const flank = (z[0] + z[2]) / Math.max(1, z[0] + z[1] + z[2]);
    const c = [];
    const add = (id, label, patch, score, duties) => { if (score > 0)
        c.push({ id, label, patch, duties, score }); };
    // pencerede cok pozisyon verdik: hatti cek / presi azalt
    add('line-', 'Hattı geri çekti', { line: clamp((tac.line ?? 1) - 1, 0, 2) }, dxga * 2 + (ga > gf ? 0 : 0.3) - (tac.line === 0 ? 9 : 0));
    add('press-', 'Presi düşürdü', { press: clamp((tac.press ?? 1) - 1, 0, 2) }, dxga * 1.5 + (avgK < 55 ? 0.6 : 0) - (tac.press === 0 ? 9 : 0));
    // kanatlardan yiyoruz: genislik acik, bekler geride
    add('wide-def', 'Kanatları kapattı', { fb: 0, width: 2 }, (flank > 0.6 && dShotsA >= 3 ? 0.8 : 0) - (tac.fb === 0 ? 9 : 0));
    // az pozisyon uretiyoruz ve gerideyiz / berabereyiz: risk
    add('push', 'Yüklendi', { line: clamp((tac.line ?? 1) + 1, 0, 2), runs: 2, fb: 2 }, (ga >= gf && dxg < 0.15 && minute > 30 ? 0.7 : 0) + (ga > gf && minute > 60 ? 0.6 : 0) - (tac.line === 2 ? 9 : 0));
    add('cm-up', 'Orta sahayı ileri sürdü', { cm: 2 }, (ga >= gf && dxg < 0.2 ? 0.5 : 0) - (tac.cm === 2 ? 9 : 0));
    // yorgunluk: tempo dusur
    add('tempo-', 'Tempoyu düşürdü', { tempo: 0 }, (avgK < 50 ? 0.7 : 0) - (tac.tempo === 0 ? 9 : 0));
    // ondeyiz ve son 20 dk: kapan
    add('protect', 'Sonucu korumaya geçti', { line: 0, press: 0, tempo: 0, fb: 0 }, (gf > ga && minute > 70 ? 0.9 : 0) - (tac.line === 0 && tac.press === 0 ? 9 : 0));
    // pas isabeti dusuk ve pres yiyoruz: direkt oyun
    add('direct', 'Direkt oyuna döndü', { style: 2 }, (ob.passAcc < 0.72 && st.teams[opp].tactic.press === 2 ? 0.6 : 0) - (tac.style === 2 ? 9 : 0));
    // rakibin tehlikeli forveti: adam markaji (stoperler)
    const dang = st.reads[side]?.mark;
    add('mark', 'Forveti adam adama aldı', {}, dang !== undefined && dxga > 0.3 ? 0.5 : 0, Object.fromEntries(live.filter((p) => p.pos === 'CB').map((p) => [p.num, { mark: 1 }])));
    // daha once denenip sonuc vermeyen aday puan kaybeder
    for (const k of c)
        if (st.thinkSt[side].tried[k.id])
            k.score -= 0.4;
    c.sort((a, b) => b.score - a.score);
    return c;
}
// ic simulasyon: iki takimin bugunku taktikleriyle kisa mac(lar); aday yamasiyla ve yamasiz xG farki
function thinkSim(st, side, patch, duties, seed) {
    const me = st.teams[side], op = st.teams[1 - side];
    const mk = (t, pt, du) => ({ ...t, tactic: { ...t.tactic, ...pt }, duties: du ? { ...(t.duties ?? {}), ...du } : t.duties, rules: [], think: 0, mainTactic: undefined });
    const a = mk(me, patch, duties), b = mk(op, {});
    const s2 = createMatch(side === 0 ? a : b, side === 0 ? b : a, seed);
    const lim = P.thinkSimMin * 60;
    let g = 0;
    while (!s2.done && s2.clock < lim && g++ < 20000)
        step(s2);
    return s2.stats[side].xg - s2.stats[1 - side].xg;
}
function thinkStep(st) {
    const minute = st.clock / 60;
    for (const side of [0, 1]) {
        const depth = clamp(Math.round(st.teams[side].think ?? 0), 0, 4);
        if (!depth)
            continue;
        const ts = st.thinkSt[side];
        if (minute < ts.nextMin)
            continue;
        ts.nextMin = minute + THINK_WIN[depth];
        const cands = thinkCandidates(st, side).slice(0, THINK_CANDS[depth]);
        const ob = thinkObserve(st, side);
        ts.last = { xg: ob.xg, xga: ob.xga, shotsA: ob.shotsA, turnOwn: ob.turnOwn };
        // sezgisel modda (simulasyon yok) daha temkinli: yuksek esik ve mac basina sinirli degisiklik (dogrulanmamis fikir az denenir)
        const nChanged = Object.values(ts.tried).reduce((a, b) => a + b, 0);
        const thr = P.thinkSim ? 0.5 : 0.75, maxCh = P.thinkSim ? 6 : 1 + Math.ceil(depth / 2);
        if (!cands.length || cands[0].score < thr || nChanged >= maxCh) {
            st.thinkLog.push({ t: st.t, side, label: 'değişiklik yok', cand: cands.map((c) => c.id) });
            continue;
        }
        let best = cands[0];
        if (P.thinkSim) {
            // ic simulasyon: her aday ve "degisiklik yok" ayni tohumla; en iyi xG farki
            const seed = Math.floor(st.rng() * 1e9);
            const base = thinkSim(st, side, {}, undefined, seed);
            let bv = base + 0.05;
            let pick = null;
            for (const c of cands) {
                const v = thinkSim(st, side, c.patch, c.duties, seed);
                if (v > bv) {
                    bv = v;
                    pick = c;
                }
            }
            if (!pick) {
                st.thinkLog.push({ t: st.t, side, label: 'simülasyon: değişiklik yok', cand: cands.map((c) => c.id) });
                continue;
            }
            best = pick;
        }
        const t = st.teams[side];
        t.tactic = applyDoctrine({ ...t.tactic, ...best.patch });
        if (best.duties)
            for (const [num, d] of Object.entries(best.duties))
                setDuty(st, side, +num, d);
        ts.tried[best.id] = (ts.tried[best.id] ?? 0) + 1;
        st.adaptUntil[side] = Math.max(st.adaptUntil[side], st.clock + 60);
        st.thinkLog.push({ t: st.t, side, label: best.label, cand: cands.map((c) => c.id) });
        st.events.push({ t: st.clock, type: 'rule', side, text: best.label });
        dbg('bot_' + best.id);
    }
}
export function setMentality(st, side, m) {
    rec(st, 'ment', side, [m]);
    m = clamp(Math.round(m), -2, 2);
    const t = st.teams[side];
    if (!st.baseTactic[side])
        st.baseTactic[side] = { ...t.tactic };
    const b = st.baseTactic[side];
    // +-1: hat ve pres bir kademe; +-2: ayrica bek/orta saha cikisi, kosular ve tempo
    const sg = Math.sign(m);
    const sh = (v, on) => (on ? clamp((v ?? 1) + sg, 0, 2) : (v ?? 1));
    const patch = {
        line: sh(b.line, Math.abs(m) >= 1), press: sh(b.press, Math.abs(m) >= 1), fb: sh(b.fb, Math.abs(m) >= 2), cm: sh(b.cm, Math.abs(m) >= 2), runs: sh(b.runs, Math.abs(m) >= 2), tempo: sh(b.tempo, Math.abs(m) >= 2),
    };
    t.tactic = { ...t.tactic, ...patch };
    if (st.mentality[side] !== m) {
        st.adaptUntil[side] = Math.max(st.adaptUntil[side], st.clock + 60);
        st.events.push({ t: st.clock, type: 'adjust', side, text: m > 0 ? 'Hücum +' + m : m < 0 ? 'Savunma ' + m : 'Dengeli' });
    }
    st.mentality[side] = m;
}
// rakibi okuma: her 15 oyun dakikasinda baskin atak yonu ve en tehlikeli oyuncu; dogruluk T/100 (bot: sabit)
function readOpponent(st) {
    for (const side of [0, 1]) {
        const opp = (1 - side);
        // baskin atak yonu: rakibin hucum ucuncu bolgeye girisleri (sol/orta/sag), rakibin cercevesinde
        const z = st.zoneEntries[opp];
        const tot = z[0] + z[1] + z[2];
        let bias = 0;
        if (tot >= 6) {
            const L = z[0] / tot, R = z[2] / tot;
            const i = L >= 0.45 && L >= R + 0.15 ? 0 : R >= 0.45 && R >= L + 0.15 ? 2 : 1;
            if (i !== 1) {
                // rakibin cercevesindeki kanat, bizim cercevemizde hangi tarafa dusuyor
                const [wx, wy] = fromFrame(opp, 80, i === 0 ? 12 : 56);
                const [, oy] = toFrame(side, wx, wy);
                bias = oy < 34 ? -1 : 1;
            }
        }
        // en tehlikeli oyuncu: birikmis xG; hizli ise hat geri ceker, degilse en yakin stoper siki markaja alir
        const px = st.playerXg[opp];
        let danger = null, best = 0;
        for (const num in px)
            if (px[num] > best) {
                best = px[num];
                danger = st.players.find((p) => p.side === opp && p.num === +num && !p.off) ?? null;
            }
        const dropLine = !!danger && danger.traits.includes('Hızlı') && best >= 0.25;
        const mark = !!danger && !dropLine && best >= 0.3 && danger.pos !== 'GK' ? danger.num : undefined;
        if (bias === 0 && !dropLine && mark === undefined) {
            st.reads[side] = null;
            continue;
        }
        const acc = st.teams[side].ai?.readAcc ?? tEff(st, side) / 100;
        if (st.rng() < acc) {
            st.reads[side] = { bias, dropLine, mark, until: st.clock + P.readEvery * 60 };
            st.events.push({ t: st.clock, type: 'adjust', side, player: danger?.num, text: bias < 0 ? 'left' : bias > 0 ? 'right' : dropLine ? 'line' : 'mark' });
        }
        else
            st.reads[side] = null;
    }
}
// ---------- Oyuncu degisikligi ve sakatlik ----------
// Degisiklik istegi: ilk olu topta uygulanir. (Gercek oyunda kirmizi kart ve sakatlikta kisa duraklama ile kullaniciya sorulur; burada otomatik kural.)
function requestSub(st, side, out, reason) {
    if (st.subsLeft[side] <= 0 || st.subQueue.some((q) => q.out === out))
        return false;
    const bench = st.bench[side].filter((b) => b.off && !b.subbed);
    if (bench.length === 0)
        return false;
    let inn;
    if (out.pos === 'GK' || reason === 'gk')
        inn = bench.find((b) => b.pos === 'GK');
    if (!inn)
        inn = bench.find((b) => b.pos === out.pos && b.pos !== 'GK') ?? bench.find((b) => b.pos !== 'GK');
    if (!inn)
        return false;
    st.subQueue.push({ side, out, inn, reason });
    return true;
}
function applySubs(st, halfTime = false) {
    const opened = [false, false];
    const keep = [];
    while (st.subQueue.length) {
        const q = st.subQueue.shift();
        if (q.out.off || st.subsLeft[q.side] <= 0)
            continue;
        // devre arasi haric her kesintideki degisiklikler bir pencere kullanir; pencere kalmadiysa bekler
        if (!halfTime && !opened[q.side]) {
            if (st.subWindowsLeft[q.side] <= 0) {
                keep.push(q);
                continue;
            }
            st.subWindowsLeft[q.side]--;
            opened[q.side] = true;
        }
        st.subsLeft[q.side]--;
        st.stats[q.side].subs++;
        const o = q.out, n = q.inn;
        // giren oyuncu cikanin yerini (mevki ve saha konumu) alir; kaleci degisikliginde kale konumu
        n.off = false;
        n.ax = q.reason === 'gk' ? 4 : o.ax;
        n.ay = q.reason === 'gk' ? 34 : o.ay;
        n.ox = q.reason === 'gk' ? 4 : o.ox;
        n.oy = q.reason === 'gk' ? 34 : o.oy;
        n.idx = o.idx;
        if (q.reason !== 'gk')
            n.pos = o.pos === 'GK' ? 'GK' : o.pos;
        const [ex, ey] = fromFrame(n.side, 52.5, o.y < W / 2 ? 0.5 : W - 0.5);
        n.x = ex;
        n.y = ey;
        o.off = true;
        o.subbed = true;
        o.x = -10;
        o.y = -10;
        if (st.owner === o)
            st.owner = n;
        st.players.push(n);
        st.events.push({ t: st.clock, type: 'sub', side: q.side, player: n.num, player2: o.num, text: q.reason });
        say(st, 'sub', q.side, n, o);
        st.extra[st.half - 1] += 0.5;
    }
    st.subQueue.push(...keep);
}
// otomatik degisiklik kurali: kaleci yoksa yedek kaleci; sakat oyuncu; 60. dakikadan sonra tukenen oyuncu
// kullanicinin degisikligi: secilen oyuncu cikar, secilen yedek girer; ilk olu topta uygulanir
export function userSub(st, side, outNum, innNum) {
    rec(st, 'sub', side, [outNum, innNum]);
    if (st.subsLeft[side] <= 0)
        return false;
    const out = st.players.find((p) => p.side === side && !p.off && p.num === outNum);
    const inn = st.bench[side].find((b) => b.off && !b.subbed && b.num === innNum);
    if (!out || !inn || st.subQueue.some((q) => q.out === out || q.inn === inn))
        return false;
    st.subQueue.push({ side, out, inn, reason: 'user' });
    return true;
}
export function pendingSubs(st, side) { return st.subQueue.filter((q) => q.side === side).map((q) => ({ out: q.out.num, inn: q.inn.num })); }
// kullanici takiminda sakatlik / kaleci atilmasi karari kullanicinin (kisa duraklama paneli); sure dolarsa sayfa autoSubsFor cagirir
export function autoSubsFor(st, side) { rec(st, 'auto', side, []); autoSubs(st, side); }
export function suggestedSub(st, side, outNum) {
    const out = st.players.find((p) => p.side === side && !p.off && p.num === outNum);
    if (!out)
        return null;
    const bench = st.bench[side].filter((b) => b.off && !b.subbed);
    const inn = (out.pos === 'GK' ? bench.find((b) => b.pos === 'GK') : undefined) ?? bench.find((b) => b.pos === out.pos && b.pos !== 'GK') ?? bench.find((b) => b.pos !== 'GK');
    return inn ? inn.num : null;
}
function autoSubs(st, force) {
    for (const side of [0, 1]) {
        if (st.subsLeft[side] <= 0)
            continue;
        if (st.control[side] && force !== side)
            continue; // kullanici takimi: karar paneli (sayfa), sure dolunca force ile
        const live = liveTeam(st, side);
        const hasGk = live.some((p) => p.pos === 'GK' && !p.emergencyGk);
        if (!hasGk && st.bench[side].some((b) => b.off && !b.subbed && b.pos === 'GK')) {
            // kaleci atildi: en dusuk guclu saha oyuncusu cikar, yedek kaleci girer
            const cands = live.filter((p) => !p.emergencyGk).sort((a, b) => a.egBase - b.egBase);
            const emerg = live.find((p) => p.emergencyGk);
            const out = emerg ?? cands[0];
            if (out && requestSub(st, side, out, 'gk'))
                continue;
        }
        const inj = live.find((p) => p.injured && !st.subQueue.some((q) => q.out === p));
        if (inj && requestSub(st, side, inj, 'injury'))
            continue;
        // yorgunluk degisikligi: son pencere acil durumlar icin saklanir
        if (force !== side && st.clock >= 60 * 60 && st.subsLeft[side] > 1 && st.subWindowsLeft[side] > 1) { // yorgunluk degisikligi: kullanici takiminda yalniz kullanici
            const tired = live.filter((p) => p.pos !== 'GK' && p.k < P.subTiredK && !st.subQueue.some((q) => q.out === p)).sort((a, b) => a.k - b.k)[0];
            if (tired)
                requestSub(st, side, tired, 'tired');
        }
    }
}
// sakatlik: her oyun dakikasi kondisyona bagli risk (Metrik sekmesi)
function injuryRoll(st) {
    const minute = Math.floor(st.clock / 60);
    if (minute <= st.minuteMark)
        return;
    st.minuteMark = minute;
    if (minute > 0 && minute % P.readEvery === 0 && minute < 90)
        readOpponent(st);
    for (const p of st.players) {
        if (p.off || p.injured || st.stats[p.side].injuries >= P.injuryMax)
            continue;
        const r = (p.k >= 60 ? P.injuryRisk[0] : p.k >= 40 ? P.injuryRisk[1] : p.k >= 20 ? P.injuryRisk[2] : P.injuryRisk[3]) * WX.injury;
        if (st.rng() < r) {
            p.injured = true;
            p.speedBase *= 0.55;
            p.egBase *= 0.7;
            st.stats[p.side].injuries++;
            st.events.push({ t: st.clock, type: 'injury', side: p.side, player: p.num });
            st.extra[st.half - 1] += 1;
            addFx(st, p.x, p.y, 'foul');
            say(st, 'injury', p.side, p);
            // oyun durur; top ayni takimda kalir
            if (!st.pending && !st.celebrate)
                deadTime(st, 6 + st.rng() * 4, 'Sakatlık');
            st.keyUntil = st.t + 2;
            return;
        }
    }
}
function addFx(st, x, y, kind, at) {
    st.fx.push({ t: at ?? st.t, x, y, kind });
    if (st.fx.length > 16)
        st.fx.shift();
}
// anlatim kaydi; ayni ikili icin kisa surede tekrar yazilmaz
function say(st, k, s, a, b, c) {
    const last = st.log[st.log.length - 1];
    if (last && last.k === k && last.a === a?.num && last.s === s && st.clock - last.t < 20)
        return;
    st.log.push({ t: st.clock, k, s, a: a?.num, b: b?.num, c: c?.num, bs: b?.side, gk: a?.pos === 'GK' || b?.pos === 'GK' || undefined });
    if (st.log.length > 400)
        st.log.shift();
}
// ---------- Ana adim ----------
export function step(st) {
    if (st.done)
        return;
    st.stepN++;
    FLIP = st.half % 2 === 0;
    WX = st.wx;
    const dt = st.dt;
    FACE_DT = dt;
    st.t += dt;
    st.clock += dt;
    // efektif sure: mac saati yalniz top oyundayken akar (duran top beklemesi, gol sevinci, olu top sayilmaz);
    // saat fiziksel zamandan hizli akar; yorgunluk saate gore islenir (olu topta dinlenir)
    // duran top (santra, tac, aut, korner, serbest vurus, penalti) kullanilana kadar saat durur
    const restartWaiting = !!st.restartTaker && st.owner === st.restartTaker;
    const inPlay = !st.pending && !st.celebrate && st.t >= st.restartUntil && !restartWaiting;
    const dc = inPlay ? dt * P.clockRate : 0;
    st.clock += dc - dt;
    st.hclock += dc;
    const rest = inPlay ? 1 : 0.3;
    // doktrine aliskinlik: ana taktigin doktrininden farkli doktrinle oynayan takim 50. dakikadan sonra daha hizli yorulur
    const famK = [0, 1].map((i) => { const t = st.teams[i]; return st.clock > 50 * 60 && t.mainTactic?.doctrine && t.tactic.doctrine && t.mainTactic.doctrine !== t.tactic.doctrine ? P.unfamiliarFat : 1; });
    for (const p of st.players)
        if (!p.off)
            p.k = Math.max(0, p.k - (p.kDrop * famK[p.side] * dt * P.clockRate * rest * WX.drain) / 60);
    rulesStep(st);
    if (Math.round(st.t / st.dt) % Math.max(1, Math.round(0.5 / st.dt)) === 0)
        rotStep(st);
    thinkStep(st);
    injuryRoll(st);
    if (st.owner)
        st.stats[st.owner.side].possTicks++;
    // hucum ucuncu bolgeye giris sayaci (rakibi okuma icin): top sahibi 70 m cizgisini gecince bolge kaydedilir
    if (st.owner) {
        const os = st.owner.side;
        const [oxf, oyf] = toFrame(os, st.owner.x, st.owner.y);
        const inThird = oxf >= 70;
        if (inThird && !st.lastThird[os])
            st.zoneEntries[os][oyf < 23 ? 0 : oyf > 45 ? 2 : 1]++;
        st.lastThird[os] = inThird;
        st.lastThird[1 - os] = false;
    }
    else
        st.stats[st.lastPossSide].possTicks++;
    userStep(st);
    updateAnchorsAndMove(st);
    separate(st);
    if (st.celebrate && st.t >= st.celebrate.until) {
        // sevinc bitti: top santraya
        st.celebrate = null;
        placeBall(st, L / 2, W / 2);
    }
    if (st.pending) {
        if (st.t >= st.pending.at) {
            const pd = st.pending;
            st.pending = null;
            execPending(st, pd);
        }
    }
    else if (st.owner) {
        carrierAct(st);
    }
    else {
        // sahipsiz top: fizik ilerler, topa ilk yetisen alir
        moveBall(st);
        if (!st.pending && !st.owner)
            ballContacts(st);
    }
    st.ballZ = st.ball.z;
    // yari sonu: 45:00'dan sonraki ilk olu topta (en gec 30 oyun saniyesi sonra); yoldaki sut ve bekleyen
    // duran top (penalti, korner, serbest vurus) tamamlanmadan yari bitmez
    // altin gol (tek mac secenegi): uzatmada ilk gol maci bitirir; gol sevinci bitince dudugu calar
    if (st.knockout && st.tie === 'golden' && st.half >= 3 && st.stats[0].goals !== st.stats[1].goals && !st.celebrate) {
        st.pending = null;
        st.deadReason = '';
        st.events.push({ t: st.clock, type: 'end', side: 0 });
        st.done = true;
        return;
    }
    const deadNow = !!st.pending || !!st.celebrate || st.t < st.restartUntil || !st.owner && !ballMoving(st) && false;
    if (st.hclock >= st.halfEnd && (deadNow || st.hclock >= st.halfEnd + 30) && !(ballMoving(st) && st.ball.kind === 'shot') && !(st.pending && st.pending.kind !== 'kickoff')) {
        st.pending = null;
        st.celebrate = null;
        st.deadReason = '';
        if (st.half === 1 || (st.knockout && st.tie !== 'pens' && st.half < 4 && (st.half === 3 || st.stats[0].goals === st.stats[1].goals))) {
            // ikinci yari ya da (kupa, esitlik) uzatma yarilari
            const nextHalf = (st.half + 1);
            if (st.half === 2) {
                st.events.push({ t: st.clock, type: 'extra', side: 0 });
                st.subsLeft[0]++;
                st.subsLeft[1]++;
                st.subWindowsLeft[0]++;
                st.subWindowsLeft[1]++;
            }
            else
                st.events.push({ t: st.clock, type: 'half', side: 0 });
            st.half = nextHalf;
            FLIP = nextHalf % 2 === 0;
            st.t = 0;
            for (const ctl of st.control)
                if (ctl) {
                    ctl.oneTwo = null;
                    ctl.lastPress = null;
                    ctl.gkBackUntil = -9;
                } // yari saati sifirlandi: zamana bagli kullanici durumlari da
            st.nextDec = 0;
            st.hclock = 0;
            st.keyUntil = 0;
            st.deadStart = 0;
            st.restartUntil = 0;
            st.holdUntil = 0;
            st.lastTurnoverT = -99;
            st.lastRestartT = -99;
            st.lastGoalKickT = -99;
            st.halfEnd = st.half >= 3 ? 15 * 60 : 45 * 60; // efektif sure: uzatma dakikasi yok
            // devre arasi: kondisyon biraz toparlanir; bekleyen degisiklikler yapilir
            for (const p of st.players)
                p.k = Math.min(100, p.k + (st.half >= 3 ? 2 : 4));
            autoSubs(st);
            applySubs(st, true);
            kickoff(st, (st.half % 2 === 0 ? 1 : 0));
        }
        else {
            if (st.knockout && (st.half === 4 || st.tie === 'pens') && st.stats[0].goals === st.stats[1].goals)
                shootout(st);
            st.events.push({ t: st.clock, type: 'end', side: 0 });
            st.done = true;
        }
    }
}
// penalti atislari: 5'er atis, esitlikte tek tek; animasyonsuz, olay olarak kaydedilir
function shootout(st) {
    // atis sirasi: Bitirici, sonra mevki (forvet > kanat > orta saha > bek > stoper), esitlikte guncel etkin guc
    const rank = { ST: 5, W: 4, CM: 3, DM: 2, FB: 1, CB: 0, GK: -1 };
    const order = (side) => liveTeam(st, side).filter((p) => p.pos !== 'GK').sort((a, b) => (b.traits.includes('Bitirici') ? 1 : 0) - (a.traits.includes('Bitirici') ? 1 : 0) || rank[b.pos] - rank[a.pos] || eg(b) - eg(a));
    const takers = [order(0), order(1)];
    const score = [0, 0];
    const taken = [0, 0];
    const first = st.rng() < 0.5 ? 0 : 1;
    for (let round = 0; round < 30; round++) {
        for (const k of [0, 1]) {
            const side = ((first + k) % 2);
            const opp = (1 - side);
            const kicker = takers[side][taken[side] % Math.max(1, takers[side].length)];
            const keeper = gk(st, opp);
            const q = keeper ? Math.exp(P.shotSlope * Math.log(eg(kicker) / eg(keeper))) : 1;
            const p = clamp(P.penaltyP * q * (kicker.traits.includes('Bitirici') ? 1.05 : 1) * (keeper && keeper.traits.includes('Refleks') ? 0.95 : 1), 0.4, 0.95);
            const goal = st.rng() < p;
            taken[side]++;
            if (goal)
                score[side]++;
            st.events.push({ t: st.clock, type: 'shootout', side, player: kicker.num, text: goal ? 'goal' : 'miss' });
            // 5 atis icinde erken bitis / sonrasinda tek tek
            const rem0 = Math.max(0, 5 - taken[0]), rem1 = Math.max(0, 5 - taken[1]);
            if (taken[0] >= 5 && taken[1] >= 5) {
                if (taken[0] === taken[1] && score[0] !== score[1]) {
                    st.shootout = score;
                    return;
                }
            }
            else if (score[0] > score[1] + rem1 || score[1] > score[0] + rem0) {
                st.shootout = score;
                return;
            }
        }
    }
    st.shootout = score;
}
function extraSeconds(minutes, lo, hi) {
    return Math.round(clamp(minutes, lo, hi)) * 60;
}
function deadTime(st, sec, reason = '') {
    st.deadReason = reason;
    // oyun durdu: acik kalan vurus kuyrugu, gelisine niyeti ve mudahale baskisi sifirlanir (duran topta eski aksiyon tetiklenmesin)
    for (const ctl of st.control)
        if (ctl) {
            ctl.kick = null;
            ctl.pre = null;
            ctl.press50 = null;
            ctl.oneTwo = null;
            ctl.input.act = undefined;
        }
    st.spWait = null;
    st.restartKind = reason === 'Taç' ? 'throw' : reason === 'Aut' ? 'goalkick' : reason === 'Korner' ? 'corner' : reason === 'Kaleci aldı' ? 'gk' : reason === 'GOL' ? 'kickoff' : reason ? 'fk' : '';
    st.deadStart = st.t;
    // top oyun disinda: bu surede aksiyon olmaz, oyuncular sekle doner
    st.restartUntil = Math.max(st.restartUntil, st.t + sec);
    st.holdUntil = Math.max(st.holdUntil, st.t + sec);
    if (reason && reason !== 'GOL' && reason !== 'Kaleci aldı')
        st.lastRestartT = st.restartUntil;
    // olu top: bekleyen degisiklikler uygulanir (kaleci topu eline aldiginda oyun durmaz: Kural 3, degisiklik ancak top oyun disindayken)
    if (reason === 'Kaleci aldı')
        return;
    autoSubs(st);
    if (st.subQueue.length) {
        applySubs(st);
        st.restartUntil = Math.max(st.restartUntil, st.t + 3);
        st.holdUntil = Math.max(st.holdUntil, st.restartUntil);
    }
}
function giveBall(st, p, hold) {
    if (st.owner && st.owner !== p && st.owner.thruT !== undefined && st.t - st.owner.thruT < 8) {
        dbg(p.side === st.owner.side ? 'arapas_sonrasi_pasla' : 'arapas_sonrasi_kayip');
        st.owner.thruT = undefined;
    }
    if (p.side !== st.lastPossSide) {
        st.stats[p.side].turnovers++;
        st.lastTurnoverT = st.t;
    }
    st.owner = p;
    st.dribbling = false;
    st.nextDec = st.t + 0.5;
    st.gkFeet = false;
    if (st.restartTaker && st.restartTaker !== p) {
        st.restartTaker = null;
        st.takerKind = '';
        st.spWait = null;
    }
    const ctlG = st.control[p.side];
    if (ctlG)
        ctlG.holdStart = st.t;
    const b = st.ball;
    b.kind = 'none';
    b.kicker = null;
    b.intended = null;
    b.shot = null;
    b.offside = null;
    b.touch = p;
    b.dip = 0;
    b.pkY = undefined;
    b.noTouch = null;
    b.fromRestart = undefined;
    ballAt(st, p);
    st.lastPossSide = p.side;
    // tempo: hizli tempoda top daha az tutulur (daha cok aksiyon), yavas tempoda daha uzun
    st.holdUntil = st.t + hold * P.tempoHold[st.teams[p.side].tactic.tempo];
}
// ---------- Top tasiyici kararlari ----------
function carrierAct(st) {
    const c = st.owner;
    const side = c.side;
    const team = st.teams[side];
    const opp = side === 0 ? 1 : 0;
    ballAt(st, c);
    const [cxf, cyf] = toFrame(side, c.x, c.y);
    const press = pressureOn(st, c, c.x, c.y);
    // savunma mudahalesi (kaleci kendi ceza sahasinda topu elinde tutarken mudahale edilemez)
    const gkHolding = c.pos === 'GK' && !st.gkFeet; // kaleci topu elinde tutarken mudahale edilemez (Kural 12); ayakla oynarken (geri pas, aut) serbest
    const spHold = st.spWait !== null && st.restartTaker === c; // duran top kullanilana kadar mudahale yok
    if (st.t >= st.restartUntil && !gkHolding && !spHold) {
        const def = nearestOpp(st, c);
        // mudahale yalniz temas mesafesinde denenir (zar yok, once yetismek gerekir); top ayaktan uzaktaysa (sprint) daha erken
        const dBall = def ? hyp(def.p.x - st.ball.x, def.p.y - st.ball.y) : 99;
        if (def && Math.min(def.d, dBall + 0.6) < P.tackleReach && !def.p.injured && !(def.p.beatenUntil !== undefined && st.t < def.p.beatenUntil)) {
            if (def.p.pos === 'GK') {
                // kaleci ceza sahasinda topa cikar: alirsa elinde tutar, alamazsa gecilmistir
                const [gxf, gyf] = toFrame(def.p.side, def.p.x, def.p.y);
                if (gxf < 16.5 && Math.abs(gyf - 34) < 20.16 && st.rng() < P.gkSmother * 2 * st.dt) {
                    st.stats[opp].duels++;
                    if (st.rng() < duelWin(eg(def.p), eg(c) * dribbleSkill(c)) + P.gkSmotherBonus) {
                        dbg('kaleci_aldi');
                        addFx(st, c.x, c.y, 'save');
                        say(st, 'claim', opp, def.p, c);
                        giveBall(st, def.p, 2.0);
                        deadTime(st, 1.5 + st.rng() * 1.0, 'Kaleci aldı');
                        st.restartKind = 'gk';
                    }
                    else {
                        dbg('kaleci_gecildi');
                        def.p.beatenUntil = st.t + 1.2;
                        addFx(st, c.x, c.y, 'clean');
                        say(st, 'dribble', side, c, def.p);
                        st.holdUntil = st.t;
                        dribbleMove(st, c, 1);
                    }
                    return;
                }
            }
            else {
                const oppT = st.teams[opp];
                const [dxf] = toFrame(def.p.side, def.p.x, def.p.y);
                const nearOwnGoal = dxf < 35 ? 1 + (35 - dxf) / 35 : 1;
                // arkadan gelen mudahale: daha az denenir, daha cok faul olur
                const behind = toFrame(side, def.p.x, def.p.y)[0] < cxf + 0.3; // arkadan ya da yandan
                // saniye basina deneme sikligi (adim suresinden bagimsiz)
                const attempt = (P.tackleRate + 0.25 * oppT.tactic.press) * nearOwnGoal * (behind ? P.behindTry : 1) * st.dt;
                if (st.rng() < attempt) {
                    tackle(st, def.p, c, behind);
                    return;
                }
            }
        }
    }
    if (st.t < st.restartUntil)
        return;
    // kullanici kontrolundeki tasiyici: karar motoru devreden cikar, joystick ve butonlar yonetir
    const ctlC = st.control[side];
    if (ctlC && ctlC.player === c) {
        userCarrier(st, c, ctlC);
        return;
    }
    // ilk dokunus / tutma: baski varsa topu korur, yogun baskida hizli birakir
    const quick = press > 0.8 && st.t >= st.holdUntil - 0.8;
    if (st.restartTaker === c && st.t < st.holdUntil) {
        c.vx = 0;
        c.vy = 0;
        ballAt(st, c);
        return;
    } // duran top: yerinde, top surulmez
    if ((st.t < st.holdUntil && !quick) || st.t < st.nextDec - 1e-6) {
        if (st.dribbling)
            dribbleMove(st, c, 1);
        else
            shieldMove(st, c);
        return;
    }
    st.nextDec = st.t + 0.5;
    aiDecide(st, c);
}
// yapay zeka tasiyici karari: sut / pas / ara pas / top surme (beklenen deger + hata payi)
function aiDecide(st, c) {
    const side = c.side;
    const team = st.teams[side];
    const opp = side === 0 ? 1 : 0;
    const [cxf, cyf] = toFrame(side, c.x, c.y);
    const press = pressureOn(st, c, c.x, c.y);
    // secenekler
    const noiseSigma = P.noise * (0.7 - (0.3 * (team.U - 60)) / 100) * (1 + press) * (team.ai?.noiseMult ?? 1);
    let bestEV = -1e9;
    let bestAct = { kind: 'dribble' };
    // kaleciyle karsi karsiya mi: onunde (kaleci haric) rakip yok, kaleye 30 m'den yakin
    const keeperO = gk(st, opp);
    const gkxfC = keeperO ? toFrame(side, keeperO.x, keeperO.y)[0] : 105;
    const gkDist = keeperO ? hyp(keeperO.x - c.x, keeperO.y - c.y) : 99;
    const oneOnOne = cxf > 72 && !st.players.some((o) => {
        if (o.side === side || o.off || o.pos === 'GK')
            return false;
        const [oxf, oyf] = toFrame(side, o.x, o.y);
        return oxf > cxf - 0.5 && Math.abs(oyf - cyf) < 5 + (oxf - cxf) * 0.4 && hyp(o.x - c.x, o.y - c.y) < 14;
    });
    // duran topta (taç, santra, aut, serbest vurus) top surulmez; tac ve santradan sut cekilmez
    const mustPass = st.restartTaker === c;
    const noShot = mustPass && (st.restartKind === 'throw' || st.restartKind === 'kickoff' || st.restartKind === 'goalkick');
    // sut
    const distGoal = hyp(105 - cxf, 34 - cyf);
    let shotM = null;
    if (distGoal < P.longShotMax && !noShot) {
        shotM = shotModel(st, c, cxf, cyf, press, oneOnOne);
        // uzaktan sut: 20 m otesinde onu bos ve merkeze yakin olan oyuncu ara sira dener (eğilim mesafeyle duser, baskiyla kalkar)
        const centr = Math.exp(-Math.pow((cyf - 34) / 12, 2));
        const longBonus = distGoal > 20 && press < 0.4 ? P.longShotBias * clamp((P.longShotMax - distGoal) / 8, 0, 1) * centr * (1 - press / 0.4) : 0;
        const ev = shotM.xg * P.shotW + P.shotBias + longBonus + gauss(st.rng) * noiseSigma;
        if ((shotM.raw >= P.minShotXg || oneOnOne || longBonus > 0) && ev > bestEV) {
            bestEV = ev;
            bestAct = { kind: 'shot' };
        }
    }
    // paslar
    const mates = liveTeam(st, side).filter((p) => p !== c);
    const curOppThreat = threat(105 - cxf, 68 - cyf);
    const offLine0 = offsideLine(st, side);
    const defLine2 = (() => { const xs = st.players.filter((o) => o.side !== side && !o.off).map((o) => toFrame(side, o.x, o.y)[0]).sort((a, b) => b - a); return xs.length > 1 ? xs[1] : 105; })(); // rakibin sondan ikinci oyuncusu (top haric)
    for (const m of mates) {
        const d = hyp(m.x - c.x, m.y - c.y);
        if (d < 4 || d > 55)
            continue;
        let [mxf, myf] = toFrame(side, m.x, m.y);
        if (m.pos === 'GK' && mxf > 20)
            continue;
        if (mxf > offLine0 + 0.3)
            continue; // ofsaytta olana pas verilmez
        const pe = passEval(st, c, m);
        const ps = pe.p;
        // kosudaki arkadas: pas kosunun hedefine degerlendirilir (ayaga / kanada kosan oyuncu bos alana varacak)
        const rp = m._run;
        let recvPress = pressureOn(st, m, m.x, m.y, 4);
        if (rp && st.t < rp.until && rp.kind !== 'behind') {
            const [rx, ry] = fromFrame(side, rp.txf, rp.tyf);
            mxf = rp.txf;
            myf = rp.tyf;
            recvPress = pressureOn(st, m, rx, ry, 4);
        }
        const v = threat(mxf, myf) * (1 - 0.25 * recvPress);
        const lossV = threat(105 - mxf, 68 - myf);
        let ev = ps * v - (1 - ps) * lossV;
        // stil: kisa pas uzun pasi sevmez, direkt ileri pasi sever; gorev karti pas menzili oyuncuya ozel
        const pr = dutyOf(st, c).pass;
        if (pr === 0 && d > 20)
            ev -= 0.005 * (d - 20) / 10;
        if (pr === 2)
            ev += 0.0004 * Math.max(0, d - 15);
        if (team.tactic.style === 0 && d > 25)
            ev -= 0.004 * (d - 25) / 10;
        if (team.tactic.style === 2)
            ev += 0.0004 * Math.max(0, mxf - cxf);
        // tempo: hizli tempo gecis aninda (kontra) ileriyi sever, yavas tempo guvenligi
        if (team.tactic.tempo === 2 && st.t - st.lastTurnoverT < P.transWin)
            ev += 0.0006 * Math.max(0, mxf - cxf);
        if (team.tactic.tempo === 0)
            ev += 0.004 * (ps - 0.85);
        ev += P.safePass * (ps - 0.8); // guvenli pas egilimi (pas isabeti kalibrasyonu)
        // kaleciyle karsi karsiya ve merkezdeyken geriye pas yok (cizgiden geri cikarma haric)
        if (oneOnOne && mxf < cxf - 3 && Math.abs(cyf - 34) < 16 && cxf < 97)
            ev -= 0.05;
        // savunmanin arkasina sarkmisken (ofsayt cizgisinin otesinde) geriye orta sahaya pas yok: orta, sut ya da surme
        if (cxf > 75 && mxf < cxf - 6 && (cxf > defLine2 + 1 || (oneOnOne && press < 1)) && !(cxf >= 97 && Math.abs(cyf - 34) > 8))
            ev -= 0.04;
        ev += gauss(st.rng) * noiseSigma;
        if (ev > bestEV) {
            bestEV = ev;
            bestAct = { kind: 'pass', target: m, p: ps, air: pe.air };
        }
    }
    // ara paslar
    let thru = null;
    const seeG = percOf(c, false).G; // tasiyicinin gormesi: bosluğu goren ara pasi gorur, goremeyen gormez (pres boslugunun cezasi)
    for (const o of throughOptions(st, c, mates)) {
        const ps = o.path * o.race * (1 - o.off);
        let ev = ps * threat(o.vxf, o.tyf) * P.thruV * (0.5 + 0.5 * seeG) - (1 - ps) * threat(105 - o.txf, 68 - o.tyf);
        if (team.tactic.style === 0)
            ev -= 0.003;
        if (team.tactic.style === 2)
            ev += 0.002;
        ev += gauss(st.rng) * noiseSigma;
        if (ev > bestEV) {
            bestEV = ev;
            bestAct = { kind: 'through' };
            thru = o;
        }
    }
    // top surme
    {
        let keep = 0.97;
        for (const o of frontDefenders(st, c))
            keep *= 1 - P.takeOnK * duelWin(eg(o.p), eg(c) * dribbleSkill(c)) * (1 - o.d / 3);
        // onu bossa top surmek daha fazla alan kazandirir (kontra / ara pas sonrasi)
        const openAhead = !st.players.some((o) => o.side !== side && !o.off && o.pos !== 'GK' && toFrame(side, o.x, o.y)[0] > cxf - 1 && hyp(o.x - c.x, o.y - c.y) < 10);
        let nx = Math.min(104, cxf + (openAhead ? P.openGain : 4));
        const ny = cyf + (34 - cyf) * 0.08;
        let v = threat(nx, ny);
        if (oneOnOne) {
            // kaleciyle karsi karsiya: kaleci uzaktaysa topu surup yaklasmak, yakinsa vurmak dogru
            nx = Math.min(nx, gkxfC - 4);
            v = gkDist > 6.5 && nx > cxf + 2 ? 0.8 * Math.min(P.maxShotP, baseXg(nx, ny) * P.oneOnOne * P.xgScale) * P.shotW : threat(nx, ny) * 0.5;
        }
        let ev = keep * v - (1 - keep) * curOppThreat;
        if (team.tactic.tempo === 0)
            ev += 0.002;
        if (c.pos === 'GK')
            ev -= 0.05; // kaleci top surmez, hemen oynar
        if (mustPass)
            ev = -1e9;
        ev += gauss(st.rng) * noiseSigma;
        if (ev > bestEV) {
            bestEV = ev;
            bestAct = { kind: 'dribble' };
        }
    }
    if (mustPass && bestAct.kind === 'dribble') {
        // hic pas secenegi cikmadiysa en yakin takim arkadasina
        const m = liveTeam(st, side).filter((p) => p !== c && p.pos !== 'GK').reduce((b0, p) => (!b0 || hyp(p.x - c.x, p.y - c.y) < hyp(b0.x - c.x, b0.y - c.y) ? p : b0), null);
        if (m)
            bestAct = { kind: 'pass', target: m, p: 0.8, air: false };
    }
    // kaleci: guvenli pas yoksa (p < 0,8) kimseye gitmeyecek pas yerine uzaklastirma oncelik sirasi (kendi pasini kovalamasin)
    if (c.pos === 'GK' && bestAct.kind === 'pass' && (bestAct.p ?? 1) < 0.8 && !mustPass) {
        dbg('kaleci_uzaklastirma');
        clearBall(st, c, false);
        return;
    }
    if (c.pos === 'GK' && bestAct.kind === 'dribble') {
        dbg('kaleci_uzaklastirma');
        clearBall(st, c, false);
        return;
    }
    dbg('karar_' + bestAct.kind + (cxf > 70 ? '_hucum' : ''));
    if (oneOnOne && bestAct.kind === 'pass' && bestAct.target && toFrame(side, bestAct.target.x, bestAct.target.y)[0] < cxf - 6)
        dbg('birebir_geri_pas');
    if (oneOnOne)
        dbg('birebir_karar_' + bestAct.kind);
    const restartKind = st.restartKind;
    st.restartKind = '';
    if (c.thruT !== undefined && st.t - c.thruT < 6) {
        if (bestAct.kind !== 'dribble') {
            dbg('arapas_sonrasi_' + bestAct.kind);
            if (bestAct.kind === 'shot' && shotM) {
                DBG.arapas_sut_xg = (DBG.arapas_sut_xg ?? 0) + shotM.xg;
                DBG.arapas_sut_x = (DBG.arapas_sut_x ?? 0) + cxf;
                DBG.arapas_sut_gkd = (DBG.arapas_sut_gkd ?? 0) + gkDist;
                DBG.arapas_sut_1v1 = (DBG.arapas_sut_1v1 ?? 0) + (oneOnOne ? 1 : 0);
                DBG.arapas_sut_blk = (DBG.arapas_sut_blk ?? 0) + shotM.pBlock;
            }
            c.thruT = undefined;
        }
        if (globalThis.TR2)
            globalThis.TR2.push({ cxf: +cxf.toFixed(1), cyf: +cyf.toFixed(1), one: oneOnOne, gkD: +gkDist.toFixed(1), act: bestAct.kind, near: +(nearestOpp(st, c)?.d ?? 0).toFixed(1), front: frontDefenders(st, c).length, press: +press.toFixed(2), xg: shotM ? +shotM.xg.toFixed(3) : -1 });
    }
    const noOff = restartKind === 'throw' || restartKind === 'goalkick' || restartKind === 'corner';
    if (bestAct.kind === 'shot') {
        // kaleci cizgisinden aciksa ve arada mesafe varsa asirtma (kaleci ustunden, kale cizgisinde inis)
        const kxf = keeperO ? toFrame(side, keeperO.x, keeperO.y)[0] : 104;
        const off = 105 - kxf;
        if (keeperO && off > 6 && distGoal > 11 && distGoal < 35 && gkDist > 4 && !keeperO.emergencyGk) {
            dbg('asirtma');
            chipShot(st, c, shotM.xg);
        }
        else
            shootAt(st, c, shotM.xg, { power: clamp(distGoal / 30, 0.3, 1) });
    }
    else if (bestAct.kind === 'pass')
        passTo(st, c, bestAct.target, { air: bestAct.air, noOff });
    else if (bestAct.kind === 'through')
        throughTo(st, c, thru, noOff);
    else {
        // onunde savunmaci varsa birebir: gecerse ilerler, gecemezse top kaybi
        const front = frontDefenders(st, c);
        if (front.length > 0 && st.t >= st.restartUntil) {
            dbg('birebir');
            let pWin = 1;
            for (const o of front)
                pWin *= 1 - P.takeOnK * duelWin(eg(o.p), eg(c) * dribbleSkill(c)) * (1 - o.d / 3);
            if (st.rng() >= pWin) {
                dbg('birebir_kayip');
                const o = front[0].p;
                const Pp = [0.8, 1.0, 1.3][st.teams[o.side].tactic.press];
                const inBoxC = cxf > 88.5 && Math.abs(toFrame(c.side, c.x, c.y)[1] - 34) < 20.16;
                if (st.rng() < P.foulBase * P.takeOnFoul * Pp * (1 + 0.6 * (1 - o.k / 100)) * (inBoxC ? P.inBoxFoul : 1)) {
                    st.stats[o.side].duels++;
                    foul(st, o, c, cxf);
                    return;
                }
                st.stats[o.side].duels++;
                addFx(st, c.x, c.y, 'clean');
                say(st, 'tackle', o.side, o, c);
                giveBall(st, o, 0.8);
                return;
            }
            if (front[0].d < 2) {
                // calim: gecilen savunmaci kisa sure geride kalir, tasiyici yandan sıyrılır
                const o = front[0].p;
                o.beatenUntil = st.t + 0.8;
                addFx(st, c.x, c.y, 'skill');
                say(st, 'dribble', c.side, c, o);
                const [cx0, cy0] = toFrame(c.side, c.x, c.y);
                const [ox0, oy0] = toFrame(c.side, o.x, o.y);
                const [nx0, ny0] = fromFrame(c.side, cx0 + 1.2, cy0 + (cy0 >= oy0 ? 1.5 : -1.5));
                c.x = nx0;
                c.y = ny0;
                ballAt(st, c);
            }
        }
        dribbleMove(st, c, 1);
        st.dribbling = true;
        st.holdUntil = st.t + 0.5;
    }
}
// ---------- Kullanici kontrolu: API ----------
export function setControl(st, side, mode, assistPass = 0, assistShot = 1, opts = {}) {
    rec(st, 'ctl', side, [mode, assistPass, assistShot, { ...opts }]);
    if (mode === 'none') {
        st.control[side] = null;
        return;
    }
    st.control[side] = { mode: 'team', player: null, input: { mx: 0, my: 0, sprint: false, press: false }, actAt: -9, assistPass, assistShot, cooldown: 0, switchCd: 0, holdStart: 0, lastInputT: 0, duelUntil: new Map(), autoSwitch: opts.autoSwitch ?? true, manualUntil: -9, lastSwitchT: -9, kick: null, pre: null, press50: null, lastPress: null, oneTwo: null, gkBackUntil: -9 };
    pickControlled(st, side);
}
export function setInput(st, side, input) {
    const ctl = st.control[side];
    if (!ctl)
        return;
    if (st.rec) {
        const key = JSON.stringify(input);
        if (key !== st.rec.last[side] || input.act) {
            st.rec.last[side] = key;
            rec(st, 'in', side, [input]);
        }
    }
    const act = input.act;
    if (ctl.input.gkRush && !input.gkRush)
        ctl.gkBackUntil = st.t + 2.5;
    ctl.input = { mx: input.mx, my: input.my, sprint: input.sprint, press: input.press, gkRush: input.gkRush, act: act ?? ctl.input.act, power: act ? input.power : ctl.input.power, ax: act ? input.ax : ctl.input.ax, ay: act ? input.ay : ctl.input.ay, curve: act ? input.curve : ctl.input.curve, tap: act ? input.tap : ctl.input.tap };
    if (act)
        ctl.actAt = st.t;
    if (act)
        ctl.lastInputT = st.t; // joystick hareketi adimda sayilir (userStep): kayit sikistirmasi ile uyumlu (ayni girdi tekrar gonderilmez)
}
export function setAutoSwitch(st, side, on) { rec(st, 'asw', side, [on]); const ctl = st.control[side]; if (ctl)
    ctl.autoSwitch = on; }
export function controlledPlayer(st, side) { return st.control[side]?.player ?? null; }
// kontrol edilen futbolcu: topa sahipken tasiyici, pas ucustayken alici, savunmada topa en yakin saha oyuncusu
function pickControlled(st, side, exclude) {
    const ctl = st.control[side];
    if (st.owner && st.owner.side === side) {
        ctl.player = st.owner;
        return;
    }
    const b = st.ball;
    if (b.kicker && b.kicker.side === side && b.intended && b.intended.side === side && !b.intended.off && b.intended !== exclude) {
        ctl.player = b.intended;
        return;
    }
    // topa en erken yetisebilecek saha oyuncusu (top yoldaysa tahmini yolu uzerinden)
    const pts = ballPath(st);
    let best = null, bt = 1e9;
    for (const q of liveTeam(st, side)) {
        if (q.pos === 'GK' || q === exclude || q.injured)
            continue;
        const c = chaseTarget(q, pts, 0, playerSpeed(q));
        if (c.t < bt) {
            bt = c.t;
            best = q;
        }
    }
    ctl.player = best;
}
// her adimda: kontrol edilen futbolcu guncellenir, savunma aksiyonlari islenir
function userStep(st) {
    for (const side of [0, 1]) {
        const ctl = st.control[side];
        if (!ctl)
            continue;
        ctl.cooldown = Math.max(0, ctl.cooldown - st.dt);
        ctl.switchCd = Math.max(0, ctl.switchCd - st.dt);
        const inp = ctl.input;
        if (hyp(inp.mx, inp.my) > 0.15)
            ctl.lastInputT = st.t; // basili joystick her adimda girdi sayilir
        const cur = ctl.player;
        const inPoss = !!st.owner && st.owner.side === side;
        // tasiyici degisince ya da kontrol edilen oyundan cikinca yeniden secim
        const b = st.ball;
        if (!cur || cur.off || (inPoss && st.owner !== cur) || (!st.owner && b.kicker && b.kicker.side === side && b.intended && b.intended.side === side && b.intended !== cur))
            pickControlled(st, side);
        // otomatik gecis: savunmada (top bizde degil, bizim pasimiz yolda degil) topa en erken yetisecek oyuncuya;
        // 0,5 s'de bir, belirgin fark varsa; elle degistirmeden sonra 1,5 s beklenir
        let ourPass = !st.owner && b.kicker && b.kicker.side === side && b.intended && b.intended.side === side;
        if (ourPass && ctl.autoSwitch && st.t - ctl.lastSwitchT >= RT(0.4) && st.t - b.kickT > RT(0.3)) {
            // kendi pasimiz: hedeflenen alicidan belirgin once yetisecek takim arkadasi varsa kontrol ve alici ona gecer (kisa dusen pas)
            const pts = ballPath(st);
            const tI = chaseTarget(b.intended, pts, 0, playerSpeed(b.intended), P.ctrlSpeed - 1).t;
            let best = null, bt = 1e9;
            for (const q of liveTeam(st, side)) {
                if (q.pos === 'GK' || q.injured || q === b.intended || q === b.noTouch || (q === b.kicker && st.t - b.kickT < P.kickCd))
                    continue;
                const c = chaseTarget(q, pts, 0, playerSpeed(q), P.ctrlSpeed - 1).t;
                if (c < bt) {
                    bt = c;
                    best = q;
                }
            }
            if (best && bt < tI - 0.5) {
                b.intended = best;
                ctl.player = best;
                ctl.lastSwitchT = st.t;
                dbg('pas_alici_degisti');
                ourPass = false;
            }
        }
        if (ctl.autoSwitch && !inPoss && !ourPass && ctl.player && st.t >= ctl.manualUntil && st.t - ctl.lastSwitchT >= RT(0.5) && st.t >= st.restartUntil && !st.pending) {
            const pts = ballPath(st);
            const curT = chaseTarget(ctl.player, pts, 0, playerSpeed(ctl.player)).t;
            let best = null, bt = 1e9;
            for (const q of liveTeam(st, side)) {
                if (q.pos === 'GK' || q.injured || q === ctl.player)
                    continue;
                const c = chaseTarget(q, pts, 0, playerSpeed(q)).t;
                if (c < bt) {
                    bt = c;
                    best = q;
                }
            }
            if (best && bt < curT - 0.3) {
                ctl.player = best;
                ctl.lastSwitchT = st.t;
            }
        }
        // aksiyon tamponu: 0,3 s icinde uygulanamayan aksiyon duser
        if (inp.act && st.t - ctl.actAt > 0.3)
            inp.act = undefined;
        const p = ctl.player;
        if (!p || !inp.act)
            continue;
        if (inp.act === 'skip') {
            // gol sevinci / duran top beklemesi atlanir
            inp.act = undefined;
            if (st.celebrate) {
                st.celebrate.until = st.t;
            }
            if (st.pending && st.pending.kind === 'kickoff' && st.pending.at > st.t + 1.5) {
                st.pending.at = st.t + 1.5;
                st.restartUntil = Math.min(st.restartUntil, st.t + 1.5);
                st.holdUntil = Math.min(st.holdUntil, st.t + 1.5);
            }
            continue;
        }
        if (inp.act === 'switch') {
            // savunmada ve top sahipsizken / rakip pasindayken: topa en yakin diger oyuncuya gecer
            if (!inPoss && ctl.switchCd <= 0) {
                pickControlled(st, side, p);
                ctl.switchCd = RT(0.2);
                ctl.manualUntil = st.t + RT(1.5);
                ctl.lastSwitchT = st.t;
                if (ctl.player)
                    addFx(st, ctl.player.x, ctl.player.y, 'int');
            }
            inp.act = undefined;
            continue;
        }
        if (inPoss)
            continue; // hucum aksiyonlari userCarrier'da
        const c = st.owner;
        // gelisine vurus: top bizde degilken verilen pas/sut/orta niyeti saklanir; top gelince ilk dokunusta uygulanir (2,5 s icinde)
        if ((inp.act === 'pass' || inp.act === 'through' || inp.act === 'shoot' || inp.act === 'cross') && ctl.actAt <= st.ball.kickT + 1e-6) {
            inp.act = undefined;
            dbg('eski_aksiyon_atildi');
            continue;
        } // vurustan once verilmis aksiyon: ikinci vurus olmasin
        if (inp.act === 'pass' || inp.act === 'through' || inp.act === 'shoot' || inp.act === 'cross') {
            // mukerrer hareket (karar 18 Aralik):
            // 1) cift basis: ayni tus 0,35 s (gercek zaman) icinde yeniden gelirse ayni hareket sayilir, atilir
            if (dupPress(ctl, inp.act, st.t)) {
                inp.act = undefined;
                dbg('cift_basis_atildi');
                continue;
            }
            // 2) ayni tusun tekrari (pas-pas, orta-orta) kisa dokunussa yalniz top aliciya yaklasinca sayilir (0,8 s ya da 8 m): seri tek pas
            //    ve orta + kafayla indirme zamanlamayla oynanir. Farkli tus (pas-sut, pas-ara) ve basili tutulan / nisan cizilen vurus bilincli
            //    sayilir, top yoldayken her an kabul edilir.
            const b2 = st.ball;
            const ownFlight = !st.owner && !!b2.kicker && b2.kicker.side === side;
            const flightAct = ownFlight ? { pass: 'pass', through: 'through', cross: 'cross', shot: 'shoot' }[b2.kind] : undefined;
            if (inp.tap && flightAct === inp.act) {
                const tc = chaseTarget(p, ballPath(st), 0, playerSpeed(p), P.ctrlSpeed - 1).t;
                if (hyp(b2.x - p.x, b2.y - p.y) > 8 && tc > RT(0.8)) {
                    inp.act = undefined;
                    dbg('erken_tekrar_atildi');
                    continue;
                }
            }
            ctl.lastPress = { act: inp.act, t: st.t };
            let ax0 = inp.ax ?? 0, ay0 = inp.ay ?? 0;
            const an = hyp(ax0, ay0);
            if (an > 0.1) {
                ax0 /= an;
                ay0 /= an;
            }
            else {
                const mg = hyp(inp.mx, inp.my);
                if (mg > 0.15) {
                    ax0 = inp.mx / mg;
                    ay0 = inp.my / mg;
                }
                else {
                    ax0 = p.hx;
                    ay0 = p.hy;
                }
            }
            ctl.pre = { act: inp.act, power: clamp(inp.power ?? 0.3, 0, 1), ax: ax0, ay: ay0, curve: clamp(inp.curve ?? 0, -1, 1), tap: !!inp.tap, t: st.t };
            // ver-kac: kendi yerden pasimiz yoldayken Ara'ya basildi -> pasi veren ileri kosar, alici ilk dokunusta onune birakir
            if (inp.act === 'through' && ownFlight && b2.kind === 'pass' && b2.kicker && b2.kicker !== p && b2.kicker.pos !== 'GK' && !b2.kicker.off && !b2.kicker.injured && b2.intended === p) {
                ctl.oneTwo = { runner: b2.kicker, until: st.t + 3.5 };
                dbg('verkac_basladi');
            }
            inp.act = undefined;
            continue;
        }
        if ((inp.act === 'tackle' || inp.act === 'slide') && ctl.cooldown <= 0) {
            const kindT = inp.act;
            // biraz uzaktaysa (mudahale 2,2-3,5 m, kayma 4-5 m) tampon suresince (0,3 s) bekler: kosarken/baskida basilan mudahale yetisince yapilir
            if (c && c.side !== side) {
                const d0 = hyp(c.x - p.x, c.y - p.y);
                const rr = kindT === 'tackle' ? 2.2 : 4.0;
                if (d0 >= rr && d0 < rr + 1.3 && st.t - ctl.actAt <= RT(0.28))
                    continue;
            }
            inp.act = undefined;
            if (p.injured || st.t < st.restartUntil)
                continue;
            if (!c) {
                // sahipsiz top: mudahale basisi mucadele penceresi icin zamanlanir; pencere gelmezse oyuncu atmis olur (0,3 s sonra tokezler)
                ctl.press50 = { kind: kindT, t: st.t, spent: false };
                ctl.cooldown = kindT === 'slide' ? 1.2 : 0.8;
                continue;
            }
            if (c.side === side)
                continue;
            if (st.restartTaker === c)
                continue; // kullanilmamis duran topa mudahale yok
            const d = hyp(c.x - p.x, c.y - p.y);
            const [cxf] = toFrame(c.side, c.x, c.y);
            const behind = toFrame(c.side, p.x, p.y)[0] < cxf + 0.3;
            const gkHolding = c.pos === 'GK' && cxf < 16.5 && !st.gkFeet;
            if (gkHolding)
                continue;
            if (kindT === 'tackle' && d < 2.2) {
                ctl.cooldown = 0.8;
                tackle(st, p, c, behind);
            }
            else if (kindT === 'slide' && d < 4.0) {
                // kayarak mudahale: uzaktan yetisir, daha cok faul; iskalarsa kisa sure yerde
                ctl.cooldown = 1.2;
                const ux = (c.x - p.x) / Math.max(0.1, d), uy = (c.y - p.y) / Math.max(0.1, d);
                p.x = clamp(p.x + ux * Math.min(2.2, d - 0.6), 1, L - 1);
                p.y = clamp(p.y + uy * Math.min(2.2, d - 0.6), 1, W - 1);
                tackle(st, p, c, true);
                if (st.owner === c)
                    p.beatenUntil = st.t + 0.8;
            }
            else {
                ctl.cooldown = 0.4;
                p.beatenUntil = st.t + 0.3;
            }
        }
    }
    // niyetlerin suresi: gelisine vurus 2,5 s, mucadele basisi 0,3 s (pencere gelmediyse tokezleme)
    for (const side of [0, 1]) {
        const ctl = st.control[side];
        if (!ctl)
            continue;
        if (ctl.pre && (st.t - ctl.pre.t > 4 || (st.owner && st.owner.side !== side))) {
            dbg(st.t - ctl.pre.t > 4 ? 'pre_dustu_sure' : 'pre_dustu_rakip');
            ctl.pre = null;
        }
        if (ctl.oneTwo && (st.t >= ctl.oneTwo.until || ctl.oneTwo.runner.off || (st.owner && st.owner.side !== side)))
            ctl.oneTwo = null;
        if (ctl.press50 && !ctl.press50.spent && st.t - ctl.press50.t > RT(0.3)) {
            ctl.press50 = null;
            if (ctl.player) {
                ctl.player.beatenUntil = st.t + 0.3;
                dbg('erken_mudahale');
            }
        }
    }
}
// cift basis suzgeci: ayni vurus tusu 0,35 s (gercek zaman) icinde yeniden geldiyse true (dokunmatikte istemsiz ikinci basis)
function dupPress(ctl, act, t) {
    const lp = ctl.lastPress;
    if (lp && lp.act === act && t - lp.t < RT(0.35) && t >= lp.t) {
        lp.t = t;
        return true;
    }
    return false;
}
// kullanici kontrolundeki tasiyici: joystick ile surer, butonlarla pas / ara pas / sut
// Kurallar: tac, aut ve serbest vurusta top surulmez, pas verilir; kaleci topu elindeyken yurumez; duran topta
// ve kalecide 5 s, acik oyunda 8 s girdisiz beklemede yapay zeka topu oynar (Mac Motoru: sure sinirlari).
function userCarrier(st, c, ctl) {
    const side = c.side;
    const opp = side === 0 ? 1 : 0;
    const inp = ctl.input;
    const [cxf, cyf] = toFrame(side, c.x, c.y);
    const press = pressureOn(st, c, c.x, c.y);
    const mates = liveTeam(st, side).filter((p) => p !== c);
    const mag = hyp(inp.mx, inp.my);
    const hasDir = mag > 0.15;
    const dx = hasDir ? inp.mx / mag : c.hx, dy = hasDir ? inp.my / mag : c.hy;
    const [fx1, fy1] = fromFrame(side, 1, 0), [fx0, fy0] = fromFrame(side, 0, 0);
    const fwx = fx1 - fx0, fwy = fy1 - fy0;
    const restart = st.restartKind === 'throw' || st.restartKind === 'goalkick' || st.restartKind === 'fk' || st.restartKind === 'kickoff' || (st.spWait !== null && st.restartTaker === c);
    const gkHands = c.pos === 'GK' && cxf < 16.5 && Math.abs(cyf - 34) < 20.16 && !st.gkFeet;
    const mustPlay = restart || gkHands;
    // sure sinirlari: korner / serbest vurus / penalti 8 s, diger duran toplar ve kaleci 5 s, acik oyunda girdisiz 8 s
    const held = st.t - Math.max(ctl.holdStart, st.restartUntil); // duran topta dizilme suresi sayilmaz
    const spBig = st.spWait && st.restartTaker === c && (st.spWait.kind === 'corner' || st.spWait.kind === 'fkshot' || st.spWait.kind === 'penalty' || st.spWait.kind === 'fk');
    const limit = spBig ? (st.spWait && st.spWait.kind === 'penalty' ? 8 : P.userSetPieceLimit) : P.userRestartLimit;
    if ((mustPlay && held > limit) || (!mustPlay && held > P.userIdleLimit && st.t - ctl.lastInputT > P.userIdleLimit)) {
        inp.act = undefined;
        ctl.kick = null;
        st.nextDec = st.t + 0.5;
        if (spBig && st.spWait) {
            // sure doldu: yapay zeka duran topu durumu degerlendirerek kullanir (korner/orta en iyi kafaciya, direkt serbest vurusta kavisli sut, penalti kose)
            const pd = st.spWait;
            dbg('duran_top_sure_doldu');
            const farFk = pd.kind === 'fk' && hyp(105 - pd.spotX, 34 - pd.spotY) >= 40;
            if (farFk) {
                st.spWait = null;
                aiDecide(st, c);
                return;
            } // uzak serbest vurus: en iyi pas secenegi
            pd.aiTake = true;
            st.owner = null;
            st.restartTaker = null;
            st.takerKind = '';
            aiSetPiece(st, pd);
            return;
        }
        aiDecide(st, c);
        return;
    }
    // gelisine vurus niyeti top bizdeyken hala duruyorsa (alici kontrol edilen degildi): hemen vurur
    if (ctl.pre && !ctl.kick) {
        const pre = ctl.pre;
        ctl.pre = null;
        ctl.kick = { act: pre.act, power: pre.power, ax: pre.ax, ay: pre.ay, curve: pre.curve, tap: pre.tap, at: st.t };
        inp.act = undefined;
    }
    // vurus kuyrugu: yeni aksiyon gelince nisan yonu belirlenir, oyuncu o yone doner (180 derece 0,3 s), sonra vurur
    let act = inp.act;
    if ((act === 'pass' || act === 'through' || act === 'shoot' || act === 'cross') && dupPress(ctl, act, st.t)) {
        inp.act = undefined;
        act = undefined;
        dbg('cift_basis_atildi');
    }
    if (act === 'pass' || act === 'through' || act === 'shoot' || act === 'cross') {
        inp.act = undefined;
        ctl.lastPress = { act, t: st.t };
        let ax0 = inp.ax ?? 0, ay0 = inp.ay ?? 0;
        const an = hyp(ax0, ay0);
        if (an > 0.1) {
            ax0 /= an;
            ay0 /= an;
        }
        else if (hasDir) {
            ax0 = dx;
            ay0 = dy;
        }
        else {
            ax0 = c.hx;
            ay0 = c.hy;
        }
        const turn = Math.acos(clamp(ax0 * c.hx + ay0 * c.hy, -1, 1)) / Math.PI; // 0..1
        const delay = inp.tap ? Math.min(0.1, 0.3 * turn) : 0.3 * turn;
        ctl.kick = { act, power: clamp(inp.power ?? 0.3, 0, 1), ax: ax0, ay: ay0, curve: clamp(inp.curve ?? 0, -1, 1), tap: !!inp.tap, at: st.t + delay };
        act = undefined;
    }
    if (ctl.kick && st.t < ctl.kick.at - 1e-6) {
        // donus: bakis nisana doner, top ayakta
        face(c, ctl.kick.ax, ctl.kick.ay, 0.5);
        ballAt(st, c);
        st.holdUntil = st.t + 0.5;
        return;
    }
    if (ctl.kick) {
        const kk = ctl.kick;
        ctl.kick = null;
        c.hx = kk.ax;
        c.hy = kk.ay;
        ballAt(st, c);
        const rk = st.restartKind;
        st.restartKind = '';
        const spk = st.restartTaker === c ? st.takerKind : '';
        const plan = planKick(st, c, ctl, kk, rk, press);
        if (plan)
            execKick(st, c, plan, false, spk);
        return;
    }
    if (act)
        inp.act = undefined; // hucumda anlamsiz aksiyon (mudahale vb.)
    // duran top ve kaleci: top surulmez, oyuncu yerinde durur ve pas bekler
    if (mustPlay) {
        c.vx = 0;
        c.vy = 0;
        ballAt(st, c);
        st.holdUntil = st.t + 0.5;
        return;
    }
    if (!hasDir) {
        c.vx = 0;
        c.vy = 0;
        ballAt(st, c);
        st.holdUntil = st.t + 0.5;
        return;
    }
    // top surme: joystick yonunde; sprint (dis halka) belirgin hizli ama top one acilir ve kondisyon yakar
    const sp = c.speedBase * kf(c.k) * (inp.sprint ? 1.0 : 0.66) * Math.min(1, mag);
    if (inp.sprint)
        c.k = Math.max(0, c.k - sprintLoss(st.dt));
    const [nx, ny, vx, vy] = moveToward(c, c.x + dx * 4, c.y + dy * 4, sp, st.dt);
    c.x = clamp(nx, 0.5, L - 0.5);
    c.y = clamp(ny, 0.5, W - 0.5);
    c.vx = vx;
    c.vy = vy;
    face(c, dx, dy, 0.6);
    ballAt(st, c, inp.sprint);
    st.dribbling = true;
    st.holdUntil = st.t + 0.5;
    // onundeki savunmaciya girer: birebir (motorun kurali), ayni savunmaciyla en sik 0,6 s'de bir; sprintte top kontrolu dusuk
    for (const o of frontDefenders(st, c)) {
        if (o.d > 1.5)
            break;
        const until = ctl.duelUntil.get(o.p) ?? -9;
        if (st.t < until || (o.p.beatenUntil !== undefined && st.t < o.p.beatenUntil))
            continue;
        ctl.duelUntil.set(o.p, st.t + 0.6);
        dbg('birebir');
        const pWin = 1 - P.takeOnK * duelWin(eg(o.p), eg(c) * dribbleSkill(c) * (inp.sprint ? 0.85 : 1)) * (1 - o.d / 3);
        if (st.rng() >= pWin) {
            dbg('birebir_kayip');
            const Pp = [0.8, 1.0, 1.3][st.teams[o.p.side].tactic.press];
            const inBoxC = cxf > 88.5 && Math.abs(cyf - 34) < 20.16;
            st.stats[o.p.side].duels++;
            if (st.rng() < P.foulBase * P.takeOnFoul * Pp * (1 + 0.6 * (1 - o.p.k / 100)) * (inBoxC ? P.inBoxFoul : 1)) {
                foul(st, o.p, c, cxf);
                return;
            }
            addFx(st, c.x, c.y, 'clean');
            say(st, 'tackle', o.p.side, o.p, c);
            giveBall(st, o.p, 0.8);
            return;
        }
        o.p.beatenUntil = st.t + 0.8;
        addFx(st, c.x, c.y, 'skill');
        say(st, 'dribble', side, c, o.p);
        break;
    }
}
function planKick(st, c, ctl, kk, rk, press) {
    const side = c.side;
    const [cxf, cyf] = toFrame(side, c.x, c.y);
    const gkHands = c.pos === 'GK' && cxf < 16.5 && Math.abs(cyf - 34) < 20.16 && !st.gkFeet;
    const mates = liveTeam(st, side).filter((p) => p !== c);
    let ddx = kk.ax, ddy = kk.ay;
    // kaleci / aut: kendi kalesine dogru nisan alinamaz (ileri yonden en cok ~100 derece)
    if (c.pos === 'GK' && cxf < 18) {
        const [f1x, f1y] = fromFrame(side, 1, 0), [f0x, f0y] = fromFrame(side, 0, 0);
        const fx = f1x - f0x, fy = f1y - f0y;
        const fwd = ddx * fx + ddy * fy, lim = -0.17;
        if (fwd < lim) {
            let px = ddx - fwd * fx, py = ddy - fwd * fy, pn = hyp(px, py);
            if (pn < 1e-3) {
                px = -fy;
                py = fx;
                pn = 1;
            } // tam geriye: bir yana cevir
            const s2 = Math.sqrt(1 - lim * lim);
            ddx = fx * lim + (px / pn) * s2;
            ddy = fy * lim + (py / pn) * s2;
        }
    }
    const noOff = rk === 'throw' || rk === 'goalkick' || rk === 'corner';
    const power = kk.power;
    const b = st.ball;
    const bx = b.x, by = b.y;
    const toward = (tx, ty) => { const dxx = tx - bx, dyy = ty - by, dd = hyp(dxx, dyy) || 1; return [dxx / dd, dyy / dd, dd]; };
    const actK = kk.act;
    // falso: pasta 3, sutta 7 m/s2 (sut kisa surede kaleye vardigi icin daha sert kivrilmali)
    const sw = kk.curve * (actK === 'shoot' ? 7.0 : 3.0);
    // ver-kac: kullanici ayrica nisan cizmediyse (kisa dokunus) top, ileri kosan (pasi veren) futbolcunun onune birakilir
    if (actK === 'through' && ctl.oneTwo && kk.tap && !gkHands) {
        const r = ctl.oneTwo.runner;
        ctl.oneTwo = null;
        if (!r.off && !r.injured && r !== c) {
            const [f1x, f1y] = fromFrame(side, 1, 0), [f0x, f0y] = fromFrame(side, 0, 0);
            let ux = r.vx ?? 0, uy = r.vy ?? 0;
            const un = hyp(ux, uy);
            if (un > 1.5) {
                ux /= un;
                uy /= un;
            }
            else {
                ux = f1x - f0x;
                uy = f1y - f0y;
            }
            const lead = clamp(3.5 + hyp(r.x - c.x, r.y - c.y) * 0.3, 4, 10);
            const tx = clamp(r.x + ux * lead, 1, L - 1), ty = clamp(r.y + uy * lead, 1, W - 1);
            const [dx, dy, dd] = toward(tx, ty);
            dbg('verkac_donus');
            return { kind: 'through', dx, dy, speed: throughV0(dd, lead / Math.max(3, playerSpeed(r))), vz: 0, sw: 0, tx, ty, intended: r, noOff, tag: 'uverkac' };
        }
    }
    // kisa basis (bas-cek): kosu yonundeki +-25 derece koni icindeki takim arkadasina kismi yardimli hizli pas
    if (kk.tap && (actK === 'pass' || actK === 'through') && !gkHands) {
        let bestM = null, bv = -1e9;
        for (const m of mates) {
            const vx = m.x - c.x, vy = m.y - c.y, d = hyp(vx, vy) || 1;
            if (d < 2.5 || d > 40 || (m.pos === 'GK' && toFrame(side, m.x, m.y)[0] > 20))
                continue;
            const a = (vx * ddx + vy * ddy) / d;
            if (a < Math.cos((25 * Math.PI) / 180))
                continue;
            const v = a * 0.6 + passEval(st, c, m).p - d * 0.004;
            if (v > bv) {
                bv = v;
                bestM = m;
            }
        }
        if (bestM)
            return passPlan(st, c, bestM, actK === 'through' ? 'through' : 'pass', false, 0, noOff, 'upass_tap');
        // konide kimse yok (karar 18 Aralik): top bosa atilmaz, en guvenli yakin arkadasa gider (geri pas ve kaleci dahil);
        // yon hafifce tercih edilir, kaleciye yalniz kendi yarimizdan verilir
        let fbM = null, fv = -1e9, fp = 0;
        for (const m of mates) {
            const vx = m.x - c.x, vy = m.y - c.y, d = hyp(vx, vy) || 1;
            if (d < 2.5 || d > 32)
                continue;
            if (m.pos === 'GK' && (toFrame(side, m.x, m.y)[0] > 20 || cxf > 45))
                continue;
            const pe = passEval(st, c, m).p;
            const v = pe + ((vx * ddx + vy * ddy) / d) * 0.2 - d * 0.006 - (m.pos === 'GK' ? 0.08 : 0);
            if (v > fv) {
                fv = v;
                fbM = m;
                fp = pe;
            }
        }
        if (fbM && fp >= 0.35)
            return passPlan(st, c, fbM, 'pass', false, 0, noOff, 'upass_tap_guvenli');
        const [dx, dy] = toward(bx + ddx * 8, by + ddy * 8);
        return { kind: 'pass', dx, dy, speed: passV0(8), vz: 0, sw: 0, tx: bx + ddx * 8, ty: by + ddy * 8, intended: null, noOff, tag: 'upass_tap_bos' };
    }
    if (actK === 'cross' && !gkHands) {
        // orta: nisan yonunde havadan top (guc mesafe); en yakin takim arkadasi hedeflenir, top nisana gider
        const dist = 14 + 30 * power;
        const ax = clamp(c.x + ddx * dist, 0.5, L - 0.5), ay = clamp(c.y + ddy * dist, 0.5, W - 0.5);
        let best = null, bd = 1e9;
        for (const m of mates) {
            if (m.pos === 'GK')
                continue;
            const d = hyp(m.x - ax, m.y - ay);
            if (d < bd) {
                bd = d;
                best = m;
            }
        }
        const [dx, dy, dd] = toward(ax, ay);
        const [v, vz] = lobV(dd, 0.55);
        return { kind: 'cross', dx, dy, speed: v, vz, sw, tx: ax, ty: ay, intended: best, noOff, tag: 'uorta' };
    }
    if (actK === 'shoot' && !gkHands) {
        const distGoal = hyp(105 - cxf, 34 - cyf);
        if (distGoal < 60) {
            const oneOnOne = cxf > 72 && !st.players.some((o) => { if (o.side === side || o.off || o.pos === 'GK')
                return false; const [oxf, oyf] = toFrame(side, o.x, o.y); return oxf > cxf - 0.5 && Math.abs(oyf - cyf) < 5 + (oxf - cxf) * 0.4 && hyp(o.x - c.x, o.y - c.y) < 14; });
            const m = shotModel(st, c, cxf, cyf, press, oneOnOne);
            // nisan: yonun kale cizgisindeki izdusumu; yardim seviyesi kaleye dogru ceker
            const [gx, gy] = fromFrame(side, 105, 34);
            const tdx = gx - c.x, tdy = gy - c.y, tdn = hyp(tdx, tdy) || 1;
            const lat = ((ddx * -tdy) / tdn + (ddy * tdx) / tdn) * distGoal * 0.5;
            const [, ayf] = toFrame(side, gx - (tdy / tdn) * lat, gy + (tdx / tdn) * lat);
            let aimY = clamp(ayf, 34 - 5, 34 + 5);
            const pull = [0, 0.5, 1][ctl.assistShot];
            const inGoal = clamp(aimY, 34 - 3.0, 34 + 3.0);
            aimY = aimY + (inGoal - aimY) * pull;
            const sigma = kickSigma(c, 'shot', P.shotSpeed, press) * [1.0, 0.85, 0.7][ctl.assistShot] * (1 + P.shotDistErr * Math.max(0, distGoal - 12) / 10);
            const [tx, ty] = fromFrame(side, 105.3, aimY);
            const [dx, dy] = toward(tx, ty);
            const speed = clamp(P.shotSpeed + power * 6 + 1, 14, P.kickMax);
            const vz = clamp(0.8 + power * 2.5, -0.2, 9);
            return { kind: 'shot', dx, dy, speed, vz, sw, tx, ty, intended: null, noOff, shot: { xg: m.xg, sigma, power }, tag: 'usut' };
        }
        // uzak mesafeden sut: ileri uzun top gibi davranir (asagida yonlu pas)
    }
    if (actK === 'through') {
        const opts = throughOptions(st, c, mates);
        let best = null, bv = -1e9;
        for (const o of opts) {
            const vx = o.m.x - c.x, vy = o.m.y - c.y, d = hyp(vx, vy) || 1;
            const a = (vx * ddx + vy * ddy) / d;
            const v = (ctl.assistPass === 2 ? o.path * o.race * 2 : ctl.assistPass === 1 ? o.path * o.race : 0.3) + a;
            if (a > (ctl.assistPass === 0 ? 0.75 : 0.3) && v > bv) {
                bv = v;
                best = o;
            }
        }
        if (best) {
            const [dx, dy, dd] = toward(best.tx, best.ty);
            // Ara pas yerden; uzun ara pas (guc > 0,7 ya da nisan > 28 m) havadan asirtma (karar 1 Kasim)
            if (power > P.thruAirPower || dd > P.thruAirDist) {
                const [v, vz] = lobV(dd, 0.42);
                dbg('uara_havadan');
                return { kind: 'through', dx, dy, speed: v, vz, sw, tx: best.tx, ty: best.ty, intended: best.m, noOff, tag: 'uara_kosucu_hava' };
            }
            return { kind: 'through', dx, dy, speed: throughV0(dd, best.tRec), vz: 0, sw, tx: best.tx, ty: best.ty, intended: best.m, noOff, tag: 'uara_kosucu' };
        }
        // kosucu yoksa: yon boyunca bosluga sert top; en yakin takim arkadasi kosar (hedeflenen alici)
        const dist = 16 + 20 * power;
        const ax = clamp(c.x + ddx * dist, 0.5, L - 0.5), ay = clamp(c.y + ddy * dist, 0.5, W - 0.5);
        let runner = null, rd = 1e9;
        for (const m of mates) {
            if (m.pos === 'GK')
                continue;
            const d = hyp(m.x - ax, m.y - ay);
            if (d < rd) {
                rd = d;
                runner = m;
            }
        }
        const [dx, dy, dd] = toward(ax, ay);
        const tRun = runner ? rd / playerSpeed(runner) : 1.5;
        if (power > P.thruAirPower || dd > P.thruAirDist) {
            const [v, vz] = lobV(dd, 0.42);
            dbg('uara_havadan');
            return { kind: 'through', dx, dy, speed: v, vz, sw, tx: ax, ty: ay, intended: runner, noOff, tag: 'uara_bosluk_hava' };
        }
        return { kind: 'through', dx, dy, speed: throughV0(dd, tRun), vz: 0, sw, tx: ax, ty: ay, intended: runner, noOff, tag: 'uara_bosluk' };
    }
    // yonlu pas: hedef nokta nisan yonunde, mesafe basili tutma suresinden; yardim seviyesi yone yakin takim
    // arkadasina ceker (koni), yardimsizda top tam nisan noktasina gider
    const dist = 8 + 32 * power;
    const ax = clamp(c.x + ddx * dist, 0.5, L - 0.5), ay = clamp(c.y + ddy * dist, 0.5, W - 0.5);
    const tol = [1.2, 5.5, 8][ctl.assistPass];
    let bestM = null, bestV = -1e9;
    for (const m of mates) {
        const vx = m.x - c.x, vy = m.y - c.y, d = hyp(vx, vy);
        if (d < 2.5 || d > dist + 14)
            continue;
        const along = vx * ddx + vy * ddy;
        if (along < 2)
            continue;
        const perp = Math.abs(vx * ddy - vy * ddx);
        if (perp > tol + along * (ctl.assistPass === 0 ? 0.04 : 0.12))
            continue;
        if (m.pos === 'GK' && toFrame(side, m.x, m.y)[0] > 20)
            continue;
        const dd = hyp(m.x - ax, m.y - ay);
        const v = ctl.assistPass === 0 ? -dd : -dd * 0.04 + passEval(st, c, m).p * [0, 0.8, 1.2][ctl.assistPass];
        if (v > bestV) {
            bestV = v;
            bestM = m;
        }
    }
    if (!bestM && ctl.assistPass === 2) {
        let bv = -1e9;
        for (const m of mates) {
            const vx = m.x - c.x, vy = m.y - c.y, d = hyp(vx, vy) || 1;
            if (d < 2.5 || d > 50 || (m.pos === 'GK' && toFrame(side, m.x, m.y)[0] > 20))
                continue;
            const a = (vx * ddx + vy * ddy) / d;
            if (a < 0.1)
                continue;
            const v = a + passEval(st, c, m).p * 0.5;
            if (v > bv) {
                bv = v;
                bestM = m;
            }
        }
    }
    if (bestM) {
        const d = hyp(bestM.x - c.x, bestM.y - c.y);
        // Pas her zaman yerden; guc yalniz hiz ve mesafe (havadan top Orta butonuyla)
        return passPlan(st, c, bestM, 'pass', false, sw, noOff, 'upass_player');
    }
    // bosluga pas: top tam nisan noktasina; en yakin takim arkadasi kosar
    let runner = null, rd = 1e9;
    for (const m of mates) {
        if (m.pos === 'GK')
            continue;
        const d = hyp(m.x - ax, m.y - ay);
        if (d < rd) {
            rd = d;
            runner = m;
        }
    }
    const [dx, dy, dd] = toward(ax, ay);
    return { kind: 'pass', dx, dy, speed: passV0(dd), vz: 0, sw, tx: ax, ty: ay, intended: runner, noOff, tag: 'upass_space' };
}
// takim arkadasina pas plani (passTo ile ayni hesap: onune, varis hizi ayarli, uzun top / orta havadan)
function passPlan(st, c, m, kind, air, sw, noOff, tag) {
    const d0 = hyp(m.x - c.x, m.y - c.y);
    const tEst = d0 / 14;
    const tx = clamp(m.x + (m.vx ?? 0) * tEst * 0.7, 0.5, L - 0.5);
    const ty = clamp(m.y + (m.vy ?? 0) * tEst * 0.7, 0.5, W - 0.5);
    const b = st.ball;
    const dxx = tx - b.x, dyy = ty - b.y, d = hyp(dxx, dyy) || 1;
    const [txf, tyf] = toFrame(c.side, tx, ty);
    const cross = air && txf > 86 && Math.abs(tyf - 34) < 14;
    const k = cross ? 'cross' : kind;
    if (air) {
        const [v, vz] = lobV(d, cross ? 0.55 : 0.42);
        return { kind: k, dx: dxx / d, dy: dyy / d, speed: v, vz, sw, tx, ty, intended: m, noOff, tag };
    }
    return { kind: k, dx: dxx / d, dy: dyy / d, speed: passV0(d), vz: 0, sw, tx, ty, intended: m, noOff, tag };
}
function execKick(st, c, plan, firstTime = false, spk = '') {
    const side = c.side;
    dbg(plan.tag + (firstTime ? '_gelisine' : ''));
    if (plan.kind === 'shot' && plan.shot && (spk === 'penalty' || spk === 'fkshot' || spk === 'fk')) {
        // kullanicinin penaltisi / serbest vurus sutu: nisan ve guc kullanicidan; penaltida kaleci tahmin eder, serbest vurusta top barajin ustunden (ust falso)
        const [, aimYf] = toFrame(side, plan.tx, plan.ty);
        const keeper = gk(st, side === 0 ? 1 : 0);
        if (spk === 'penalty') {
            const pGoal = clamp(P.penaltyP * (keeper ? Math.exp(P.shotSlope * Math.log(eg(c) / eg(keeper))) : 1), 0.4, 0.95);
            const aiGuess = st.rng() < 0.42 ? aimYf : 68 - aimYf;
            const [, gy] = fromFrame(side, 104.4, aiGuess);
            shootAt(st, c, pGoal, { penalty: true, setPiece: true, aimY: clamp(aimYf, 30.8, 37.2), sigma: 0.03 + 0.03 * (1 - plan.shot.power), power: plan.shot.power, sw: plan.sw });
            st.ball.pkY = gy;
            dbg('kullanici_penalti');
        }
        else {
            shootAt(st, c, plan.shot.xg, { freekick: true, setPiece: true, aimY: aimYf, power: plan.shot.power, sw: plan.sw !== 0 ? plan.sw : undefined });
            dbg('kullanici_frikik_sut');
        }
        return;
    }
    if (plan.kind === 'shot' && plan.shot) {
        const s = st.stats[side];
        const [cxf, cyf] = toFrame(side, c.x, c.y);
        s.shots++;
        s.xg += plan.shot.xg;
        st.zoneShots[side][cyf < 23 ? 0 : cyf > 45 ? 2 : 1]++;
        st.playerXg[side][c.num] = (st.playerXg[side][c.num] ?? 0) + plan.shot.xg;
        if (c.thruT !== undefined && st.t - c.thruT < 8) {
            dbg('arapas_sut');
            c.thruT = undefined;
        }
        st.keyUntil = st.t + 1.8;
        const speed = clamp(plan.speed + (st.rng() - 0.5) * 2, 14, P.kickMax);
        const vz = clamp(plan.vz + gauss(st.rng) * 2.6, -0.2, 9);
        // gelisine vurus: topun gelis yonu ile vurus yonu arasindaki aci buyudukce isabet duser
        const sigma = plan.shot.sigma * (firstTime ? 1 + 0.8 * firstTimeAngle(st, plan) : 1);
        kickBall(st, c, plan.dx, plan.dy, speed, vz, plan.sw, 'shot', { tx: plan.tx, ty: plan.ty, shot: { xg: plan.shot.xg, setPiece: false, kind: 'open' }, sigma, dip: 0 });
        markShotOT(st, side);
        return;
    }
    st.stats[side].passes++;
    const sigma = firstTime ? kickSigma(c, plan.kind, plan.speed, pressureOn(st, c, c.x, c.y)) * (1 + 0.8 * firstTimeAngle(st, plan)) : undefined;
    kickBall(st, c, plan.dx, plan.dy, plan.speed, plan.vz, plan.sw, plan.kind, { tx: plan.tx, ty: plan.ty, intended: plan.intended, noOff: plan.noOff, sigma });
}
// gelisine vuruste aci bedeli: top nereden geldi (son hiz yonu), nereye vuruluyor; 0 (ayni yon) .. 1 (ters)
function firstTimeAngle(st, plan) {
    const v = st._lastBallV;
    if (!v)
        return 0;
    const n = hyp(v[0], v[1]);
    if (n < 1)
        return 0;
    return (1 - (v[0] * plan.dx + v[1] * plan.dy) / n) / 2;
}
// isabet tahmini: top kale cizgisini kale agzinin icinden mi gececek (kaleci yalniz isabetli topa uzanir)
function markShotOT(st, side) {
    const b = st.ball;
    const pts = ballPath(st, 4);
    b.shotOT = false;
    for (let i = 1; i < pts.length; i++) {
        const [x0f] = toFrame(side, pts[i - 1].x, pts[i - 1].y);
        const [x1f, y1f] = toFrame(side, pts[i].x, pts[i].y);
        if (x0f < 105 && x1f >= 105) {
            const u = (105 - x0f) / Math.max(1e-6, x1f - x0f);
            const [, y0f] = toFrame(side, pts[i - 1].x, pts[i - 1].y);
            const yc = y0f + (y1f - y0f) * u, zc = pts[i - 1].z + (pts[i].z - pts[i - 1].z) * u;
            b.shotOT = Math.abs(yc - 34) < 3.66 + 0.25 && zc < 2.44 + 0.2;
            break;
        }
    }
    dbg(b.shotOT ? 'sut_isabetli' : 'sut_isabetsiz');
}
// ekran onizlemesi: kontrol edilen tasiyicinin su anki jestiyle topun gurultusuz tahmini yolu (0,1 s ornekleme)
export function previewKick(st, side, act, power, ax, ay, curve, tap = false) {
    const ctl = st.control[side];
    if (!ctl || !st.owner || st.owner !== ctl.player)
        return null;
    WX = st.wx;
    const c = st.owner;
    let ax0 = ax, ay0 = ay;
    const an = hyp(ax0, ay0);
    if (an > 0.1) {
        ax0 /= an;
        ay0 /= an;
    }
    else {
        ax0 = c.hx;
        ay0 = c.hy;
    }
    // top, oyuncu nisana dondugunde ayaginin onunde olacak
    const b = st.ball;
    const save = { x: b.x, y: b.y, hx: c.hx, hy: c.hy };
    c.hx = ax0;
    c.hy = ay0;
    const lead = P.leadBase + P.leadSpeed * hyp(c.vx ?? 0, c.vy ?? 0);
    b.x = clamp(c.x + ax0 * lead, 0.3, L - 0.3);
    b.y = clamp(c.y + ay0 * lead, 0.3, W - 0.3);
    const plan = planKick(st, c, ctl, { act, power: clamp(power, 0, 1), ax: ax0, ay: ay0, curve: clamp(curve, -1, 1), tap }, st.restartKind, pressureOn(st, c, c.x, c.y));
    const s = { x: b.x, y: b.y, z: 0, vx: 0, vy: 0, vz: 0, sw: 0, dip: 0 };
    b.x = save.x;
    b.y = save.y;
    c.hx = save.hx;
    c.hy = save.hy;
    if (!plan)
        return null;
    s.vx = plan.dx * plan.speed;
    s.vy = plan.dy * plan.speed;
    s.vz = plan.vz;
    s.sw = plan.sw;
    const pts = [{ t: 0, x: s.x, y: s.y, z: 0, v: plan.speed }];
    for (let t = 0.1; t <= 4; t += 0.1) {
        integrateBall(s, 0.1);
        pts.push({ t, x: s.x, y: s.y, z: s.z, v: hyp(s.vx, s.vy) });
        if (s.x < -1 || s.x > L + 1 || s.y < -1 || s.y > W + 1)
            break;
        if (s.z <= 0 && s.vz === 0 && hyp(s.vx, s.vy) < 1)
            break;
    }
    return { pts, plan };
}
// kontrol edilen tasiyici icin ekranin bilmesi gerekenler: pas zorunlu mu, kalan sure
export function userCarrierInfo(st, side) {
    const ctl = st.control[side];
    if (!ctl || !st.owner || st.owner !== ctl.player)
        return null;
    const c = st.owner;
    const [cxf, cyf] = toFrame(side, c.x, c.y);
    if (st.spWait && st.restartTaker === c) {
        const big = st.spWait.kind === 'corner' || st.spWait.kind === 'fkshot' || st.spWait.kind === 'penalty' || st.spWait.kind === 'fk';
        const left = (big ? P.userSetPieceLimit : P.userRestartLimit) - (st.t - Math.max(ctl.holdStart, st.restartUntil));
        return { mustPlay: true, left: Math.max(0, left), kind: st.spWait.kind };
    }
    const restart = st.restartKind === 'throw' || st.restartKind === 'goalkick' || st.restartKind === 'fk' || st.restartKind === 'kickoff';
    const gkHands = c.pos === 'GK' && cxf < 16.5 && Math.abs(cyf - 34) < 20.16 && !st.gkFeet;
    const mustPlay = restart || gkHands;
    const left = (mustPlay ? P.userRestartLimit : P.userIdleLimit) - (st.t - Math.max(ctl.holdStart, st.restartUntil));
    return { mustPlay, left: Math.max(0, left) };
}
// ofsayt cizgisi (hucum eden tarafin cercevesinde): sondan ikinci rakip, top ve orta saha
function offsideLine(st, side) {
    const xs = st.players.filter((o) => o.side !== side && !o.off).map((o) => toFrame(side, o.x, o.y)[0]).sort((a, b) => b - a);
    const second = xs.length > 1 ? xs[1] : 105;
    const [bxf] = toFrame(side, st.ball.x, st.ball.y);
    return Math.max(second, bxf, 52.5);
}
// ara pasin fiziksel yarisi: top yolu orneklenir, kosucu (tepkisiz) ve rakipler (tepkili) icin yetisme zamanlari
function throughRace(st, c, m, tx, ty, tRun) {
    const b = st.ball;
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1;
    const v0 = throughV0(d, tRun);
    const s = { x: b.x, y: b.y, z: 0, vx: (dx / d) * v0, vy: (dy / d) * v0, vz: 0, sw: 0, dip: 0 };
    const pts = [{ t: 0, x: s.x, y: s.y, z: 0, v: v0 }];
    for (let t = 0.1; t <= 5; t += 0.1) {
        integrateBall(s, 0.1);
        pts.push({ t, x: s.x, y: s.y, z: s.z, v: hyp(s.vx, s.vy) });
        if (s.x < 0 || s.x > L || s.y < 0 || s.y > W)
            break;
        if (hyp(s.vx, s.vy) < 0.5)
            break;
    }
    const rec = interceptPt(m, pts, 0, playerSpeed(m), P.headZ[1], P.ctrlSpeed - 1);
    const tRec = rec ? rec.t : 9;
    let tOpp = 9;
    const trans = st.t - st.lastTurnoverT < P.transWin ? P.transReact : 0;
    for (const o of st.players) {
        if (o.side === c.side || o.off)
            continue;
        const ip = interceptPt(o, pts, P.reactOpp + trans, playerSpeed(o));
        if (ip && ip.t < tOpp)
            tOpp = ip.t;
    }
    return sigmoid(P.thruRace * (tOpp - tRec - 0.1));
}
// pas yolunun acikligi (yapay zeka tahmini): yoldaki rakiplerin erisimi; havadan topta yolun ortasina ulasilmaz
function lanePath(st, c, tx, ty, air) {
    const vx = tx - c.x, vy = ty - c.y;
    const len2 = vx * vx + vy * vy || 1;
    const d = Math.sqrt(len2);
    let survive = 1;
    for (const o of st.players) {
        if (o.side === c.side || o.off)
            continue;
        const u = ((o.x - c.x) * vx + (o.y - c.y) * vy) / len2;
        if (u < 0.05 || u > 1.05)
            continue;
        if (air && u > 0.2 && u < 0.85)
            continue;
        const perp = hyp(o.x - (c.x + vx * u), o.y - (c.y + vy * u));
        const reach = 1.2 + 0.08 * u * d;
        if (perp > reach)
            continue;
        survive *= 1 - 0.8 * (1 - perp / reach);
    }
    return clamp((P.passBase - P.passD * d) * survive, 0.02, 0.99);
}
// ofsayt: rakip, ihlal noktasindan serbest vurusla baslar
function callOffside(st, c, m) {
    dbg('ofsayt');
    const s = st.stats[c.side];
    s.offsides++;
    st.events.push({ t: st.clock, type: 'offside', side: c.side, player: m.num });
    const defs = liveTeam(st, c.side === 0 ? 1 : 0).filter((p) => p.pos !== 'GK');
    const taker = defs.reduce((b, p) => (hyp(p.x - m.x, p.y - m.y) < hyp(b.x - m.x, b.y - m.y) ? p : b), defs[0]);
    if (!taker)
        return;
    taker.x = clamp(m.x, 1, L - 1);
    taker.y = clamp(m.y, 1, W - 1);
    placeBall(st, taker.x, taker.y);
    st.owner = null;
    giveBall(st, taker, 1.2);
    deadTime(st, 2.5 + st.rng() * 1, 'Ofsayt');
    st.restartTaker = taker;
    st.takerKind = '';
}
// ara pas: savunma arkasindaki bosluga, kosu yarisi + ofsayt riski
function throughOptions(st, c, mates) {
    const side = c.side;
    const opp = side === 0 ? 1 : 0;
    const [cxf] = toFrame(side, c.x, c.y);
    const offL = offsideLine(st, side);
    const keeper = gk(st, opp);
    const gkxf = keeper ? toFrame(side, keeper.x, keeper.y)[0] : 104;
    const depth = gkxf - offL - 2;
    const out = [];
    if (depth < 4)
        return out;
    const myT = st.teams[side].tactic, opT = st.teams[opp].tactic;
    const runs = myT.runs ?? 1;
    for (const m of mates) {
        if (m.pos === 'GK' || m.pos === 'CB')
            continue;
        const [mxf, myf] = toFrame(side, m.x, m.y);
        if (mxf < offL - 12 || mxf < cxf + 2)
            continue;
        const fastR = m.traits.includes('Hızlı');
        const off = clamp(P.runsOff[runs] * (fastR ? 0.8 : 1) + (opT.trap ? P.trapOff * (st.teams[opp].T / 60) : 0), 0, 0.6);
        // birkac hedef noktasi denenir: cizginin hemen arkasi, bosluğun ortasi; en iyi beklenen deger secilir
        let best = null;
        let bestV = -1;
        for (const frac of [0.2, 0.38, 0.55]) {
            const txf = Math.min(100, Math.max(mxf + 4, offL + Math.max(4, frac * depth)));
            if (txf < P.thruMinX)
                continue; // orta sahaya atilan top ara pas degil, normal pastir
            const tyf = 34 + clamp((myf - 34) * 0.4, -14, 14); // kosu ice dogru kirilir
            const [tx, ty] = fromFrame(side, txf, tyf);
            const running = m._run?.kind === 'behind' && st.t < m._run.until; // zaten arkaya kosuyor: on alir
            const tRec = hyp(tx - m.x, ty - m.y) / (m.speedBase * kf(m.k)) - P.runsHead[runs] - (fastR ? 0.15 : 0) - (running ? 0.25 : 0);
            let tDef = 1e9;
            let winner = null;
            const inBox = txf > 88.5 && Math.abs(tyf - 34) < 20.16;
            for (const o of st.players) {
                if (o.side === side || o.off)
                    continue;
                // gecis ani: topu yeni kaybeden savunma ileri dogru hareket halindedir, geri donmesi daha uzun surer
                const trans = st.t - st.lastTurnoverT < P.transWin ? P.transReact : 0;
                const react = o.pos === 'GK' ? (inBox ? 0.3 : 1.0) : P.thruReact + trans + (opT.trap ? P.trapReact : 0);
                // savunmaci kendi kalesine dogru donup kosar: biraz daha yavas
                const tt = hyp(tx - o.x, ty - o.y) / (o.speedBase * kf(o.k)) + react;
                if (tt < tDef) {
                    tDef = tt;
                    winner = o;
                }
            }
            const skill = winner ? 0.5 * P.passSlope * Math.log(eg(m) / eg(winner)) : 0;
            const race0 = sigmoid(P.thruRace * (tDef - tRec) + skill);
            // fiziksel tahmin: top o noktaya kosucunun varis zamaninda gidecek hizla vurulursa kim once yetisir
            const race = Math.min(race0, throughRace(st, c, m, tx, ty, tRec));
            // yerden mi havadan mi: yolda savunmaci varsa top asirilir (daha yavas ama kesilmez)
            const dPass = hyp(tx - c.x, ty - c.y);
            const pathG = lanePath(st, c, tx, ty, false);
            const pathA = dPass > 14 ? lanePath(st, c, tx, ty, true) - P.lobCost : 0;
            const air = pathA > pathG;
            const path = air ? pathA : pathG;
            // degeri inis noktasi degil, kosucunun kaleciye kadar kosabilecegi alan belirler (savunma arkasi bostur)
            const vxf = Math.min(96, txf + 0.6 * Math.max(0, gkxf - 6 - txf));
            const v = path * race * threat(vxf, tyf);
            if (v > bestV) {
                bestV = v;
                best = { m, tx, ty, path, race, off, winner, txf, tyf, tRec, tDef, vxf, air };
            }
        }
        if (best)
            out.push(best);
    }
    return out;
}
function frontDefenders(st, c) {
    const [cxf, cyf] = toFrame(c.side, c.x, c.y);
    const out = [];
    for (const o of st.players) {
        if (o.side === c.side || o.off)
            continue;
        const d = hyp(o.x - c.x, o.y - c.y);
        if (d > 3)
            continue;
        const [oxf] = toFrame(c.side, o.x, o.y);
        if (oxf > cxf + 0.3)
            out.push({ p: o, d }); // yan yana kosan savunmaci onu kesmez
    }
    out.sort((a, b) => a.d - b.d);
    return out;
}
function nearestOpp(st, c) {
    let best = null;
    let bd = 1e9;
    for (const o of st.players) {
        if (o.side === c.side || o.off)
            continue;
        const d = hyp(o.x - c.x, o.y - c.y);
        if (d < bd) {
            bd = d;
            best = o;
        }
    }
    return best ? { p: best, d: bd } : null;
}
function duelWin(defEG, carEG) {
    return sigmoid(P.duelSlope * Math.log(defEG / carEG) + P.tackleWin);
}
// calim yetenegi: mevkiye ve 'Calimci' ozelligine gore etkin guc carpani (birebirlerde)
function dribbleSkill(p) {
    const pos = p.pos === 'W' ? 1.15 : p.pos === 'ST' ? 1.05 : p.pos === 'CM' ? 1.0 : p.pos === 'FB' ? 0.95 : p.pos === 'DM' ? 0.9 : p.pos === 'CB' ? 0.85 : 0.7;
    return pos * (p.traits.includes('Çalımcı') ? 1.25 : 1);
}
// en bos yon: 8 yon denenir, rakiplerden uzaklik + ileri egilim puanlanir
function openDirection(st, c, stepM, fwdW) {
    let best = [0, 0];
    let bestV = -1e9;
    const [fx, fy] = fromFrame(c.side, 1, 0); // hucum yonu birimi (dunya)
    const [ox0, oy0] = fromFrame(c.side, 0, 0);
    const fwx = fx - ox0, fwy = fy - oy0;
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const dx = Math.cos(a), dy = Math.sin(a);
        const px = clamp(c.x + dx * stepM, 1, L - 1), py = clamp(c.y + dy * stepM, 1, W - 1);
        let md = 99;
        for (const o of st.players)
            if (o.side !== c.side && !o.off)
                md = Math.min(md, hyp(o.x - px, o.y - py));
        const v = Math.min(md, 8) + fwdW * (dx * fwx + dy * fwy) - (px < 2 || px > L - 2 || py < 2 || py > W - 2 ? 3 : 0);
        if (v > bestV) {
            bestV = v;
            best = [dx, dy];
        }
    }
    return best;
}
function shieldMove(st, c) {
    const def = nearestOpp(st, c);
    if (def && def.d < 4) {
        // baski altinda: en bos yone kacar (demarke olmaya calisir)
        const [dx, dy] = openDirection(st, c, 3, 1.5);
        const [nx, ny, vx, vy] = moveToward(c, c.x + dx * 3, c.y + dy * 3, c.speedBase * 0.45, st.dt);
        c.x = clamp(nx, 1, L - 1);
        c.y = clamp(ny, 1, W - 1);
        c.vx = vx;
        c.vy = vy;
        face(c, dx, dy, 0.5); // topu savunmacidan uzak tarafta saklar
        ballAt(st, c);
    }
    else
        dribbleMove(st, c, 0.5);
}
function dribbleMove(st, c, urg) {
    const [cxf, cyf] = toFrame(c.side, c.x, c.y);
    const def = nearestOpp(st, c);
    let txf = cxf + 5;
    let tyf = cyf + (34 - cyf) * 0.1;
    let [tx, ty] = fromFrame(c.side, clamp(txf, 1, 104), clamp(tyf, 1, 67));
    if (def && def.d < 5) {
        // onunde adam varsa en bos yone, ileri egilimli
        const [ddx, ddy] = openDirection(st, c, 4, 2.5);
        tx = clamp(c.x + ddx * 5, 1, L - 1);
        ty = clamp(c.y + ddy * 5, 1, W - 1);
    }
    // onu bossa (kontra, ara pas sonrasi) top surme neredeyse tam hizdadir
    const open = !st.players.some((o) => o.side !== c.side && !o.off && o.pos !== 'GK' && toFrame(c.side, o.x, o.y)[0] > cxf - 1 && hyp(o.x - c.x, o.y - c.y) < 8);
    const sp = c.speedBase * (open ? P.openDribble : 0.8) * urg * kf(c.k);
    const dx = tx - c.x;
    const dy = ty - c.y;
    const d = hyp(dx, dy);
    if (d > 0.01) {
        const [nx, ny, vx, vy] = moveToward(c, tx, ty, sp, st.dt);
        c.x = clamp(nx, 0.5, L - 0.5);
        c.y = clamp(ny, 0.5, W - 0.5);
        c.vx = vx;
        c.vy = vy;
        face(c, dx, dy, 0.6);
    }
    else {
        c.vx = 0;
        c.vy = 0;
    }
    ballAt(st, c);
}
// ---------- Vuruslar (motor 2.0) ----------
// havadan mi: uzun paslar ve kanattan ceza sahasina ortalar
function isAirPass(c, tx, ty, d) {
    if (d > 28)
        return true;
    const [txf, tyf] = toFrame(c.side, tx, ty);
    const [, cyf] = toFrame(c.side, c.x, c.y);
    return txf > 86 && Math.abs(tyf - 34) < 14 && Math.abs(cyf - 34) > 18;
}
// pasin baslangic hizi: aliciya vEnd hizla varir (yerde ustel surtunme)
function passV0(d, vEnd = P.passEnd) {
    return clamp(vEnd + planFric() * d, 5, P.kickMax);
}
// havadan vurus: d metre ileriye dusmesi icin yatay ve dikey hiz (firlatma acisi theta)
function lobV(d, theta) {
    const v0 = Math.min(P.kickMax, Math.sqrt((Math.max(1, d) * G) / Math.sin(2 * theta)) * 1.03);
    return [v0 * Math.cos(theta), v0 * Math.sin(theta)];
}
// vurus hatasi (1 sigma, radyan): oyuncunun gucu, baski, vurus hizi ve tur
function kickSigma(p, kind, speed, press) {
    const skill = Math.pow(60 / Math.max(20, eg(p)), 0.9);
    const base = kind === 'shot' ? P.shotErr : P.kickErr * (kind === 'through' ? 1.2 : kind === 'cross' ? 1.4 : kind === 'clear' || kind === 'header' ? 2.2 : 1);
    const trait = kind === 'shot' ? (p.traits.includes('Bitirici') ? 0.85 : 1) : p.traits.includes('Oyun Kurucu') ? 0.8 : 1;
    const gkK = p.pos === 'GK' && kind !== 'shot' ? 1.3 : 1;
    return base * skill * trait * gkK * (1 + P.kickErrPress * press) * (0.6 + (0.4 * speed) / 20) * WX.sigma;
}
// topa vurus: yon + aci hatasi, hiz, yukselme, falso; top sahipsiz kalir, ofsayt konumlari o anda kaydedilir
function kickBall(st, p, dx, dy, speed, vz, sw, kind, o = {}) {
    const b = st.ball;
    const press = pressureOn(st, p, p.x, p.y);
    const sigma = o.sigma ?? kickSigma(p, kind, speed, press);
    const ang = Math.atan2(dy, dx) + gauss(st.rng) * sigma;
    const sp = speed * (1 + gauss(st.rng) * 0.04);
    b.vx = Math.cos(ang) * sp;
    b.vy = Math.sin(ang) * sp;
    b.vz = vz;
    b.z = Math.max(b.z, 0);
    b.sw = sw;
    b.dip = o.dip ?? 0;
    b.kind = kind;
    b.kicker = p;
    b.kickT = st.t;
    b.touch = p;
    b.intended = o.intended ?? null;
    b.tx = o.tx ?? b.x + dx * 20;
    b.ty = o.ty ?? b.y + dy * 20;
    b.shot = o.shot ?? null;
    b.gkTried = false;
    // ikinci dokunus yasagi: duran topu kullanan baskasi dokunana kadar topa dokunamaz (Kural 8, 13, 15, 16, 17)
    b.noTouch = st.restartTaker === p ? p : null;
    if (b.noTouch)
        st.spWait = null;
    if (b.noTouch && st.takerKind === 'goalkick')
        st.lastGoalKickT = st.t;
    b.fromRestart = b.noTouch ? (st.takerKind || st.restartKind || 'restart') : undefined;
    if (p.pos === 'GK' && hyp(b.vx, b.vy) > 17)
        st.ruleSt[p.side === 0 ? 1 : 0].gkLongT = st.t; // rakip kaleci uzun vurdu (kural tetigi)
    if (p.pos === 'GK' && !st.gkFeet && !b.noTouch && toFrame(p.side, p.x, p.y)[0] < 16.5) {
        // elden vurus / atis: top el yuksekliginden cikar; uzun vurusta (degaj) en az P.gkHandVz dikligi: 6 m'de kafa yuksekligini asar
        b.z = Math.max(b.z, 1.0);
        const spH = hyp(b.vx, b.vy);
        if (spH > 12)
            b.vz = Math.max(b.vz, P.gkHandVz);
        dbg('kaleci_elden');
    }
    if (b.noTouch && st.takerKind === 'throw') {
        // tac: top elle, bas ustunden atilir; en cok ~25 m, hafif yukselen
        b.z = 2.0;
        const sp0 = hyp(b.vx, b.vy);
        const cap = Math.min(sp0, 15);
        if (sp0 > 0.01) {
            b.vx *= cap / sp0;
            b.vy *= cap / sp0;
        }
        b.vz = Math.max(b.vz, 1.5);
        if (b.kind === 'cross' || b.kind === 'shot')
            b.kind = 'pass';
        dbg('tac_atildi');
    }
    st.restartTaker = null;
    st.takerKind = '';
    // ofsayt: vurus aninda cizginin otesindeki takim arkadaslari (tac, aut ve kornerden ofsayt olmaz)
    b.offside = null;
    if ((kind === 'pass' || kind === 'through' || kind === 'cross') && !o.noOff) {
        const line = offsideLine(st, p.side);
        const set = new Set();
        for (const m of liveTeam(st, p.side)) {
            if (m === p)
                continue;
            const [mxf] = toFrame(p.side, m.x, m.y);
            if (mxf > line + 0.3 && mxf > 52.5)
                set.add(m);
        }
        if (set.size)
            b.offside = set;
    }
    st.owner = null;
    st.dribbling = false;
    face(p, dx, dy, 0.9);
    addFx(st, b.x, b.y, 'kick');
    st._path = undefined;
}
// alicinin onune pas: yerden varis hizi ayarli, uzun top ya da orta havadan
function passTo(st, c, m, opt = {}) {
    const d0 = hyp(m.x - c.x, m.y - c.y);
    const tEst = d0 / 14;
    const tx = clamp(m.x + (m.vx ?? 0) * tEst * 0.7, 0.5, L - 0.5);
    const ty = clamp(m.y + (m.vy ?? 0) * tEst * 0.7, 0.5, W - 0.5);
    const b = st.ball;
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1;
    const air = opt.air ?? isAirPass(c, tx, ty, d);
    const [txf, tyf] = toFrame(c.side, tx, ty);
    const cross = air && txf > 86 && Math.abs(tyf - 34) < 14;
    const kind = opt.kind ?? (cross ? 'cross' : 'pass');
    st.stats[c.side].passes++;
    const [zx] = toFrame(c.side, tx, ty);
    dbg(zx < 35 ? 'pas_kendi' : zx < 70 ? 'pas_orta' : 'pas_hucum');
    if (air) {
        const [v, vz] = lobV(d, cross ? 0.55 : 0.42);
        // falso: ortalar kaleye dogru kivrilir, uzun toplar hafif
        const sw = opt.sw !== undefined ? opt.sw : cross ? (1.4 + st.rng() * 1.2) * (st.rng() < 0.5 ? 1 : -1) : (st.rng() - 0.5) * 0.8;
        kickBall(st, c, dx / d, dy / d, v, vz, sw, kind, { tx, ty, intended: m, noOff: opt.noOff });
    }
    else
        kickBall(st, c, dx / d, dy / d, passV0(d, opt.vEnd), 0, opt.sw ?? 0, kind, { tx, ty, intended: m, noOff: opt.noOff });
}
// ara pasin hizi: kosucunun varis zamanina gore, ama hedefe en fazla rahat kontrol hiziyla varacak kadar (top gerekirse bekler)
function throughV0(d, tRun) {
    const mu = planFric();
    const vByTime = (mu * d) / Math.max(0.05, 1 - Math.exp(-mu * Math.max(0.4, tRun)));
    return clamp(Math.min(vByTime, passV0(d, 8)), Math.min(passV0(d, 2.5), P.kickMax), P.kickMax);
}
// ara pas: bosluga, kosucunun varis zamanina gore hiz; yolda savunmaci varsa havadan asirilir
function throughTo(st, c, o, noOff = false) {
    const b = st.ball;
    const dx = o.tx - b.x, dy = o.ty - b.y, d = hyp(dx, dy) || 1;
    st.stats[c.side].passes++;
    dbg('ara_pas');
    if (o.air) {
        const [v, vz] = lobV(d, 0.68);
        kickBall(st, c, dx / d, dy / d, v, vz, 0, 'through', { tx: o.tx, ty: o.ty, intended: o.m, noOff });
        return;
    }
    kickBall(st, c, dx / d, dy / d, throughV0(d, o.tRec), 0, 0, 'through', { tx: o.tx, ty: o.ty, intended: o.m, noOff });
}
// pasin tahmini basarisi: ayni fizikle top yolu ornekleniр, alici ve en yakin rakibin yetisme zamanlari karsilastirilir
function passEval(st, c, m, forceAir) {
    const b = st.ball;
    const d0 = hyp(m.x - c.x, m.y - c.y);
    const tEst = d0 / 14;
    const tx = clamp(m.x + (m.vx ?? 0) * tEst * 0.7, 0.5, L - 0.5);
    const ty = clamp(m.y + (m.vy ?? 0) * tEst * 0.7, 0.5, W - 0.5);
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1;
    const air = forceAir ?? isAirPass(c, tx, ty, d);
    const s = { x: b.x, y: b.y, z: 0, vx: 0, vy: 0, vz: 0, sw: 0, dip: 0 };
    if (air) {
        const [v, vz] = lobV(d, 0.42);
        s.vx = (dx / d) * v;
        s.vy = (dy / d) * v;
        s.vz = vz;
    }
    else {
        const v = passV0(d);
        s.vx = (dx / d) * v;
        s.vy = (dy / d) * v;
    }
    // yol ornekleme (0,1 s)
    const pts = [{ t: 0, x: s.x, y: s.y, z: 0, v: hyp(s.vx, s.vy) }];
    for (let t = 0.1; t <= 5; t += 0.1) {
        integrateBall(s, 0.1);
        pts.push({ t, x: s.x, y: s.y, z: s.z, v: hyp(s.vx, s.vy) });
        if (s.x < 0 || s.x > L || s.y < 0 || s.y > W)
            break;
        if (s.z <= 0 && s.vz === 0 && hyp(s.vx, s.vy) < 0.5)
            break;
    }
    const rec = interceptPt(m, pts, 0, playerSpeed(m), P.headZ[1], P.ctrlSpeed - 1);
    const tRec = rec ? rec.t : 9;
    let tOpp = 9;
    const trans = st.t - st.lastTurnoverT < P.transWin ? P.transReact : 0;
    for (const o of st.players) {
        if (o.side === c.side || o.off)
            continue;
        const ip = interceptPt(o, pts, o.pos === 'GK' ? 0.2 : P.reactOpp + trans, playerSpeed(o));
        if (ip && ip.t < tOpp)
            tOpp = ip.t;
    }
    // vurus hatasi: aci sapmasi mesafeyle buyur; alici bir iki metreyi telafi eder
    const sig = kickSigma(c, air ? 'cross' : 'pass', hyp(s.vx, s.vy), pressureOn(st, c, c.x, c.y));
    const pErr = Math.exp(-Math.pow((sig * d) / 2.6, 2));
    const p = clamp(sigmoid(P.thruRace * (tOpp - tRec - 0.1)) * pErr, 0.02, 0.99);
    return { p, tRec, tOpp, air };
}
// sut: hedef kose, aci ve yukselme hatasi; sonuc fizikten (kaleci, direk, cizgi) cikar; xG yalniz kayit icindir
function shootAt(st, c, xg, opt = {}) {
    const side = c.side;
    const opp = side === 0 ? 1 : 0;
    const s = st.stats[side];
    const keeper = gk(st, opp);
    const [cxf, cyf] = toFrame(side, c.x, c.y);
    s.shots++;
    s.xg += xg;
    st.zoneShots[side][cyf < 23 ? 0 : cyf > 45 ? 2 : 1]++;
    {
        const dg = hyp(105 - cxf, 34 - cyf);
        dbg('sut_m_' + (dg < 11 ? '0_11' : dg < 16.5 ? '11_16' : dg < 22 ? '16_22' : dg < 27 ? '22_27' : dg < 32 ? '27_32' : '32p'));
    }
    st.playerXg[side][c.num] = (st.playerXg[side][c.num] ?? 0) + xg;
    if (c.thruT !== undefined && st.t - c.thruT < 8) {
        dbg('arapas_sut');
        DBG.arapas_sut_xg = (DBG.arapas_sut_xg ?? 0) + xg;
        c.thruT = undefined;
    }
    st.keyUntil = st.t + 1.8;
    // hedef: kalecinin uzak kosesi; ara sira diger kose; kafa vurusu ortaya yakin
    const kyf = keeper ? toFrame(side, keeper.x, keeper.y)[1] : 34;
    let aimY = opt.aimY ?? (kyf > 34 ? 34 - 2.6 : 34 + 2.6);
    if (opt.aimY === undefined && st.rng() < 0.3)
        aimY = 68 - aimY;
    if (opt.header)
        aimY = 34 + (aimY - 34) * 0.6;
    const [tx, ty] = fromFrame(side, 105.3, aimY);
    const b = st.ball;
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1;
    const power = opt.power ?? 0.5;
    const speed = opt.header ? 11 + st.rng() * 4 : opt.penalty ? 23 : opt.freekick ? 21 : clamp(P.shotSpeed + power * 6 + st.rng() * 2, 14, P.kickMax);
    // yukselme: kafa vurusu asagi, penalti alcak, serbest vurus barajin ustunden (ust falso ile duser), akan oyunda hata payi
    const shotDist = hyp(105 - cxf, 34 - cyf);
    const distK = 1 + P.shotDistErr * Math.max(0, shotDist - 12) / 10;
    const vz = opt.header ? -0.3 + st.rng() * 1.2 : opt.penalty ? 0.8 + st.rng() * 1.2 : opt.freekick ? 7.2 + st.rng() * 0.8 : clamp(0.8 + power * 2.5 + gauss(st.rng) * 2.6 * Math.sqrt(distK), -0.2, 9);
    const sw = opt.sw !== undefined ? opt.sw : opt.freekick ? (st.rng() < 0.5 ? 1 : -1) * (2.2 + st.rng() * 1.2) : (st.rng() - 0.5) * 0.8;
    const kind = opt.penalty ? 'penalty' : opt.freekick ? 'freekick' : opt.header ? (opt.setPiece ? 'sp-header' : 'header') : 'open';
    kickBall(st, c, dx / d, dy / d, speed, vz, sw, 'shot', { tx, ty, shot: { xg, setPiece: !!opt.setPiece, kind, penalty: !!opt.penalty, dist: shotDist }, sigma: opt.sigma ?? (opt.penalty || opt.freekick || opt.header ? undefined : kickSigma(c, 'shot', speed, pressureOn(st, c, c.x, c.y)) * distK), dip: opt.freekick ? 3 : 0 });
    markShotOT(st, side);
}
// asirtma: top kalecinin ustunden, kale cizgisine yakin iner; isabet beceriye bagli
function chipShot(st, c, xg) {
    const side = c.side;
    const s = st.stats[side];
    const [cxf, cyf] = toFrame(side, c.x, c.y);
    s.shots++;
    s.xg += xg;
    st.zoneShots[side][cyf < 23 ? 0 : cyf > 45 ? 2 : 1]++;
    st.playerXg[side][c.num] = (st.playerXg[side][c.num] ?? 0) + xg;
    st.keyUntil = st.t + 2;
    const aimY = 34 + (st.rng() - 0.5) * 3;
    const [tx, ty] = fromFrame(side, 103.8, aimY);
    const b = st.ball;
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1;
    const [v, vz] = lobV(d, 0.85);
    kickBall(st, c, dx / d, dy / d, v, vz, 0, 'shot', { tx, ty, shot: { xg, setPiece: false, kind: 'chip' }, sigma: kickSigma(c, 'shot', 14, pressureOn(st, c, c.x, c.y)) * 0.8 });
    markShotOT(st, side);
}
// uzaklastirma: kendi kalesinden uzaga, kenara dogru havadan; kale onunde baski altinda aceleyle yana/geriye (korner, tac)
// yansima: topun hizi, oyuncunun govde merkezinden (yukseklik hc) temas noktasina giden normale gore yansir (geri verme katsayisi rest),
// sapma konisi sigma (rad; kalecide hiz ve falsoyla acilir, yetenekle daralir), push: kalecinin topu normal boyunca itisi (m/s),
// wide: itis kale merkezinden uzaga egilimli (kaleci topu kornere/yana atmaya calisir)
function deflectOff(st, p, b, hc, rest, sigma, push, wide) {
    let nx = b.x - p.x, ny = b.y - p.y, nz = b.z - hc;
    let nn = hyp3(nx, ny, nz);
    if (nn < 0.05) {
        nx = -b.vx;
        ny = -b.vy;
        nz = 0;
        nn = hyp3(nx, ny, nz) || 1;
    }
    nx /= nn;
    ny /= nn;
    nz /= nn;
    // el / govde topa doner: normalin ana bileseni gelis yonunun tersi (temas topun ileri bilesenini keser); govde-merkez normali
    // yan etki (topun govdenin hangi tarafina carptigi sapmayi belirler: sola gecen top sola sapar)
    {
        const vn = hyp3(b.vx, b.vy, b.vz) || 1;
        const k = wide ? 0.6 : 0.8;
        nx = -b.vx / vn + nx * k;
        ny = -b.vy / vn + ny * k;
        nz = -b.vz / vn * 0.3 + nz * k;
    }
    if (wide) {
        // kaleci: normali kale merkezinden uzaga (yana) ve one dogru egmek ister; iyi kaleci daha cok
        // kaleci topu yana (korner cizgisine dogru) ve yukari itmeye calisir; one (ceza sahasina) itmek istemez
        const [, byf] = toFrame(p.side, b.x, b.y);
        const [lx, ly] = fromFrame(p.side, 0, byf < 34 ? 0 : 68);
        let sx = lx - b.x, sy = ly - b.y;
        const sn = hyp(sx, sy) || 1;
        sx /= sn;
        sy /= sn;
        const skill = clamp((eg(p) - 40) / 40, 0, 1);
        nx += sx * (0.7 + 0.5 * skill);
        ny += sy * (0.7 + 0.5 * skill);
        nz += 0.25;
        const n2 = hyp3(nx, ny, nz) || 1;
        nx /= n2;
        ny /= n2;
        nz /= n2;
    }
    const dot = b.vx * nx + b.vy * ny + b.vz * nz;
    let vx = b.vx - (1 + rest) * dot * nx, vy = b.vy - (1 + rest) * dot * ny, vz = b.vz - (1 + rest) * dot * nz;
    // govde/el: hizin cogu sonumlenir
    const keep = wide ? 0.5 : 0.35;
    vx *= keep;
    vy *= keep;
    vz *= keep;
    vx += nx * push;
    vy += ny * push;
    vz += Math.max(0, nz) * push * 0.5;
    // sapma konisi (yatay) ve dikey dagilim
    const sp = hyp(vx, vy), ang = Math.atan2(vy, vx) + gauss(st.rng) * sigma;
    b.vx = Math.cos(ang) * sp;
    b.vy = Math.sin(ang) * sp;
    b.vz = clamp(vz + gauss(st.rng) * 1.0 + 0.8, -1, 8);
    b.sw = 0;
    b.dip = 0;
    b.kind = 'loose';
    b.kicker = p;
    b.kickT = st.t;
    b.intended = null;
    b.shot = null;
    b.offside = null;
}
const hyp3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
function clearBall(st, p, header = false) {
    // uzaklastirma oncelik sirasi (mimari 2.1): bosta guvenli arkadas -> ileri vurus -> rakip yari sahaya dogru tac -> kendi yari sahada tac -> korner.
    // Sikisiklik (yakindaki rakipler) arttikca liste asagi kayar; her secenek icin topun yolu aciksa secilir.
    const side = p.side;
    const [pxf, pyf] = toFrame(side, p.x, p.y);
    const press = pressureOn(st, p, p.x, p.y, 3.5);
    const tight = clamp(press / 1.2, 0, 1) * (pxf < 14 ? 1 : 0.7);
    const b = st.ball;
    const rayClear = (tx, ty, r, len) => {
        const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1;
        const ux = dx / d, uy = dy / d;
        for (const o of st.players) {
            if (o.side === side || o.off)
                continue;
            const u = (o.x - b.x) * ux + (o.y - b.y) * uy;
            if (u < 0.3 || u > Math.min(len, d))
                continue;
            const perp = Math.abs((o.x - b.x) * uy - (o.y - b.y) * ux);
            if (perp < r)
                return false;
        }
        return true;
    };
    const kickTo = (tx, ty, dist, tag) => {
        const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1;
        const [v, vz] = lobV(header ? Math.min(dist, 20) : dist, header ? 0.6 : 0.5);
        kickBall(st, p, dx / d, dy / d, v, vz, 0, header ? 'header' : 'clear', { tx, ty });
        dbg(tag);
    };
    // 1) bosta guvenli arkadas (kafayla degil)
    if (!header && tight < 0.5) {
        let best = null, bv = -1e9;
        for (const m of liveTeam(st, side)) {
            if (m === p || m.pos === 'GK')
                continue;
            const d = hyp(m.x - p.x, m.y - p.y);
            if (d < 6 || d > 35)
                continue;
            const [mxf] = toFrame(side, m.x, m.y);
            if (mxf < pxf - 3)
                continue; // kendi kalesine dogru degil
            if (pressureOn(st, m, m.x, m.y, 4) > 0.3)
                continue; // alici da bos olmali
            const pe = passEval(st, p, m);
            if (pe.p < 0.8)
                continue;
            const v = pe.p + mxf * 0.004;
            if (v > bv) {
                bv = v;
                best = m;
            }
        }
        if (best) {
            passTo(st, p, best, { air: hyp(best.x - p.x, best.y - p.y) > 22 });
            dbg('uzak_guvenli_pas');
            return;
        }
    }
    // 2) ileri vurus: onu acik mi
    // ileri ve kanada (cizgiye yakin; kenardan cikarsa tac, emniyetli), olmazsa duz ileri
    const fwdTargets = [[Math.min(104, pxf + 35), pyf < 34 ? Math.max(-3, pyf - 18) : Math.min(71, pyf + 18)], [Math.min(104, pxf + 35), pyf]];
    const tryFwd = () => { for (const [txf, tyf] of fwdTargets) {
        const [tx, ty] = fromFrame(side, txf, tyf);
        if (rayClear(tx, ty, 1.3, 4)) {
            kickTo(tx, ty, header ? 18 : 35, header ? 'kafa_uzak' : 'uzaklastirma');
            return true;
        }
    } return false; };
    // 3) rakip yari sahaya dogru tac; 4) kendi yari sahada tac (en yakin kenar; yolu acik olan). Sikisikken (tight >= 0,5) tac ileri vurustan once gelir: emniyet
    const lineY = pyf < 34 ? -2 : 70;
    const tryThrow = (adv) => { const [tx, ty] = fromFrame(side, Math.min(102, pxf + adv), lineY); if (rayClear(tx, ty, 1.2, 4)) {
        kickTo(tx, ty, header ? 16 : 28, adv > 10 ? 'uzak_tac_ileri' : 'uzak_tac');
        return true;
    } return false; };
    const advFar = Math.max(30, 54 - pxf);
    if (tight < 0.5) {
        if (tryFwd())
            return;
        if (tryThrow(advFar))
            return;
        if (tryThrow(10))
            return;
    }
    else {
        if (tryThrow(advFar))
            return;
        if (tight < 0.85 && tryFwd())
            return;
        if (tryThrow(10))
            return;
    }
    // 5) korner: kendi kale cizgisinin arkasina, kaleden uzaga
    const [cx, cy] = fromFrame(side, -2, pyf < 34 ? -1 : 69);
    kickTo(cx, cy, 14, 'uzak_korner');
}
// ---------- Top hareketi, oyun disi ve gol ----------
function defSideAtX(st, x) {
    // x<0 cizgisini eff==0 olan taraf savunur (hucumu +x yonunde)
    const want = x < L / 2 ? 0 : 1;
    return (eff(0) === want ? 0 : 1);
}
function moveBall(st) {
    const b = st.ball;
    const dt = st.dt;
    const x0 = b.x, y0 = b.y, z0 = b.z;
    st._prevBall = [x0, y0, z0];
    integrateBall(b, dt);
    st.ballZ = b.z;
    if ((b.y < 0 || b.y > W || b.x < 0 || b.x > L) && (b.kind === 'through' || b.kind === 'pass'))
        dbg(b.kind === 'through' ? 'ara_ilk_disari' : 'pas_ilk_disari');
    // tac cizgisi
    if (b.y < 0 || b.y > W) {
        const yl = b.y < 0 ? 0 : W;
        const u = clamp((yl - y0) / ((b.y - y0) || 1e-6), 0, 1);
        const xc = clamp(x0 + (b.x - x0) * u, 1, L - 1);
        const last = b.touch;
        const side = last ? (1 - last.side) : (1 - st.lastPossSide);
        const team = liveTeam(st, side).filter((p) => p.pos !== 'GK');
        const taker = (team.length ? team : liveTeam(st, side)).reduce((bb, p) => (hyp(p.x - xc, p.y - yl) < hyp(bb.x - xc, bb.y - yl) ? p : bb));
        placeBall(st, xc, yl < 1 ? 0.5 : W - 0.5);
        st.owner = null;
        const [txf0, tyf0] = toFrame(side, b.x, b.y);
        const durT = 2.5 + st.rng() * 1.0;
        st.lastPossSide = side;
        st.pending = { kind: 'throw', side, at: st.t + durT, taker, spotX: txf0, spotY: tyf0 };
        deadTime(st, durT, 'Taç');
        addFx(st, b.x, b.y, 'throw', st.restartUntil);
        say(st, 'throw', side, taker);
        dbg('tac');
        return;
    }
    // kale cizgisi: gol, korner ya da aut
    if (b.x < 0 || b.x > L) {
        const xl = b.x < 0 ? 0 : L;
        const u = clamp((xl - x0) / ((b.x - x0) || 1e-6), 0, 1);
        const yc = y0 + (b.y - y0) * u;
        const zc = z0 + (b.z - z0) * u;
        const D = defSideAtX(st, xl);
        const A = (1 - D);
        // direk / ust direk: top (yaricap 0,11 m) direk kalinligina (0,12 m) carparsa geri doner; ic yuzeyden sekip iceri de girebilir
        const dyP = Math.abs(yc - 34) - 3.66, dzP = zc - 2.44;
        const hitPost = dyP > -P.ballR && dyP < P.postW + P.ballR && zc < 2.44 + P.postW + P.ballR;
        const hitBar = Math.abs(yc - 34) < 3.66 + P.postW + P.ballR && dzP > -P.ballR && dzP < P.postW + P.ballR;
        if ((hitPost || hitBar) && (b.shot || hyp(b.vx, b.vy) > 6)) {
            const inward = hitPost && dyP < P.postW * 0.5 && !hitBar && st.rng() < 0.35; // ic yuzeye carpan topun bir kismi iceri girer
            if (!inward) {
                dbg(hitBar ? 'ust_direk' : 'direk');
                const sp = hyp(b.vx, b.vy);
                const ang = Math.atan2(b.vy, b.vx);
                const out = (hitBar ? -0.55 : -0.6) * sp; // geri sekme hizi
                const scatter = gauss(st.rng) * 0.35;
                b.x = xl < 1 ? 0.3 : L - 0.3;
                b.y = yc;
                b.z = Math.max(0.1, zc);
                b.vx = Math.abs(out) * (xl < 1 ? 1 : -1) * Math.cos(scatter);
                b.vy = Math.sin(ang) * sp * 0.4 + Math.abs(out) * Math.sin(scatter) * 0.5;
                b.vz = hitBar ? -Math.abs(b.vz) * 0.5 - 2 : b.vz * 0.6;
                b.sw = 0;
                b.dip = 0;
                b.kind = 'loose';
                b.intended = null;
                b.noTouch = null;
                if (b.shot) {
                    st.events.push({ t: st.clock, type: 'miss', side: A, player: b.kicker?.num, xg: b.shot.xg, text: hitBar ? 'üst direk' : 'direk' });
                    b.shot = null;
                }
                st.stats[A].woodwork = (st.stats[A].woodwork ?? 0) + 1;
                return;
            }
        }
        if (Math.abs(yc - 34) < 3.66 && zc < 2.44) {
            const fr = b.fromRestart, k = b.kicker;
            if (fr && k && k.side === D) {
                // duran toptan dogrudan kendi kalesine: gol olmaz, rakibe korner (Kural 13, 15, 16)
                dbg('duran_top_kendi_kale_korner');
                corner(st, A, yc);
                return;
            }
            if (fr === 'throw' && k && k.side === A) {
                // tactan dogrudan rakip kaleye: gol olmaz, aut (Kural 15)
                dbg('tac_dogrudan_gol_yok');
                const dur = 3 + st.rng();
                placeBall(st, xl < 1 ? 0.5 : L - 0.5, 34);
                st.owner = null;
                st.pending = { kind: 'goalkick', side: D, at: st.t + dur };
                deadTime(st, dur, 'Aut');
                return;
            }
            goalScored(st, A, xl, yc);
            return;
        }
        const last = b.touch;
        dbg('cizgi_' + (last ? (last.side === D ? 'savunma' : 'hucum') : 'yok') + '_' + b.kind);
        if (last && last.side === D) {
            corner(st, A, yc);
            return;
        }
        // hucum eden takimdan cikti: aut
        if (b.shot && b.kicker && b.kicker.side === A) {
            st.events.push({ t: st.clock, type: 'miss', side: A, player: b.kicker.num, xg: b.shot.xg });
            dbg('sut_disari');
        }
        const dur = 3 + st.rng() * 1.0;
        placeBall(st, xl < 1 ? 0.5 : L - 0.5, clamp(yc, 1, W - 1));
        st.owner = null;
        st.pending = { kind: 'goalkick', side: D, at: st.t + dur };
        deadTime(st, dur, 'Aut');
        return;
    }
}
function goalScored(st, side, xl, yc) {
    const b = st.ball;
    const opp = side === 0 ? 1 : 0;
    const s = st.stats[side];
    const scorer = b.touch && b.touch.side === side ? b.touch : null;
    const xg = b.shot && b.kicker && b.kicker.side === side ? b.shot.xg : 0;
    s.goals++;
    if (b.shot && b.kicker && b.kicker.side === side)
        s.onTarget++;
    const sp = (b.shot && b.shot.setPiece) || st.t - st.lastRestartT < 6;
    if (sp)
        s.setPieceGoals++;
    dbg('gol_' + (b.shot ? b.shot.kind : scorer ? 'sapma' : 'kendi_kale') + (sp ? '_sp' : ''));
    if (st._parryT !== undefined && st.t - st._parryT < 5)
        dbg('gol_celme_sonrasi');
    if (b.shot && b.shot.dist !== undefined && !b.shot.setPiece) {
        const dg = b.shot.dist;
        dbg('gol_m_' + (dg < 11 ? '0_11' : dg < 16.5 ? '11_16' : dg < 22 ? '16_22' : dg < 27 ? '22_27' : dg < 32 ? '27_32' : '32p'));
    }
    st.events.push({ t: st.clock, type: 'goal', side, player: scorer ? scorer.num : undefined, xg, text: scorer ? undefined : 'kk' });
    st.extra[st.half - 1] += 0.5;
    st.keyUntil = st.t + 1.5;
    // top filede durur
    b.x = xl < 1 ? -1.2 : L + 1.2;
    b.y = clamp(yc, 31, 37);
    b.z = 0.3;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.sw = 0;
    b.kind = 'none';
    b.shot = null;
    b.offside = null;
    b.dip = 0;
    st.ballZ = b.z;
    const dur = 8 + st.rng() * 1;
    st.owner = null;
    st.pending = { kind: 'kickoff', side: opp, at: st.t + dur };
    const cel = scorer ?? liveTeam(st, side).filter((p) => p.pos !== 'GK').reduce((bb, p) => (hyp(p.x - b.x, p.y - b.y) < hyp(bb.x - b.x, bb.y - b.y) ? p : bb));
    st.celebrate = { side, scorer: cel, until: st.t + 6 };
    deadTime(st, dur, 'GOL');
}
// ---------- Topa temas: ilk yetisen alir ----------
// Oyuncunun bu adimda topa ulasip ulasmadigi: topun adim boyunca cizdigi dogru parcasina en yakin nokta
function contactOf(p, bx0, by0, bx1, by1, z0, z1, reach) {
    const vx = bx1 - bx0, vy = by1 - by0;
    const len2 = vx * vx + vy * vy;
    let u = len2 > 1e-9 ? ((p.x - bx0) * vx + (p.y - by0) * vy) / len2 : 0;
    u = clamp(u, 0, 1);
    const d = hyp(p.x - (bx0 + vx * u), p.y - (by0 + vy * u));
    if (d > reach)
        return null;
    return { u, d, z: z0 + (z1 - z0) * u };
}
function ballContacts(st) {
    const b = st.ball;
    if (st.t < st.restartUntil)
        return;
    const chase = st._chase ?? new Map();
    const pts = st._prevBall;
    const bx0 = pts ? pts[0] : b.x, by0 = pts ? pts[1] : b.y, z0 = pts ? pts[2] : b.z;
    // temas penceresi adim suresinden bagimsiz: en az 0,1 s ileri bakilir (ince adimda temas yaricapin kenarinda yakalanmasin)
    const ext = Math.max(0, 0.1 - st.dt);
    const bx1 = b.x + b.vx * ext, by1 = b.y + b.vy * ext, z1 = Math.max(0, b.z + b.vz * ext);
    const segLen = hyp(bx1 - bx0, by1 - by0);
    const speed = ballSpeed(st);
    const cands = [];
    for (const p of st.players) {
        if (p.off)
            continue;
        if (p === b.kicker && st.t - b.kickT < P.kickCd)
            continue;
        if (p === b.noTouch)
            continue; // duran topu kullanan ikinci kez dokunamaz
        // yol verme: takim arkadasinin vurdugu top ona niyetlenmemis ve hedef onun belirgin otesindeyse (>= 5 m) kenara cekilip birakir
        if (b.kicker && b.kicker.side === p.side && p !== b.intended && !chase.has(p) && (b.kind === 'pass' || b.kind === 'through' || b.kind === 'cross' || b.kind === 'shot')) {
            const dx = b.tx - b.x, dy = b.ty - b.y, dn = hyp(dx, dy) || 1;
            const along = ((p.x - b.x) * dx + (p.y - b.y) * dy) / dn;
            if (along > 0 && dn - along >= 5)
                continue;
        }
        const [pxf, pyf] = toFrame(p.side, p.x, p.y);
        const inOwnBox = pxf < 16.5 && Math.abs(pyf - 34) < 20.16;
        const gkHands = p.pos === 'GK' && inOwnBox && !isBackPass(st, p);
        if (gkHands && b.gkTried && b.kind === 'shot')
            continue; // ayni suta bir kez uzanir
        const gkLetGo = gkHands && b.kind === 'shot' && !b.shotOT; // disari giden topa uzanmaz
        // erisim: topu bekleyen (hedeflenen alici / topa kosan) tam erisimle; tepki suresi dolan oyuncu biraz az;
        // henuz tepki vermemis oyuncuya top ancak carparsa dokunur
        const aware = p === b.intended || chase.has(p) || !b.kicker || speed < 3;
        const reacted = b.kicker ? st.t - b.kickT >= reactOf(st, p) : true;
        let reach = gkHands ? P.gkReach : aware ? P.reach : reacted ? P.reach * 0.7 : 0.4;
        // sert top: yalniz rakip kosan oyuncu onune atlar (blok); digerleri ancak carparsa dokunur
        if (!gkHands && speed > P.ctrlSpeed && (!aware || (b.kicker && p.side === b.kicker.side)))
            reach = b.kind === 'shot' && b.kicker && p.side !== b.kicker.side ? 0.7 : 0.45;
        // kaleci sutta dalar: tepki suresi gectikce erisimi uzar
        if (gkHands && b.kind === 'shot' && b.kicker && b.kicker.side !== p.side)
            reach = gkLetGo ? 0.5 : P.gkReach + clamp((st.t - b.kickT - 0.15) * 2.5, 0, P.gkDive - P.gkReach);
        const c = contactOf(p, bx0, by0, bx1, by1, z0, z1, reach);
        if (!c)
            continue;
        const maxZ = gkHands ? 2.7 : P.headZ[1];
        if (c.z > maxZ)
            continue;
        // hizli ve alcak top kafa yuksekliginde degil, ayakla da kontrol edilemez: yalniz sekme (asagida)
        cands.push({ p, u: c.u, d: c.d, z: c.z, gk: gkHands });
    }
    if (!cands.length)
        return;
    cands.sort((a, c) => a.u - c.u || a.d - c.d);
    const first = cands[0];
    // sahipsiz top mucadelesi: temas noktasina pencere (0,25 s) icinde yetisebilecek herkes; iki taraftan da varsa mucadele
    const cx = bx0 + (bx1 - bx0) * first.u, cy = by0 + (by1 - by0) * first.u;
    const aerialDuel = first.z > P.headZ[0];
    const conts = [];
    for (const q of st.players) {
        if (q.off || q.injured)
            continue;
        if (q === b.kicker && st.t - b.kickT < P.kickCd)
            continue;
        if (q === b.noTouch)
            continue;
        const dq = Math.max(0, hyp(q.x - cx, q.y - cy) - P.reach);
        const late = q === first.p ? 0 : dq / playerSpeed(q) + (q.beatenUntil !== undefined && st.t < q.beatenUntil ? 0.3 : 0);
        if (late > RT(P.contestWin))
            continue;
        const toward = (q.vx ?? 0) * (cx - q.x) + (q.vy ?? 0) * (cy - q.y);
        if (q !== first.p && dq > 0.5 && toward <= 0)
            continue; // topa dogru kosmuyorsa mucadeleye girmez
        const [qxf, qyf] = toFrame(q.side, q.x, q.y);
        const gkH = q.pos === 'GK' && qxf < 16.5 && Math.abs(qyf - 34) < 20.16;
        conts.push({ p: q, late, gk: gkH, pressed: null, w: 0 });
    }
    let win = first;
    const sides = new Set(conts.map((c) => c.p.side));
    if (sides.size > 1) {
        const vBall = hyp(b.vx, b.vy);
        for (const c of conts) {
            const q = c.p;
            const sp = hyp(q.vx ?? 0, q.vy ?? 0);
            const mom = 1 + 0.15 * clamp(sp / 8, 0, 1);
            const lateK = clamp(1 - P.contestLate * (c.late / RT(P.contestWin)), 0.3, 1);
            // girdi: insan pencerede Mudahale/Kaydir bastiysa; bot seviyesine gore sanal tus; hucumcuya bonus yok
            let inputK = 1;
            const ctl = st.control[q.side];
            const attacking = b.kicker ? b.kicker.side === q.side : st.lastPossSide === q.side;
            if (ctl && ctl.player === q) {
                if (ctl.press50 && !ctl.press50.spent && st.t - ctl.press50.t <= RT(0.3)) {
                    ctl.press50.spent = true;
                    c.pressed = ctl.press50.kind;
                    inputK = ctl.press50.kind === 'slide' ? P.contestSlide : P.contestTackle;
                }
            }
            else if (!attacking && q.pos !== 'GK') {
                const timing = st.teams[q.side].ai?.timing ?? 0.7;
                if (st.rng() < timing) {
                    c.pressed = 'tackle';
                    inputK = P.contestTackle;
                }
            }
            const base = aerialDuel ? aerial(q) : eg(q);
            c.w = base * mom * lateK * inputK * (c.gk ? 2.0 : 1) * (q.beatenUntil !== undefined && st.t < q.beatenUntil ? 0.6 : 1);
        }
        // kazanan: agirliklarin oranindan (ln oran x egim), tek zar
        const tot = conts.reduce((a, c) => a + Math.pow(c.w, P.contestSlope), 0);
        let r = st.rng() * tot;
        let winner = conts[0];
        for (const c of conts) {
            r -= Math.pow(c.w, P.contestSlope);
            if (r <= 0) {
                winner = c;
                break;
            }
        }
        win = cands.find((c) => c.p === winner.p) ?? { p: winner.p, u: first.u, d: hyp(winner.p.x - cx, winner.p.y - cy), z: first.z, gk: winner.gk };
        st.stats[winner.p.side].duels++;
        dbg(aerialDuel ? 'hava_mucadele' : 'elli_elli');
        addFx(st, cx, cy, 'clean');
        for (const c of conts) {
            if (c === winner)
                continue;
            c.p.beatenUntil = st.t + 0.5;
            // kaybeden mudahaleye girdiyse faul ihtimali (kaydirma daha yuksek)
            if (c.pressed && c.p.side !== winner.p.side) {
                const Pp = [0.8, 1.0, 1.3][st.teams[c.p.side].tactic.press];
                const [wxf, wyf] = toFrame(winner.p.side, winner.p.x, winner.p.y);
                const inBoxW = wxf > 88.5 && Math.abs(wyf - 34) < 20.16;
                const pF = P.foulBase * Pp * (c.pressed === 'slide' ? P.behindFoul : 1) * (1 + 0.6 * (1 - c.p.k / 100)) * (inBoxW ? P.inBoxFoul : 1);
                if (st.rng() < pF) {
                    giveBall(st, winner.p, 0.5);
                    foul(st, c.p, winner.p, wxf);
                    return;
                }
            }
        }
        void vBall;
    }
    st._lastBallV = [b.vx, b.vy];
    resolveContact(st, win.p, win.z, speed, win.d);
}
// topun tahmini yolunun (0,6 s) oyuncuya en yakin gecis uzakligi: kurtaris olasiligi temasin hangi adimda yakalandigina bagli olmasin
function minDistToPath(st, p, maxT = 0.6) {
    const pts = ballPath(st, 1.5);
    let best = hyp(pts[0].x - p.x, pts[0].y - p.y);
    for (let i = 1; i < pts.length && pts[i].t <= maxT + 1e-9; i++) {
        const c = contactOf(p, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, pts[i - 1].z, pts[i].z, 99);
        if (c && c.z <= 2.7 && c.d < best)
            best = c.d;
    }
    return best;
}
// geri pas: takim arkadasinin bilerek ayakla verdigi top ya da tac (kafa, gogus, sekme serbest)
function isBackPass(st, p) {
    const b = st.ball;
    return !!b.kicker && b.kicker.side === p.side && b.kicker !== p && (b.kind === 'pass' || b.kind === 'through' || b.kind === 'cross' || b.kind === 'clear');
}
const chaseNow = (st, p) => !!st._chase?.has(p);
function resolveContact(st, p, z, speed, dist) {
    const b = st.ball;
    const side = p.side;
    const kickerSide = b.kicker ? b.kicker.side : -1;
    const [pxf, pyf] = toFrame(side, p.x, p.y);
    const inOwnBox = pxf < 16.5 && Math.abs(pyf - 34) < 20.16;
    const wasPass = b.kind === 'pass' || b.kind === 'through' || b.kind === 'cross';
    const isShotAtUs = b.kind === 'shot' && b.kicker !== null && kickerSide !== side;
    const touchedBefore = b.touch;
    b.touch = p;
    if (b.noTouch && b.noTouch !== p)
        b.noTouch = null;
    b.fromRestart = undefined;
    if (b.kind === 'through' || b.kind === 'pass')
        dbg((b.kind === 'through' ? 'ara_ilk_' : 'pas_ilk_') + (p === b.intended ? 'hedef' : p.side === kickerSide ? 'arkadas' : p.pos === 'GK' ? 'kaleci' : 'rakip') + (speed > P.ctrlSpeed ? '_sert' : z > P.headZ[0] ? '_kafa' : ''));
    if (speed > P.ctrlSpeed && z <= P.headZ[0] && !(p.pos === 'GK' && inOwnBox))
        dbg('sert_' + b.kind + '_' + (p === b.intended ? 'hedef' : chaseNow(st, p) ? 'kosan' : p.side === kickerSide ? 'arkadas' : 'rakip'));
    // ofsayt: pas aninda ofsayt konumundaki alici topa dokununca
    if (wasPass && kickerSide === side && b.offside && b.offside.has(p) && b.kicker) {
        const k = b.kicker;
        b.offside = null;
        return callOffside(st, k, p);
    }
    // --- kaleci kendi ceza sahasinda (geri pasta elle alamaz: ayakla oynar, asagida saha oyuncusu gibi) ---
    const backPass = p.pos === 'GK' && inOwnBox && isBackPass(st, p);
    if (backPass)
        dbg('geri_pas');
    if (p.pos === 'GK' && inOwnBox && !backPass) {
        if (isShotAtUs) {
            const shooter = b.kicker;
            const reachMax = P.gkReach + clamp((st.t - b.kickT - 0.15) * 2.5, 0, P.gkDive - P.gkReach);
            const skill = 0.22 * Math.log(eg(p) / eg(shooter)) + (p.traits.includes('Refleks') ? 0.06 : 0) - (p.emergencyGk ? 0.3 : 0);
            const dPath = Math.min(dist, minDistToPath(st, p));
            const shotD = b.shot?.dist ?? 12;
            const pSave = clamp(P.gkSaveBase - 0.6 * (dPath / reachMax) - (speed - 16) / 55 + skill + P.gkFarSave * clamp((shotD - 18) / 14, 0, 1), 0.1, 0.97);
            if (st.rng() < pSave) {
                st.stats[kickerSide].onTarget++;
                st.events.push({ t: st.clock, type: 'save', side: kickerSide, player: shooter.num, xg: b.shot?.xg });
                addFx(st, p.x, p.y, 'save');
                say(st, 'save', side, p, shooter);
                st.keyUntil = st.t + 1.2;
                if (speed < P.gkCatch && dist < 1.0 && !b.shot?.penalty) {
                    giveBall(st, p, 2.0);
                    deadTime(st, 1.5 + st.rng() * 1.0, 'Kurtarış');
                    st.restartKind = 'gk';
                    dbg('kurtaris_tuttu');
                }
                else {
                    // vektorel celme (mimari 2.1): top kalecinin temas noktasindaki el duzleminden yansir; normal = govde merkezinden topa
                    // (soldan capraz gelen top saga/sag ice cikar); kaleci ayrica topu kale ortasindan uzaga iter, yetenek sapma penceresini daraltir
                    deflectOff(st, p, b, 1.0, 0.35, 0.35 + 0.25 * clamp((speed - 16) / 14, 0, 1) + 0.15 * Math.min(1, Math.abs(b.sw) / 4) - 0.12 * clamp((eg(p) - 50) / 40, 0, 1), 4 + 4 * clamp((eg(p) - 40) / 40, 0, 1), true);
                    dbg('kurtaris_celdi');
                    st._parryT = st.t;
                    {
                        const [pxf] = toFrame(side, b.x + b.vx * 0.5, b.y + b.vy * 0.5);
                        const [pxf0] = toFrame(side, b.x, b.y);
                        dbg(pxf < pxf0 ? 'celme_geri' : 'celme_one');
                    }
                }
                return;
            }
            // kurtaramadi: top yoluna devam eder (gol ya da disari); topa dokunmus sayilmaz
            b.gkTried = true;
            b.touch = touchedBefore;
            dbg('kaleci_gecti');
            return;
        }
        // orta, ara pas ya da sahipsiz top: alcak ve orta hizda tutar, sert topu celer
        if (speed < P.gkCatch && z < 2.6) {
            addFx(st, p.x, p.y, 'save');
            if (b.kicker && kickerSide !== side)
                say(st, 'claim', side, p, b.intended ?? b.kicker);
            giveBall(st, p, 2.0);
            deadTime(st, 1.5 + st.rng() * 1.0, 'Kaleci aldı');
            st.restartKind = 'gk';
            dbg('kaleci_aldi_top');
            return;
        }
        clearBall(st, p, true);
        return;
    }
    // --- saha oyuncusu ---
    const awareP = p === b.intended || chaseNow(st, p);
    const high = z > (awareP ? 1.9 : P.headZ[0]);
    if (high) {
        // kullanici: gelisine kafa (niyet verilmisse) - sut ya da pas yonune, dusuk hiz, yuksek hata
        const ctlH = st.control[side];
        if (ctlH && ctlH.player === p && ctlH.pre) {
            const pre = ctlH.pre;
            ctlH.pre = null;
            dbg('pre_kafa');
            p.hx = pre.ax;
            p.hy = pre.ay;
            const rk = st.restartKind;
            st.restartKind = '';
            const plan = planKick(st, p, ctlH, pre, rk, pressureOn(st, p, p.x, p.y));
            if (plan) {
                plan.speed = Math.min(plan.speed, 14);
                plan.vz = plan.kind === 'shot' ? 0.5 : 1.5;
                plan.sw = 0;
                if (plan.shot)
                    plan.shot.sigma *= 1.5;
                if (plan.kind === 'shot') {
                    const m0 = shotModel(st, p, pxf, pyf, pressureOn(st, p, p.x, p.y), false);
                    plan.shot.xg = Math.min(P.maxShotP, m0.pGoal * P.headerK) * (1 - m0.pBlock);
                }
                if (b.kicker && kickerSide === side && wasPass)
                    st.stats[side].passesOk++;
                execKick(st, p, plan, true);
                dbg('kafa_gelisine');
                return;
            }
        }
        // kafa: hucumda ceza sahasinda kaleye, savunmada uzaklastirma, ortada takim arkadasina
        const inAttBox = pxf > 86 && Math.abs(pyf - 34) < 22;
        if (inAttBox) {
            const m0 = shotModel(st, p, pxf, pyf, pressureOn(st, p, p.x, p.y), false);
            const pGoal = Math.min(P.maxShotP, m0.pGoal * P.headerK);
            dbg(b.kind === 'cross' ? 'orta_kafa' : 'kafa_sut');
            if (b.kicker && kickerSide === side && wasPass) {
                st.stats[side].passesOk++;
                say(st, 'cross', side, b.kicker, p);
            }
            shootAt(st, p, pGoal * (1 - m0.pBlock), { header: true, setPiece: st.t - st.lastRestartT < 6 });
            return;
        }
        if (pxf < 45) {
            clearBall(st, p, true);
            return;
        }
        // kafayla takim arkadasina indirir
        let best = null, bd = 1e9;
        for (const m of liveTeam(st, side)) {
            if (m === p || m.pos === 'GK')
                continue;
            const d = hyp(m.x - p.x, m.y - p.y);
            if (d > 3 && d < bd) {
                bd = d;
                best = m;
            }
        }
        if (best) {
            if (b.kicker && kickerSide === side && wasPass)
                st.stats[side].passesOk++;
            const dx = best.x - b.x, dy = best.y - b.y, d = hyp(dx, dy) || 1;
            kickBall(st, p, dx / d, dy / d, Math.min(12, 4 + d * 0.5), 1.5, 0, 'header', { tx: best.x, ty: best.y, intended: best });
            dbg('kafa_pas');
        }
        else
            clearBall(st, p, true);
        return;
    }
    // yerde ya da gogus yuksekliginde: sert top kontrol edilemez, seker (blok)
    if (speed > P.ctrlSpeed) {
        if (b.kind === 'shot' && b.kicker && kickerSide !== side) {
            st.events.push({ t: st.clock, type: 'miss', side: kickerSide, player: b.kicker.num, xg: b.shot?.xg, text: 'blok' });
            say(st, 'block', side, p, b.kicker);
            dbg('blok');
        }
        else
            dbg('sert_top_sekti');
        // vektorel blok: top govdeden yansir (normal = govde merkezinden temas noktasina); govde yumusak ve duzensiz: dusuk sekme, genis sapma
        deflectOff(st, p, b, 0.9, 0.3, 0.6, 0, false);
        return;
    }
    // kendi ucuncu bolgesinde baski altindaki savunmaci rakipten gelen topu kontrol etmez, ilk vurusta uzaklastirir
    if (b.kicker && kickerSide !== side && pxf < 25 && p.pos !== 'GK' && pressureOn(st, p, p.x, p.y, 4) > 0.3 && (b.kind === 'shot' || b.kind === 'cross' || b.kind === 'through' || b.kind === 'loose' || speed > 7)) {
        dbg('ilk_vurus_uzaklastirma');
        clearBall(st, p, false);
        return;
    }
    // kontrol: ilk dokunus; hizli topta ve dusuk gucte kontrol hatasi (top birkaç metre acilir)
    const prepared = awareP;
    const bad = clamp(((speed - 11 + WX.ctrlV) / 30 + (z > P.headZ[0] ? 0.12 : 0)) * (60 / Math.max(25, eg(p))) * (p.traits.includes('Çalımcı') ? 0.7 : 1) * (prepared ? 0.5 : 1) * WX.ctrl, 0, WX.ctrl > 1 ? 0.55 : 0.45);
    if (st.rng() < bad) {
        dbg('kontrol_hatasi');
        const ang = Math.atan2(b.vy, b.vx) + gauss(st.rng) * 1.2;
        const sp = 2.5 + st.rng() * 2.5;
        b.vx = Math.cos(ang) * sp;
        b.vy = Math.sin(ang) * sp;
        b.vz = 0;
        b.sw = 0;
        b.dip = 0;
        b.kind = 'loose';
        b.kicker = p;
        b.kickT = st.t - P.kickCd + 0.15;
        b.intended = null;
        b.shot = null;
        b.offside = null;
        return;
    }
    if (b.kicker && wasPass) {
        if (kickerSide === side) {
            if (p !== b.kicker)
                st.stats[side].passesOk++;
            if (b.kind === 'through') {
                p.thruT = st.t;
                say(st, 'through', side, b.kicker, p);
                dbg('ara_alindi');
            }
            else if (b.kind === 'cross')
                say(st, 'cross', side, b.kicker, p);
            else if (hyp(b.kicker.x - p.x, b.kicker.y - p.y) > 24)
                say(st, 'long', side, b.kicker, p);
        }
        else {
            addFx(st, p.x, p.y, 'int');
            say(st, 'intercept', side, p, b.kicker);
            const [zx] = toFrame(kickerSide, p.x, p.y);
            dbg(zx < 35 ? 'kayip_pas_kendi' : zx < 70 ? 'kayip_pas_orta' : 'kayip_pas_hucum');
        }
    }
    const hold = b.kind === 'through' ? 0.2 : P.holdMin + st.rng() * P.holdVar;
    giveBall(st, p, backPass ? 0.6 : hold);
    if (backPass)
        st.gkFeet = true;
    userFirstTouch(st, p);
}
// kullanici kontrolundeki alici: gelisine vurus niyeti varsa ilk dokunusta vurur; yoksa joystick yonune ilk dokunus (topu o yone acar)
function userFirstTouch(st, p) {
    const ctl = st.control[p.side];
    if (!ctl || ctl.player !== p)
        return;
    if (ctl.pre) {
        const pre = ctl.pre;
        ctl.pre = null;
        dbg('pre_ilk_dokunus');
        const rk = st.restartKind;
        st.restartKind = '';
        p.hx = pre.ax;
        p.hy = pre.ay;
        ballAt(st, p);
        const plan = planKick(st, p, ctl, pre, rk, pressureOn(st, p, p.x, p.y));
        if (plan)
            execKick(st, p, plan, true);
        return;
    }
    const inp = ctl.input;
    const mg = hyp(inp.mx, inp.my);
    if (mg > 0.3) {
        // ilk dokunus yonu: oyuncu joystick yonune doner, top o yone acilir. Yumusak ilk dokunus (karar 18 Aralik): acilma mesafesi
        // joystick itisiyle orantili (0,6-1,2 m); o yonde 2,2 m icinde rakip varsa ya da top cizgiye 1 m'den yakin dusecekse top ayakta kalir
        const ux = inp.mx / mg, uy = inp.my / mg;
        p.hx = ux;
        p.hy = uy;
        const open = 0.6 + 0.6 * clamp((mg - 0.3) / 0.7, 0, 1);
        const ox = p.x + ux * open, oy = p.y + uy * open;
        const rivalNear = st.players.some((o) => o.side !== p.side && !o.off && hyp(o.x - ox, o.y - oy) < 2.2);
        const nearLine = ox < 1 || ox > L - 1 || oy < 1 || oy > W - 1;
        if (!rivalNear && !nearLine) {
            const b = st.ball;
            b.x = ox;
            b.y = oy;
            st.holdUntil = st.t;
        }
        else
            dbg('ilk_dokunus_ayakta');
    }
}
function corner(st, side, nearY) {
    const s = st.stats[side];
    s.corners++;
    st.events.push({ t: st.clock, type: 'corner', side });
    // topa yakin korner bayragi
    const [, yf] = toFrame(side, 0, nearY ?? (st.rng() < 0.5 ? 10 : 58));
    const flagY = yf < 34 ? 0.6 : 67.4;
    const [bx, by] = fromFrame(side, 104.4, flagY);
    st.owner = null;
    placeBall(st, bx, by);
    const att = liveTeam(st, side).filter((p) => p.pos !== 'GK');
    // kornerci: Oyun Kurucu, yoksa bayraga en yakin kanat/orta saha
    const pool = att.filter((p) => p.pos === 'W' || p.pos === 'CM' || p.pos === 'DM');
    const taker = (pool.find((p) => p.traits.includes('Oyun Kurucu')) ?? (pool.length ? pool : att).reduce((b, p) => (hyp(p.x - bx, p.y - by) < hyp(b.x - bx, b.y - by) ? p : b)));
    const dur = 3.5 + st.rng() * 1.0;
    st.pending = { kind: 'corner', side, at: st.t + dur, taker, spotX: 104.4, spotY: flagY };
    deadTime(st, dur, 'Korner');
}
function execCorner(st, pd) {
    execSetPieceCross(st, pd, P.cornerHeaderChance);
}
// korner ya da serbest vurus ortasi: ceza sahasina havadan top; kafa mucadelesi temasta cozulur (topa ilk yetisen)
function execSetPieceCross(st, pd, headerP) {
    const side = pd.side;
    const taker = pd.taker;
    const [bx, by] = fromFrame(side, pd.spotX, pd.spotY);
    taker.x = bx;
    taker.y = by;
    placeBall(st, bx, by);
    st.keyUntil = st.t + 2.5;
    // hedef: kafa vuracak en iyi oyuncunun bulundugu yere yakin; ceza sahasina giren oyuncu sayisi secenegi artirir
    let att = liveTeam(st, side).filter((p) => p.pos !== 'GK' && p !== taker && toFrame(side, p.x, p.y)[0] > 85);
    if (att.length === 0)
        att = liveTeam(st, side).filter((p) => p.pos !== 'GK' && p !== taker);
    if (att.length === 0)
        att = liveTeam(st, side);
    const header = att.reduce((b, p) => (aerial(p) > aerial(b) ? p : b), att[0]);
    const [hxf, hyf] = toFrame(side, header.x, header.y);
    const txf = clamp(hxf + 1 + (st.rng() - 0.5) * 3, 90, 103);
    const tyf = clamp(hyf + (st.rng() - 0.5) * 4, 24, 44);
    const [tx, ty] = fromFrame(side, txf, tyf);
    const dx = tx - bx, dy = ty - by, d = hyp(dx, dy) || 1;
    const [v, vz] = lobV(d, 0.62);
    // ic falso: kaleye dogru kivrilir
    const [, byf] = toFrame(side, bx, by);
    const inward = byf < 34 ? 1 : -1;
    const [ax, ay] = fromFrame(side, 0, 0), [ax2, ay2] = fromFrame(side, 0, 1);
    const ny = ay2 - ay, nx = ax2 - ax; // +y frame yonu (dunya)
    // falso isareti: hiz yonune dik ivme; dunya cercevesinde hedef sapma yonu (nx,ny)*inward ile ayni yone olmali
    const cross = (dx / d) * (ny * inward) - (dy / d) * (nx * inward);
    const sw = (1.6 + st.rng() * 1.0) * (cross > 0 ? 1 : -1);
    say(st, pd.kind === 'corner' ? 'cornerkick' : 'fk', side, taker);
    st.stats[side].passes++;
    st.owner = null;
    st.pending = null;
    st.restartKind = '';
    st.restartTaker = taker;
    st.takerKind = '';
    kickBall(st, taker, dx / d, dy / d, v, vz, sw, 'cross', { tx, ty, intended: header, noOff: true, sigma: kickSigma(taker, 'cross', v, 0) * (0.9 - 0.1 * headerP) });
}
function aerial(p) {
    return eg(p) * (p.traits.includes('Hava Hakimi') ? 1.15 : 1) * (p.traits.includes('Duvar') ? 1.06 : 1) * (p.pos === 'CB' || p.pos === 'ST' ? 1.05 : 1);
}
// ---------- Duran toplarda dizilme ----------
// duran topta kisa pas secenegi olacak oyuncu: ceza sahasina girmeyecek (havasi en zayif) en yakin saha oyuncusu
function shortOption(st, pd) {
    const A = pd.side;
    const [bx, by] = fromFrame(A, pd.spotX ?? 52.5, pd.spotY ?? 34);
    let best = null, bd = 1e9;
    for (const q of liveTeam(st, A)) {
        if (q === pd.taker || q.pos === 'GK' || q.pos === 'CB' || q.pos === 'ST')
            continue;
        const d = hyp(q.x - bx, q.y - by);
        if (d < bd) {
            bd = d;
            best = q;
        }
    }
    return best;
}
// Duran top beklerken her oyuncunun gidecegi yer (dunya koordinati) ve yurume hizi. null: normal sekil.
function setPieceTarget(st, p) {
    const pd = st.pending ?? st.spWait;
    const cel = st.celebrate;
    // aut kullanilana kadar rakipler ceza sahasinin disinda (Kural 16): bulundugu yerden ceza sahasi cizgisinin 1 m disina
    if (!pd && st.takerKind === 'goalkick' && st.restartTaker && st.owner === st.restartTaker && p.side !== st.restartTaker.side) {
        const A = st.restartTaker.side;
        const [pxf, pyf] = toFrame(A, p.x, p.y);
        if (pxf < 17.5 && Math.abs(pyf - 34) < 21.2) {
            const [x, y] = fromFrame(A, 17.8, pyf);
            return [x, y, 1.0];
        }
        const [x, y] = fromFrame(A, Math.max(pxf, 17.8), pyf); // disarida: yerinde bekler (iceri girmez)
        return [x, y, 0.3];
    }
    // santra vurulana kadar herkes yerinde: kendi yarisinda, orta yuvarlagin disinda (Kural 8)
    if (!pd && st.restartKind === 'kickoff' && st.restartTaker && st.owner === st.restartTaker && p !== st.restartTaker) {
        if (p.pos === 'GK') {
            const [x, y] = fromFrame(p.side, 4, 34);
            return [x, y, 0.4];
        }
        const [kx, ky] = kickoffSpot(p.ax * 0.92, p.ay);
        const [x, y] = fromFrame(p.side, kx, ky);
        return [x, y, 0.5];
    }
    if (cel && st.t < cel.until && p.side === cel.side && p.pos !== 'GK') {
        const sc = cel.scorer;
        const [sxf, syf] = toFrame(sc.side, sc.x, sc.y);
        if (p === sc) {
            const [fx, fy] = fromFrame(sc.side, 101, syf < 34 ? 4 : 64);
            return [fx, fy, 0.75];
        }
        const k = p.idx;
        const [fx, fy] = fromFrame(sc.side, sxf - 1.5 - (k % 3), syf + ((k % 5) - 2) * 1.1);
        return [fx, fy, 0.85];
    }
    if (!pd)
        return null;
    const A = pd.side;
    const atk = p.side === A;
    const byAerial = (side, excl) => liveTeam(st, side)
        .filter((q) => q.pos !== 'GK' && q !== excl)
        .sort((a, b) => aerial(b) - aerial(a));
    if (pd.kind === 'kickoff') {
        if (p.pos === 'GK') {
            const [x, y] = fromFrame(p.side, 4, 34);
            return [x, y, 0.35];
        }
        const team = liveTeam(st, p.side).filter((q) => q.pos !== 'GK');
        const taker = team.reduce((b, q) => (q.ax > b.ax ? q : b), team[0]);
        if (atk && p === taker) {
            const [x, y] = fromFrame(p.side, 51.8, 34.6);
            return [x, y, 0.4];
        }
        const [kx, ky] = kickoffSpot(p.ax * 0.92, p.ay);
        const [x, y] = fromFrame(p.side, kx, ky);
        return [x, y, 0.75];
    }
    if (pd.kind === 'corner') {
        if (atk) {
            if (p === pd.taker) {
                const [x, y] = fromFrame(A, pd.spotX, pd.spotY);
                return [x, y, 0.6];
            }
            if (p.pos === 'GK')
                return null;
            // kisa korner secenegi: ceza sahasina girmeyen en yakin oyuncu bayraga 7 m yaklasir
            const sh = shortOption(st, pd);
            if (sh === p) {
                const inw = pd.spotY < 34 ? 1 : -1;
                const [x, y] = fromFrame(A, 98, pd.spotY + inw * 5);
                return [x, y, 0.7];
            }
            // taktik: ceza sahasina giren oyuncu sayisi (3 / 5 / 7); kalanlar ikinci top ve kontra icin geride
            const order = byAerial(A, pd.taker);
            const i = order.indexOf(p);
            const nBox = P.spBoxN[st.teams[A].tactic.spBox ?? 1];
            const boxSpots = [[98, 30.5], [97.5, 38], [99.5, 34.5], [94, 41], [95, 27], [91, 34], [100, 41]];
            const outSpots = [[86, 24], [86, 44], [78, 34], [70, 22], [70, 46], [56, 34], [50, 20]];
            const [sx, sy] = i < nBox ? boxSpots[Math.min(i, boxSpots.length - 1)] : outSpots[Math.min(i - nBox, outSpots.length - 1)];
            const [x, y] = fromFrame(A, sx, sy);
            return [x, y, 0.45];
        }
        if (p.pos === 'GK') {
            const [x, y] = fromFrame(A, 104.3, 34);
            return [x, y, 0.45];
        }
        const order = byAerial(p.side);
        const i = order.indexOf(p);
        const spots = [[100, 30.5], [100, 38], [101.5, 34.5], [104, 30.8], [104, 37.2], [96, 34], [89, 25], [89, 43], [66, 34], [64, 20]];
        const [sx, sy] = spots[Math.min(i, spots.length - 1)];
        const [x, y] = fromFrame(A, sx, sy);
        return [x, y, 0.45];
    }
    if (pd.kind === 'penalty') {
        if (atk && p === pd.taker) {
            const [x, y] = fromFrame(A, 92.8, 34);
            return [x, y, 0.4];
        }
        if (!atk && p.pos === 'GK') {
            const [x, y] = fromFrame(A, 104.6, 34);
            return [x, y, 0.4];
        }
        if (atk && p.pos === 'GK')
            return null;
        const k = p.idx;
        const [x, y] = fromFrame(A, atk ? 83.2 : 84.2, 18 + ((k * 3 + (atk ? 0 : 1)) % 11) * 3.2); // ceza sahasi ve yayin disi (Kural 14)
        {
            const [pxf] = toFrame(A, p.x, p.y);
            return [x, y, pxf > 86 ? 0.9 : 0.45];
        } // icerideyse kosarak cikar
    }
    if (pd.kind === 'goalkick') {
        if (p.side === A && p.pos === 'GK') {
            const [x, y] = fromFrame(A, 6, 34);
            return [x, y, 0.45];
        }
        if (p.pos === 'GK') {
            const [x, y] = fromFrame(p.side, 6, 34);
            return [x, y, 0.4];
        }
        if (p.side === A) {
            // aut kullanan takim kendi yarisinda acilir
            const [x, y] = fromFrame(A, 14 + (p.ax - 22) * 0.75, 34 + (p.ay - 34) * 1.12);
            return [x, y, 0.45];
        }
        // rakip orta sahaya ve kendi pres hattina cekilir; ceza sahasindaysa hizla cikar (Kural 16)
        const [x, y] = fromFrame(p.side, 34 + (p.ax - 22) * 0.55, p.ay);
        const [axf, ayf] = toFrame(A, p.x, p.y);
        return [x, y, axf < 18 && Math.abs(ayf - 34) < 21.5 ? 0.9 : 0.45];
    }
    if (pd.kind === 'fkshot' || pd.kind === 'fk') {
        const spotX = pd.spotX, spotY = pd.spotY;
        const distG = hyp(105 - spotX, 34 - spotY);
        const crowd = (pd.kind === 'fk' && distG < 45) || pd.kind === 'fkshot'; // ceza sahasina atilacak ya da direkt sut: iki takim da ceza sahasina
        if (atk && p === pd.taker) {
            const [x, y] = fromFrame(A, spotX - 1.2, spotY - 0.6);
            return [x, y, 0.5];
        }
        if (atk) {
            // kisa pas secenegi: bir takim arkadasi topun 7 m geri-yanina gelir
            const sh = shortOption(st, pd);
            if (sh === p) {
                const inw = spotY < 34 ? 1 : -1;
                const [x, y] = fromFrame(A, clamp(spotX - 5, 2, 103), clamp(spotY + inw * 5, 1, 67));
                return [x, y, 0.7];
            }
            if (!crowd || p.pos === 'GK')
                return null;
            const order = byAerial(A, pd.taker);
            const i = order.indexOf(p);
            const nBox = P.spBoxN[st.teams[A].tactic.spBox ?? 1];
            const boxSpots = [[97, 31], [97, 37], [99, 34], [94, 40], [94, 28], [91, 34], [100, 40]];
            const outSpots = [[84, 24], [84, 44], [76, 34], [68, 22], [68, 46], [55, 34], [50, 20]];
            const [sx, sy] = i < nBox ? boxSpots[Math.min(i, boxSpots.length - 1)] : outSpots[Math.min(i - nBox, outSpots.length - 1)];
            const [x, y] = fromFrame(A, sx, sy);
            return [x, y, i < nBox ? 1.0 : 0.6];
        }
        if (p.pos === 'GK') {
            if (!crowd)
                return null;
            const [x, y] = fromFrame(A, 103.5, 34);
            return [x, y, 0.45];
        }
        // baraj: topa en yakin n savunmaci, kaleye dogru 9,15 m'de
        const nWall = pd.wall ?? 0;
        const [bx, by] = fromFrame(A, spotX, spotY);
        // baraj bir kez secilir (her adim yeniden secilirse oyuncular yer degistirip topun onunde doner)
        if (!pd.wallSet)
            pd.wallSet = liveTeam(st, p.side)
                .filter((q) => q.pos !== 'GK' && q.pos !== 'ST')
                .sort((a, b) => hyp(a.x - bx, a.y - by) - hyp(b.x - bx, b.y - by))
                .slice(0, nWall);
        const near = pd.wallSet.filter((q) => !q.off);
        const i = near.indexOf(p);
        if (i >= 0) {
            const vx = 105 - spotX;
            const vy = 34 - spotY;
            const len = Math.hypot(vx, vy) || 1;
            const wx = spotX + (vx / len) * 9.45 + (-vy / len) * (i - (nWall - 1) / 2) * 0.9;
            const wy = spotY + (vy / len) * 9.45 + (vx / len) * (i - (nWall - 1) / 2) * 0.9;
            const [x, y] = fromFrame(A, wx, wy);
            // baraja gec kalan (3 m'den uzak) kosar, yakinsa yavas yerlesir
            return [x, y, hyp(x - p.x, y - p.y) > 3 ? 0.85 : 0.5];
        }
        if (crowd) {
            // savunma: kalanlar ceza sahasinda markaj
            const order = byAerial(p.side).filter((q) => !near.includes(q));
            const j = order.indexOf(p);
            const spots = [[100, 30.5], [100, 37.5], [101.5, 34], [97, 29], [97, 39], [93, 34], [89, 25], [89, 43], [80, 34], [66, 34]];
            const [sx, sy] = spots[Math.min(Math.max(j, 0), spots.length - 1)];
            const [x, y] = fromFrame(A, sx, sy);
            return [x, y, 0.8];
        }
        return null;
    }
    if (pd.kind === 'throw') {
        const spotX = pd.spotX, spotY = pd.spotY;
        const deep = spotX > 78; // rakip kaleye yakin tac: bolgeye yigilma
        const inward = spotY < 34 ? 1 : -1;
        if (atk && p === pd.taker)
            return null;
        if (p.pos === 'GK')
            return null;
        const [bx, by] = fromFrame(A, spotX, spotY);
        if (atk) {
            const order = liveTeam(st, A).filter((q) => q.pos !== 'GK' && q !== pd.taker).sort((a, b) => hyp(a.x - bx, a.y - by) - hyp(b.x - bx, b.y - by));
            const i = order.indexOf(p);
            const n = deep ? 4 : 2;
            if (i < 0 || i >= n)
                return null;
            const spots = deep ? [[spotX + 6, spotY + inward * 5], [spotX - 5, spotY + inward * 6], [97, 31], [97, 37]] : [[spotX + 7, spotY + inward * 4], [spotX - 6, spotY + inward * 5]];
            const [x, y] = fromFrame(A, clamp(spots[i][0], 2, 103), clamp(spots[i][1], 1, 67));
            return [x, y, 0.5];
        }
        // savunma: en yakin n+1 oyuncu, atanlara 1,5 m kale tarafinda
        const order = liveTeam(st, p.side).filter((q) => q.pos !== 'GK').sort((a, b) => hyp(a.x - bx, a.y - by) - hyp(b.x - bx, b.y - by));
        const i = order.indexOf(p);
        const n = deep ? 5 : 3;
        if (i < 0 || i >= n)
            return null;
        const marks = deep ? [[spotX + 5, spotY + inward * 6], [spotX - 6, spotY + inward * 7], [96, 31], [96, 37], [spotX - 1, spotY + inward * 9.5]] : [[spotX + 6, spotY + inward * 5.5], [spotX - 7, spotY + inward * 6], [spotX - 1, spotY + inward * 9.5]];
        const [x, y] = fromFrame(A, clamp(marks[i][0], 2, 103), clamp(marks[i][1], 1, 67));
        return [x, y, 0.5];
    }
    return null;
}
function execPending(st, pd) {
    st.deadReason = '';
    if (pd.kind === 'kickoff') {
        st.celebrate = null;
        kickoff(st, pd.side);
        return;
    }
    // kullanici takiminin korner / serbest vurus / penaltisi: top topun basindakine verilir, kullanici oynar (sure dolarsa yapay zeka)
    if (st.control[pd.side] && !pd.aiTake && (pd.kind === 'corner' || pd.kind === 'fkshot' || pd.kind === 'penalty' || pd.kind === 'fk')) {
        giveSetPiece(st, pd);
        return;
    }
    aiSetPiece(st, pd);
}
// yapay zekanin duran topu (ve kullanicinin suresi dolunca)
function aiSetPiece(st, pd) {
    st.spWait = null;
    if (pd.kind === 'corner') {
        execCorner(st, pd);
        return;
    }
    // penalti ve direkt serbest vurus: vurustan once kisa bir nisan anı
    if ((pd.kind === 'penalty' || pd.kind === 'fkshot') && !pd.armed) {
        pd.armed = true;
        pd.at = st.t + 0.6;
        st.pending = pd;
        const [ax, ay] = pd.kind === 'penalty' ? fromFrame(pd.side, 94, 34) : fromFrame(pd.side, pd.spotX, pd.spotY);
        addFx(st, ax, ay, 'aim');
        return;
    }
    if (pd.kind === 'penalty') {
        const taker = pd.taker;
        const [x, y] = fromFrame(pd.side, 93.8, 34);
        taker.x = x;
        taker.y = y;
        const [bx, by] = fromFrame(pd.side, 94, 34);
        placeBall(st, bx, by);
        st.keyUntil = st.t + 2;
        // penalti: kose secimi ve kalecinin tahmini (yarisi dogru kose); hata payi kucuk
        const keeper = gk(st, pd.side === 0 ? 1 : 0);
        const cornerY = 34 + (st.rng() < 0.5 ? -1 : 1) * (2.6 + st.rng() * 0.5);
        const guessRight = st.rng() < 0.42;
        const guessY = guessRight ? cornerY : 68 - cornerY;
        const [, gy] = fromFrame(pd.side, 104.4, guessY);
        const pGoal = clamp(P.penaltyP * (keeper ? Math.exp(P.shotSlope * Math.log(eg(taker) / eg(keeper))) : 1), 0.4, 0.95);
        st.restartTaker = taker;
        st.takerKind = '';
        shootAt(st, taker, pGoal, { penalty: true, setPiece: true, aimY: cornerY, sigma: 0.035 });
        st.ball.pkY = keeperGuess(st, pd.side, gy);
        return;
    }
    if (pd.kind === 'goalkick') {
        const keeper = gk(st, pd.side);
        const [x, y] = fromFrame(pd.side, 6, 34);
        keeper.x = x;
        keeper.y = y;
        giveBall(st, keeper, 1.5);
        st.gkFeet = true; // aut: kaleci topu yerden vurur
        st.restartTaker = keeper;
        st.takerKind = 'goalkick';
        st.spWait = pd;
        return;
    }
    if (pd.kind === 'throw') {
        const taker = pd.taker;
        const [bx, by] = fromFrame(pd.side, pd.spotX, pd.spotY);
        taker.x = bx;
        taker.y = by;
        giveBall(st, taker, 0.6);
        st.restartTaker = taker;
        st.takerKind = 'throw';
        st.spWait = pd; // destek kosulari atisa kadar surer
        return;
    }
    if (pd.kind === 'fk') {
        const taker = pd.taker;
        const [bx, by] = fromFrame(pd.side, pd.spotX, pd.spotY);
        taker.x = bx;
        taker.y = by;
        placeBall(st, bx, by);
        const distG = hyp(105 - pd.spotX, 34 - pd.spotY);
        if (distG < 40) {
            // ceza sahasina ortala: kafa mucadelesi (korner gibi)
            execSetPieceCross(st, pd, P.fkCrossHeader);
            return;
        }
        giveBall(st, taker, 0.8);
        st.restartTaker = taker;
        st.takerKind = '';
        st.spWait = pd;
        return;
    }
    if (pd.kind === 'fkshot') {
        const taker = pd.taker;
        const [bx, by] = fromFrame(pd.side, pd.spotX, pd.spotY);
        taker.x = bx;
        taker.y = by;
        placeBall(st, bx, by);
        st.keyUntil = st.t + 2;
        say(st, 'fk', pd.side, taker);
        st.restartTaker = taker;
        st.takerKind = '';
        shootAt(st, taker, pd.xg ?? P.fkP, { freekick: true, setPiece: true });
    }
}
// kullanicinin duran topu: top kullanana verilir, dizilis vurusa kadar korunur
function giveSetPiece(st, pd) {
    const taker = pd.taker ?? liveTeam(st, pd.side).find((p) => p.pos !== 'GK');
    pd.taker = taker;
    let sx = pd.spotX, sy = pd.spotY;
    if (pd.kind === 'penalty') {
        sx = 94;
        sy = 34;
    }
    const [bx, by] = fromFrame(pd.side, sx, sy);
    // oyuncu topun arkasinda, kaleye bakar
    const [tx, ty] = fromFrame(pd.side, sx - 0.9, sy);
    taker.x = tx;
    taker.y = ty;
    const [gx, gy] = fromFrame(pd.side, 105, 34);
    const gd = hyp(gx - tx, gy - ty) || 1;
    taker.hx = (gx - tx) / gd;
    taker.hy = (gy - ty) / gd;
    placeBall(st, bx, by);
    giveBall(st, taker, 1.0);
    st.ball.x = bx;
    st.ball.y = by;
    st.restartTaker = taker;
    st.takerKind = pd.kind;
    st.spWait = pd;
    st.restartKind = pd.kind === 'corner' ? 'corner' : pd.kind;
    st.keyUntil = st.t + 2;
    dbg('kullanici_duran_top_' + pd.kind);
}
// penaltida kalecinin atlayacagi taraf: kaleci kullanici takimindaysa joystick (vurus aninda), degilse tahmin
function keeperGuess(st, shooterSide, aiGuessY) {
    const ctl = st.control[shooterSide === 0 ? 1 : 0];
    if (!ctl)
        return aiGuessY;
    const my = ctl.input.my, mx = ctl.input.mx;
    if (Math.hypot(mx, my) < 0.15)
        return aiGuessY; // secim yok: kaleci bot gibi tahmin eder (20 Aralik 2026; eskiden ortada kaliyordu)
    if (Math.abs(my) < 0.35 || Math.abs(my) < Math.abs(mx) * 0.5)
        return 34; // ortada kalir
    dbg('kullanici_kaleci_atladi');
    return 34 + Math.sign(my) * 3; // dunya y: joystick asagi = ekranda asagi
}
// ---------- Mudahale ve faul ----------
function tackle(st, d, c, behind = false) {
    const side = d.side;
    const oppT = st.teams[side];
    const [cxf] = toFrame(c.side, c.x, c.y);
    // faul ihtimali (Metrik sekmesi)
    const Pp = [0.8, 1.0, 1.3][oppT.tactic.press];
    const G = clamp((eg(c) - eg(d)) / eg(d), 0, 0.5);
    st.stats[side].duels++;
    const [cxfF, cyfF] = toFrame(c.side, c.x, c.y);
    const inBoxT = cxfF > 88.5 && Math.abs(cyfF - 34) < 20.16;
    const pFoul = P.foulBase * Pp * (1 + 0.6 * (1 - d.k / 100)) * (1 + G) * (d.yellow ? 0.6 : 1) * (inBoxT ? P.inBoxFoul : 1) * (behind ? P.behindFoul : 1);
    dbg('mudahale_deneme');
    if (st.rng() < pFoul) {
        foul(st, d, c, cxf);
        return;
    }
    const lead = hyp(st.ball.x - c.x, st.ball.y - c.y); // top ayaktan uzaktaysa (hizli surus / sprint) savunmaci avantajli
    if (st.rng() < (duelWin(eg(d) * (d.traits.includes('Duvar') ? 1.1 : 1), eg(c) * Math.sqrt(dribbleSkill(c))) + Math.max(0, lead - 1.1) * 0.25) * (d.yellow ? 0.95 : 1) * (behind ? P.behindWin : 1)) {
        dbg('kayip_mudahale');
        addFx(st, c.x, c.y, 'clean');
        say(st, 'tackle', d.side, d, c);
        const [zx] = toFrame(c.side, c.x, c.y);
        dbg(zx < 35 ? 'kayip_mud_kendi' : zx < 70 ? 'kayip_mud_orta' : 'kayip_mud_hucum');
        // mudahale topu her zaman temiz almaz: yarisinda top acilir (mudahale yonunde, sapmali) - sahipsiz top, cizgi yakininda tac
        if (st.rng() < P.tackleLoose) {
            const b = st.ball;
            let ux = c.x - d.x, uy = c.y - d.y;
            const un = hyp(ux, uy) || 1;
            ux /= un;
            uy /= un;
            // cizgi yakininda top disari dogru acilir (taca attirma); kendi kale cizgisi yakininda savunmacinin mudahalesi kornere
            let outK = 1;
            if (c.y < P.lineOutR && st.rng() < P.lineOutP) {
                ux = ux * 0.4;
                uy = -1;
                outK = 1.6;
            }
            else if (c.y > W - P.lineOutR && st.rng() < P.lineOutP) {
                ux = ux * 0.4;
                uy = 1;
                outK = 1.6;
            }
            {
                const [cxf] = toFrame(c.side, c.x, c.y);
                const [gx] = fromFrame(d.side, 0, 34);
                if (cxf > 100 && st.rng() < 0.6) {
                    ux = Math.sign(gx - c.x) || 1;
                    uy = (c.y < 34 ? -1 : 1) * 0.6;
                }
            }
            const nn = hyp(ux, uy) || 1;
            ux /= nn;
            uy /= nn;
            const ang = Math.atan2(uy, ux) + gauss(st.rng) * 0.5, sp = (3 + st.rng() * 4) * outK;
            st.owner = null;
            st.dribbling = false;
            b.vx = Math.cos(ang) * sp;
            b.vy = Math.sin(ang) * sp;
            b.vz = 0.3 + st.rng() * 0.8;
            b.sw = 0;
            b.dip = 0;
            b.kind = 'loose';
            b.kicker = d;
            b.kickT = st.t;
            b.touch = d;
            b.intended = null;
            b.shot = null;
            b.offside = null;
            b.noTouch = null;
            st.lastPossSide = d.side;
            st.stats[d.side].turnovers++;
            st.lastTurnoverT = st.t;
            dbg('mudahale_top_acildi');
        }
        else
            giveBall(st, d, 0.7);
    }
    else {
        // basarisiz mudahale: tasiyici bir adim kazanir
        addFx(st, c.x, c.y, 'clean');
        say(st, 'evade', c.side, c, d);
        st.holdUntil = st.t;
        dribbleMove(st, c, 1);
    }
}
function foul(st, d, c, cxf) {
    const ds = st.stats[d.side];
    ds.fouls++;
    addFx(st, c.x, c.y, 'foul');
    const fxe = st.fx[st.fx.length - 1];
    st.events.push({ t: st.clock, type: 'foul', side: d.side, player: d.num });
    // son adam: faul yapan ile kale arasinda baska savunmaci (kaleci haric) yoksa
    let between = 0;
    for (const o of st.players) {
        if (o.side !== d.side || o.off || o === d || o.pos === 'GK')
            continue;
        if (toFrame(c.side, o.x, o.y)[0] > cxf)
            between++;
    }
    const lastMan = cxf > 70 && between === 0;
    if (lastMan)
        dbg('son_adam');
    const pY = lastMan ? 0.5 : 0.09;
    const pR = lastMan ? 0.15 : 0.004;
    const r = st.rng();
    if (r < pR + pY)
        fxe.kind = 'card'; // kartlik sert mudahale
    if (r < pR)
        sendOff(st, d, 'red');
    else if (r < pR + pY) {
        d.yellow++;
        ds.yellows++;
        st.events.push({ t: st.clock, type: 'yellow', side: d.side, player: d.num });
        st.extra[st.half - 1] += 0.25;
        if (d.yellow >= 2)
            sendOff(st, d, 'red');
    }
    const [xf, yf] = toFrame(c.side, c.x, c.y);
    const inBox = xf > 88.5 && Math.abs(yf - 34) < 20.16;
    if (inBox) {
        st.events.push({ t: st.clock, type: 'penalty', side: c.side, player: c.num });
        dbg('penalti');
        const cands = liveTeam(st, c.side).filter((p) => p.pos !== 'GK');
        const taker = cands.reduce((b, p) => (p.traits.includes('Bitirici') && !b.traits.includes('Bitirici') ? p : eg(p) > eg(b) ? p : b), cands[0] ?? c);
        const [bx, by] = fromFrame(c.side, 94, 34);
        st.owner = null;
        placeBall(st, bx, by);
        const dur = 5 + st.rng() * 1;
        st.pending = { kind: 'penalty', side: c.side, at: st.t + dur, taker };
        deadTime(st, dur, 'Penaltı');
        return;
    }
    const dist = hyp(105 - xf, 34 - yf);
    // direkt serbest vurus: kaleye 17-30 m, aci uygunsa; gol olasiligi mesafe ve aciyla duser
    const angF = clamp(goalAngle(xf, yf) / 0.33, 0, 1.2); // 22 m merkez = 1
    if (dist > 17 && dist < 32 && angF > 0.4 && st.rng() < 0.5) {
        st.events.push({ t: st.clock, type: 'freekick', side: c.side, player: c.num });
        st.owner = null;
        placeBall(st, c.x, c.y);
        const dur = 6 + st.rng() * 1;
        // uzak frikigi Bitirici, yoksa en guclu hucum oyuncusu kullanir (duran top gorevlileri)
        const fkCands = liveTeam(st, c.side).filter((p) => p.pos !== 'GK');
        const fkTaker = fkCands.reduce((b, p) => (p.traits.includes('Bitirici') && !b.traits.includes('Bitirici') ? p : !p.traits.includes('Bitirici') && b.traits.includes('Bitirici') ? b : eg(p) > eg(b) ? p : b), fkCands[0] ?? c);
        st.pending = { kind: 'fkshot', side: c.side, at: st.t + dur, taker: fkTaker, spotX: xf, spotY: yf, xg: P.fkP * angF * clamp(1 - (dist - 22) / 16, 0.4, 1.3), wall: dist < 22 ? 5 : 4 };
        deadTime(st, dur, 'Serbest vuruş');
        return;
    }
    // dolayli serbest vurus: rakip yarisahada baraj kurulur; ceza sahasina yakinsa top ceza sahasina atilir
    const wall = dist > 45 ? 0 : dist > 30 ? 2 : dist > 24 ? 3 : 4;
    const dur = dist < 45 ? 6 + st.rng() * 1 : wall > 0 ? 3.5 + st.rng() * 1 : 2.5 + st.rng() * 1; // ceza sahasina atilacaksa oyuncular yerlesir
    st.owner = null;
    placeBall(st, c.x, c.y);
    st.pending = { kind: 'fk', side: c.side, at: st.t + dur, taker: c, spotX: xf, spotY: yf, wall };
    deadTime(st, dur, 'Serbest vuruş');
}
function sendOff(st, p, _k) {
    if (p.off)
        return;
    p.off = true;
    st.stats[p.side].reds++;
    st.events.push({ t: st.clock, type: 'red', side: p.side, player: p.num });
    st.extra[st.half - 1] += 0.25;
    // 10 kisi: guc x0.90, yorulma x1.15 (Metrik sekmesi)
    for (const q of st.players) {
        if (q.side === p.side && !q.off) {
            q.egBase *= 0.9;
            q.kDrop *= 1.15;
        }
    }
    p.x = -10;
    p.y = -10;
    if (st.owner === p)
        st.owner = null;
    // kaleci atildiysa: ilk olu topta yedek kaleci girer (autoSubs); o ana kadar bir saha oyuncusu eldivenleri giyer
    if (p.pos === 'GK') {
        const cands = liveTeam(st, p.side);
        if (cands.length) {
            const sub = cands.reduce((b, q) => (q.egBase < b.egBase ? q : b), cands[0]);
            sub.pos = 'GK';
            sub.emergencyGk = true;
            const [x, y] = fromFrame(sub.side, 4, 34);
            sub.x = x;
            sub.y = y;
        }
    }
}
// ---------- Tam mac ----------
export function simulate(a, b, seed, opts) {
    const st = createMatch(a, b, seed, opts);
    let guard = 0;
    while (!st.done && guard++ < 40000)
        step(st);
    return st;
}
// ---------- Ornek takim uretimi (test icin) ----------
const NAMES_A = ['Kaya', 'Demir', 'Aydın', 'Yıldız', 'Şahin', 'Çelik', 'Arslan', 'Doğan', 'Kurt', 'Öztürk', 'Koç', 'Polat', 'Erdem', 'Aksoy', 'Kılıç', 'Tekin', 'Uysal', 'Güneş'];
const NAMES_B = ['Silva', 'Costa', 'Moreau', 'Rossi', 'Novak', 'Berg', 'Duarte', 'Keller', 'Laurent', 'Ivanov', 'Rocha', 'Meyer', 'Bianchi', 'Lund', 'Varga', 'Petrov', 'Garcia', 'Nilsen'];
export function makeTeam(name, short, gg, opts = {}, names = NAMES_A, color = '#c8302c', color2 = '#ffffff') {
    const formation = (opts.formation ?? '4-3-3');
    const pos = FORM_POS[formation];
    const nums = FORM_NUM[formation];
    // prototip kadrosu: birkac ozellik, kadrolarda ayni sirayla (denge testleri simetrik kalir)
    const traitAt = { 2: ['Hava Hakimi'], 3: ['Duvar'], 6: ['Oyun Kurucu'], 8: ['Çalımcı'], 9: ['Bitirici'], 10: ['Hızlı'] };
    const players = pos.map((p, i) => ({ num: nums[i], name: names[i], pos: p, gg, fatigue: 20, traits: traitAt[i] }));
    const benchPos = ['GK', 'CB', 'FB', 'DM', 'CM', 'W', 'ST'];
    const bench = benchPos.map((p, i) => ({ num: 12 + i, name: names[11 + i] ?? `Yedek ${i + 1}`, pos: p, gg, fatigue: 20 }));
    return {
        name,
        short,
        color,
        color2,
        formation,
        players,
        bench,
        U: 60,
        T: 60,
        F: 60,
        M: 70,
        tactic: { press: 1, line: 1, style: 1, tempo: 1, width: 1 },
        ...opts,
    };
}
export { NAMES_A, NAMES_B, FORMATIONS, FORM_POS, FORM_NUM, fromFrame };
