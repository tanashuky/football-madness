# Görsel yön örnekleri (17 Aralık 2026)

> **Güncel durum:** oyun yalnızca yatay tutulur (karar, 17 Aralık). Aşağıdaki dikey örnekler geçerliliğini yitirdi; güncel örnekler "Yatay düzen" bölümündeki dosyalarla üretilir.

## Yatay düzen (A · Stat gecesi; kurgu beğenildi, oyuna işlenmedi)

Renk ve arayüz yönü olarak **A · Stat gecesi** seçildi (17 Aralık); B ve C dosyaları yalnızca kayıt için duruyor.

Tüm menüler 844×390 (iPhone 14 yatay; çentik payı solda ve sağda 47, altta 21) için yeniden yerleştirildi. İstemci kodu değişmedi: gerçek ekranın içeriği, enjekte edilen CSS ve küçük bir düzen betiğiyle yatay panolara dizilir.

- `land.css` — renkten bağımsız yatay kabuk ve ekran yerleşimleri: solda gezinme şeridi, üstte ince durum şeridi (başlık, kasa), içerik yan yana panolarda.
- `land.js` — düzen betiği (`window.LAYOUT()`): kartları panolara dizer; açıklama metinlerini gizleyip başlığa bilgi düğmesi koyar; açılır kutuları yan yana seçeneklere çevirir; ana menüyü mod listesi + sahne olarak kurar; Maç Modu takım seçimini (sen / rakip, yıldız seviyesi, hat güçleri) çizer; transfer filtresini yandan açılan panoya taşır; derin taktik önerisini çizer; örnek görsellere çentik ve alt çizgi ekler.
- `land-a.css` — A renklerinin yatay ince ayarı (`land-b.css`, `land-c.css` eski sürümde kaldı).
- `capture-l.cjs` — yatay ekran görüntüleri: `node capture-l.cjs la fonts-base.css+common.css+a.css+land.css+land-a.css "" land.js`.
- `sheet.py` — kontrol için kontak sayfası.

İlkeler (17 Aralık kritikleri):
- Onay ve ilerleme düğmeleri her ekranda sağ altta (sağ başparmak); sol taraf yalnız gezinme.
- Menülerde açıklama metni yok; ad, sayı ve durum kalır. Açıklama bilgi düğmesiyle ya da ilk girişteki tek ipucu balonuyla gelir.

Oyunda bugün olmayan, çizimle önerilenler: kasa göstergesinin üst şeritte durması, ana menüde mod listesi ve sahne, sıradaki maç satırı, Maç Modu'nda güç seviyesiyle takım seçimi (yıldız bantları ve hat güçleri örnek), kulüp kurulumunda önizleme, Takım sekmesinde dizilişin küçük sahası, yandan açılan filtre panosu, açılır kutu yerine yan yana seçenekler, Kulüp ve Ayarlar'da bölüm listesi, derin taktikte saha + görev panosu, bilgi düğmeleri.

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
