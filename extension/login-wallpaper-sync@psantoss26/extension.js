// Login Wallpaper Sync
//
// La pantalla de bloqueo de GNOME pinta el fondo del escritorio
// (org.gnome.desktop.background). GDM, en cambio, lee
// com.ubuntu.login-screen desde su propia base dconf, que solo root puede
// escribir. Esta extensión detecta los cambios de fondo y llama a un helper
// privilegiado (vía pkexec + polkit) que traslada imagen y formato a GDM.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');

const HELPER = '/usr/local/libexec/login-wallpaper-sync-helper';
const BG_KEYS = ['picture-uri', 'picture-uri-dark', 'picture-options', 'primary-color'];
const DEBOUNCE_SECONDS = 2;

// picture-options de GNOME -> [background-size, background-repeat] de GDM.
// En GDM el fondo es un único widget que ocupa todo el escenario (todos los
// monitores). 'spanned' en mutter ESTIRA la imagen (sin mantener proporción)
// al rectángulo de todos los monitores; CSS no tiene ese modo, así que el
// helper genera una copia ya estirada al tamaño del escritorio y 'cover' la
// pinta tal cual, sin recortar.
const OPTION_MAP = {
    'none': ['auto', 'no-repeat'],
    'wallpaper': ['auto', 'repeat'],
    'centered': ['auto', 'no-repeat'],
    'scaled': ['contain', 'no-repeat'],
    'stretched': ['cover', 'no-repeat'],
    'zoom': ['cover', 'no-repeat'],
    'spanned': ['cover', 'no-repeat'],
};

export default class LoginWallpaperSync extends Extension {
    enable() {
        this._bg = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
        this._iface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});

        this._bgIds = BG_KEYS.map(k => this._bg.connect(`changed::${k}`, () => this._queue()));
        this._ifaceId = this._iface.connect('changed::color-scheme', () => this._queue());
        this._monitorsId = Main.layoutManager.connect('monitors-changed', () => this._queue());

        this._stateFile = GLib.build_filenamev([
            GLib.get_user_state_dir(), 'login-wallpaper-sync', 'last-sync',
        ]);

        this._queue();
    }

    disable() {
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
        this._bgIds?.forEach(id => this._bg.disconnect(id));
        if (this._ifaceId)
            this._iface.disconnect(this._ifaceId);
        if (this._monitorsId)
            Main.layoutManager.disconnect(this._monitorsId);
        this._monitorsId = 0;
        this._bgIds = null;
        this._ifaceId = 0;
        this._bg = null;
        this._iface = null;
    }

    _queue() {
        if (this._timeoutId)
            GLib.source_remove(this._timeoutId);
        this._timeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, DEBOUNCE_SECONDS, () => {
            this._timeoutId = 0;
            this._sync().catch(e => console.error(`[login-wallpaper-sync] ${e.message}`));
            return GLib.SOURCE_REMOVE;
        });
    }

    _currentWallpaper() {
        const dark = this._iface.get_string('color-scheme') === 'prefer-dark';
        let uri = this._bg.get_string(dark ? 'picture-uri-dark' : 'picture-uri');
        if (!uri)
            uri = this._bg.get_string('picture-uri');

        const option = this._bg.get_string('picture-options');
        const [size, repeat] = OPTION_MAP[option] ?? ['cover', 'no-repeat'];
        const color = this._bg.get_string('primary-color');

        const path = uri && option !== 'none' ? Gio.File.new_for_uri(uri).get_path() : null;
        // Tamaño del rectángulo que abarca todos los monitores (lo que usa mutter).
        const stretch = option === 'spanned' && path
            ? `${global.screen_width}x${global.screen_height}` : '';
        return {path, size, repeat, color, stretch};
    }

    async _sync() {
        if (!GLib.file_test(HELPER, GLib.FileTest.IS_EXECUTABLE)) {
            console.warn(`[login-wallpaper-sync] falta ${HELPER}; ejecuta install.sh`);
            return;
        }

        const wp = this._currentWallpaper();

        // Firma para no relanzar el helper en cada desbloqueo si nada cambió.
        let stamp = '';
        if (wp.path) {
            const info = Gio.File.new_for_path(wp.path).query_info(
                'time::modified,standard::size', Gio.FileQueryInfoFlags.NONE, null);
            stamp = `${info.get_modification_date_time()?.to_unix()}:${info.get_size()}`;
        }
        const signature = JSON.stringify({...wp, stamp});
        if (this._readState() === signature)
            return;

        const argv = ['pkexec', HELPER,
            '--image', wp.path ?? '',
            '--size', wp.size,
            '--repeat', wp.repeat,
            '--color', wp.color,
            '--stretch', wp.stretch];
        const proc = Gio.Subprocess.new(argv,
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
        const [, stdout, stderr] = await proc.communicate_utf8_async(null, null);

        if (!proc.get_successful()) {
            throw new Error(`el helper falló (${proc.get_exit_status()}): ${stderr.trim() || stdout.trim()}`);
        }
        this._writeState(signature);
        console.log(`[login-wallpaper-sync] ${stdout.trim()}`);
    }

    _readState() {
        try {
            const [, bytes] = GLib.file_get_contents(this._stateFile);
            return new TextDecoder().decode(bytes);
        } catch {
            return null;
        }
    }

    _writeState(text) {
        GLib.mkdir_with_parents(GLib.path_get_dirname(this._stateFile), 0o700);
        GLib.file_set_contents(this._stateFile, text);
    }
}
