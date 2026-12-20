// Öneri hesabının denemesi (20 Aralık 2026, onay bekliyor; oyun kodu değil): kadro uyumunun kadro değişimine tepkisi ve örnek kulüplerin takım çarpanı.
// alışma = 40 + 12 (1 - e^(-hafta/4)) + 23 (1 - e^(-sezon/2)); kadro uyumu = ilk 11'in ortalaması.
// Kullanım: node --experimental-strip-types tests/alisma.ts
const SW = 16; // sezon haftası (6 takımlı lig)
const k = (w: number) => 40 + 12 * (1 - Math.exp(-w / 4)) + 23 * (1 - Math.exp(-(w / SW) / 2));
console.log('tek futbolcu, hafta: alışma ->', [0, 2, 4, 8, 16, 32, 48, 64, 80, 128].map((w) => `${w}: ${k(w).toFixed(1)}`).join(', '));
function run(label: string, change: (s: number) => number, seasons = 6) {
  const xi = Array.from({ length: 11 }, (_, i) => (i * 2 * SW) / 10); const out: string[] = []; let next = 0; // başlangıç: 0-2 sezon arasına eşit yayılmış karışık kadro
  for (let s = 0; s < seasons; s++) {
    const n = change(s); for (let j = 0; j < n; j++) { xi[next % 11] = 0; next += 4; } // sezon başında n yeni futbolcu; sırayla değişir (her futbolcu 11 / n sezon kalır), zar yok
    const at = (w: number) => (xi.reduce((a, x) => a + k(x + w), 0) / 11).toFixed(1);
    out.push(`S${s + 1}: ${at(0)} ${at(4)} ${at(8)} ${at(SW)}`); for (let i = 0; i < 11; i++) xi[i] += SW;
  }
  console.log(label.padEnd(36), out.join(' | '));
}
console.log('\nkadro uyumu · her sezon: sezon başı, 4. hafta, 8. hafta, sezon sonu');
run('iskelet korunur', () => 0); run('her sezon 1 yeni', (s) => (s > 0 ? 1 : 0)); run('her sezon 3 yeni', (s) => (s > 0 ? 3 : 0)); run('her sezon 6 yeni', (s) => (s > 0 ? 6 : 0)); run('3. sezonda baştan kurma (11 yeni)', (s) => (s === 2 ? 11 : 0));
const tf = (U: number, T: number, F: number) => 0.7 + (0.3 * (0.45 * U + 0.3 * T + 0.25 * F)) / 100; const base = tf(59, 55, 55);
console.log('\nörnek kulüpler (uyum / taktik / fizik -> takım çarpanı, yatırımsız yeni kadroya göre fark)');
for (const [n, U, T, F] of [['programa dokunmayan, ekipsiz, yeni kadro', 59, 55, 55], ['aynı kulüp, 4 sezonluk iskelet', 72, 55, 55], ['ekipsiz, üç alanı da ihmal eden', 49, 45, 45], ['ekipsiz, üç alana da yüklenen', 69, 65, 65],
  ['ekipler 3, birer bina, varsayılan program, 2 sezonluk kadro', 72, 75, 75], ['ekipler 5, binalar tam, varsayılan program, 4 sezonluk iskelet', 87, 90, 90], ['aynı kulüp, kadrosu baştan kurulmuş', 55, 90, 90], ['tam yatırım, yüklenen program, 5 sezonluk iskelet', 98, 100, 100]] as [string, number, number, number][])
  console.log(`  ${n.padEnd(64)} ${U} / ${T} / ${F} -> ${tf(U, T, F).toFixed(3)} (${((tf(U, T, F) / base - 1) * 100 >= 0 ? '+' : '') + ((tf(U, T, F) / base - 1) * 100).toFixed(1)}%)`);
for (const r of [0.15]) { let a = 0; const xs: number[] = []; for (let w = 1; w <= 16; w++) { a += r * (10 - a); xs.push(a); } console.log(`\nantrenman payı, hedef +10, haftada farkın %${r * 100}'i: 1. hafta ${xs[0].toFixed(1)} · 4. ${xs[3].toFixed(1)} · 8. ${xs[7].toFixed(1)} · 16. ${xs[15].toFixed(1)}`); }
