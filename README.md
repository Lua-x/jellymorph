<p align="center">
  <img src="public/favicon.svg" width="88" height="88" alt="" />
</p>

<h1 align="center">Jellymorph</h1>

<p align="center">
  A self-hosted web client for <a href="https://jellyfin.org">Jellyfin</a> with interchangeable themes.<br />
  Every theme brings its own way of using the app: layout, navigation, cards, detail pages,
  player and motion – in the browser, on the phone and on the TV.
</p>

<p align="center">
  <a href="https://github.com/Lua-x/jellymorph/actions/workflows/release.yml?query=branch%3Amain"><img src="https://img.shields.io/github/actions/workflow/status/Lua-x/jellymorph/release.yml?branch=main&event=push&label=CI&logo=github" alt="CI" /></a>
  <a href="https://github.com/Lua-x/jellymorph/releases"><img src="https://img.shields.io/github/v/release/Lua-x/jellymorph?include_prereleases&label=release" alt="Release" /></a>
  <a href="https://github.com/Lua-x/jellymorph/pkgs/container/jellymorph"><img src="https://img.shields.io/badge/image-ghcr.io-2496ed?logo=docker&logoColor=white" alt="Docker image on ghcr.io" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="License: AGPL-3.0" /></a>
</p>

> **Version 1.11:** a home page that comes down to what to watch next, with recommendations that learn from what you have watched and from your thumbs up and down, next to nine themes and your own as plugins, labels for what a file offers in picture and sound (4K, Dolby Vision, Dolby Atmos …), a picker wheel for evenings when nobody can decide, desktop apps for Windows, macOS and Linux that play through mpv, administration of single titles for administrators and your own arrangement and styling. What changed is in the [changelog](CHANGELOG.md).

## Themes

A theme is more than a color scheme: each one arranges navigation, home page, cards, detail pages and player differently and moves differently. You switch in the settings, without a reload and with a live preview. The choice is stored per user and applies on every device.

### Classic

Plain and clear, the foundation of all other themes. Light and dark.

<p>
  <img src="docs/screenshots/classic-home.jpg" width="49%" alt="Classic: home page" />
  <img src="docs/screenshots/classic-series.jpg" width="49%" alt="Classic: a series with seasons and episodes" />
</p>

### Neon Grid

The project's own design: a futuristic HUD with neon light, a perspective grid, glitch effects, a boot sequence at sign-in and a terminal-style search.

<p>
  <img src="docs/screenshots/neon-grid-home.jpg" width="49%" alt="Neon Grid: home page with HUD bar and grid" />
  <img src="docs/screenshots/neon-grid-movie.jpg" width="49%" alt="Neon Grid: a movie as a dossier with data fields" />
</p>

### Crimson

Big cinema: a full-bleed hero with trailer preview, rows with preview cards, details as a sheet above the page and a profile picker with large tiles.

<p>
  <img src="docs/screenshots/crimson-home.jpg" width="49%" alt="Crimson: home page with a large hero" />
  <img src="docs/screenshots/crimson-preview.jpg" width="49%" alt="Crimson: enlarged preview card in a row" />
</p>

### Glass

Calm frosted-glass surfaces, a carousel over the full width and cards that lift on focus and tilt towards the pointer. Light and dark.

<p>
  <img src="docs/screenshots/glass-home.jpg" width="49%" alt="Glass: home page with a wide carousel" />
  <img src="docs/screenshots/glass-series-light.jpg" width="49%" alt="Glass in the light scheme: episodes of a series" />
</p>

### Horizon

Clear 16:9 rows, cards that unfold downwards on focus and detail pages with tabs for episodes, related titles and details.

<p>
  <img src="docs/screenshots/horizon-home.jpg" width="49%" alt="Horizon: home page with carousel and arrows" />
  <img src="docs/screenshots/horizon-card.jpg" width="49%" alt="Horizon: unfolded card with actions and description" />
</p>

### Constellation

A starry sky as background, an icon rail that expands on focus, banners with their neighbors peeking in and large glowing tiles for libraries and collections.

<p>
  <img src="docs/screenshots/constellation-home.jpg" width="49%" alt="Constellation: home page with banners and tiles" />
  <img src="docs/screenshots/constellation-series.jpg" width="49%" alt="Constellation: a series with a row of episodes" />
</p>

### Cobalt

Deep night blue, a large title stage with a filmstrip of the featured titles below it, rows of posters and the libraries as channel tiles. Detail pages show the picture large on the right and the episodes as a list.

<p>
  <img src="docs/screenshots/cobalt-home.jpg" width="49%" alt="Cobalt: title stage with filmstrip and channel tiles" />
  <img src="docs/screenshots/cobalt-series.jpg" width="49%" alt="Cobalt: a series with the season pill and its episodes" />
</p>

### Onyx

Almost black with a cool blue shimmer, a side panel with text, a very tall spotlight with a blue light edge, a ranked row of the best rated titles and the upcoming episodes of your series. Detail pages choose seasons with chips and show the episodes as a sideways row of large stills.

<p>
  <img src="docs/screenshots/onyx-home.jpg" width="49%" alt="Onyx: side panel and the tall spotlight" />
  <img src="docs/screenshots/onyx-series.jpg" width="49%" alt="Onyx: a series with season chips and a row of episodes" />
</p>

### Moon

Our second design of our own: comic panels under a pale moon. Loud yellow, red and cyan on a violet night, hard black ink and screen-print dots, a title card with numbered tabs, slanted buttons and cards that jump up with a glitch.

<p>
  <img src="docs/screenshots/moon-home.jpg" width="49%" alt="Moon: the title card with numbered tabs" />
  <img src="docs/screenshots/moon-series.jpg" width="49%" alt="Moon: a series with its episodes as comic strips" />
</p>

The pictures show the demo mode with made-up titles and generated artwork.

## Features

- **Sign-in:** several servers, profile picker, password or Quick Connect. Only the access token is stored, never the password.
- **Home page:** what to watch next: continue watching, next up and recommendations. Your libraries as tiles, new titles per library, favorites, collections and genres are there too and can be switched on in the settings; Onyx adds the best rated titles and the upcoming episodes.
- **Recommendations:** "For you", "Because you watched …" and "Discover", made on your device from your own library: from what you have watched, your favorites and your thumbs up and down on the detail pages. No other service takes part. A title with a thumbs down no longer comes up, neither there nor on the title stage or the picker wheel. Jellyfin stores the ratings per user.
- **Libraries:** a fast grid even with thousands of titles, sorting, filters (genre, year, watched, favorites) and an A–Z jump bar.
- **Details and series:** cast, audio and subtitle tracks, trailers, seasons, episodes with progress, the next episode highlighted. Live search, grouped by type.
- **Format labels:** the title stage and the detail pages say what the file really offers: 8K, 4K, HD (1080p) or SD (anything below), then Dolby Vision, HDR10+, HDR10, Dolby Atmos, DTS:X, 7.1 or 5.1, always in this order. As text, or with logos that an administrator chooses (see below).
- **Age ratings** in the colors of the country's official labels: Germany (FSK and USK), United Kingdom, France, Spain, Italy, Canada, Australia and Brazil. The country is the one chosen in Jellyfin. The labels of the USA and the Netherlands have no colors, so their ratings stay plain.
- **Picker wheel:** for evenings when nobody can decide. Choose the libraries that take part, spin, and play the title the wheel stops at. Every spin draws from all of their titles, or only from those you have not watched yet.
- **Player:** plays directly where the browser can, otherwise through HLS transcoding. Audio and subtitle choice (picture subtitles are burned in), quality, speed, full screen, picture-in-picture, preview thumbnails on the timeline, "Skip intro", next episode with countdown. Progress goes back to Jellyfin, so "Continue watching" is right on every device.
- **Administration (for administrators):** an "Edit" menu on every detail page: identify, edit metadata, choose, upload or delete pictures, search, upload or delete subtitles, refresh metadata, delete the item. Plus "Scan library" and a link to Jellyfin's dashboard in the profile menu (you sign in there once with your Jellyfin account). Other users see none of this.
- **Arrangement:** order and visibility of the home page areas, the navigation and the buttons and details on detail pages, by dragging or with the arrow keys. Administrators set a default for everybody; own arrangements take precedence.
- **Own styling:** your own colors, fonts and CSS per theme from a mounted folder, and whole themes of your own as plugins (see below).
- **Input:** mouse, touch, keyboard and remote control. On TVs a TV mode with larger type and an adjustable overscan margin, in 1080p and 4K.
- **Accessibility:** contrast according to WCAG AA, focus at least as clear as hover, reduced motion on request or by system setting. Every page of every theme is checked automatically with axe.
- **Languages:** German and English.
- **Operation:** a small Docker image for amd64 and arm64 that runs without root and read-only, with a strict Content Security Policy.
- **Desktop apps:** the same interface as an app for Windows, macOS and Linux, with playback through mpv (see below).

## Running with Docker

The image is available for `linux/amd64` and `linux/arm64` (e.g. Raspberry Pi 4/5):

```bash
docker run -d --name jellymorph -p 8080:8080 \
  -v jellymorph-config:/config \
  --read-only --tmpfs /tmp --cap-drop ALL \
  ghcr.io/lua-x/jellymorph:latest
```

Open `http://<host>:8080` and enter the address of your Jellyfin server, e.g. `http://192.168.1.10:8096`. You do this once, on any device; every other device shows the sign-in right away. A complete Docker Compose example is in [docker-compose.yml](docker-compose.yml).

### Variables

| Variable                | Purpose                                                                                                                                                      | Default      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| `JELLYFIN_PROXY_TARGET` | Address of your Jellyfin server. Set it when you would rather not enter it in the app.                                                                       | empty        |
| `JELLYFIN_URL`          | Server address pre-filled at sign-in. The browser connects directly.                                                                                         | empty        |
| `LOCK_SERVER`           | `true`: the address from `JELLYFIN_URL` is fixed and cannot be changed in the app.                                                                           | `false`      |
| `DEFAULT_THEME`         | Theme for users without a choice of their own: `default` (Classic), `neon-grid`, `crimson`, `glass`, `horizon`, `constellation`, `cobalt`, `onyx` or `moon`. | `default`    |
| `APP_TITLE`             | Name in the browser tab and when installed as an app                                                                                                         | `Jellymorph` |
| `DEMO_MODE`             | `true`: a demo with made-up data, without any Jellyfin server                                                                                                | `false`      |
| `IMAGE_CACHE`           | Keeps pictures in a volume, so Jellyfin is asked only once per picture: `true` (up to 5 GB), a size such as `10g` or `500m`, or `false` (see below).         | `false`      |
| `THEME_PLUGINS`         | `true`: load plugin themes from `/custom/themes` (see "Plugin themes" below).                                                                                | `false`      |

Changes need no new build: adjust the variable, restart the container. Invalid values, such as a typo in the theme name, stop the container with a message in the log (`docker logs jellymorph`) that names the variable.

### Choosing the server

- **In the app (default):** the first time you open Jellymorph, it asks for the address of your server and keeps it in the volume at `/config`, for every device. Jellymorph connects to Jellyfin from its container, so enter an address that is reachable from there: the one in your network, or the name of the container in a shared Docker network, not `localhost`. Whoever opens Jellymorph first chooses the server, so do it right after the first start. To choose another one later: `docker exec jellymorph rm /config/server`, then `docker restart jellymorph`.
- **With `JELLYFIN_PROXY_TARGET`:** the same, but the address is in the configuration. It takes precedence over the one entered in the app.
- **Each device for itself:** without a volume at `/config`, every browser asks for the address and remembers it on its own. You can then add further servers and switch between them. The browser connects to Jellyfin directly, so every device needs to reach that address, and if Jellymorph runs on HTTPS, Jellyfin has to be reachable over HTTPS too.
- **With `JELLYFIN_URL`:** the address is already filled in when the app asks for it; with `LOCK_SERVER` it is fixed.

With the first two, Jellyfin appears under the same address as Jellymorph. The browser may then only talk to Jellymorph itself. The container also starts while Jellyfin is not running yet, and it finds a restarted Jellyfin container again on its own. In Kubernetes, give the full DNS name (e.g. `http://jellyfin.media.svc.cluster.local:8096`), because nginx does not know search domains.

### Picture cache (sleeping disks)

If the artwork of your media lies on hard disks that go to sleep, every picture Jellyfin has not prepared in that size before wakes them up, even when you only browse. With `IMAGE_CACHE` Jellymorph keeps every picture it got from Jellyfin in a volume and serves it from there from then on: after a restart, on every device, and while Jellyfin is down. A picture that changes in Jellyfin gets a new address, so the cache never shows outdated artwork.

```yaml
services:
  jellymorph:
    image: ghcr.io/lua-x/jellymorph:latest
    restart: unless-stopped
    ports:
      - '8080:8080'
    environment:
      IMAGE_CACHE: 10g
    volumes:
      - jellymorph-config:/config
      - jellymorph-cache:/cache

volumes:
  jellymorph-config:
  jellymorph-cache:
```

- It needs the volume at `/config` or `JELLYFIN_PROXY_TARGET`: when each device connects for itself, the browser loads pictures straight from Jellyfin and never passes Jellymorph.
- Use named volumes as above; Docker gives them the right owner by itself. A host folder (`./cache:/cache`, `./config:/config`) has to belong to UID 101 (`sudo chown 101 cache`), otherwise the container stops with a message.
- On a NAS (Synology, UGREEN, QNAP …) it is easier to keep the folder yours and run the container as your own user: add `user: '1000:10'` to the service, with the two numbers `uid` and `gid` that `id` shows when you are signed in over SSH. Your folders then need no other owner, and you can still clear them yourself.
- Pictures nobody asked for in a year are removed, and when the cache is full, the ones used least recently make room. The response header `X-Cache-Status` (`MISS`, `HIT`) shows where a picture came from.
- Each picture is still read from the disk once. The title stage and the recommendations on the home page therefore change their titles once a day instead of on every visit, and the trailer in the stage is off unless you switch it on.

### HTTPS, installing as an app and security

- For HTTPS, put a reverse proxy (e.g. Caddy, Traefik or nginx) in front of the container. Only with HTTPS (or on `localhost`) can Jellymorph be installed as an app from the browser menu, and only then does the demo mode run on other devices too.
- Jellymorph runs as an unprivileged user (UID 101) and only writes to `/tmp` and its volumes (`/config`, and `/cache` with `IMAGE_CACHE`), which is why `--read-only` and `--cap-drop ALL` work. The container sets a strict Content Security Policy and further security headers. Pictures may come from any HTTPS address, because the picture suggestions of metadata providers (e.g. TMDB) load directly from their sites.
- Health check: `GET /healthz` answers `ok`. The image comes with a matching `HEALTHCHECK`.
- So that Jellyfin sees the real client addresses behind the proxy, you can add the address of the Jellymorph container in Jellyfin under _Networking → Known proxies_.

### Image tags

| Tag            | Contents                                                       |
| -------------- | -------------------------------------------------------------- |
| `latest`       | newest stable version                                          |
| `1.2.3`, `1.2` | a specific version, or the newest patch version                |
| `1`            | newest version with the same major version (from 1.0)          |
| `edge`         | every state of `main` after a passing CI, not for everyday use |

## Desktop apps

Jellymorph also comes as an app for Windows, macOS and Linux: the same interface and themes, with playback through [mpv](https://mpv.io). It plays practically every file directly (HEVC and HDR with tone mapping, DTS, TrueHD), draws every kind of subtitle itself instead of burning it in, and switches audio tracks without a new stream. The app talks to your Jellyfin server directly; it needs neither the container nor its proxy.

Every [release](https://github.com/Lua-x/jellymorph/releases) carries the apps:

| System                            | File                                         | First start                                                                                                                                                                                                                                                                                                                           |
| --------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows 10 or 11 (x64)            | `Jellymorph-<version>-windows-x64-setup.exe` | Installs for your user, without administrator rights. As long as the setup is not signed, SmartScreen warns about it: _More info → Run anyway_.                                                                                                                                                                                       |
| macOS 15 or newer (Apple Silicon) | `Jellymorph-<version>-macos-arm64.dmg`       | Drag Jellymorph into _Applications_. The app is not notarized yet, so macOS refuses the first start; then choose _Open Anyway_ under _System Settings → Privacy & Security_.                                                                                                                                                          |
| Linux (x64, glibc 2.39 or newer)  | `Jellymorph-<version>-linux-x86_64.AppImage` | Make the file executable (`chmod +x`) and start it. Without FUSE on the system, start it with `--appimage-extract-and-run`. Ubuntu 24.04 and newer block the sandbox of the web view for apps outside the package manager: if the app closes at once, start it with `QTWEBENGINE_DISABLE_SANDBOX=1` (this switches that sandbox off). |

On the first start you enter your server's address, as in the browser. After that:

- The media keys of your keyboard and headset and the system's media controls (the Windows media overlay, macOS's Now Playing, the media widgets of Linux desktops) play, pause, stop and skip to the next episode, also while the app is in the background.
- F11 (Control-Command-F on macOS) switches the whole app to full screen. The window opens again where you left it.
- Links that leave Jellymorph, such as the server administration, open in your browser.

How the apps are built is described in [docs/desktop.md](docs/desktop.md).

## Trying it without a server (demo mode)

With Docker:

```bash
docker run --rm -p 8080:8080 -e DEMO_MODE=true ghcr.io/lua-x/jellymorph:latest
```

Or from the source:

```bash
npm install
npm run dev
```

Without `JELLYFIN_DEV_URL` the app starts with a built-in mock server and made-up sample data. The password of all demo profiles is `demo`. Quick Connect codes are approved automatically after a few seconds.

In demo mode every title plays the same 60-second clip, with intro, credits, chapters, subtitles and preview thumbnails. It lets you try every player feature: direct play, HLS, switching tracks, "Skip intro" and the next episode.

## Settings and input

Jellymorph stores theme, color scheme, language, motion and the trailer preview per user on the Jellyfin server, so they apply on every device. Audio and subtitle language, subtitle mode and "Play next episode automatically" live in your Jellyfin account and also apply to the other Jellyfin apps. Streaming quality, input mode and overscan stay on the device.

Everything works with mouse, touch, keyboard or remote control: the arrow keys move the focus, Enter selects, Esc or the back key goes back. On TVs Jellymorph switches to the TV mode with larger type and an adjustable overscan margin by itself. It can also be switched on permanently in the settings.

## Own styling

### Arrangement

In _Settings → Arrangement_ you choose which areas the home page shows (title picture, continue watching, next up, recommendations, libraries, "New in …" per library, favorites, collections, genres), which entries the navigation has and which buttons and details the detail pages show, each in your order. Drag an entry by its handle into place or use the arrows (keyboard, remote control); the eye hides it or brings it back; some home page areas are off from the start. The arrangement applies on all your devices and in every theme. Whatever you leave alone follows the theme.

Administrators can switch to _Everybody (default)_. The default applies to everybody who has not arranged a list themselves. When saved, Jellymorph copies it into the Jellyfin settings of every user; users added later receive it as soon as an administrator opens Jellymorph.

### Logos for the format labels

Jellymorph brings no logos along, because they are trademarks. If you have the files, administrators can choose them in _Settings → Format logos_: SVG, PNG or WebP with a transparent background, 64 KB at most, named after the label, for example `4k.svg`, `dolby-vision.svg`, `dolby-atmos.svg`, `hdr10plus.svg` or `dts-x.svg`. They then take the place of the text for every user and in every theme, in the color of the text around them, so only their shape counts. Labels without a logo stay text.

### Own colors, fonts and CSS

Mount a folder to `/custom` (read-only is enough):

```yaml
volumes:
  - ./custom:/custom:ro
```

- `custom.css` applies to every theme, `<theme>.css` to one: `default.css` (Classic), `neon-grid.css`, `crimson.css`, `glass.css`, `horizon.css`, `constellation.css`, `cobalt.css`, `onyx.css`, `moon.css`.
- Put fonts and pictures next to them (e.g. `custom/fonts/`) and refer to them relatively.
- Jellymorph serves only CSS, fonts (woff2, woff, ttf, otf) and pictures from the folder. Changes to existing files apply on the next page load, new files after a restart of the container.

The easiest way is to override the design tokens, the CSS variables of the themes (list in [docs/themes.md](docs/themes.md#4-tokens-and-scoping)). The attributes `data-theme`, `data-color-scheme` and `data-device` on the `<html>` element are stable too; the class names of the components are generated at build time and change with every version.

```css
/* custom/custom.css: an own font for every theme */
@font-face {
  font-family: 'My Font';
  src: url('fonts/my-font.woff2') format('woff2');
}

[data-theme] {
  --font-body: 'My Font', system-ui, sans-serif;
}

/* custom/crimson.css: another accent for Crimson */
[data-theme='crimson'] {
  --color-accent: #e0a100;
}
```

Keep an eye on contrast with your own colors; the checks of the themes only cover their own values.

### Plugin themes

A whole theme of your own (layout, cards, stage, anything a built-in theme can change) installs as a plugin. Every release carries a starter template, `jellymorph-theme-starter.zip`, with an example theme and a step-by-step guide; it is also in [theme-starter/](theme-starter/README.md).

1. Build the theme (`npm install`, `npm run build` in the template) and copy its folder into `themes/` of your mounted folder, e.g. `custom/themes/sunset/`.
2. Switch plugins on and restart the container:

   ```yaml
   environment:
     THEME_PLUGINS: 'true'
   volumes:
     - ./custom:/custom:ro
   ```

3. The theme appears under _Settings → Theme_ with the badge "Plugin". `DEFAULT_THEME` may name it too.

- **Only install themes you trust.** A plugin theme is code that runs in every user's browser with that user's session, like Jellymorph itself. That is why only whoever controls the container can install one, and only with `THEME_PLUGINS=true`; without it, Jellymorph serves no code from the mounted folder.
- The container log lists the plugin themes it found. A folder name that does not fit or a missing `theme.json` stops the container with a message; a theme for a newer plugin interface, or one that fails to load, is left out with a message in the browser console, and Classic stands in.
- How to build one is in [docs/themes.md](docs/themes.md#12-plugin-themes).

## Development with a real Jellyfin server

1. Copy `.env.example` to `.env.local`. The file is not checked in.
2. Set `JELLYFIN_DEV_URL` to your server, e.g. `http://192.168.1.10:8096`.
3. Run `npm run dev`. The dev server forwards `/jellyfin` to your server, so there are no CORS problems.

Jellyfin 10.10 and later is supported, including 12.x.

## Commands

| Command                              | Purpose                                                              |
| ------------------------------------ | -------------------------------------------------------------------- |
| `npm run dev`                        | Development server                                                   |
| `npm run build`                      | Production build into `dist/`                                        |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript                                                  |
| `npm test`                           | Unit and integration tests (Vitest, MSW)                             |
| `npm run test:e2e`                   | End-to-end tests against the build in demo mode (Playwright)         |
| `npm run shots`                      | Review screenshots in four resolutions into `artifacts/screenshots/` |
| `npm run previews`                   | Render the theme preview pictures for the theme picker again         |
| `npm run readme-shots`               | Pictures for this README into `docs/screenshots/`                    |
| `npm run check:bundle`               | Check the size budget of the base bundle (250 KB gzip)               |
| `node scripts/build-starter.ts`      | Build the example plugin theme into the test fixtures                |
| `node scripts/pack-starter.ts`       | Prepare the starter template as the release ZIP carries it           |
| `node scripts/record-demo-clip.ts`   | Record the demo clip again (takes a minute)                          |
| `node scripts/render-icons.ts`       | Render the app icons from `public/favicon.svg` again                 |
| `docker build -t jellymorph .`       | Build the image locally                                              |

[docs/architecture.md](docs/architecture.md) describes the architecture, [docs/themes.md](docs/themes.md) how to build a theme.

## Notes

The themes take their cues from common streaming interfaces. Jellymorph is not affiliated with the providers of these services and claims no trademark rights. Jellymorph is also an unofficial client and not a project of the Jellyfin team. The names of picture and sound formats (such as Dolby Vision, Dolby Atmos and DTS:X) are trademarks of their owners; the app only uses them to say what a file contains.

## License

[AGPL-3.0](LICENSE)
