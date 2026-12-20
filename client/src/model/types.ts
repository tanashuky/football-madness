// Kayit semasi (v1). Iki oyun tek pakette: Kariyer (cihazda, aninda) ve Online (sunucuda, dogrulanmis) ayri kayitlardir;
// odul defteri ortaktir. Online bolumu Surum 2'de dolar; burada yalnizca yer tutucu.
import type { Doctrine, Duty, Formation, Pos, Shape, TacticIn } from '../engine.js';

export interface Club {
  name: string; short: string; city: string; stadium: string; color: string; color2: string;
  gg: number; // kadro tabani (kadro uretiminde)
  createdAt: number;
  crest?: { shape: number; pat: number }; // arma bicimi ve deseni (yoksa addan turetilir)
  kit?: { pat: number }; // forma deseni
}
export interface RosterPlayer {
  id: string; num: number; name: string; natPos: Pos; gg: number; age: number; traits: string[]; fatigue: number;
  nfs?: boolean; // satilik degil: bu oyuncuya gelen teklifler otomatik reddedilir
  end?: number; // sozlesme: bu sezonun sonunda biter
  clause?: number; // serbest kalma maddesi: bu tutari odeyen kulup futbolcuyu alir
  loan?: Loan; // kiralik olarak bu kadroda
  inj?: number; // sakatlik: kac hafta oynayamaz (tek takvim, 20 Aralik 2026; onceki kayitlarda mac sayisiydi)
  reg?: boolean; // false: kupa kadrosuna yazilmadi (donem disinda altyapidan alindi)
  wage?: number; // maas birimi (FM): aylik maas = bu deger x 2,5 (WAGE_MONTH); sezon sonunda GG'ye gore artar, asla dusmez
  coach?: number; // kisisel antrenor: 0 yok, 1 bronz, 2 gumus, 3 altin
  tg?: number; // bu sezon bireysel antrenmandan kazanilan GG (tavan icin)
  grow?: number; // altyapi ekolunden gelen gelisim: 21 yasina kadar her sezon sonunda eklenen GG (Hollanda ekolu)
  susp?: number; suspCup?: number; yel?: number; yelCup?: number; // ceza (mac) ve biriken sarilar, lig ve kupa ayri
  ten?: number; // kulupte gecen takvim haftasi (alisma; yoksa 1 sezon sayilir). Kulup degistirince 0, altyapidan cikan 5
}
// Takimin taktik kurulumu (kadro ekrani + taktik tahtasi): kimlikler futbolcu id'sidir, motor numarayla calisir (userTeamIn cevirir)
export interface TeamSetup {
  formation: Formation; formationAtt?: Formation; doctrine: Doctrine; tactic: TacticIn;
  lineup?: string[]; // 11 futbolcu id'si, slot sirasinda
  duties: Record<string, Duty>; rules: string[]; shapeDef?: Shape; shapeAtt?: Shape; rotations?: string[][];
}
export interface LeagueTeam { name: string; short: string; color: string; color2: string; crest?: { shape: number; pat: number }; kit?: { pat: number }; formation: Formation; doctrine: Doctrine; gg: number; me?: boolean; roster?: RosterPlayer[]; fm?: number; style?: 'seller' | 'balanced' | 'ambitious';
  goal?: 'title' | 'top' | 'mid' | 'stay'; stad?: number; acad?: number; staffLv?: number; trn?: number; park?: number; cafe?: number; shop?: number; ticket?: number; tm?: number; tb?: number; lastAtt?: number; bidW?: string }
export interface TableRow { p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number }
export interface LeagueResult { week: number; a: number; b: number; ga_: number; gb_: number }
export interface League {
  size: number; teams: LeagueTeam[]; fixtures: [number, number][][]; week: number; season: number; results: LeagueResult[]; table: TableRow[];
}
export interface Facility { level: number; busyUntil?: number } // busyUntil: yalniz eski kayitlarda (gercek zamanli insaat); yeni duzende Career.build
// ---- tek takvim (20 Aralik 2026): gun, hafta, 4 haftalik ay, sezon. Kariyerde takvimi kullanici ilerletir ("Maca git" = 1 hafta) ----
export type SlotKind = 'cohesion' | 'tactic' | 'physical' | 'individual' | 'rest';
export interface Slot { k: SlotKind; lv: number } // lv: 0 hafif, 1 orta, 2 agir (dinlenmede 0)
export interface WeekRow { d: number; k: SlotKind; lv: number; text: string; who?: string; g?: number } // d: 0 = pazartesi; g: kazanc (dinlenmede silinen yorgunluk)
export interface WeekReport { season: number; w: number; rows: WeekRow[]; before: { U: number; T: number; F: number; M: number; fat: number }; after: { U: number; T: number; F: number; M: number; fat: number }; inj: string[]; done: string[]; paid?: number }
export interface Build { kind: 'fac' | 'node' | 'school'; id: string; to: number; left: number; total: number } // left / total: takvim gunu
export interface Career {
  startedAt: number; diff: number; minutes: number;
  roster: RosterPlayer[]; team: TeamSetup; league: League;
  fm: number; // Kariyer cuzdani (FM, tasinmaz)
  ledger: { t: number; text: string; fm: number }[]; // son hareketler (en cok 40)
  facilities: { stadium: Facility; academy: Facility; training: Facility; club: Facility; parking?: Facility; cafe?: Facility; shop?: Facility }; // govde seviyeleri; parking/cafe/shop yalniz eski kayitlarda (dugume tasinir)
  tm: number; // taraftar morali (doluluk)
  stats: { played: number; won: number; drawn: number; lost: number; seasons: number };
  trophies: { season: number; kind: 'league' | 'cup'; name: string }[];
  history: { season: number; rank: number; w: number; d: number; l: number }[];
  metrics: { U: number; T: number; F: number; M: number }; // takim uyumu, taktik ve fiziksel kapasite (kural surumu 3: parcalardan hesaplanir, syncMetrics yazar), moral
  shares: { U: number; T: number; F: number }; // antrenman payi (-10 .. +10): varsayilan programda 0'a, yuklenince +10'a, ihmalde -10'a yaklasir
  grace?: number; // kasa ekside gecen cezasiz hafta sayaci (Finans ofisi: 2 hafta)
  train?: { day: string; count: number; job: null | { kind: string; level: number; players: string[]; until: number }; last: null | { kind: string; text: string; t: number } }; // yalniz eski kayitlarda (gercek zamanli seans)
  scout: { job: null | { tier: number; pos: string; until?: number; left?: number }; found: RosterPlayer | null }; // left: kalan takvim gunu
  pool: PoolItem[]; // transfer havuzu (dinamik: donem icinde her hafta degisir)
  tw: TransferWindow; youth: RosterPlayer[]; // altyapida bekleyen gencler
  ticket: number; gates: Gate[]; // bilet fiyati carpani (0,5-2) ve son ic saha maclari
  nextId: number; lastTick: number;
  noBids?: boolean; // tum transfer tekliflerini otomatik reddet (listeye koyduklarim haric)
  staff: Record<StaffKey, number>; // ekip seviyeleri 0-5
  scoutFree: number; // ucretsiz standart scout hakki (sezon sonu odulu)
  news: string[]; // transfer haberleri (son 6)
  cup: CupState | null;
  // ---- tek takvim, haftalik program, aylik odeme, ekip akisi, tesis agaclari (kural surumu 2) ----
  v?: number; // 2 = tek takvim (tick() eski kaydi bir kez tasir)
  cal: { w: number; abs: number }; // sezon icinde gecen hafta (hazirlik ve devre arasi dahil) ve kariyer boyunca gecen hafta
  weekDone?: boolean; // bu haftanin antrenman gunleri islendi, mac bekleniyor
  plan: (Slot | null)[][]; // haftalik program: 6 gun (pazartesi-cumartesi) x 3 dilim (ucuncu dilim "Ikinci antrenman sahasi" ile acilir)
  planInd: string[]; planKeep: boolean; // bireysel antrenmana giren futbolcular (en cok 3); program her hafta tekrarlanir mi
  report: WeekReport | null; // son islenen haftanin raporu
  build: Build | null; // tek insaat sirasi (govde, dugum ya da ekol)
  nodes: Record<string, number>; // yapilmis dugumler
  school: { id: string; tier: number } | null; // altyapi ekolu ve kademesi (1-3)
  staffAt: Record<string, number>; // ekibin son kuruldugu / yukseltildigi ay (cal.abs / 4): ayda bir seviye
  acc: { pw: number; st: number; co: number; ua: number; ut: number; uc?: number }; // bu ay biriken gider: futbolcu, ekip, antrenor, altyapi ve antrenman tesisi bakimi
  debt: number; owed?: boolean; // borclu gecen hafta sayisi (ekiplerin etkin seviyesini dusurur); owed: kasa odeme gununden beri ekside
  notes?: string[]; // ekranda bir kez gosterilecek bildirimler (ay sonu odemesi, borc, biten insaat): tick() verir ve siler
}
export interface PoolItem { p: RosterPlayer; price: number; left: number; fresh: boolean; club: string; mine?: boolean }
export interface Offer { id: string; name: string; amount: number; state: 'pending' | 'accepted' | 'rejected' | 'counter' | 'failed' | 'gone'; counter?: number; week: number; why?: string; loan?: LoanTerms; years?: number; clauseK?: number }
export interface Listing { id: string; ask: number; loan?: LoanTerms; offer: { club: string; amount: number; name: string; gg: number; ti?: number } | null }
export interface TransferWindow { open: boolean; kind: 'pre' | 'mid'; week: number; weeks: number; closing: boolean; offers: Offer[]; listings: Listing[]; midDone: boolean }
export interface Gate { season: number; week: number; opp: string; price: number; att: number; cap: number; fm: number }
export type StaffKey = 'tactic' | 'physical' | 'psych' | 'physio' | 'fans' | 'manager';
// kiralama: from = sahibi kulubun lig sirasi (0 = kullanici), until = bu sezonun sonunda doner, share = maasin kiralayanca odenen yuzdesi, opt = satin alma opsiyonu
export interface Loan { from: number; until: number; share: number; opt?: number }
export interface LoanTerms { years: number; share: number; opt?: number }
export interface CupState { kind: 'star' | 'cont'; season: number; round: number; alive: boolean; done: boolean; opps: LeagueTeam[]; home: boolean[]; log: { round: number; opp: string; gf: number; ga: number; pens: [number, number] | null; win: boolean }[] }
export interface MatchModeState { elo: number; played: number; last: string | null; setup?: TeamSetup } // setup: kullanicinin Mac Modu taktigi (takimdan bagimsiz; kadro kimlikleri p1..p18)
export interface RewardEntry { t: number; src: 'career' | 'online'; kind: string; pp: number; boost?: number }
export interface Rewards { pp: number; boosts: number; entries: RewardEntry[]; day: { d: string; pp: number; boosts: number }; season: { key: string; pp: number } }
export interface Settings {
  lang: 'tr' | 'en'; keys: 'arrows' | 'wasd'; assistP: 0 | 1 | 2; assistS: 0 | 1 | 2; autoSwitch: boolean; ball: number; names: 'auto' | 'mine' | 'off';
  cam: 'full' | 'length' | 'near'; mode: 'team' | 'sim'; minutes: number; layer: boolean; left: boolean;
  assistV2?: boolean; // pas yardimi varsayilani Kapali'dan Kismi'ye alindi (18 Aralik): eski kayitlar bir kez guncellenir
  colorblind: boolean; textScale: 1 | 1.15 | 1.3; reduceMotion: boolean; contrast: boolean; vibration: boolean; spSlow: boolean;
  sound: { stadium: number; game: number; ui: number };
}
export interface SaveV1 {
  v: 1; updatedAt: number;
  account: { guest: boolean; club: Club } | null;
  settings: Settings;
  career: Career | null;
  mm: MatchModeState;
  rewards: Rewards;
  missions: Missions;
  online: null; // Surum 2
}
export interface Missions { day: string; daily: { id: string; done: boolean; claimed: boolean }[]; week: string; weekly: { id: string; prog: number; goal: number; claimed: boolean }[]; streak: number }
export const DEF_SETTINGS: Settings = {
  lang: 'tr', keys: 'arrows', assistP: 1, assistS: 1, assistV2: true, autoSwitch: true, ball: 1.4, names: 'auto', cam: 'full', mode: 'team', minutes: 10, layer: false, left: false,
  colorblind: false, textScale: 1, reduceMotion: false, contrast: false, vibration: true, spSlow: false, sound: { stadium: 70, game: 80, ui: 60 },
};
export const EMPTY_REWARDS = (): Rewards => ({ pp: 0, boosts: 0, entries: [], day: { d: '', pp: 0, boosts: 0 }, season: { key: '', pp: 0 } });
