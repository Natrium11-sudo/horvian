#!/usr/bin/env bash
# Install Horvian into the current user's local application directories.
set -euo pipefail

APP_ID="horvian"
APP_NAME="Horvian"
SRC="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
STATE_HOME="${XDG_STATE_HOME:-$HOME/.local/state}"
PREFIX="$DATA_HOME/$APP_ID"
BIN_DIR="$HOME/.local/bin"
APPLICATIONS="$DATA_HOME/applications"
ICON_DIR="$DATA_HOME/icons/hicolor/scalable/apps"
STATE_DIR="$STATE_HOME/$APP_ID"

if [[ ! -d "$SRC/node_modules/electron" ]]; then
  echo "Electron fehlt. Bitte zuerst 'npm install' in $SRC ausführen." >&2
  exit 1
fi

if [[ "$SRC" == "$PREFIX" ]]; then
  echo "$APP_NAME ist bereits an diesem Ort installiert."
  exit 0
fi

mkdir -p "$PREFIX" "$BIN_DIR" "$APPLICATIONS" "$ICON_DIR" "$STATE_DIR"

rsync -a --delete \
  --exclude '.git' \
  --exclude '*.log' \
  "$SRC/" "$PREFIX/"

install -m 0644 "$SRC/assets/horvian.svg" "$ICON_DIR/horvian.svg"

cat > "$BIN_DIR/horvian" <<'LAUNCHER'
#!/usr/bin/env bash
set -euo pipefail
APP_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/horvian"
LOG_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/horvian"
mkdir -p "$LOG_DIR"
exec "$APP_DIR/node_modules/electron/dist/electron" "$APP_DIR" "$@" >>"$LOG_DIR/app.log" 2>&1
LAUNCHER
chmod 0755 "$BIN_DIR/horvian"

cat > "$APPLICATIONS/horvian.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=$APP_NAME
GenericName=Quest & Focus Tracker
Comment=Make the hour count.
Exec=$BIN_DIR/horvian %U
TryExec=$BIN_DIR/horvian
Icon=horvian
Terminal=false
Categories=Office;ProjectManagement;
Keywords=quest;tasks;focus;time;timer;productivity;
StartupNotify=true
StartupWMClass=Horvian
DESKTOP
chmod 0644 "$APPLICATIONS/horvian.desktop"

update-desktop-database "$APPLICATIONS" >/dev/null 2>&1 || true
gtk-update-icon-cache -f -t "$DATA_HOME/icons/hicolor" >/dev/null 2>&1 || true

cat <<EOF
$APP_NAME ist installiert.

  Start über das Anwendungsmenü oder:  horvian
  Programm:  $PREFIX
  Launcher:  $BIN_DIR/horvian
  Daten:     \$HOME/.config/Horvian/horvian.db
  Log:       $STATE_DIR/app.log
EOF
