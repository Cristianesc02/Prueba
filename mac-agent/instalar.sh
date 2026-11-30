#!/bin/bash
# Instala el cerebro de trabajo de Troco en el Mac y lo deja arrancando solo al prender el Mac.
set -e
AQUI="$(cd "$(dirname "$0")" && pwd)"
PLIST="$HOME/Library/LaunchAgents/co.troco.mac.plist"
mkdir -p "$HOME/.troco"

command -v node >/dev/null || { echo "✖ Falta Node.js (instálalo con: brew install node)"; exit 1; }
NODE="$(command -v node)"
command -v claude >/dev/null || { echo "✖ Falta Claude Code (comando claude)"; exit 1; }
CLAUDE_BIN="$(command -v claude)"
echo "✔ Node $(node --version) · Claude Code $("$CLAUDE_BIN" --version 2>/dev/null | head -1)"

cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>co.troco.mac</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$AQUI/servidor.mjs</string></array>
  <key>WorkingDirectory</key><string>$AQUI</string>
  <key>EnvironmentVariables</key><dict>
    <key>PATH</key><string>$(dirname "$CLAUDE_BIN"):$(dirname "$NODE"):/usr/bin:/bin</string>
    <key>TROCO_CLAUDE</key><string>$CLAUDE_BIN</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$HOME/.troco/agente.log</string>
  <key>StandardErrorPath</key><string>$HOME/.troco/agente.log</string>
</dict></plist>
PL

launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
sleep 2
tail -n 3 "$HOME/.troco/agente.log"
echo "✔ Listo. Arranca solo cada vez que prendes el Mac. Registro: ~/.troco/agente.log"
