# GNOME Shell Weather Extension

A GNOME Shell extension that displays the current temperature and forecast
from a [weewx](https://weewx.com/) RSS feed in your desktop panel. Converted
from the original [Argos](https://github.com/p-e-w/argos) script,
`weather.py`, to a native extension so it no longer depends on Argos.

## Features

- **Panel Indicator**: Shows the current temperature (e.g. `🌡️ 21.3C`)
- **Popup Menu**: Click the indicator to see the full forecast feed
- **Auto-Refresh**: Automatically refetches the feed every 5 minutes
- **Configurable Feed URL**: Point at any weewx (or compatible) RSS feed

## Requirements

- GNOME Shell 49 or 50
- Network connectivity to the configured weather feed

## Installation

```bash
./install.sh
```

This copies the extension into
`~/.local/share/gnome-shell/extensions/weather@dcritch.github.com` and seeds
`~/.config/gnome-weather/config.ini` from `config.ini.example` (only if that
file doesn't already exist).

Then restart GNOME Shell (log out/in on Wayland, or `Alt+F2` then `r` on X11)
and enable the extension:

```bash
gnome-extensions enable weather@dcritch.github.com
```

## Configuration

Edit `~/.config/gnome-weather/config.ini`:

```ini
[weather]
feed-url=http://weather.xana.du/weewx/rss.xml
```

If the config file is missing or unreadable, the extension falls back to the
default feed URL above. Changes take effect the next time the extension
refreshes or reloads (or immediately if you click "↻ Refresh").

## Usage

- The panel shows the current temperature, or `🌡️ ???` if the feed can't be
  reached.
- Click the indicator to open the menu and see the full list of forecast
  entries from the feed.
- Click the site link at the top of the menu to open the weather site in your
  browser.
- Click "↻ Refresh" to immediately refetch the feed.

## Troubleshooting

```bash
# Check installed files
ls ~/.local/share/gnome-shell/extensions/weather@dcritch.github.com/

# Watch GNOME Shell logs
journalctl -f -o cat /usr/bin/gnome-shell | grep -i weather

# Verify the extension is enabled
gnome-extensions list --enabled
```

## Changelog

### Version 1.0
- Initial release, converted from the `weather.py` Argos script
- Configurable feed URL via `~/.config/gnome-weather/config.ini`
- Auto-refresh every 5 minutes

## Development

This extension's conversion from the original Argos script was assisted by
[Claude](https://claude.com/claude-code).
