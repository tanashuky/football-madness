// Cizgi simgeler (24x24): antrenman turleri, tesis dugumleri, durum isaretleri. Renk yazinin rengidir (currentColor).
import { raw } from './html.js';
const I = {
    // antrenman
    cohesion: 'M5 12a3.6 3.6 0 1 0 7.2 0 3.6 3.6 0 1 0-7.2 0 M11.8 12a3.6 3.6 0 1 0 7.2 0 3.6 3.6 0 1 0-7.2 0',
    tactic: 'M5 4.5h14v10.5H5z M9 19.5l3-4.5 3 4.5 M8.5 8l2.5 2-2.5 2 M14 12h2',
    physical: 'M4 10v4 M7 7.5v9 M17 7.5v9 M20 10v4 M7 12h10',
    individual: 'M12 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z M5.5 19.5c.6-3.6 3.2-5.5 6.5-5.5s5.900 1.900 6.5 5.5',
    rest: 'M19 14.3A7.6 7.6 0 0 1 9.7 5a7.6 7.6 0 1 0 9.3 9.3z',
    plus: 'M12 7v10 M7 12h10',
    match: 'M3.5 6h17v12h-17z M12 6v12 M9.4 12a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    lock: 'M7 11V8.5a5 5 0 0 1 10 0V11 M6 11h12v8.5H6z',
    build: 'M4 19.5h16 M6.5 19.5V9l5.5-4 5.5 4v10.5 M10 19.5v-5h4v5',
    pay: 'M4 7h16v10H4z M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M7 9.5v5 M17 9.5v5',
    back: 'M14.5 6.5L9 12l5.5 5.5',
    // stadyum · ticari
    bufe: 'M6 8h10v5a5 5 0 0 1-10 0z M16 9.5h2a2 2 0 0 1 0 4h-2 M9 4v1.8 M13 4v1.8',
    otopark: 'M5.5 4h13v16h-13z M10 16.5V8h3.2a2.6 2.6 0 0 1 0 5.2H10',
    magaza: 'M6 8.5h12l-1 11.5H7z M9 8.5V7a3 3 0 0 1 6 0v1.5',
    loca: 'M12 4.2l2.3 4.7 5.2.8-3.8 3.7.9 5.2L12 16.1l-4.6 2.5.9-5.2-3.8-3.7 5.2-.8z',
    muze: 'M4 9.5l8-5 8 5 M6.5 10v7 M10.2 10v7 M13.8 10v7 M17.5 10v7 M4 19.5h16',
    // stadyum · tribun
    kalearkasi: 'M6.5 20V4.5 M6.5 5h10.5l-2.2 3.5 2.2 3.5H6.5',
    ses: 'M4.5 10v4h3l4.5 3.5V6.5L7.5 10z M15.5 9.5a3.5 3.5 0 0 1 0 5 M18 7a7 7 0 0 1 0 10',
    koreo: 'M4 8.5l4-3 4 3 4-3 4 3v9l-4-3-4 3-4-3-4 3z',
    kapali: 'M3 11l9-6 9 6 M5.5 11v8.5 M18.5 11v8.5 M5.5 15.5h13',
    ekran: 'M4 5.5h16v10.5H4z M9 20h6 M12 16v4',
    // stadyum · zemin
    drenaj: 'M12 4c3 4 5.2 6.5 5.2 9.2a5.2 5.2 0 0 1-10.4 0C6.8 10.5 9 8 12 4z',
    hibrit: 'M5.5 19c0-5 1-8 2-10 0 4 1 6 2 10 M10.5 19c0-6 .8-10 1.8-13 1 3 1.8 7 1.8 13 M15.5 19c.8-4 1.6-6 2-9.5.8 2 1.2 5 1.2 9.5 M4 19.5h16',
    isitma: 'M7.5 19c-2-3 2-4 0-7s2-4 0-6.5 M12 19c-2-3 2-4 0-7s2-4 0-6.5 M16.5 19c-2-3 2-4 0-7s2-4 0-6.5',
    // antrenman tesisi
    saha2: 'M4 6h16v12H4z M12 6v12 M9.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    ik: 'M9 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M5 20c0-4 3-6 7-6s7 2 7 6', hukuk: 'M12 4v16 M7 20h10 M5 8h14 M5 8l-2 6h4z M19 8l-2 6h4z', finans: 'M4 20V9l8-5 8 5v11 M9 20v-6h6v6 M4 20h16',
    sponsor: 'M4 12l5 5 4-4 3 3 4-4 M8 8l3-3 3 3 3-3', medya: 'M4 6h16v10H4z M9 20h6 M12 16v4 M10 9l4 2-4 2z', uluslar: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18',
    karsilama: 'M5 20V5h9v15 M14 8h5v12 M3 20h18 M10 12h1', sosyal: 'M8 9a2.5 2.5 0 1 0 0.01 0 M16 9a2.5 2.5 0 1 0 0.01 0 M3 19c0-3 2-5 5-5s5 2 5 5 M13 19c0-3 1-5 3-5s5 2 5 5', kamp: 'M3 19l9-14 9 14z M12 19v-5 M9 19l3-5 3 5',
    taktikoda: 'M5 4.5h14v10.5H5z M9 19.5l3-4.5 3 4.5 M8.5 8l2.5 2-2.5 2 M14 12h2',
    veri: 'M5 19.5V4.5 M5 19.5h14.5 M9 15.5v-4 M13 15.5V8 M17 15.5v-6',
    kondisyon: 'M4 10v4 M7 7.5v9 M17 7.5v9 M20 10v4 M7 12h10',
    rejen: 'M4 14.5c2-2 4-2 6 0s4 2 6 0 3-1.5 4-.8 M4 18.5c2-2 4-2 6 0s4 2 6 0 3-1.5 4-.8 M12 10a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4',
    lab: 'M10 4h4 M11 4v5l-5 8.8a1.5 1.5 0 0 0 1.3 2.2h9.4a1.5 1.5 0 0 0 1.3-2.2L13 9V4 M8.3 15.5h7.4',
    klinik: 'M10 4.5h4v5.5h5.5v4H14v5.5h-4V14H4.5v-4H10z',
    hekim: 'M12 19s-7-4.3-7-9.3A4 4 0 0 1 12 7.2a4 4 0 0 1 7 2.5c0 5-7 9.300-7 9.300z',
    havuz: 'M4 17c2-1.8 4-1.8 6 0s4 1.8 6 0 3-1.3 4-.6 M8 13V6.5a2 2 0 0 1 4 0 M14 13V6.5a2 2 0 0 1 4 0 M8 10h6',
    // altyapi · tarama agi
    bolge: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.5 15.5L20 20',
    ulke: 'M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2z M9 4.5v13 M15 6.5v13',
    yurtdisi: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M4 12h16 M12 4c2.5 2.5 2.5 13.5 0 16 M12 4c-2.5 2.5-2.5 13.5 0 16',
};
export const ic = (k, s = 18) => raw(`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[k] || I.plus}"/></svg>`);
