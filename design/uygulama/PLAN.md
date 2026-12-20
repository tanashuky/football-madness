# Yatay arayüzün oyuna işlenmesi — çalışma planı ve durum (18 Aralık 2026 gecesi)

Kullanıcı "başla, tüm arayüzü canlıya al" dedi ve yattı. Sabah deneyecek. İzin gerekmiyor.
Dal: `yatay-arayuz` (ara kayıtlar buraya itilir; bitince `main`'e alınır). `main`'e yarım iş itilmez (Pages canlı).
`ios.yml` YALNIZ en son değişir: o dosyaya ya da `client/ios/**` altına dokunan itme TestFlight sürümünü kendiliğinden başlatır.
iPhone hattı (19 Aralık 2026'dan beri): Xcode 27 + Capacitor 8.7.1; paket yüklenmeden önce iOS simülatöründe denenir (`client/ios/simtest.sh`: açılış, yön, Çıkış, tek web görünümü, adres). Yüklemeden denemek: `gh workflow run ios.yml -f upload=false`. Eski araca dönmek: `gh workflow run ios.yml -f xcode=26` (Nisan 2027'den sonra Apple kabul etmez). Günlükteki ekran görüntüleri `FMIMG-BEGIN … FMIMG-END` arasında base64 durur. Apple'ın paketi işleyip işlemediği: `gh workflow run testflight-durum.yml` (yalnız okur). İlk Xcode 27 paketi: 1.0 (14), 19 Aralık 13:23 TSİ.

## Kararlar (kullanıcı onayladı)
- Yalnız yatay; A · Stat gecesi renkleri; açıklama metni yok (bilgi düğmesi); onay düğmesi sağ altta, hep aynı boy/yer.
- İkinci seviye sekmeler HER ekranda üst şeritte (Kulüp, Maç, Transfer, Taktik, Ayarlar). Kariyer başlığı yok; sezon/hafta kasanın yanında.
- "Transfer havuzu" sekme adı "Havuz". Kulüp tarihi = Müze.
- Açılış ekranında açıklama yok (slogan ve düğme altı cümle kalkar).
- Ana menü: 6 giriş (Kariyer, Maç Modu, Online, Görevler, Ödüller, Premium) solda SONSUZ çarkta; sağda sahne; dokunma doğrudan seçer; son oynanan modla açılır.
- Kulübünü kur: sahne + 3 adım; hazır palet; arma biçimi + forma deseni (yeni veri: club.crest, club.kit); kuruluş anı; profilden düzenleme.
- Maç Modu: güç seviyesiyle (yıldız + hat güçleri) takım seçimi tek ekranda; taktik maç odasında; Elo gösterilmez, bilgisayara karşı değişmez.
- Tarayıcının hazır kutucuğu / renk seçicisi kalmaz; az seçenekli açılır kutular yan yana seçenek olur.
- Hesap silme bu gece YOK (gerçek hesapla denenmeden yayınlanmaz).

## Mimari
- `index.html`: `#stage` (ölçeklenen kap) > `#app` (ızgara: `#aTabs` sol şerit, `#aTop` üst şerit, `#aBody`, `#aFoot`) + `#sheet`, `#toasts`, `#modal`, `#errBox`, `#turn`. `#match` ölçek dışında.
- `core/fit.ts`: sanal tuval. Yükseklik 360–460 arası ise ölçek 1; küçükse küçült, büyükse (tablet/masaüstü) 844×390 tasarım boyutunu ekrana sığdır. Dokunmatik + dik = "yan çevir".
- `core/router.ts`: View'a `subs/onSub` (üst şerit sekmeleri), `chips` eklendi; kaydırma konumu panolarda korunur.
- Düzen sınıfları: `.lay` (ızgara) + `.pane` (pano). (`.cols` maç içi panelde kullanılıyor, çakışmasın.)
- `core/crest.ts`: arma ve forma SVG üreticisi. `core/ui.ts`: lay/pane/card(info)/segc/chk/stepper/stars.
- Yazı tipleri: `client/static/fonts/*.woff` (Barlow, Barlow Condensed; OFL) → `app/fonts/`.

## Durum (18 Aralık 2026, sabaha karşı): bitti, `main`'e alındı
- [x] kabuk (index, style, router, fit, ui, crest, yazı tipleri)
- [x] açılış + hesap pencereleri
- [x] kulübünü kur (üç adım) + profilden düzenleme
- [x] ana menü çarkı (sonsuz)
- [x] kariyer: kulüp / takım / maç / transfer / futbolcu
- [x] maç odası / kadro / taktik (kolay, orta, derin) / rapor
- [x] Maç Modu: güç seviyesiyle seçim; Elo gösterilmiyor ve değişmiyor
- [x] görevler / ödüller / profil / müze / ayarlar / premium
- [x] maç ekranı: renk uyumu, forma deseni disklerde, radar güvenli alanda
- [x] denemeler; `main` (56fbc4d); `ios.yml` (iPhone yataya kilit, e8aa4a7) → TestFlight 1.0 (7) yüklendi

## 18 Aralık sabahı: ilk deneme kritikleri (bitti; `main` 6574c5e, TestFlight 1.0 (9))
- [x] Ana menü çarkında kırmızı "Çıkış" girişi (oyundan çıkış): çarkla kayarak gelir (sıra: Kariyer, Maç Modu, Online, Premium, Çıkış, Ödüller, Görevler). Seçilince sahne "emin misin?" diye sorar, sağ alttaki "Evet, çık" çıkar; ayrı onay penceresi yok. iPhone paketinde uygulamayı ana ekrana gönderir, tarayıcıda sekmeyi kapatmayı dener, kapanmazsa kısa not gösterir. (İlk sürümde çarkın altında sabit düğmeydi; kullanıcı çarkın girişi olmasını istedi.)
- [x] "Hesaptan çık": Profil'de ve Ayarlar > Hesap'ta; ilk kurulum sihirbazında üst şeritte (yanlış hesapla giren için). Çıkmadan önce kayıt hesaba yazılır, yazılamazsa çıkılmaz; çıkınca cihazdaki kayıt silinir (ayarlar kalır).
- [x] Maç Modu maç odasında "Kadro" ve "Detaylı taktik": kariyerdeki kadro ve taktik tahtası (Kolay, Orta, Derin) aynen açılır. Maç Modu'nun taktik kurulumu kayıtta `mm.setup` olarak durur.
- [x] iPhone: telefon hangi yana çevrilirse ekran o yatay yöne döner; dönme kilidi açıkken de (`client/ios/AppDelegate.swift`, ivmeölçerden okur).

## 18 Aralık akşamı: maç içi paket (1. paket; bitti; `main` aaf9454, TestFlight 1.0 (10))
- [x] Mükerrer hareket: çift basış süzgeci (0,35 sn) ve aynı tuşun tekrarı için zamanlama penceresi (8 m / 0,8 sn).
- [x] Tek dokunuş pas: konide kimse yoksa en güvenli yakın arkadaşa (geri pas ve kaleci dahil).
- [x] Ver-kaç: Pas, top yoldayken Ara.
- [x] Top kontrolü ana dinamik: boş topa yönelme, yumuşak ilk dokunuş.
- [x] Kaleci temkinli; uzun basış bırakılınca kalesine döner.
- [x] Duraklat = maç menüsü; Yaklaşım kısayolu duraklat düğmesinin solunda.
- [x] 4 dakika; Maç Modu'nda "Beraberlikte: Beraberlik / Altın gol / Penaltılar"; kariyerde diğer maçlar 10 dakikalık ölçekte, sıralamada önce ikili maçlar.
- [x] Pas yardımı varsayılanı Kısmi; analog ipucu.
- [ ] Vuruş kontrolü (analogla yön + falso, güç barı): kullanıcı atladı, geri bildirim bekliyor.
- [ ] 2. paket: hava durumu. 3. paket: tesisler (önce rakamlı öneri).

## 20 Aralık sabaha karşı: tek takvim, haftalık program, aylık ödeme, ekip akışı, tesis ağaçları (bitti; `main` ca682b9, TestFlight 1.0 (17))
Kullanıcının 19 ve 20 Aralık önerilerine verdiği onay (20 Aralık 02:01) üzerine. Ayrıntı ve verilen kararlar `prototype/REVIEW-FABLE.md` sonunda.
- Zaman: kariyerde tek takvim. "Maça git" bir haftadır (antrenman programı + 7 gün + maç); ay 4 hafta; sezon 4 hazırlık + lig + 2 devre arası (12 / 16 / 20 hafta). İnşaat ve scout takvimle ilerler; canlı sayaç kariyerde yok.
- Model: `client/src/model/tree.ts` (düğümler, ekoller, süreler), `manage.ts` (hafta işleme, ay sonu, borç, ekip akışı, program, taşıma), `career.ts`, `transfer.ts`, `bots.ts`. Motor: `TeamIn.pitch`, `TeamIn.adaptMin`.
- Ekranlar: `screens/facilities.ts` (Tesisler, ağaçlar, Ekipler, Finans), `screens/training.ts` (Haftalık program, hafta raporu), `screens/career.ts` (Maça git akışı, Takım: Durum / Antrenman), `core/icons.ts`. Stil: `style.css` sonundaki "tek takvim" bölümü ve `body.narrow` kuralları.
- Çeviri anahtarları: `cal.*`, `plan.*`, `rep.*`, `node.*`, `school.*`, `br.*`, `staff.*`, `debt.*`, `note.*`, `fin.*`.
- Eski kayıt ilk açılışta bir kez taşınır (`manage.migrate`, kayıtta `v: 2`); tek yönlüdür.
- Tasarım tuvalindeki canlı görüntüler: `node design/uygulama/canli.cjs` (844×390, örnek kulüp durumu) → `shots3/canli-<ad>.png`.

## 20 Aralık öğlen: kural sürümü 3 ve maç düzeltmeleri (bitti)
Kullanıcının 10:46 onayı üzerine. Ayrıntı `prototype/REVIEW-FABLE.md` sonunda.
- Model: `manage.ts` "gelisim matematigi" bölümü (`metricParts`, `syncMetrics`, `alisma`, `shareTarget`, `staffReqs`, `migrate3`), `tree.ts` (Kulüp binası, `STAFF_FAC`), kayıtta `v: 3`.
- Ekranlar: Tesisler dört kart, ekip satırında şart rozetleri, Takım → Durum'da parçalı çubuklar, Antrenman'da hedef, transfer onayında uyum satırı, Maç sekmesinde "Sonraki hafta" → "Maça git". Stil: `style.css` sonundaki "kural surumu 3" bölümü.
- Maç: `controls.ts` (güç eğrisi, güç çubuğu, penaltı düğmeleri), `sim.ts` (`hudInset`), motor (sakatlık riski ve sınırı, `keeperGuess`).
- Denemeler: `penalti.cjs` (zorla penaltı; üç düğme, atış ve kaleci), `prototype/tests/metrik.ts` (metriklerin sonuca etkisi), `prototype/tests/alisma.ts` (uyum eğrisi).

## 20 Aralık akşam: maçta köşe blokları (bitti)
Üst şerit kalktı; skor, saat ve düğmeler köşelerde, saha tam yükseklikte. Yakın kamerada sade düzen (`body.camnear`). Stil: `style.css` sonundaki "kose bloklari" bölümü; işaretleme `match/sim.ts` `bar()`. Deneme: `kose.cjs`. Çizim denemeleri: `oneri3.cjs`.

## Ekran boyutları ve güvenli alan
- Sanal tuval: yükseklik 360–460 px arası ölçeksiz; altında küçülür; tablet ve masaüstünde 844×390 tasarım boyutu ekrana sığdırılır.
- Güvenli alan (çentik, köşe yuvarlağı, alt çizgi) `--sil/--sir/--sib` değişkenlerinden okunur; içerik ve ana düğme bu alanın içinde kalır, sol şeridin zemini kenara kadar uzar.
- `body.narrow` (kullanılabilir genişlik < 760: 667×375 ve çentikli 812–874 px telefonlar): şerit, sütunlar ve ana düğme daralır.
  `body.tight` (< 700): üst şeritte sezon/hafta yazısı gizlenir, tablolar sıkışır. `body.short` (kullanılabilir yükseklik < 372): seçim kutuları ve taktik sahası küçülür.
- Orta sütunlar kendi genişliğine göre dizilir (container query): futbolcu sayfasında ikili alanlar ve kıyas tablosu, orta taktikte talimatlar. Desteklemeyen tarayıcıda tek sütun kalır.
- Üst şeritte sekmeler sığmazsa önce sezon/hafta yazısı gizlenir (`#aTop.crowd`), yine sığmazsa şerit yana kayar.

## Denemeler (`design/uygulama/*.cjs`; yerelde `python3 -m http.server 8765` ile `/football-madness/app/`)
- `shots2.cjs <ad> <GxY> [ekranlar]`: 55 ekranın görüntüsü (maç menüsü dahil). `INSETS=sol,sağ,alt` güvenli alanı taklit eder. Bakılan boyutlar: 844×390, 667×375, 932×430, 800×360;
  çentikli: 852×393 (59/59/21), 844×390 (47/47/21), 956×440 (62/62/21), 812×375 (50/50/21).
- `flows.cjs`: yeni kullanıcı → kulüp kurulumu → çark (sürükleme, savurma, klavye, sonsuz dönüş) → kariyer (Maça git, hafta raporu, maç, tesis ağacı, haftalık program, kadro, taktik, transfer filtresi) → Maç Modu maçı baştan sona.
- `season.cjs`: iki tam sezon (her hafta Maça git → hafta raporu → maç odası; 12 takvim haftası ve 3 ay sonu ödemesi; sezon sonu, yeni sezon, transfer dönemi, kupa maçı, müze).
- `states.cjs`: transfer dönemi açık, teklifler, sezon sonu, İngilizce, dik telefon, masaüstü, tablet, giriş pencereleri; sahte bulutla kayıt → doğrulama → kurulum → eşitleme → çıkış → başka cihazdan giriş; yazı ölçeği %130 + yüksek kontrast.
- `matchstates.cjs`: Team play göstergeleri, duraklatma, taktik paneli sekmeleri, çıkış onayı, devre arası, tekrar izleme. `kb.cjs`: ekran klavyesi taklidi. `en15.cjs`: İngilizce + çentikli telefon.
- `mmtac.cjs`: Maç Modu odası → hızlı seçimler → taktik tahtası (talimat, görev, durum kuralı, rotasyon) → kadro takası → maç → rapor.
  `exit.cjs`: oyundan çıkış (çark girişi, sahnedeki onay, tarayıcı notu, iPhone köprüsü) ve hesaptan çıkış (Profil, Ayarlar, kurulum; yazma hatası; iki hesabın kaydının karışmaması).
- `mmtie.cjs`: Maç Modu süre ve beraberlik seçenekleri; `teamplay.cjs`: gerçek tuş basışlarıyla Team play (pas, çift basış, ver-kaç); `matchstates.cjs`: maç menüsü.
- `weather.cjs` (`SIZE`, `LANG2=en`): Maç Modu'nda hava seçimi, dört havada maç görünümü, karda kırmızı top, rapor ve tekrar; `wxplay.cjs`: Team play'de rüzgârlı orta önizlemesi.
- `confirm.cjs` (`SIZE`, `LANG2=en`): para çıkan işlemlerde onay penceresi (ekip kur / yükselt / kov, inşaat, güçlendirme, scout, imza, antrenör ve kontenjanı); `clock.cjs`: oyun saati (sunucu saati, cihaz saati değişimi, çevrimdışı, oyun günü), süre birimleri; kariyerde inşaatın saatle değil takvimle ilerlediği.
- `takvim.cjs` (`SIZE`, `LANG2=en`): tek takvim ekranları (eski kaydın taşınması, Tesisler, üç ağaç, düğüm inşaatı, Ekipler ve borç görünümü, Finans, Haftalık program, dilim penceresi, şablon, bireysel seçim, Maça git, hafta raporu) ve taşma denetimi. Bakılan boyutlar: 852×393, 667×375, 740×360, 932×430, 1180×820; İngilizce 852×393 ve 667×375.
- `karisik.cjs`: karışık sürüm denemesi. Taşınmış kayıt eski uygulamada (TestFlight 1.0 (14)) açılıp iş başlatılmışsa (süren inşaat, eklenti, taraftar ekibi, antrenman seansı, eski biçimli scout işi) yeni istemci çökmeden açılıyor, 20 ekran bozuk metin göstermiyor, dört hafta işleniyor. Kalıntılar yok sayılır (scout işi hariç: bir haftada sonuçlanır).
- `client/tests/takvim-kurallar.mjs`: tek takvim kuralları derlenmiş model üzerinde (ay sonu ödemesi, borç, ekip akışı, inşaat sırası, düğüm ve ekol, etkiler, haftalık program, genç çıkışı, eski kayıt, sezon uzunluğu). `prototype/tests/pitch.ts`: motorun zemin ve uyum süresi girdileri.
- `client/tests/career-sim.mjs`: oyunun model koduyla uzun kariyer simülasyonu, tek takvim kurallarıyla (`--seasons`, `--policy all|trunk|none`, `--plan balanced|load|light`, `--school`, `--staff`, `--size`, `--diff`, `--seed`, `--json`).
  Motor denemeleri `prototype/tests/` altında (`same.ts`, `user.ts`, `tie.ts`, `dur.ts`, `weather.ts`, `wxphys.ts`).
- `matchstates.cjs` 667×375 ve 800×360'ta `INSETS=0,0,0` ile koşulur (çentiksiz telefonlar).
- Öneri çizimleri: `node design/uygulama/oneri.cjs [ad,…]` (yerel sunucu açıkken) → `shots2/oneri-<ad>.png`; gerçek istemcinin gövdesini öneri ekranıyla değiştirir. 19 Aralık akşamı önerisi (aylık ödeme, ekipler, tesis ağaçları) 20 Aralık'ta onaylandı ve oyuna işlendi; çizimler öneri hâlini gösterir.
- 20 Aralık önerisi (zaman, antrenman takvimi, tutar denetimi; aynı gün onaylandı ve oyuna işlendi): `node design/uygulama/oneri2.cjs [zaman,sezon,takvim,dilim,rapor,online]` çizimleri üretir; `python3 design/uygulama/hafta-hesabi.py` haftalık program rakamlarını verir; tempo karşılaştırması `node client/tests/career-sim.mjs --seasons 8 --policy all --size 6 --minutes 4 --seed 7 --days 0.05|1|7 --json çıktı.json`.
- Son koşuda (19 Aralık sabahı; onay pencereleri, oyun saati, canlı sayaçlar, 90 dakika ölçeği, kariyerde hava; yayın `17400da`, TestFlight 1.0 (13)) hepsi hatasız geçti. Gerçek cihazda bakılamayanlar: iPhone'da iki yöne dönme ve "Çıkış" (Swift kodu yalnız GitHub'da derlenir), gerçek klavye davranışı, gerçek hesapla giriş.

## Bilerek yapılmayanlar
- "Çıkış" App Store sürümünde iPhone'da gizlenebilir (Apple, uygulamanın kendini kapatmasını istemiyor; karar kullanıcıda).
- Hesap silme (gerçek hesapla denenmeden yayınlanmaz). Başarımlar (yer tutucu). İlk girişte ipucu balonları. Ses.
- Maç Modu yıldız ve hat güçleri öneri değerlerdir (`model/templates.ts`, `MM_LEVEL`).
- İngilizcede oyun anlayışı, özellik ve durum kuralı adları Türkçe kalıyor (eskiden beri; veri adları çevrilmedi).
