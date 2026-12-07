# Login Wallpaper Sync

Extensión de GNOME Shell (Ubuntu, GNOME 48–50) que copia el fondo de la pantalla de
bloqueo a la pantalla de inicio de sesión (GDM), con el mismo ajuste, para que al
encender el PC se vea igual.

## Cómo funciona

- La extensión vigila `org.gnome.desktop.background` (imagen clara/oscura según el tema,
  `picture-options`, color) y, cuando cambia o al iniciar sesión, llama con `pkexec` a
  `/usr/local/libexec/login-wallpaper-sync-helper`.
- La regla de polkit permite al usuario de la sesión activa ejecutar **solo ese helper**
  sin contraseña.
- El helper lee la imagen y `~/.config/monitors.xml` con los permisos del usuario, copia la
  imagen a `/usr/local/share/login-wallpaper-sync/`, escribe
  `/usr/share/gdm/dconf/95-login-wallpaper-sync` (`com.ubuntu.login-screen`), copia la
  disposición de monitores a `/var/lib/gdm3/.config/` y recompila la dconf de GDM.

| `picture-options` | GDM (`background-size`, `background-repeat`) |
|---|---|
| spanned, zoom, stretched | cover, no-repeat (un único fondo sobre todos los monitores) |
| scaled | contain, no-repeat |
| centered, none | auto, no-repeat |
| wallpaper | auto, repeat |

## Instalar / desinstalar

```bash
./install.sh     # pide sudo; en Wayland, cierra sesión y vuelve a entrar
./uninstall.sh
```

Logs: `journalctl --user -b -g login-wallpaper-sync` (o `journalctl -b /usr/bin/gnome-shell -g login-wallpaper-sync`).

## Límites

- La pantalla de bloqueo de GNOME aplica desenfoque; GDM muestra la imagen nítida.
- `zoom` (por monitor) se ve en GDM como un único fondo repartido sobre todos los monitores.

## Licencia

[MIT](LICENSE)
