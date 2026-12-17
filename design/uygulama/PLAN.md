# Yatay arayüzün oyuna işlenmesi — çalışma planı ve durum (18 Aralık 2026 gecesi)

Kullanıcı "başla, tüm arayüzü canlıya al" dedi ve yattı. Sabah deneyecek. İzin gerekmiyor.
Dal: `yatay-arayuz` (ara kayıtlar buraya itilir; bitince `main`'e alınır). `main`'e yarım iş itilmez (Pages canlı).
`ios.yml` YALNIZ en son değişir: o dosyaya dokunan itme TestFlight sürümünü kendiliğinden başlatır.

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
- `core/fit.ts`: sanal tuval. Yükseklik 360–430 arası ise ölçek 1; küçükse küçült, büyükse (tablet/masaüstü) büyüt. Dokunmatik + dik = "yan çevir".
- `core/router.ts`: View'a `subs/onSub` (üst şerit sekmeleri), `chips` eklendi; kaydırma konumu panolarda korunur.
- Düzen sınıfları: `.lay` (ızgara) + `.pane` (pano). (`.cols` maç içi panelde kullanılıyor, çakışmasın.)
- `core/crest.ts`: arma ve forma SVG üreticisi. `core/ui.ts`: lay/pane/card(info)/segc/chk/stepper/stars.
- Yazı tipleri: `client/static/fonts/*.woff` (Barlow, Barlow Condensed; OFL) → `app/fonts/`.

## Durum
- [ ] kabuk (index, style, router, fit, ui, crest, yazı tipleri)
- [ ] açılış + hesap pencereleri
- [ ] kulübünü kur (sihirbaz) + düzenleme
- [ ] ana menü çarkı
- [ ] kariyer: kulüp / takım / maç / transfer / futbolcu
- [ ] maç odası / kadro / taktik (kolay, orta, derin) / rapor
- [ ] Maç Modu seçim + Elo kaldırma
- [ ] görevler / ödüller / profil / müze / ayarlar / premium
- [ ] maç ekranı renk uyumu
- [ ] testler (3 boyut ekran görüntüsü + akış) ; main'e al ; ios.yml (yataya kilit) ; doküman + REVIEW
