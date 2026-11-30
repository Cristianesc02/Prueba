#!/usr/bin/env bash
# Instala Troco en la tablet Android conectada por USB. Uso: bash scripts/instalar-en-tablet.sh
set -euo pipefail
URL="https://cristianesc02.github.io/Prueba/"

# 1) adb: lo busca y, si no está, lo descarga de Google (sin Homebrew).
ADB=$(command -v adb || true)
for p in "$HOME/platform-tools/adb" "$HOME/Library/Android/sdk/platform-tools/adb"; do [ -z "$ADB" ] && [ -x "$p" ] && ADB="$p"; done
if [ -z "$ADB" ]; then
  echo "→ Descargando adb de Google…"
  case "$(uname)" in Darwin) os=darwin;; Linux) os=linux;; *) os=windows;; esac
  curl -sSLo /tmp/pt.zip "https://dl.google.com/android/repository/platform-tools-latest-$os.zip"
  unzip -oq /tmp/pt.zip -d "$HOME" && ADB="$HOME/platform-tools/adb"
fi
echo "✔ adb: $ADB"

# 2) Tablet conectada y autorizada.
"$ADB" start-server >/dev/null 2>&1
for i in $(seq 1 30); do
  estado=$("$ADB" devices | awk 'NR>1 && $2!="" {print $2; exit}')
  [ "$estado" = "device" ] && break
  [ "$estado" = "unauthorized" ] && echo "⚠ Acepta en la tablet el aviso «¿Permitir depuración USB?» (marca «Permitir siempre»)…"
  [ -z "$estado" ] && echo "⚠ No veo la tablet: conéctala por USB y activa la depuración USB…"
  sleep 3
done
[ "$estado" = "device" ] || { echo "✖ La tablet no quedó autorizada."; exit 1; }
echo "✔ Tablet: $("$ADB" shell getprop ro.product.manufacturer | tr -d '\r') $("$ADB" shell getprop ro.product.model | tr -d '\r'), Android $("$ADB" shell getprop ro.build.version.release | tr -d '\r')"

# 3) Despertar pantalla y abrir Troco en Chrome.
"$ADB" shell input keyevent KEYCODE_WAKEUP
"$ADB" shell am start -a android.intent.action.VIEW -d "$URL" com.android.chrome >/dev/null
echo "✔ Troco abierto en Chrome de la tablet: $URL"

# 4) Captura de pantalla para ver qué muestra la tablet (la usa el agente para tocar «Instalar»).
"$ADB" exec-out screencap -p > /tmp/tablet.png && echo "✔ Captura en /tmp/tablet.png"
