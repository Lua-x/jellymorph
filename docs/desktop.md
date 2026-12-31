# Desktop apps (phase 19)

Status: **approved 2026-12-10 (Qt), in progress.** Step 19.1 (shell) is done; decisions move into CLAUDE.md §12.

## 1. Goal

Jellymorph as an installable app for Windows, macOS and Linux (user decision 2026-12-10; apps for the other platforms follow later). Interface, themes and settings are the same as in the web app. Playback runs through **mpv** instead of the browser, so almost every file plays directly: MKV, HEVC, AV1, DTS and TrueHD audio, PGS and styled ASS subtitles. Jellyfin then rarely has to transcode.

Downloads: a setup program for Windows, a `.dmg` for macOS and an AppImage for Linux, attached to the same GitHub release as the container image, with the same version.

## 2. Architecture

```
┌──────────────── app window (Qt 6) ─────────────────┐
│  WebEngineView: the bundled web app (themes, UI)   │  ← transparent while a video plays
│  MpvItem: libmpv render API → OpenGL               │  ← the video, below the web view
└────────────────────────────────────────────────────┘
      ▲ QWebChannel: object `player` (load, play, seek, tracks, events)
```

- **Shell:** Qt 6 (C++) with Qt Quick, Qt WebEngine (Chromium) and Qt WebChannel, plus libmpv. This is the architecture of Jellyfin's own desktop client (jellyfin-desktop, "built with Qt WebEngine and libmpv"). We take the approach, not its code (GPL-2.0).
- **One window:** mpv draws through its render API into a Qt Quick item; the web view lies above it and is transparent during playback. The themes' `PlayerOverlay` stays HTML on top of the native video, so every theme keeps its player. Both layers live in the same window, which works on Windows, macOS, X11 and Wayland.
- **The web app is bundled** (a desktop build of `dist/`) and served from a custom scheme (`app://jellymorph/`), without a local web server. There is no nginx, so no proxy and no picture cache volume: the app talks to Jellyfin directly, like the web app without `JELLYFIN_PROXY_TARGET` does today. Pictures stay in Qt WebEngine's persistent HTTP cache.
- **The system's media controls** (`SystemMedia`, one implementation per system: SystemMediaTransportControls on Windows, the Now Playing center on macOS, MPRIS on Linux) show the title and pass media keys, headset buttons and the system's media overlay on to the page, also while the app is in the background. The page hands its Media Session to the shell (`setMediaInfo`) and gets the actions back (`mediaAction`), which run the same handlers as in the browser.
- **The shell announces itself** before the app starts (`window.__jellymorphNative` with an API version, and `data-desktop` on `<html>` before the first paint, §11). Without it, everything runs as today.

## 3. Changes in the web code

- **Engine `mpv`** in `src/player/engines/`: an adapter that behaves like the part of `<video>` the controller uses. Counted in `controller.ts`: `currentTime`, `duration`, `paused`, `ended`, `volume`, `muted`, `playbackRate`, `buffered`, `readyState`, `videoWidth`/`videoHeight`, `play()`, `pause()` and the media events. Controller, reporting, segments, trickplay, next episode and every theme overlay stay as they are.
- **Device profile for mpv:** direct play for all common containers and codecs; subtitles as `Embed`/`External` in every format (mpv draws PGS and ASS itself, nothing is burned in); audio tracks switch inside the file without a new stream. The browser profile stays for the web app.
- **Subtitles:** mpv loads and draws them (`sid`, external files by URL); the WebVTT path stays for the web app.
- **Differences on the desktop:** no picture-in-picture (later perhaps "always on top"), "Open server administration" opens the system browser, full screen goes through the shell.
- Settings stay in the web view's storage (a persistent profile) and on the server, as today.

## 4. Folder layout

```
desktop/
  CMakeLists.txt
  src/          main.cpp, MpvVideo (picture), MpvPlayer (QWebChannel bridge), AppScheme,
                SystemMedia (media keys; _win.cpp, _mac.mm, _linux.cpp)
  qml/          Main.qml (window, MpvVideo below, WebEngineView above)
  packaging/    windows/ (setup script, icon, version resource), macos/ (icon), linux/ (.desktop, icon)
  scripts/      build-windows.ps1, smoke-test.sh
```

`npm run build` builds the web app; CMake copies `dist/` next to the executable (into the bundle's `Resources` on macOS). `desktop/build/app` then holds exactly what ships. `node scripts/render-icons.ts` renders the icons in `packaging/` from `public/favicon.svg`; macOS's sits on Apple's icon grid, with a margin around the square.

## 5. Build, installers, release

- **CI on GitHub Actions**, because macOS apps can only be built on a Mac and GitHub provides Mac runners: Windows, macOS (Apple Silicon) and Ubuntu.
- Qt 6.10.3 through `install-qt-action`, the same version as on the user's PC: aqtinstall 3.3, which both use, cannot read the Windows repository of Qt 6.11 and newer (split per compiler since then). libmpv as a prebuilt package on Windows, from Homebrew on macOS (copied into the app bundle), from the distribution on Linux (copied into the AppImage).
- **Installers:** a Windows setup with Inno Setup (decided in step 19.3: preinstalled on GitHub's Windows runners, NSIS no longer is on Windows Server 2025; a short script), a macOS `.dmg` (`macdeployqt`, `hdiutil`), a Linux AppImage (`linuxdeploy` with its Qt plugin).
- **Windows:** `desktop/scripts/build-windows.ps1` builds the app, runs `windeployqt` and adds the C++ runtime (Microsoft allows that copy) and Chromium's German texts; `packaging/windows/jellymorph.iss` turns `desktop/build/app` into `Jellymorph-<version>-windows-x64-setup.exe`. The setup installs for the current user without administrator rights (`%LOCALAPPDATA%\Programs\Jellymorph`) and offers all users on its first page; the version comes from the executable, which CMake stamps with the project version. libmpv is a pinned weekly build of shinchiro/mpv-winbuild-cmake from SourceForge, which keeps them for years (the GitHub releases disappear after about two months), checked against its SHA-256. The code is C++20, because GitHub's Windows runners build with Visual Studio 2026 now, whose library refuses the coroutine header that the Windows SDK needs below C++20.
- **macOS:** Homebrew's mpv, `macdeployqt` copies Qt and libmpv with its libraries into the bundle, ad-hoc signed until the certificate arrives (§6). Apple Silicon only, macOS 15 or newer like Homebrew's libraries from that runner. CMake looks for libmpv directly, because the pkg-config file of Homebrew's mpv names a libarchive that pkg-config does not find.
- **Linux:** built on Ubuntu 24.04 with the distribution's libmpv; the AppImage therefore needs glibc 2.39 or newer (Ubuntu 24.04, Debian 13, Fedora 40 and later). It runs through X11 (XWayland on Wayland desktops). Qt's plugin for GPS receivers is removed before packing: linuxdeploy stops because the plugin needs Qt's serial port module, which the app does not have.
- **Every app is started once before it counts** (`desktop/scripts/smoke-test.sh`): the Windows setup is installed silently and the installed app started, the macOS bundle runs with Homebrew and Qt moved away, as on any other Mac, and the AppImage as it is; each must show the bundled web app within 90 s (checked through the DevTools list of the web view).
- `release.yml` attaches the three files to the release of a `v*` tag; `main` builds them as CI artifacts. The apps build next to the CI, not after it, so a broken one shows after a few minutes, and the end of its log appears as annotations (logs cannot be read without signing in). When GitHub has no free Mac, the job is cancelled after waiting; "Re-run failed jobs" adds the missing app to the release later. A failing app leaves the others and the image alone; the release then carries the apps that were built.
- GitHub only receives finished releases on `main` (user decision 2026-12-10); intermediate states stay on Forgejo. The macOS and Linux apps are therefore first built in the release run. A failing app build must not hold back the container image; its fix follows as a patch.

## 6. Signing

- **Windows:** without a code signing certificate, SmartScreen warns about an unknown publisher until the app has a reputation.
- **macOS:** without the Apple Developer Program (99 $ a year) the app is only ad-hoc signed; macOS blocks the first start until it is allowed under System Settings → Privacy & Security.
- User decision 2026-12-10: the releases get signed. The user joins the Apple Developer Program, gets a Windows code signing certificate and stores both as GitHub secrets; Claude builds the signing into the release run. Until then the apps are unsigned, and the README explains the first start.

## 7. Alternatives considered

| Shell                                         | For                                                                                                                                                  | Against                                                                                                                                                                                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Qt 6 + WebEngine + libmpv** (proposal)      | proven by Jellyfin's desktop client; video and web in one window on all three systems, Wayland included; Chromium has every feature the themes use   | C++ shell and a new toolchain (Qt, CMake); a big download (Chromium inside)                                                                                                                                                                                  |
| Tauri 2 with `tauri-plugin-libmpv`            | small: uses the system web view (WebView2 on Windows) instead of its own Chromium; Rust is already on the user's PC; installers and signing built in | the mpv plugin has one maintainer and no release yet; its README (checked 2026-12-10): Windows "fully tested", macOS "not tested", Linux "window embedding is not working"; the web view differs per system (WebKitGTK on Linux depends on the distribution) |
| Installing the web app from the browser (PWA) | works today without any work (manifest since phase 5): own window, taskbar icon                                                                      | playback stays the browser's: transcoding for DTS and TrueHD, picture subtitles burned in, no passthrough to an AV receiver                                                                                                                                  |
| Electron                                      | Chromium like Chrome                                                                                                                                 | cannot draw native video under its web contents; two stacked windows break on Wayland, in full screen and when switching windows                                                                                                                             |
| mpv in its own window                         | simplest                                                                                                                                             | the player looks like mpv, not like the theme                                                                                                                                                                                                                |

## 8. Steps

1. **19.1 Shell:** window, bundled web app, sign-in against the real server, settings persist; Windows build in CI.
2. **19.2 mpv:** bridge, engine, device profile, subtitles and tracks; the player overlays of all themes over mpv.
3. **19.3 Installers:** setup, `.dmg`, AppImage; release workflow.
4. **19.4 Polish:** window state, full screen, the system's media keys, README with first-start notes.

Every step ends with a push to the user's Forgejo.

## 9. Risks

- **Hardware decoding** runs through OpenGL interop; where a driver lacks it, mpv copies the frames back (more CPU).
- **HDR:** in this layout mpv maps HDR to SDR (good tone mapping, but no HDR output to HDR screens). Real HDR output would need mpv's own video surface, later if needed.
- **macOS:** Apple deprecated OpenGL. It still works, but Qt Quick has to be switched from Metal to OpenGL for mpv.
- **Packaging libmpv** per system (library paths on macOS, dependencies on Linux) is the fiddliest part of the CI.
- **CORS:** the app's origin is `app://jellymorph`, and Jellyfin has to accept it. To be checked on the real server in step 19.1.
- **Licenses:** Qt (LGPL-3.0) and libmpv (LGPL or GPL build) can be combined with Jellymorph's AGPL-3.0. Code from jellyfin-desktop (GPL-2.0) is not copied.

## 10. Questions

1. **Qt as the shell** (§7): answered 2026-12-10: Qt, after the user compared it with Tauri and the browser installation.
2. **GitHub:** answered 2026-12-10: only finished releases on `main`, after asking the user; intermediate states stay on Forgejo (§5).
3. **Signing:** answered 2026-12-10: signed releases (§6).
4. **macOS:** answered 2026-12-10: Apple Silicon only.
5. **Building on the user's PC:** answered 2026-12-10: Qt is installed in `C:\Qt` (3.3 GB); `desktop/scripts/build-windows.ps1` builds a runnable app in `desktop/build`.

## 11. Notes from step 19.2

- **The page canvas stays transparent.** Chromium keeps the page background color of the first visually non-empty paint for the whole visit (`WebContentsImpl::OnBackgroundColorChanged`, checked in Chromium 134, the base of Qt WebEngine 6.10) and clears its frame buffer before drawing only when that color is transparent. The themes paint an opaque background on `body`, which reaches the canvas, so Chromium never cleared: once the player made the page transparent, old frames (the home page, the overlay before it faded out) stayed visible above the video. The shell's `config.js` therefore sets `data-desktop` on `<html>` before the first paint, and `base.css` gives `html[data-desktop]` a transparent background image, which keeps `body`'s background off the canvas (CSS Backgrounds 3, §2.11.2); `body` still paints it in its own box.
- **mpv never blocks Qt's render thread.** By default `mpv_render_context_render()` waits until the frame's display time, up to a whole frame (39 ms per frame for a 24 fps film). Qt's render thread stalled, the GUI thread waited for it in every sync, and Chromium's UI thread is the GUI thread. The shell passes `MPV_RENDER_PARAM_BLOCK_FOR_TARGET_TIME = 0` and sets `video-timing-offset=0`, so mpv hands over each frame at its display time instead of 50 ms early, as mpv's documentation recommends for this case.
- A new framebuffer holds whatever the graphics memory held before; `MpvVideo` clears it black before mpv draws.
- **For bug reports and checks:** `JELLYMORPH_MPV_LOG=<file>` keeps mpv's own log; `JELLYMORPH_GRAB=<file.png>` saves the whole window, video included, every two seconds (the web view alone cannot show what mpv draws below it). **mpv's log contains the addresses of the streams with your access key** (`ApiKey=…`): remove it before you pass the file on, or sign out afterwards, which makes the key invalid.
- **Checked on the real server** (Jellyfin 12.4, a 4K HEVC HDR10 MKV with AC-3 tracks and PGS and ASS subtitles, Glass theme): direct play with tone mapping, the overlay fades out over the running video, PGS and ASS subtitles drawn by mpv, an audio track switch inside the file without a new stream, HLS transcoding after choosing a lower quality, full screen, start, progress and stop reports (204), no resume position below 5 %.
- **Known limitations:** Qt WebEngine has no H.264 and AAC, so the trailer preview in the hero does not play; a network drop in mpv can look like the end of the file; subtitles drawn by mpv can sit behind the control bar while it is visible, as in the web player.

## 12. Notes from step 19.4

- **Keys from the start.** The web view had no keyboard focus until the first click, so shortcuts, the arrow navigation and media keys did nothing after starting; it takes the focus now.
- **The window comes back** at its last normal size and place, maximized if it was, in `window.ini` in the app's configuration folder. Full screen is never kept. Maximizing and full screen report their geometry just before the state, so the normal geometry is taken 300 ms after the last change and only while the window is normal. A place on a screen that is no longer connected is dropped.
- **Full screen for the whole app** with F11 (Control-Command-F on macOS), as in browsers. When F11 or the system ends full screen, the page leaves its own full screen too (`fullScreenCancelled`).
- **Media keys on Windows reach the page once.** Qt turns a media key into a key event for the focused page and still passes it on to Windows (`WM_APPCOMMAND` returns false, so other players get their keys, QTBUG-43343). With our own media session Windows would hand the same key back through the media controls, and the page would undo it. While a title is open, `SystemMedia_win.cpp` therefore keeps media commands typed into the focused window (`FAPPCOMMAND_KEY`) from Windows; with the app in the background the keys arrive through the media controls only. Commands from other devices (`FAPPCOMMAND_OEM`) are not filtered.
- **Checked:** the media key in the focused window pauses and resumes once. Windows lists no media session for a window on an invisible desktop (a minimal program shows that), so the Windows code ran in a small Qt program with an invisible window on the normal desktop instead: the session shows title and subtitle, the toggle sent through Windows arrives as pause and play and the status follows, stop ends the session. The MPRIS code was compiled and linked against Qt's D-Bus module on Windows; the macOS code is first built in the release run.
- **Context menu only in text fields and for selected text** (cut, copy, paste); elsewhere it offered browser commands such as back, reload and the page source. Qt's German texts for it are built into the app (`qtwebengine_de.qm`), Chromium's own come from `de.pak` (§5).
- **Ubuntu 24.04** lets only programs with an AppArmor profile create the user namespaces of the web view's sandbox; an AppImage has none, so the app ends at once. The README names the way out (`QTWEBENGINE_DISABLE_SANDBOX=1`, which switches that sandbox off); the release run lifts the rule for its smoke test, so the test checks the app.

## 13. Choosing several files

Qt WebEngine asks for several files where a page has `<input type="file" multiple>` (the format logos), but its own dialog opens for a single one (found with 6.10.3; Qt's `FileDialog` in `OpenFiles` mode works on its own). `Main.qml` therefore answers this one kind of request with a dialog of its own and hands the page absolute paths; all other requests stay with Qt WebEngine. Checked on the invisible desktop through the real Windows dialog: five files at once, cancel and open again, names with spaces, umlauts, `#` and `%`.
