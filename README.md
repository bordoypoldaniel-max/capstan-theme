# Capstan — a turntable studio for LastWave

**Version 4.1.3** · Theme for [LastWave Desktop](https://github.com/Clash-Projects/LastWave-Desktop) · Requires LastWave 3.0.0+ (tested on 3.1.0)

Capstan rebuilds the LastWave window as a direct-drive listening studio. A diagonal seam divides an **Abyssal Cypress** hardware deck from a **Mineral Celadon** listening chamber. A machined vinyl platter and articulated tonearm straddle the seam; synced lyrics run down the deck; the queue lives as a 3D stack of covers in the chamber; a chamfered transport dock with a rotary volume encoder anchors the bottom edge.

The theme replaces the app chrome rather than painting over it: the Studio page, Now Playing view, player bar and title-bar telemetry are all rebuilt, while Search, Library, Settings, Stats and the Plugin Store inherit the same materials and type system.

The studio now lives on its own rail tab (**Studio**). Your original Home is back exactly as LastWave ships it — the theme no longer takes it over.

![Capstan studio](previews/home.png)

## Install

1. Unzip `capstan-theme-v4.zip`. You should have a `capstan-theme` folder containing `manifest.json`, `theme.css`, `theme.js`, `README.md` and `previews/`.
2. In LastWave, open **Settings → Plugins → Install Local Plugin**.
3. Choose the `capstan-theme` folder and confirm **Install & Activate**.
4. If another Capstan build is already installed, remove it first — LastWave keys themes by `id`, and the id is intentionally unchanged (`capstan-theme`) so preferences and variants survive the upgrade.

## What you get

### Studio — the listening studio

- **Split shell**: cypress deck on the left, celadon chamber on the right, with a 26px diagonal seam and a grain overlay.
- **The Listening Vault**: current side, queue count, and tabs for **All Songs / Top Picks / Random Spin**. Tabs filter the queue; Random Spin picks a track and resets the view to All Songs.
- **Synced lyric sheet**: the active line is a copper band with a left rule; lines are click-to-seek. If the provider has no synced lyrics, the plain lyric is shown; instrumentals get a dedicated message.
- **Vinyl platter**: 33⅓ rpm rotation while playing, concentric microgrooves, a label built from the track artwork, pointer drag to scratch/scrub, click to play or pause, and a gimbal tonearm that lifts and cues.
- **Queue vortex**: a perspective fan of covers with index and duration. Click a cover to play it; wheel or drag to move through the queue; the active cover carries the title, artist, like button and PLAY badge. The editorial block below carries the liner note, like, **Lift needle** and **Next song cover**.
- **Tick ruler**: a 20-bar song-index scrubber at the chamber's bottom right; click to jump.

### Now Playing

The same studio, re-composed for listening: a larger lyric sheet, an 80px artwork header, the platter and queue vortex, and the editorial block with the current side, track metadata and liner note. The native queue/EQ/output panels still open from the right edge.

### Transport dock

A chamfered hardware bar with shuffle, previous, play/pause, next, repeat, a seekable waveform, elapsed/total time, track bridge (title, artist, album, codec, bit depth), like, queue, DSP, mini-player and a rotary volume encoder. Drag the encoder vertically (or scroll over it) to change volume; the ring fills copper. Shuffle and repeat light up copper, repeat shows a **1** badge in repeat-one, and the waveform keeps pace with the audio while it plays.

### Title bar

The cream disc brand button, a `CAPSTAN` wordmark at wide widths, and a compact telemetry pill with a live signal dot, `33.3 RPM`, drive type and the current quality tier in its tooltip. The native search, command palette, notifications, profile and window controls are untouched.

### The rest of the app

- **Search**: copper focus ring, a giant `33⅓` watermark and a vault micro-copy line.
- **Settings**: tinted cypress plates with a teal radial wash and hairline separators. **Performance Mode now has its own Settings tab** next to General, with the optimization details folded into it.
- **Type**: Inter is embedded in the theme (no install or network needed), with SF Pro / Segoe UI Variable fallbacks for a quieter Apple/Samsung-like reading rhythm.
- **Plugin Store**: 16px card silhouettes with clipped preview artwork.
- **All native pages** share the cypress background, mono labels, copper accents and celadon text hierarchy.

## Variants

| Variant | Chamber | Accent |
| --- | --- | --- |
| **Celadon Chamber** (default) | `#dce4dd` / `#eef4f1` | copper `#f97316` |
| **Nocturne Chamber** | `#091013` / `#10191c` | teal `#14b8a6` |

Switch variants from the theme's variant control in LastWave (or the plugin store's theme card). The choice is persisted by the app.

## Interaction map

| Surface | Action |
| --- | --- |
| Lyric line | Click to seek to that line |
| Vinyl | Click to play/pause; drag to scratch and release to seek |
| Tonearm / needle button | Cue or lift the needle |
| Queue cover | Click to play that queue item; hover to preview its title |
| Queue fan | Wheel, drag, or arrow keys to move through covers |
| Waveform | Click or drag to seek; the copper fill tracks playback |
| Volume encoder | Drag vertically or scroll to change volume; click to open the DSP panel |
| Tabs | Filter the queue (All / Top Picks / Random Spin) |
| Side chip | Flip the pressing between Side A and Side B (all side labels follow) |
| Like (heart) | Add/remove the current track from Liked Songs / Top Picks |
| Mini-player | The dock's picture-in-picture button shrinks the window to the mini player |
| Studio tab | The disc in the rail (or the Capstan wordmark) opens the studio |
| `Alt + S` | Toggle chamber polarity (Celadon ↔ Nocturne) |
| `Alt + D` | Open the DSP/EQ panel |

## Responsive behaviour

- **≥ 1700px**: larger covers (268×316), larger lyric type, wider vault title.
- **1180–1700px**: standard studio; the chamber tools and vault chip fold away first.
- **1000–1180px**: compact covers (172–186px), tighter dock bridge, smaller card labels.
- **< 1000px**: the split studio stacks; **Now Playing** becomes a single, full-width lyric sheet — the platter and vortex are hidden, and the queue is one tap away in the native Queue panel. The dock drops the track bridge below 980px.

## Notes and limits

- Lyrics come from LastWave's configured provider. Tracks without lyrics show a quiet "no lyrics" state rather than an empty panel.
- The queue fan shows cover, index and duration on back covers; the full title/artist appears when a cover is active (click or hover). This keeps the overlapping 3D stack legible at every width.
- The theme respects `prefers-reduced-motion` (the platter stops, transitions collapse) and LastWave's Performance Mode (backdrop filters and the platter animation are disabled, and the theme mirrors the switch onto the document root).
- Inter is embedded in `theme.css` as a data URI, so there is still no network request at runtime.
- No remote fonts, images or network requests. Everything is drawn with CSS, inline SVG, the embedded Inter face and the app's own artwork.
- The theme is self-contained; `theme.js` ends with `return capstanTheme(LastWave, pluginId);` as required by LastWave's plugin host.

## Files

```
capstan-theme/
├── manifest.json      # id, version, variants, previews
├── theme.css          # tokens, studio, dock, native-page skin, responsive
├── theme.js           # Studio tab, Now Playing, dock, queue, lyrics, gestures
├── README.md
└── previews/
    ├── home.png
    ├── now-playing.png
    └── store.png
```

## Changelog

### 4.1.3

- Fixed the Studio / Player tab showing a blank page when LastWave mounts the custom-app route before the main stage has completed layout.
- The Studio host now receives an explicit viewport/stage height, recalculates after route layout, and observes stage/parent resizes instead of relying on one early measurement.
- Added a CSS viewport-height fallback for WebKit-based views when the stage measurement is temporarily unavailable.

### 4.1.2

- Fixed the Studio page rendering blank: the page host is now sized explicitly (CSS plus a measured fallback), and any mount error is shown on the page instead of failing silently.

### 4.1.1

- Fixed the Studio tab not appearing: the page and rail item now use LastWave's required `/app/studio` route instead of `/studio`.

### 4.1.0

- The studio is now its own rail tab (**Studio**); LastWave's original Home is restored.
- Performance Mode has a dedicated Settings tab (General → Performance) with the optimization details.
- Seek bar: the copper waveform now follows playback instead of freezing after a seek, and clicks are ignored until the track reports a real duration.
- Shuffle and repeat light up as soon as they change, repeat distinguishes All/One, and both stay in sync with the player.
- The heart beside the title in the Studio/Now Playing editorial now likes the track (and stays in sync with the dock heart).
- Side A/B flips every label on screen together; the stale dock label is fixed.
- The mini-player toggle is back in the dock.
- Instructional caption ("Click lyric to seek", "Drag vinyl to scratch", "Alt+S polarity", "Scroll covers") removed.
- Type switched to an embedded Inter with Apple/Samsung-style fallbacks.

## Credits

Design and build: **Pol Daniel Bordoy**. Built for LastWave Desktop by Clash Projects. The split-studio composition is based on the standalone Capstan prototype; the theme is a ground-up implementation against LastWave's plugin API.
