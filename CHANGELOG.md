# Changelog

All notable changes to Jellymorph. Versions follow [Semantic Versioning](https://semver.org/). The release notes on GitHub are also generated automatically from the commits.

## 1.12.1 – 2026-12-31

Every row can be paged with the mouse.

### Fixed

- **Arrows for the mouse where rows had none:** the episodes and the cast in Glass, the episodes and the "Top rated" row in Onyx, and the cast in Classic and Neon Grid could only be scrolled by keyboard, touch pad or touch. The arrows appear when the pointer is over the row, as everywhere else.
- **Series with many seasons:** with a mouse, the seasons in Classic, Neon Grid and Glass go into a second line instead of out of sight.

## 1.12.0 – 2026-12-31

Age ratings in their official colors, clearer format labels in one order, and a simpler start with Docker.

### New

- **Age ratings in the colors of the official labels,** in every theme: Germany (FSK and USK), United Kingdom, France, Spain, Italy, Canada, Australia and Brazil. The country is the one chosen in Jellyfin: most ratings carry it ("GB-15"), and for the others, such as "16", the server's setting decides. The labels of the USA and the Netherlands have no colors, so their ratings look as before.

### Changed

- **HD and SD instead of 1080p and 720p:** the resolution is now 8K, 4K, HD (from 1080p on) or SD (everything below), so files below 720p have a label too.
- **Format labels always in the same order,** as text and as logos: the resolution, Dolby Vision, HDR10+, HDR10, HLG, HDR, then Dolby Atmos, DTS:X, 7.1, 6.1 and 5.1. The settings list them the same way.
- **Hosting it yourself: enter the server once, in the app.** The Docker examples need no server address anymore. Jellymorph asks for it when you open it for the first time, on any device, and keeps it in the new volume at `/config`; every other device goes straight to the sign-in. This way also works on HTTPS and with the picture cache. Containers with `JELLYFIN_PROXY_TARGET` keep working as they are, and without the volume every browser asks for itself, as before.

## 1.11.2 – 2026-12-31

Nine fixes found in a review of the whole project.

### Fixed

- **Settings on several devices:** a change on one device no longer undoes what another one saved meanwhile.
- **Subtitles of large files** appear however long the server needs to extract them; before, they were given up after 20 seconds without a word. When they cannot be loaded, the player says so.
- **Finished episodes** no longer stay in "Continue watching" when their credits begin early and the next episode starts.
- **Play on a series** starts with the first real episode instead of a special, and never with an episode the server has no file for. The series page opens with the first season instead of the specials.
- **"Next episode automatically" switched off** stays off in the player after a reload and in films and episodes over ten minutes.
- **Deleting subtitles and pictures:** two quick clicks no longer remove the wrong file.
- **Edit dialogs** stay open when you select text and let go of the mouse outside, as do the details in Crimson.
- **Identifying titles, uploading pictures and other slow tasks** are no longer reported as failed after 20 seconds.
- **The title stage** keeps changing when you scroll away while a trailer loads.

### Security

- **The container's log no longer contains access keys.** With `JELLYFIN_PROXY_TARGET`, it recorded the addresses of streams together with the user's key. If you have passed on such a log, sign out the devices concerned in Jellyfin (_Dashboard → Devices_).

## 1.11.1 – 2026-12-31

The interface is as large as in 1.8.0 again.

### Changed

- **Sizes back to 1.8.0 in every theme:** 1.9.0 had made everything smaller to fit more titles on large screens. Text, buttons and pictures grow with the window again from 1920 pixels on, rows show fewer and larger cards, and the title stages are as high as before. The calmer look of Glass, the format labels and the recommendations stay.

## 1.11.0 – 2026-12-31

A home page that comes down to what to watch next, with recommendations that learn from you.

### New

- **Recommendations on the home page of every theme:** "For you", up to two rows "Because you watched …" or "Because you liked …", and "Discover". They are made on your device from your own library: from what you have watched, your favorites and your ratings. No other service takes part. Of a film series only the next part comes up, films for children and films for adults stay apart, and pornographic titles are never recommended. The titles change once a day instead of on every visit, so sleeping disks wake up as rarely as possible.
- **Thumbs up and thumbs down** on the detail pages of films and series, stored per user in Jellyfin. A title with a thumbs down no longer comes up, neither in the recommendations nor on the title stage or the picker wheel. Its closest relatives stay out of the recommendations too, unless they are closer to something you like. Pressing the thumb again takes the rating back.
- **A picture behind the picker wheel:** the backdrop of the title it stopped at, and one from your library before the first spin.
- For theme authors: the home areas `forYou`, `because` and `discover`, the option `layout.homeHidden` and the button `rating` on detail pages, with `rowTitle` and `RatingButtons` in the plugin interface. A plugin theme that draws its own home page but leaves the arrangement to Classic receives the new areas too; `rowTitle` writes their headings.

### Changed

- **The home page starts with less:** title picture, continue watching, next up and the recommendations. Library tiles, "New in …", favorites, collections and genres can be switched on with the eye in _Settings → Arrangement_. Cobalt and Constellation keep their tiles and Onyx its ranking, and on phones the library tiles stay, because the bar there has no room for the libraries. A home page you have arranged yourself keeps everything it showed.

## 1.10.0 – 2026-12-31

Logos instead of text for the format labels, with files of your own.

### New

- **Format logos:** administrators can choose logos for labels such as Dolby Vision, Dolby Atmos, HDR10 or DTS:X in _Settings → Format logos_, several files at once. They show in place of the text for every user, in every theme and in the color of the text around them. Jellymorph brings none along, because they are trademarks; labels without a logo stay text.

## 1.9.0 – 2026-12-30

A more compact, calmer look, and labels for what a file offers.

### New

- **Format labels** on the detail pages of every theme and on the title stages (except Crimson's, which shows no facts): 8K, 4K, 1080p, 720p, Dolby Vision, HDR10+, HDR10, HLG, Dolby Atmos, DTS:X, 7.1, 6.1 and 5.1, read from what Jellyfin found in the file, so a title only carries what it really has. A series shows the labels of the episode that "Play" starts. They replace the "4K · HDR" of before and can be moved or hidden under _Settings → Arrangement_ ("Picture and sound").
- For theme authors: `MediaItem.formats` with these labels.

### Changed

- **More titles instead of larger ones:** on large screens everything used to grow with the window; at 2560 pixels, pictures, text and buttons were a third larger than at 1920. They now keep their size up to there, and the space goes to more titles per row and more posters per line in the libraries. Title stages are lower in every theme, so the first row shows without scrolling. TV mode keeps its large type.
- **Glass** is calmer: a slim bar that turns into one sheet of frosted glass when scrolling, quiet tabs, smaller buttons and corners, whole cards in every row, a gentler lift, and on series pages the heading and the seasons on one line.

### Fixed

- 4:3 titles in 1080p, whose picture is only 1440 pixels wide, were labelled 720p.
- Neon Grid: a long episode title in the play button made series pages wider than narrow phones.

## 1.8.0 – 2026-12-23

A picker wheel for evenings when nobody can decide.

### New

- **Picker wheel**, the new entry "Random" in the navigation of every theme: choose the libraries that take part, or leave it at all of them, and spin. Every spin draws from all of their titles, each with the same chance, and brings other names onto the wheel, 24 at a time. "Unwatched only" leaves out what you have already watched and stays on for the next time. The title the wheel stops at shows its poster, facts and overview, ready to play. It works with mouse, touch, keyboard and remote control, and with reduced motion the title shows at once. Like every navigation entry it can be moved or hidden under _Settings → Arrangement_.
- For theme authors: the new slot `PickerPage`. Classic's wheel takes the colors of every theme, plugins included; the optional token `--wheel-tint` colors its segments.

### Fixed

- On narrow tablets in portrait, Moon's navigation ran into the search button. When the bar is too narrow, home, favorites and "Random" now move into the "More" menu too, after the libraries.
- The title stages of Moon, Cobalt, Onyx and Horizon became taller or shorter with the next title, and everything below them jumped. They now keep the height of their longest text.

## 1.7.0 – 2026-12-12

Desktop apps for Windows, macOS and Linux.

### New

- **Desktop apps** for Windows (x64), macOS (Apple Silicon) and Linux (x64, as an AppImage), attached to every release: the same interface and themes, with playback through mpv. Practically every file plays directly, HEVC and HDR (with tone mapping), DTS and TrueHD included; mpv draws every kind of subtitle itself, picture subtitles too, and switches audio tracks without a new stream. The apps talk to Jellyfin directly and need neither the container nor its proxy. The Windows setup installs for the current user, without administrator rights.
- In the desktop apps, the media keys of keyboards and headsets and the system's media controls (the Windows media overlay, macOS's Now Playing, the media widgets of Linux desktops) control the player, also while the app is in the background. F11 (Control-Command-F on macOS) switches the whole app to full screen, the window opens where it was left, and links that leave the app open in the browser.
- The README explains the first start on every system (SmartScreen, Gatekeeper, AppImage).

## 1.6.0 – 2026-10-26

A ninth theme: Moon.

### New

- Theme **Moon**, our second design of our own: comic panels under a pale moon. Loud yellow, red and cyan on a violet night, hard black ink, screen-print dots and small katakana decorations, with the fonts Anton and Chakra Petch. The stage is a title card with the titles of the day behind numbered tabs; a hazard stripe fills until the next one arrives with a short color-offset glitch. Buttons, tabs and cards are slanted panels with hard shadows that jump up on hover and focus, the libraries are crooked covers in four colors, and the detail pages show the episodes as comic strips. Reduced motion switches the automatic change and every glitch off.

## 1.5.0 – 2026-10-25

Your own themes as plugins.

### New

- **Plugin themes:** a complete theme of your own installs as a plugin in the mounted folder (`/custom/themes/<id>`) and appears in the settings next to the built-in themes, with the badge "Plugin". It follows the same contract as the built-in themes; every slot it leaves out is drawn by Classic in its colors. Plugins are off unless the operator sets `THEME_PLUGINS=true`, because a plugin is code that runs with every user's session. `DEFAULT_THEME` may name a plugin theme.
- **A public plugin interface, version 1:** plugins use the app's own React, translations and theme building blocks (links, pictures, Classic's components, text helpers, the hooks), served under `/plugin-api/v1/`. Within version 1 the interface only grows.
- **Starter template:** `jellymorph-theme-starter.zip` at every release (and `theme-starter/` in the repository) with an example theme, a build that maps the imports to the interface, the types of this version and a step-by-step guide.
- A theme that cannot be loaded (a broken plugin, or a lost connection) no longer breaks the app: Classic stands in and a message says so.

### Fixed

- Own style sheets (`<theme>.css`) for Cobalt and Onyx were not found by the development server.

## 1.4.1 – 2026-10-25

Fewer wake-ups for sleeping hard disks.

### New

- **Picture cache** (`IMAGE_CACHE`, with `JELLYFIN_PROXY_TARGET`): Jellymorph keeps every picture it got from Jellyfin in a volume and serves it from there, on every device, after restarts and while Jellyfin is down. Jellyfin, and the disks the artwork lies on, are asked only once per picture. See "Picture cache" in the README.

### Fixed

- Opening Jellymorph woke sleeping hard disks. The title stage chose new random titles on every visit, whose artwork Jellyfin often had never prepared in that size, so it read the originals from the disk. The stage now shows the titles of the day: the same all day on every device, new ones the next day.
- The trailer preview in the title stage is off by default: it played the trailer file from the disk a few seconds after opening the home page. It is switched off once for everybody (the setting is stored under a new name); switch it on again under _Settings → Trailer autoplay_ if you like it.

## 1.4.0 – 2026-10-25

An eighth theme: Onyx.

### New

- Theme **Onyx**: almost black with a cool blue shimmer, white main buttons and the Instrument Sans font. A fixed side panel with text on desktop and TV (search, home, the libraries as a section of their own, favorites, the profile at the foot), a bar at the bottom on phones. A very tall spotlight with a blue light edge that changes with dots and stops with the pause button. Rows of landscape cards with the title below, a ranked row of the best rated titles with large outlined numbers, and detail pages with season chips, the episodes as a sideways row of large stills (the next one scrolled into view), "More like this", the extras with the local trailer and the details.
- Two new home page areas in Onyx: **Top rated** (movies and series by community rating) and **Coming soon** (the next episodes of your series that Jellyfin already knows, with the day they air). Like every area they can be moved or hidden in the arrangement; themes that do not show them do not offer them there.

### Fixed

- Episodes that Jellyfin only knows from the metadata (not aired yet, or missing when "Display missing episodes" is switched on) no longer offer a play button that could only fail.

## 1.3.0 – 2026-10-25

A seventh theme: Cobalt.

### New

- Theme **Cobalt**: deep night blue with a cobalt accent and the Manrope font. A large title stage under a transparent bar, with a filmstrip of the featured titles: choose one directly, or watch the current one fill with a progress bar until the next one comes (paused while you look at the stage, stopped with the pause button, never with reduced motion). Rows of posters whose title and year appear with focus, continue watching and next up in landscape, the libraries as channel tiles right below the stage, and detail pages with the picture large on the right, a season pill and a list of episodes.

### Fixed

- Horizon and Constellation: in the details, a short fact next to a long one (for example the director next to many audio tracks) moved down to the middle of the row. Facts now start at the top.

## 1.2.1 – 2026-10-25

### Fixed

- Opening a detail page no longer wakes a sleeping hard disk with the artwork. Jellymorph asked for pictures in a quality that made Jellyfin send the original file (for backdrops and logos often stored next to the media) instead of its cached copy. Pictures now always come from Jellyfin's image cache after the first request, as in jellyfin-web.

## 1.2.0 – 2026-10-15

Make it your own: everybody arranges the home page, the navigation and the detail pages the way they like, and operators give Jellymorph their own colors and fonts.

### New

- **Arrangement** in the settings, for every theme: order and visibility of the home page areas (title picture, libraries, continue watching, "New in …", favorites, collections, genres), of the navigation and of the buttons and details on detail pages. Entries can be dragged by their handle or moved with the arrows (keyboard, remote control); every change is announced to screen readers. The arrangement applies on all of the user's devices.
- **Default for everybody:** administrators set an arrangement for everybody. It applies to every list a user has not arranged themselves, and it also reaches users added later.
- **Own colors, fonts and CSS** from a mounted folder `/custom`: `custom.css` for every theme, `<theme>.css` for one, fonts and pictures next to them. No exception in the Content Security Policy needed.

### Changed

- Every theme keeps its previous arrangement as its default. The one exception: in Crimson, Glass and Horizon the libraries now always follow the same rows instead of "the first two rows" (also when "Continue watching" is empty).
- New app icon: a play symbol cut into three purple facets on a dark violet square. Every theme tints the mark in its own colors.
- The README, this changelog, the documentation and the release notes are now in English. The app itself stays in German and English.

## 1.1.0 – 2026-10-14

Administration right inside Jellymorph: administrators look after their titles without switching to the Jellyfin interface.

### New

- An **"Edit"** menu on every detail page, in every theme, for administrators only:
  - **Identify:** search the metadata providers by title, year or an external ID and apply a match, optionally including its pictures.
  - **Edit metadata:** title, original title, sort title, year, dates, parental rating, ratings, tagline, overview, genres, tags, studios, external IDs and the lock against automatic changes.
  - **Pictures:** per picture type (poster, backdrop, logo, thumbnail, banner, clear art) apply a picture from the providers, upload your own or delete one.
  - **Subtitles:** search the server's subtitle providers and download, upload your own files (SRT, VTT, ASS, SSA) and delete external subtitles.
  - **Refresh metadata:** scan for new and changed files, fill in missing metadata or replace all of it, optionally the pictures too.
  - **Delete:** delete the item including its files (only with the right to delete), then go back to the previous page.
- **"Scan library"** on the library page.
- **"Server administration"** in the profile menu opens Jellyfin's dashboard in a new tab.
- Demo mode: Alex (administrator) can try all of this; changes last until the page is reloaded.

### Changed

- Content Security Policy: pictures may come from any HTTPS address. The browser loads the picture suggestions of the metadata providers directly from their sites.

### Fixed

- Overviews with HTML from the metadata showed line breaks as `<br>`. They now become paragraphs.
- Long overviews are cut to four lines, "Show more" expands them. Audio and subtitle tracks are listed one below the other, after three entries "+ n more" continues.
- Studios and directors are listed one below the other as well and cut after three entries.
- Jellyfin's library pictures already contain the name; the themes no longer write it over them a second time.
- The jump bar of the library puts the chosen letter at the top edge instead of the bottom.
- With many libraries the navigation ran over the edge. Whatever does not fit is now in a "More" menu; home, search and favorites always stay visible.
- Glass on phones: the logo link had no name for screen readers.
- Crimson: after closing the details, the focus occasionally landed on another link to the same title (e.g. in the hero) instead of the card that had opened them. The details now remember the clicked link.
- Language lists showed only the code (e.g. "aa") for languages the browser has no translation for, instead of the name.

## 1.0.0 – 2026-10-14

The first stable version: six themes, the full feature set and a tested Docker image.

### New

- Accessibility checks of every page in every theme (library, collection, genre, person, favorites, search, settings, player with an open menu), also in the light scheme of Classic and Glass.
- Pictures of every theme in the README (`npm run readme-shots`), plus this changelog.

### Improved

- Horizon and Constellation: nothing jumps any more once the hero titles have loaded. The placeholder now has the full height including the dots (layout shift from 0.05 down to 0.001).
- Constellation: the side bar sits at the top instead of the middle, so libraries loaded later no longer move the entries above them. The logo of the current banner loads with priority.
- Horizon: the unfolded card also fits in smaller windows (e.g. 1280 px). Before, the details button and the rating stuck out of the card.
- Accessibility (WCAG 2.5.3, visible label in the name): Neon Grid's profile button is now named the way it is labeled ("Operator …"), Constellation's banners carry their visible text as their name, and the initials in the avatar no longer count as a label.

### Fixed

- Demo mode: genre pages showed "Not found", because the demo server did not find genres by their ID.

## 0.10.0 – 2026-10-13

- Theme **Constellation**: a starry sky, an expanding icon rail, a banner carousel, glowing tiles for libraries and collections, detail pages with sections.

## 0.9.0 – 2026-10-13

- Theme **Horizon**: a bar with text links, a carousel with side arrows, 16:9 cards that unfold, detail pages with tabs.
- The Docker image is built without Docker Hub (pull limit and outages).

## 0.8.0 – 2026-10-09

- Theme **Glass**: frosted glass, a full-screen carousel, cards with tilt and light reflection, light and dark mode.
- README with logo and status badges.

## 0.7.0 – 2026-10-09

- Theme **Crimson**: profile picker, preview cards, details as a sheet above the page, trailer in the hero.

## 0.6.0 – 2026-10-08

- Theme **Neon Grid**: a HUD interface with a grid, glitch effects, a boot sequence, a terminal search and optional UI sounds.

## 0.5.0 – 2026-10-08

- Docker image for amd64 and arm64 with nginx, entrypoint, proxy to Jellyfin, a strict CSP and a health check, a Docker Compose example, the release workflow, a PWA manifest.

## 0.4.0 – 2026-10-08

- Theme system with a registry, fallback to Classic, switching without a reload and a live preview.
- Settings, stored per user on the Jellyfin server.
- Arrow key and remote control navigation, TV mode.

## 0.3.0 – 2026-10-08

- Player: direct play and HLS, audio and subtitle tracks, quality, trickplay, skipping intro and credits, next episode, progress reporting to Jellyfin.

## 0.2.0 – 2026-10-07

- All content pages in the Classic theme: home, libraries, details, series, search, favorites.

## 0.1.0 – 2026-10-07

- Foundation, sign-in (server, profiles, password, Quick Connect), demo mode with a mock server, German and English.
