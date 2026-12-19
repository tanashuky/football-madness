#!/bin/bash
# iOS simulatorunde uc deneme: (1) uygulama aciliyor ve acik kaliyor mu, (2) arayuz obur yatay yone donuyor mu,
# (3) "Cikis" iletisi uygulamayi ana ekrana gonderiyor mu. Ekran goruntuleri kucultulup gunluge base64 olarak da basilir
# (FMIMG-BEGIN <ad> ... FMIMG-END), boylece calisma kaydindan okunabilir.
# Kullanim: simtest.sh <simulator udid> <App.app yolu> <paket kimligi> <cikti dizini>
set -u
UDID="$1"; APP="$2"; BID="$3"; OUT="$4"
mkdir -p "$OUT"
FAIL=0
note() { echo "[simtest] $*"; }
bad() { echo "::error::simtest: $*"; FAIL=1; }

pid_of() { xcrun simctl spawn "$UDID" launchctl list 2>/dev/null | grep "UIKitApplication:$BID" | awk '{print $1}' | head -n 1; }
is_alive() { local p; p="$(pid_of)"; [ -n "$p" ] && [ "$p" != "-" ]; }
shot() { xcrun simctl io "$UDID" screenshot "$OUT/$1.png" >/dev/null 2>&1 || note "ekran goruntusu alinamadi: $1"; }
emit() {
  local f="$OUT/$1.png" j="$OUT/$1.jpg"
  [ -f "$f" ] || return 0
  sips -Z 760 -s format jpeg -s formatOptions 55 "$f" --out "$j" >/dev/null 2>&1 || return 0
  echo "FMIMG-BEGIN $1.jpg"; base64 -i "$j" | fold -w 160; echo "FMIMG-END"
}
launch() { # $1 = kayit adi, $2 = FM_SELFTEST degeri (bos olabilir)
  xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
  sleep 2
  if [ -n "$2" ]; then export SIMCTL_CHILD_FM_SELFTEST="$2"; else unset SIMCTL_CHILD_FM_SELFTEST; fi
  ( xcrun simctl launch --console "$UDID" "$BID" > "$OUT/$1.log" 2>&1 & )
}
syslog() { # son dakikalarda uygulamayla ilgili sistem kayitlari (yalniz aranan iletiler)
  xcrun simctl spawn "$UDID" log show --last "$1" --style compact \
    --predicate 'eventMessage CONTAINS "FMTEST" OR eventMessage CONTAINS "UIScene life cycle" OR eventMessage CONTAINS "failed to launch"' 2>/dev/null \
    | grep -E "FMTEST|UIScene life cycle|failed to launch" | tail -n 30
}

note "simulator aciliyor"
xcrun simctl boot "$UDID" >/dev/null 2>&1 || true
xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1 || true
xcrun simctl install "$UDID" "$APP" || { bad "uygulama simulatore kurulamadi"; exit 1; }

# ---- 1) acilis ----
launch launch ""
sleep 25
shot launch
if is_alive; then note "acilis: uygulama 25 sn sonra calisiyor (pid $(pid_of))"; else bad "acilis: uygulama 25 sn sonra calismiyor"; fi
syslog 2m > "$OUT/launch.sys" || true
if grep -q "UIScene life cycle" "$OUT/launch.log" "$OUT/launch.sys" 2>/dev/null; then bad "acilis: UIScene yasam dongusu hatasi"; grep -h "UIScene life cycle" "$OUT/launch.log" "$OUT/launch.sys" | head -n 3; fi
sleep 10
shot launch2
if is_alive; then note "acilis: 35 sn sonra da calisiyor"; else bad "acilis: 35 sn sonra calismiyor"; fi

# ---- 2) yon ----
launch rotate rotate
sleep 9
shot rotate-before
sleep 12
shot rotate-after
syslog 1m > "$OUT/rotate.sys" || true
cat "$OUT/rotate.log" "$OUT/rotate.sys" 2>/dev/null | grep -o "FMTEST.*" | sort -u | head -n 12
if cat "$OUT/rotate.log" "$OUT/rotate.sys" 2>/dev/null | grep -q "FMTEST rotate .* OK"; then note "yon: arayuz obur yatay yone dondu"; else bad "yon: donus dogrulanamadi"; fi

# ---- 3) cikis ----
launch exit exit
sleep 9
shot exit-before
sleep 12
shot exit-after
syslog 1m > "$OUT/exit.sys" || true
cat "$OUT/exit.log" "$OUT/exit.sys" 2>/dev/null | grep -o "FMTEST.*" | sort -u | head -n 12
if cat "$OUT/exit.log" "$OUT/exit.sys" 2>/dev/null | grep -q "FMTEST background"; then note "cikis: uygulama arka plana gecti"; else bad "cikis: arka plana gecis dogrulanamadi"; fi
if is_alive; then note "cikis: surec duruyor (sonlanmadi, arka planda)"; else note "cikis: surec sonlanmis"; fi

xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
for n in launch launch2 rotate-before rotate-after exit-before exit-after; do emit "$n"; done
if [ "$FAIL" = 0 ]; then note "SIMULATOR DENEMELERI GECTI"; else note "SIMULATOR DENEMELERINDE HATA VAR"; fi
exit "$FAIL"
