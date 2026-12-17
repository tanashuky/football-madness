# Görsel yön örnekleri (17 Aralık 2026)

> **Güncel durum:** oyun yalnızca yatay tutulur (karar, 17 Aralık). Aşağıdaki dikey örnekler geçerliliğini yitirdi; güncel örnekler "Yatay düzen" bölümündeki dosyalarla üretilir.

## Yatay düzen (öneri, onay bekliyor)

Tüm menüler 844×390 (iPhone 14 yatay; çentik payı solda ve sağda 47, altta 21) için yeniden yerleştirildi. İstemci kodu değişmedi: gerçek ekranın içeriği, enjekte edilen CSS ve küçük bir düzen betiğiyle yatay panolara dizilir.

- `land.css` — renkten bağımsız yatay kabuk ve ekran yerleşimleri: solda gezinme şeridi, üstte ince durum şeridi (başlık, kasa), içerik yan yana panolarda, ana düğme sağ altta.
- `land.js` — düzen betiği (`window.LAYOUT()`): kartları panolara dizer; açılır kutuları yan yana seçeneklere çevirir; Kulüp ve Ayarlar'da bölüm listesi kurar; transfer filtresini yandan açılan panoya taşır; derin taktik önerisini (saha + görev panosu) çizer; örnek görsellere çentik ve alt çizgi ekler.
- `land-a.css`, `land-b.css`, `land-c.css` — her renk yönünün yatay ince ayarı.
- `capture-l.cjs` — yatay ekran görüntüleri: `node capture-l.cjs <ad> <css1+css2+...> [ekranlar] land.js`. Örnek: `node capture-l.cjs la fonts-base.css+common.css+a.css+land.css+land-a.css "" land.js`.
- `sheet.py` — kontrol için kontak sayfası.

Oyunda bugün olmayan, çizimle önerilenler: kasa göstergesinin üst şeritte durması, ana menüde sıradaki maç satırı, kulüp kurulumunda önizleme, Takım sekmesinde dizilişin küçük sahası, yandan açılan filtre panosu, açılır kutu yerine yan yana seçenekler, Kulüp ve Ayarlar'da bölüm listesi, derin taktikte saha + görev panosu.

Uygulanınca yapılacaklar: iOS paketinde yalnız yatay yön (`UISupportedInterfaceOrientations`), web uygulaması bildiriminde `"orientation": "landscape"`, `client/style.css` ve yönlendirici yatay kabuğa göre yeniden yazılır, en küçük ekran (667×375) ayrıca denenir.

## Dikey örnekler (geçersiz)

Üç "koyu ve ciddi" yön, gerçek istemcinin (`app/`) üstüne enjekte edilen CSS ile çizildi. İstemci kodu değişmedi; seçilen yön onaylanınca `client/style.css` içine işlenecek.

- `common.css` — üç yönde ortak yapı: sekmeler altta, çizgi simgeler, sade seçim kutuları.
- `a.css` — A · Stat gecesi: bugünkü kimliğin olgun hali (gece yeşili, projektör sarısı; Barlow Condensed + Barlow).
- `b.css` — B · Kulüp binası: lacivert, fildişi, pirinç; Besley + IBM Plex Sans; kutu yerine ince çizgiler.
- `c.css` — C · Yayın: grafit zemin, vurgu kulübün kendi rengi; Archivo; bantlı paneller.
- `concept.css`, `concept.cjs` — derin taktik ekranı için öneri (oyuncu listesi + alttan açılan görev penceresi). Yalnızca çizim; kodda yok.
- `rain.css` — hava durumu konsepti (yağmurlu gece maçı). Yalnızca görsel.
- `capture.cjs` — örnek kayıt üretir (`seed`) ve ekran görüntülerini alır (`shots <ad> <css>`).

Yazı tipleri ekran görüntüsü için yerel sunucudan yüklenir (`http://127.0.0.1:8765/google/fonts/ofl/...`, Google Fonts deposunun kopyası). Yön seçilince yazı tipi dosyaları uygulamanın içine konacak; böylece uygulama açılışta dış sunucuya gitmez.

Tuval: https://claude.ai/artifact/Dfj3NuPZS16WPRRfxHyUsQ
