// Motor degisince bot-bot maclarin ayni kaldigini gosterir: ayni tohumlarla 24 mac, sonuc satiri yazilir.
// Kullanim: node --experimental-strip-types tests/same.ts > yeni.txt ; eski motorla: git show HEAD:prototype/src/engine.ts > /tmp/eski.ts ;
//           node --experimental-strip-types tests/same.ts /tmp/eski.ts > eski.txt ; cmp eski.txt yeni.txt
const E = await import(process.argv[2] || '../src/engine.ts');
const { simulate, makeTeam, NAMES_B, P } = E;
P.clockRate = Number(process.env.CR || 9); P.dt = 0.1; // CR=6: 15 dakikalik olcek (sprint kaybinin olceklenmedigi referans)
const out: string[] = [];
for (let i = 0; i < 24; i++) { const st = simulate(makeTeam('A', 'AAA', 58 + (i % 5)), makeTeam('B', 'BBB', 60, {}, NAMES_B), 7000 + i * 13, { knockout: i % 6 === 0 }); out.push(`${st.stats[0].goals}-${st.stats[1].goals}/${st.stats[0].shots + st.stats[1].shots}/${st.stats[0].passes}/${st.stats[1].fouls}/${st.shootout ? st.shootout.join(':') : ''}/${st.stepN}`); }
console.log(out.join(' '));
