#!/bin/bash
# iOS simulatorunde uc deneme: (1) uygulama aciliyor ve acik kaliyor mu, (2) arayuz obur yatay yone donuyor mu,
# (3) "Cikis" iletisi uygulamayi ana ekrana gonderiyor mu. Ekran goruntuleri kucultulup gunluge base64 olarak da basilir
# (FMIMG-BEGIN <ad> ... FMIMG-END), boylece calisma kaydindan okunabilir.
# Kullanim: simtest.sh <simulator udid> <App.app yolu> <paket kimligi> <cikti dizini> [ad on eki] [all|launch] [acilis siniri sn]
set -u
UDID="$1"; APP="$2"; BID="$3"; OUT="$4"; PRE="${5:-}"; MODE="${6:-all}"; BOOTLIM="${7:-420}"
mkdir -p "$OUT"
FAIL=0
note() { echo "[simtest ${PRE}] $*"; }
bad() { echo "::error::simtest ${PRE}: $*"; FAIL=1; }
# sure siniri: komut verilen saniyeyi asarsa sonlandirilir (simctl kimi zaman dakikalarca takiliyor; macOS'ta `timeout` yok)
lim() { local s="$1"; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }

pid_of() { lim 30 xcrun simctl spawn "$UDID" launchctl list 2>/dev/null | grep "UIKitApplication:$BID" | awk '{print $1}' | head -n 1; }
is_alive() { local p; p="$(pid_of)"; [ -n "$p" ] && [ "$p" != "-" ]; }
shot() { # ekran goruntusu denemeyi durdurmaz: alinamazsa not dusulur
  local f="$OUT/$PRE$1.png"
  lim 45 xcrun simctl io "$UDID" screenshot "$f" >/dev/null 2>&1 && [ -s "$f" ] && return 0
  # birden cok ekrani olan cihazlarda (katlanir) ekran adiyla denenir
  for d in internal external; do
    lim 30 xcrun simctl io "$UDID" screenshot --display="$d" "$f" >/dev/null 2>&1 && [ -s "$f" ] && { note "ekran goruntusu ($1): --display=$d"; return 0; }
  done
  note "ekran goruntusu alinamadi: $1"
  lim 20 xcrun simctl io "$UDID" enumerate 2>&1 | grep -i -E "display|screen|port" | head -n 12 || true
}
emit() {
  local f="$OUT/$PRE$1.png" j="$OUT/$PRE$1.jpg"
  [ -s "$f" ] || return 0
  sips -Z 760 -s format jpeg -s formatOptions 55 "$f" --out "$j" >/dev/null 2>&1 || return 0
  echo "FMIMG-BEGIN $PRE$1.jpg"; base64 -i "$j" | fold -w 160; echo "FMIMG-END"
}
launch() { # $1 = kayit adi, $2 = FM_SELFTEST degeri (bos olabilir)
  lim 30 xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
  sleep 2
  if [ -n "$2" ]; then export SIMCTL_CHILD_FM_SELFTEST="$2"; else unset SIMCTL_CHILD_FM_SELFTEST; fi
  ( xcrun simctl launch --console "$UDID" "$BID" > "$OUT/$PRE$1.log" 2>&1 & )
}
syslog() { # son dakikalarda uygulamayla ilgili sistem kayitlari; sorgunun kendi satiri ("eventMessage CONTAINS") sayilmaz
  lim 60 xcrun simctl spawn "$UDID" log show --last "$1" --style compact \
    --predicate 'eventMessage CONTAINS "FMTEST" OR eventMessage CONTAINS "UIScene life cycle" OR eventMessage CONTAINS "failed to launch"' 2>/dev/null \
    | grep -v "eventMessage CONTAINS" | grep -E "FMTEST|UIScene life cycle|failed to launch" | tail -n 30
}
lines() { cat "$OUT/$PRE$1.log" "$OUT/$PRE$1.sys" 2>/dev/null | grep -v "eventMessage CONTAINS"; }
src() { note "$1 kayit kaynagi: konsol $(grep -c "FMTEST" "$OUT/$PRE$1.log" 2>/dev/null || true) satir, sistem $(grep -c "FMTEST" "$OUT/$PRE$1.sys" 2>/dev/null || true) satir"; }

# Ayni anda tek simulator calissin: GitHub makinesinin bellegi iki simulatore yetmiyor (ikincisi acilirken takiliyor).
xcrun simctl shutdown all >/dev/null 2>&1 || true
note "simulator aciliyor ($(date +%T))"
xcrun simctl boot "$UDID" >/dev/null 2>&1 || true
lim "$BOOTLIM" xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1 || { bad "simulator $BOOTLIM sn icinde acilmadi"; xcrun simctl shutdown "$UDID" >/dev/null 2>&1; exit 1; }
note "simulator acildi ($(date +%T))"
OK=0
for try in 1 2 3; do
  if lim 180 xcrun simctl install "$UDID" "$APP"; then OK=1; break; fi
  note "kurulum denemesi $try basarisiz; 20 sn sonra yeniden"
  sleep 20
  lim 120 xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1 || true
done
[ "$OK" = 1 ] || { bad "uygulama simulatore kurulamadi"; xcrun simctl shutdown "$UDID" >/dev/null 2>&1; exit 1; }
note "uygulama kuruldu ($(date +%T))"

# ---- 1) acilis ----
launch launch ""
sleep 25
if is_alive; then note "acilis: uygulama 25 sn sonra calisiyor (pid $(pid_of))"; else bad "acilis: uygulama 25 sn sonra calismiyor"; fi
shot launch
syslog 2m > "$OUT/${PRE}launch.sys" || true
if lines launch | grep -q -E "UIScene life cycle|failed to launch"; then bad "acilis: sistem acilis hatasi bildirdi"; lines launch | grep -E "UIScene life cycle|failed to launch" | head -n 3; fi
sleep 5
if is_alive; then note "acilis: sonraki denetimde de calisiyor ($(date +%T))"; else bad "acilis: sonraki denetimde calismiyor"; fi

if [ "$MODE" = "all" ]; then
  # ---- 2) yon ----
  launch rotate rotate
  sleep 21
  syslog 1m > "$OUT/${PRE}rotate.sys" || true
  src rotate
  lines rotate | grep -o "FMTEST.*" | sort -u | head -n 12
  if lines rotate | grep -q "FMTEST rotate .* OK"; then note "yon: arayuz obur yatay yone dondu"; else bad "yon: donus dogrulanamadi"; fi
  if lines rotate | grep -q "FMTEST state .*bridge=1 root=CAPBridgeViewController"; then note "kopru: web gorunumune baglandi"; else bad "kopru: web gorunumu bulunamadi"; fi
  # adres degisirse telefondaki kayit ve oturum (localStorage) yeni surumde gorunmez: Capacitor 7'deki adresle ayni olmali
  if lines rotate | grep -q "FMTEST state .*url=capacitor://localhost"; then note "adres: capacitor://localhost (kayitlar yerinde kalir)"; else bad "adres: beklenen capacitor://localhost degil"; fi
  # oyunun web gorunumu tek olmali (ikincisi oyunu iki kez calistirir)
  if lines rotate | grep -q -E "FMTEST windows .*webviews=1([^0-9]|$)"; then note "web gorunumu: tek"; else bad "web gorunumu sayisi 1 degil"; fi

  # ---- 3) cikis ----
  launch exit exit
  sleep 21
  syslog 1m > "$OUT/${PRE}exit.sys" || true
  src exit
  lines exit | grep -o "FMTEST.*" | sort -u | head -n 12
  if lines exit | grep -q "FMTEST background"; then note "cikis: uygulama arka plana gecti"; else bad "cikis: arka plana gecis dogrulanamadi"; fi
  if is_alive; then note "cikis: surec duruyor (sonlanmadi, arka planda)"; else note "cikis: surec sonlanmis"; fi
  shot exit-after
fi

lim 30 xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true
note "denemeler bitti ($(date +%T))"
if [ "$MODE" = "all" ]; then for n in launch exit-after; do emit "$n"; done; else emit launch; fi
if [ "$FAIL" = 0 ]; then note "SIMULATOR DENEMELERI GECTI"; else note "SIMULATOR DENEMELERINDE HATA VAR"; fi
exit "$FAIL"
