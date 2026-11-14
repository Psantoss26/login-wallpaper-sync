#!/bin/bash
# Instala Login Wallpaper Sync. Ejecútalo como tu usuario (pedirá sudo).
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

UUID=login-wallpaper-sync@psantoss26
EXT_DIR="$HOME/.local/share/gnome-shell/extensions/$UUID"

echo "==> Helper y regla de polkit (sudo)"
sudo install -D -o root -g root -m 755 system/login-wallpaper-sync-helper \
    /usr/local/libexec/login-wallpaper-sync-helper
sudo install -D -o root -g root -m 644 system/io.github.psantoss26.login-wallpaper-sync.policy \
    /usr/share/polkit-1/actions/io.github.psantoss26.login-wallpaper-sync.policy

echo "==> Extensión en $EXT_DIR (enlace al repo)"
mkdir -p "$(dirname "$EXT_DIR")"
rm -rf "$EXT_DIR"
ln -s "$PWD/extension/$UUID" "$EXT_DIR"

rm -f "${XDG_STATE_HOME:-$HOME/.local/state}/login-wallpaper-sync/last-sync"
gnome-extensions enable "$UUID" 2>/dev/null || true
echo
echo "Listo. En Wayland, cierra sesión y vuelve a entrar para que GNOME Shell cargue la extensión"
echo "(después: gnome-extensions enable $UUID si no aparece activada)."
