#!/bin/bash
# Desinstala Login Wallpaper Sync y devuelve a GDM su fondo por defecto.
set -euo pipefail
UUID=login-wallpaper-sync@psantoss26

gnome-extensions disable "$UUID" 2>/dev/null || true
rm -rf "$HOME/.local/share/gnome-shell/extensions/$UUID" \
       "${XDG_STATE_HOME:-$HOME/.local/state}/login-wallpaper-sync"

sudo rm -f /usr/local/libexec/login-wallpaper-sync-helper \
           /usr/share/polkit-1/actions/io.github.psantoss26.login-wallpaper-sync.policy \
           /usr/share/gdm/dconf/95-login-wallpaper-sync
sudo rm -rf /usr/local/share/login-wallpaper-sync
sudo /usr/share/gdm/generate-config
echo "Desinstalado. (Se conserva /var/lib/gdm3/.config/monitors.xml; bórralo si quieres que GDM use la disposición por defecto.)"
