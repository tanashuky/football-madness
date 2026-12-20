// Tesis agaclari (karar 19-20 Aralik 2026): uc ana tesis (govde = seviye) ve dallarindaki dugumler. Dugum bir kez yapilir; daldaki onceki
// dugum ve govdenin yeterli seviyesi gerekir. Stadyumda dallarin hepsi yapilabilir (doktrin yok); altyapida dort ekolden yalniz biri secilir.
// Fiyatlar Kariyer tutaridir (FM = bin euro), sureler takvim haftasidir. Etkiler manage.ts'de okunur; burada yalniz tablo vardir.
export type Tree = 'stadium' | 'academy' | 'training' | 'club';
export interface NodeDef { id: string; tree: Tree; branch: string; need: number; prev?: string; cost: number; weeks: number }
const N = (id: string, tree: Tree, branch: string, need: number, cost: number, weeks: number, prev?: string): NodeDef => ({ id, tree, branch, need, cost, weeks, prev });
export const NODES: NodeDef[] = [
  // Stadyum · Ticari (gelir): bufeler seyirci basina 10 euro, otopark talep +%8, magaza aylik taraftar morali x 6.000 euro, localar bilet +%10, muze aylik 400.000 + kupa basina 100.000 euro
  N('bufe', 'stadium', 'com', 2, 800, 1), N('otopark', 'stadium', 'com', 3, 1200, 2, 'bufe'), N('magaza', 'stadium', 'com', 4, 2000, 2, 'otopark'), N('loca', 'stadium', 'com', 6, 6000, 3, 'magaza'), N('muze', 'stadium', 'com', 8, 6000, 4, 'loca'),
  // Stadyum · Tribun (ic saha etkisi): her dugum etkiyi buyutur; kale arkasi ve dev ekran notr taraftar moraline +3, koreografi ic saha galibiyetine +1, kapali tribun ic saha maglubiyetinde 1 az kayip
  N('kalearkasi', 'stadium', 'trib', 2, 800, 1), N('ses', 'stadium', 'trib', 3, 1200, 2, 'kalearkasi'), N('koreo', 'stadium', 'trib', 5, 3000, 2, 'ses'), N('kapali', 'stadium', 'trib', 6, 6000, 3, 'koreo'), N('ekran', 'stadium', 'trib', 8, 6000, 4, 'kapali'),
  // Stadyum · Zemin: drenaj yagmurun, zemin isitma karin zemin etkisini ic sahada yariya indirir; hibrit cim ic sahada sakatlik riskini %15 dusurur
  N('drenaj', 'stadium', 'pitch', 2, 600, 1), N('hibrit', 'stadium', 'pitch', 4, 2500, 2, 'drenaj'), N('isitma', 'stadium', 'pitch', 5, 3500, 2, 'hibrit'),
  // Altyapi · Tarama agi: bolge alt GG sinirini 2 yukseltir, ulke %25 ihtimalle bir genc fazla, yurt disi %15 ihtimalle yildiz aday (GG +6, bir ozellik)
  N('bolge', 'academy', 'scout', 1, 1000, 1), N('ulke', 'academy', 'scout', 3, 3000, 2, 'bolge'), N('yurtdisi', 'academy', 'scout', 5, 7000, 4, 'ulke'),
  // Antrenman tesisi · Saha: ikinci saha gunde 3 dilim, taktik odasi taktik ve uyum kazanci +%10, veri merkezi mac ici uyum suresi 5 dk yerine 3 dk
  N('saha2', 'training', 'field', 1, 1500, 1), N('taktikoda', 'training', 'field', 2, 3000, 2, 'saha2'), N('veri', 'training', 'field', 3, 6000, 3, 'taktikoda'),
  // Antrenman tesisi · Performans: kondisyon salonu fiziksel kazanc +%10, rejenerasyon dinlenme 20 yerine 30 siler, laboratuvar mac yorgunlugu -%10
  N('kondisyon', 'training', 'perf', 1, 1500, 1), N('rejen', 'training', 'perf', 2, 3000, 2, 'kondisyon'), N('lab', 'training', 'perf', 3, 6000, 3, 'rejen'),
  // Antrenman tesisi · Saglik: klinik sakatlik suresi -%15, hekimlik -%30 ve agir antrenman riski %5 yerine %3, havuz sakatliktan donenin yorgunlugunu sifirlar
  N('klinik', 'training', 'health', 1, 1500, 1), N('hekim', 'training', 'health', 2, 3000, 2, 'klinik'), N('havuz', 'training', 'health', 3, 6000, 3, 'hekim'),
  // Kulup binasi (20 Aralik 2026, dorduncu ana tesis) · Yonetim: insan kaynaklari ekiplerin aylik maliyeti -%10, hukuk birimi imza parasi ve sozlesme yenileme -%10, finans ofisi odenmeyen ayda cezasiz sure 2 hafta
  N('ik', 'club', 'admin', 1, 1500, 1), N('hukuk', 'club', 'admin', 3, 3000, 2, 'ik'), N('finans', 'club', 'admin', 5, 6000, 3, 'hukuk'),
  // Kulup binasi · Sponsorluk: sponsor geliri +%10 / +%10 (ve taraftar moralinin notr degeri +2) / +%15
  N('sponsor', 'club', 'spons', 1, 1500, 1), N('medya', 'club', 'spons', 3, 3000, 2, 'sponsor'), N('uluslar', 'club', 'spons', 5, 6000, 3, 'medya'),
  // Kulup binasi · Kadro: karsilama ofisi yeni futbolcu iki kat hizli alisir, sosyal tesis uyum +5, kamp merkezi macsiz haftalarda antrenman payi iki kat hizli
  N('karsilama', 'club', 'squad', 1, 1500, 1), N('sosyal', 'club', 'squad', 3, 3000, 2, 'karsilama'), N('kamp', 'club', 'squad', 5, 6000, 3, 'sosyal'),
];
export const NODE: Record<string, NodeDef> = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const BRANCHES: Record<Tree, string[]> = { stadium: ['com', 'trib', 'pitch'], academy: ['scout'], training: ['field', 'perf', 'health'], club: ['admin', 'spons', 'squad'] };
export const branchNodes = (tree: Tree, branch: string) => NODES.filter((n) => n.tree === tree && n.branch === branch);
export const TREE_NODES: Record<Tree, string[]> = { stadium: NODES.filter((n) => n.tree === 'stadium').map((n) => n.id), academy: NODES.filter((n) => n.tree === 'academy').map((n) => n.id), training: NODES.filter((n) => n.tree === 'training').map((n) => n.id), club: NODES.filter((n) => n.tree === 'club').map((n) => n.id) };
export const TRIBUNE = ['kalearkasi', 'ses', 'koreo', 'kapali', 'ekran'];
// altyapi ekolleri: uc kademe (Altyapi 1 / 3 / 5). Baska ekole gecilirse 1. kademeden baslanir, odenen geri gelmez.
//  cat (Katalan): GG +2/+3/+4, ozellik sansi %40/50/60, bir genc az; Oyun Kurucu ve Calimci; orta saha ve kanat
//  ger (Alman): bir genc fazla, GG +0/+1/+2, ozellik sansi %30; Dayanikli ve Hava Hakimi
//  ned (Hollanda): gencler 21 yasina kadar her sezon +0,4/+0,7/+1,0 GG fazla gelisir; Hizli ve Bitirici; kanat ve forvet
//  ita (Italyan): genclerin %70'i savunmaci; onlarda GG +2/+3/+4 ve ozellik sansi %40/50/60; Duvar (kalecide Refleks)
export type SchoolId = 'cat' | 'ger' | 'ned' | 'ita';
export const SCHOOLS: SchoolId[] = ['cat', 'ger', 'ned', 'ita'];
export const SCHOOL_TIER = [null, { need: 1, cost: 1500, weeks: 1 }, { need: 3, cost: 4000, weeks: 2 }, { need: 5, cost: 9000, weeks: 4 }] as const;
// ekiplerin 3., 4. ve 5. seviyesi ilgili dalin 1., 2. ve 3. binasini ister (20 Aralik): taktik -> Saha, fiziksel -> Performans,
// fizyoterapist ve psikolojik destek -> Saglik, menajer -> altyapinin tarama agi
export const STAFF_NODES: Record<string, string[]> = { tactic: ['saha2', 'taktikoda', 'veri'], physical: ['kondisyon', 'rejen', 'lab'], physio: ['klinik', 'hekim', 'havuz'], psych: ['klinik', 'hekim', 'havuz'], manager: ['bolge', 'ulke', 'yurtdisi'] };
// govde yapim suresi (takvim haftasi), hedef seviyeye gore: Online tablosunun 0,6 kati, haftaya yuvarlanir
export const TRUNK_WEEKS: Record<Tree, number[]> = { stadium: [0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 5], academy: [0, 1, 2, 4, 5, 7], training: [0, 1, 2, 4, 5, 7], club: [0, 1, 2, 3, 4, 5] };
// ekip-tesis sartlari (karar 20 Aralik 2026): ekibin n. seviyesi kendi tesisinin n., yan tesisinin n - 1. seviyesini ister; 4. seviye Stadyum 3, 5. seviye Stadyum 5.
// (Onceki kural - 3., 4. ve 5. seviye dalin binasini ister - kalkti; STAFF_NODES yalniz eski kayit ve testler icin duruyor.)
export const STAFF_FAC: Record<string, { home: Tree; side: Tree }> = { tactic: { home: 'training', side: 'club' }, physical: { home: 'training', side: 'club' }, physio: { home: 'training', side: 'club' }, psych: { home: 'club', side: 'training' }, manager: { home: 'club', side: 'academy' } };
export const STAFF_STADIUM = [0, 0, 0, 0, 3, 5];
