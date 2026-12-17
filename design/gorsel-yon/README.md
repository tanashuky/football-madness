# Görsel yön örnekleri (17 Aralık 2026)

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
