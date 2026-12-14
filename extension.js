import St from 'gi://St';
import Gio from 'gi://Gio';
import Soup from 'gi://Soup';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const REFRESH_INTERVAL = 300; // seconds
const FETCH_TIMEOUT = 2; // seconds
const DEFAULT_FEED_URL = 'http://weather.example.com/weewx/rss.xml';

const WeatherIndicator = GObject.registerClass(
class WeatherIndicator extends PanelMenu.Button {
    _init(extension) {
        super._init(0.0, 'Weather Indicator', false);

        this._extension = extension;
        this._feedUrl = this._loadFeedUrl();
        this._entries = [];
        this._cancellable = new Gio.Cancellable();
        this._httpSession = new Soup.Session({
            timeout: FETCH_TIMEOUT
        });

        this._label = new St.Label({
            text: '🌡️ ...',
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'weather-label'
        });
        this.add_child(this._label);

        this._menuSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._menuSection);

        const siteUrl = this._feedUrl.slice(0, this._feedUrl.lastIndexOf('/') + 1);
        let siteItem = new PopupMenu.PopupMenuItem(siteUrl);
        siteItem.connect('activate', () => {
            Gio.app_info_launch_default_for_uri(siteUrl, null);
        });
        this.menu.addMenuItem(siteItem);

        let refreshItem = new PopupMenu.PopupMenuItem('↻ Refresh');
        refreshItem.connect('activate', () => {
            this._refresh();
        });
        this.menu.addMenuItem(refreshItem);

        this._refresh();

        this._timeout = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT,
            REFRESH_INTERVAL,
            () => {
                this._refresh();
                return GLib.SOURCE_CONTINUE;
            }
        );
    }

    _loadFeedUrl() {
        try {
            const configPath = GLib.build_filenamev([
                GLib.get_home_dir(),
                '.config',
                'gnome-weather',
                'config.ini'
            ]);
            const keyFile = new GLib.KeyFile();
            keyFile.load_from_file(configPath, GLib.KeyFileFlags.NONE);
            return keyFile.get_string('weather', 'feed-url');
        } catch (e) {
            return DEFAULT_FEED_URL;
        }
    }

    _refresh() {
        const message = Soup.Message.new('GET', this._feedUrl);

        this._httpSession.send_and_read_async(
            message,
            GLib.PRIORITY_DEFAULT,
            this._cancellable,
            (session, result) => {
                try {
                    const bytes = session.send_and_read_finish(result);

                    if (message.status_code === 200) {
                        const decoder = new TextDecoder('utf-8');
                        const xml = decoder.decode(bytes.get_data());
                        this._entries = this._parseRss(xml);
                    } else {
                        this._entries = null;
                    }
                } catch (e) {
                    if (this._cancellable.is_cancelled())
                        return;
                    log(`Weather: Error fetching feed: ${e.message}`);
                    this._entries = null;
                }

                if (!this._cancellable.is_cancelled())
                    this._updateUI();
            }
        );
    }

    _decodeEntities(text) {
        return text
            .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
            .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&deg;/g, '°')
            .replace(/&amp;/g, '&');
    }

    _extractTag(itemXml, tag) {
        const match = itemXml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
        if (!match)
            return '';

        let value = match[1].trim();
        const cdataMatch = value.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
        if (cdataMatch)
            value = cdataMatch[1];

        return this._decodeEntities(value.trim());
    }

    _parseRss(xml) {
        const match = /<item>([\s\S]*?)<\/item>/.exec(xml);
        if (!match)
            return [];

        const itemXml = match[1];
        return [{
            title: this._extractTag(itemXml, 'title'),
            summary: this._extractTag(itemXml, 'description')
        }];
    }

    // Finds the line starting with "Outside Temperature:" in the first
    // entry's description, rather than assuming it's always the first line:
    // when the station isn't reporting, weewx can reorder lines so that
    // "Inside Temperature: ..." comes first instead. Once found, the value
    // is the third space-delimited token, with any trailing ';' stripped
    // (the weewx template emits lines like "Outside Temperature: 21.3C;").
    _currentTemperature() {
        if (!this._entries || this._entries.length === 0)
            return null;

        const outsideLine = this._entries[0].summary
            .split('\n')
            .map(line => line.trim())
            .find(line => line.startsWith('Outside Temperature:'));
        if (!outsideLine)
            return null;

        const parts = outsideLine.split(' ');
        if (parts.length < 3)
            return null;

        return parts[2].replace(/;/g, '');
    }

    _addInfoRow(text, styleClass) {
        const label = new St.Label({
            text,
            style_class: styleClass
        });
        const item = new PopupMenu.PopupBaseMenuItem({reactive: false});
        item.add_child(label);
        this._menuSection.addMenuItem(item);
    }

    _updateUI() {
        const temperature = this._currentTemperature();
        this._label.text = temperature ? `🌡️ ${temperature}` : '🌡️ ???';

        this._menuSection.removeAll();

        if (!this._entries || this._entries.length === 0) {
            this._addInfoRow('No weather data available', 'popup-menu-item');
            return;
        }

        for (const entry of this._entries) {
            this._addInfoRow(entry.title, 'popup-menu-item weather-title');

            for (const line of entry.summary.split('\n')) {
                const text = line.trim().replace(/;/g, '');
                if (text)
                    this._addInfoRow(`  ${text}`, 'popup-menu-item');
            }

            this._menuSection.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        }
    }

    destroy() {
        if (this._timeout) {
            GLib.source_remove(this._timeout);
            this._timeout = null;
        }
        this._cancellable.cancel();
        this._httpSession.abort();
        super.destroy();
    }
});

export default class WeatherExtension extends Extension {
    enable() {
        this._indicator = new WeatherIndicator(this);
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}
