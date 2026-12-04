# steam-dualsense-info

Adds a DualSense panel to Steam store pages, using data from [PCGamingWiki](https://www.pcgamingwiki.com).

It shows adaptive triggers, haptic feedback, light bar, motion sensors, speaker, button prompts, supported controller models, connection type and Steam Input. Hover a value to read the wiki's notes, e.g. "haptics only work wired with Steam Input off".

Data is read live from the game's PCGamingWiki page and cached for 12 hours.

## Install

### Browser

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. Open [steam-dualsense-info.user.js](https://github.com/ParsaBan/steam-dualsense-info/releases/latest/download/steam-dualsense-info.user.js) and click Install.

The script updates itself from the latest release.

### Steam client

Requires [Millennium](https://steambrew.app).

1. Download `steam-dualsense-info.star` from [Releases](https://github.com/ParsaBan/steam-dualsense-info/releases).
2. Put it in `<Steam folder>\millennium\plugins\`.
3. Restart Steam, then enable DualSense Info under Steam > Millennium > Plugins.

The plugin only adds a block to store pages. Steam updates shouldn't break it.

When a new release is out, the panel shows an "Update available" link. Download the new `.star` and replace the old one.

## Missing or wrong data

The panel shows whatever PCGamingWiki has. If a game is missing info or has it wrong, fix it on the wiki using the Edit link in the panel.

Mic support isn't tracked by PCGamingWiki, so it isn't shown.

## Development

```
npm test
npm run build        # builds dist/steam-dualsense-info.user.js
cd millennium && npm install && npm run build   # packs and installs into Millennium
```

- `src/core.js` parses the wiki and draws the panel. Both versions share it.
- `src/userscript.js` fetches with `GM_xmlhttpRequest`. Steam's CSP blocks a plain `fetch`.
- `millennium/` fetches through a Lua backend for the same reason.

Commit the rebuilt `dist/` with your changes. Keep the version in `package.json` and `millennium/millennium.toml` the same. Pushing a `v*` tag publishes a release.

## License

MIT
