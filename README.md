# Capstan — a turntable studio for LastWave

**Version 5.0.0** · Theme for [LastWave Desktop](https://github.com/Clash-Projects/LastWave-Desktop) · Requires LastWave 3.0.0+ (built against the 3.x theme API)

Capstan rebuilds the LastWave window as a direct-drive listening studio. A 30px diagonal seam divides an **Abyssal Cypress** hardware deck from a **Mineral Celadon** listening chamber. A machined vinyl platter and articulated tonearm straddle the seam; synced lyrics run down the deck; the queue lives as a dimensional stack of covers in the chamber; a chamfered transport dock with a rotary volume encoder anchors the bottom edge.

The theme replaces the app chrome rather than painting over it: the Studio page, Now Playing view, player bar and title-bar telemetry are rebuilt, while Search, Library, Settings, Stats and the Plugin Store inherit the same materials and type system.

The studio lives on its own rail tab (**Studio**). Your original Home stays exactly as LastWave ships it — the theme does not take it over.

![Capstan studio](previews/home.png)

## What’s new in 5.0.0

This is a ground-up quality pass rather than a reskin. The short version:

- **The seam is real.** The deck now ends on a true 30px chamfer and the chamber overlaps it with a complementary clip path. A hairline SVG inlay (copper, with a soft bloom) sits in the cut, so the diagonal survives at every width instead of disappearing behind the deck rectangle.
- **The platter tells time.** A thin progress ring wraps the platter, with a dashed remaining track, a copper arc and a small head marker that follows playback. The label is rebuilt from the track accent, artwork, a double ring and curved “CAPSTAN · SIDE A · 33⅓” type that flips with the side.
- **A real compact studio.** Below 1000px the split no longer collapses to a lyric sheet. You get a sleeve header with live artwork, title, artist, progress and times; like / side / queue actions; the lyric sheet; and a scroll-snap queue strip. The queue is no longer “one tap away in another panel.”
- **The dock survives narrow windows.** Previous/next move into the transport when the track bridge folds away, so playback never loses its skip controls. Shuffle/repeat step aside on phone-width docks.
- **A fan that fits.** Queue-card spacing is computed from the chamber’s actual width and height rather than fixed pixel offsets, so the stack no longer crowds or clips the right edge at 1280px.
- **Type you can trust.** Inter variable is actually embedded now (the old README claimed it, but the file had no `@font-face`), joined by JetBrains Mono for the small technical labels. No network requests at runtime.
- **Empty states are designed.** Empty queue, no lyrics, instrumental, empty Top Picks and loading each get their own composition. Clearing the queue also clears the deck, platter, lyrics and dock instead of leaving the previous record painted on screen.
- **Keyboard and screen-reader work.** Queue covers, vinyl, tabs, ruler, waveform, volume encoder and dock transport are reachable and labelled. Arrow keys move through the tab set and the queue fan, focus survives re-renders, and `prefers-reduced-motion` / forced-colors are respected.
- **Dead weight removed.** Duplicated media blocks, unused classes and stale `data-needle` selectors are gone.

## Install

1. Unzip `capstan-theme-v5.zip`. You should have a `capstan-theme` folder containing `manifest.json`, `theme.css`, `theme.js`, `README.md`, `FONT-LICENSES.md` and `previews/`.
2. In LastWave, open **Settings → Plugins → Install Local Plugin**.
3. Choose the `capstan-theme` folder and confirm **Install & Activate**.
4. If another Capstan build is already installed, remove it first — LastWave keys themes by `id`, and the id is intentionally unchanged (`capstan-theme`) so preferences and variants survive the upgrade.

To try it without installing, open the separate `capstan-theme-preview.html` demo in a Chromium-based browser (it ships beside this package, not inside the plugin folder). It is fully self-contained: fonts, CSS, script, demo queue and album art are inlined.

## What you get

### Studio — the listening studio

- **Split shell**: cypress deck on the left, celadon chamber on the right, joined by a 30px diagonal seam with a grain overlay and a lit inlay.
- **The Listening Vault**: current side, queue count and filters for **All Songs / Top Picks / Random Spin**. Filters update the queue stack, counts and editorial block; Random Spin picks a track and returns the view to All Songs.
- **Synced lyric sheet**: the active line is a copper band with a left rule and a timestamp; lines are click-to-seek. Hover any synced line for its cue time. Plain lyrics, instrumentals, missing lyrics and loading each have a dedicated state.
- **Vinyl platter**: 33⅓ rpm rotation while playing, concentric microgrooves, a live progress ring, a label built from the track artwork, pointer drag to scratch/scrub, click to play or pause, and a gimbal tonearm that lifts and cues.
- **Queue vortex**: a perspective fan of covers with index and duration. Click a cover to play it; wheel, drag or arrow through the stack to preview. The active cover carries the title, artist, like button and PLAY badge. The editorial block below carries the liner note, like, **Lift needle** and **Next song cover**.
- **Song ruler**: one tick per track in the current queue, with a copper “you are here” marker; click a tick to play that track, and use the arrow keys to step through the ruler.

### Now Playing

The same studio, re-composed for listening: an 80px artwork header, a larger lyric sheet, the platter and queue vortex, and the editorial block with the current side, track metadata and liner note. The native queue/EQ/output panels still open from the right edge.

### Transport dock

A chamfered hardware bar with shuffle, previous, play/pause, next, repeat, a seekable waveform, elapsed/total time, a track bridge (title, artist, album, codec, bit depth), like, queue, DSP, mini-player and a rotary volume encoder. Drag the encoder vertically (or scroll over it) to change volume; the ring fills copper. Shuffle and repeat light up copper, repeat shows a **1** badge in repeat-one, and the waveform keeps pace with the audio while it plays. Below 980px the bridge folds away and dedicated skip buttons appear in the transport; below 620px shuffle/repeat make room for them.

### Title bar

The cream disc brand button, a `CAPSTAN` wordmark at wide widths, and a compact telemetry pill with a live signal dot, `33.3 RPM`, drive type and the current quality tier in its tooltip. The native search, command palette, notifications, profile and window controls are untouched.

### The rest of the app

- **Search**: copper focus ring, a giant `33⅓` watermark and a vault micro-copy line where the host exposes those surfaces.
- **Settings**: tinted cypress plates with a teal radial wash and hairline separators. Performance Mode keeps its own Settings tab next to General, with the optimization details folded into it.
- **Type**: Inter variable and JetBrains Mono are embedded in `theme.css` as data URIs (SIL Open Font License — see `FONT-LICENSES.md`), with SF Pro / Segoe UI Variable fallbacks.
- **Plugin Store**: 16px card silhouettes with clipped preview artwork.
- **All native pages** share the cypress background, mono labels, copper accents and celadon text hierarchy.

## Variants

| Variant | Chamber | Hardware |
| --- | --- | --- |
| **Celadon Chamber** (default) | `#dce4dd` / `#eef4f1` | cypress deck, copper accents |
| **Nocturne Chamber** | `#091013` / `#101c1f`, teal chamber glow | cypress deck, copper accents |

Switch variants from LastWave’s theme variant control (or the plugin store’s theme card). The choice is persisted by the app. `Alt + S` toggles the chamber polarity directly inside the studio, which is handy while auditioning.

The nocturne variant is a **chamber polarity**, not a second accent color: the hardware, lyric band, waveform and dock keep the copper signal path, while the chamber, its glow and its hairlines go dark teal.

## Interaction map

| Surface | Action |
| --- | --- |
| Lyric line | Click to seek to that line; hover to see its cue time |
| Vinyl | Click to play/pause; drag to scratch and release to seek |
| Tonearm / needle button | Cue or lift the needle |
| Queue cover | Click to play that queue item; hover or arrow to preview |
| Queue fan | Wheel, drag or arrow keys to move through covers; Enter plays |
| Waveform | Click or drag to seek; the copper fill tracks playback |
| Volume encoder | Drag vertically or scroll to change volume; click to open the DSP panel |
| Tabs | Filter the queue (All / Top Picks / Random Spin); Arrow keys move between filters |
| Side chip | Flip the pressing between Side A and Side B (all side labels follow) |
| Like (heart) | Add/remove the current track from Liked Songs / Top Picks |
| Mini-player | The dock’s picture-in-picture button shrinks the window to the mini player |
| Studio tab | The disc in the rail (or the Capstan wordmark) opens the studio |
| `Alt + S` | Toggle chamber polarity (Celadon ↔ Nocturne) |
| `Alt + D` | Open the DSP/EQ panel |

## Responsive behaviour

- **≥ 1700px**: larger covers (268×316), larger lyric type, wider vault title, full chamber tools.
- **1180–1700px**: standard studio; the vault chip and some chamber tools fold away first.
- **1000–1180px**: compact covers (172–186px), tighter dock bridge, smaller card labels.
- **< 1000px**: the split studio stacks into the compact player: sleeve header, actions, lyric sheet and scroll-snap queue strip. The platter and vortex are intentionally hidden rather than squeezed.
- **≤ 980px**: the dock drops the track bridge and promotes previous/next into the transport.
- **≤ 720px**: 76px dock, shorter sleeve header, tighter gaps.
- **≤ 620px**: shuffle/repeat make room for skip controls; duration labels compact.
- **≤ 420px**: 44px sleeve, 38px play button, one-line kicker, no queue index.
- **Short windows**: at ≤ 860px height the platter and cards step down; at ≤ 740px the platter shrinks and lifts so it never covers the editorial block.

## Accessibility and performance

- Every queue cover, the vinyl, the ruler, the waveform, the volume encoder, the tabs and the dock controls are keyboard reachable.
- Visible `:focus-visible` rings on covers, tabs, buttons and the vinyl.
- ARIA roles, labels and values for tab state, slider values, `aria-pressed` like buttons, and live dock play state.
- Focus is restored after the queue fan re-renders, so arrow-key browsing does not dump you back to the page body.
- `prefers-reduced-motion` stops the platter and collapses transitions; `forced-colors` keeps outlines and borders visible.
- LastWave Performance Mode disables backdrop filters and the platter animation, and the theme mirrors the switch onto the document root.
- The platter’s rotation and waveform are the only continuous animations; everything else is event-driven.

## Notes and limits

- Lyrics come from LastWave’s configured provider. Tracks without lyrics show a quiet “no lyrics” state rather than an empty panel; instrumentals get their own message.
- The queue fan shows cover, index and duration on back covers; the full title/artist appears when a cover is active (click, hover or keyboard). This keeps the overlapping stack legible at every width.
- The theme is self-contained; `theme.js` ends with `return capstanTheme(LastWave, pluginId);` as required by LastWave’s plugin host.
- No remote fonts, images or network requests. Everything is drawn with CSS, inline SVG, the embedded font faces and the app’s own artwork.
- The preview screenshots and the standalone HTML preview use a demo library with generated cover art; that demo library is not part of the plugin's runtime assets.

## Files

```
capstan-theme/
├── manifest.json        # id, version, variants, previews
├── theme.css            # tokens, studio, dock, native-page skin, responsive
├── theme.js             # Studio tab, Now Playing, dock, queue, lyrics, gestures
├── README.md
├── FONT-LICENSES.md     # Inter and JetBrains Mono (SIL OFL 1.1)
└── previews/
    ├── home.png
    ├── now-playing.png
    ├── nocturne.png
    └── mobile.png
```

## Preview gallery

| | |
| --- | --- |
| ![Studio](previews/home.png) | ![Now Playing](previews/now-playing.png) |
| **Studio, Celadon** | **Now Playing** |
| ![Nocturne](previews/nocturne.png) | ![Compact](previews/mobile.png) |
| **Nocturne chamber** | **Compact studio (< 1000px)** |

## Changelog

### 5.0.0 — 2026-12-10

- Rebuilt the split with a true 30px chamfer and a lit SVG seam inlay; the diagonal is now visible at every width.
- Added the platter progress ring, head marker and a redesigned accent-aware label with curved side text.
- Rebuilt the sub-1000px studio: sleeve header, live progress, actions, lyric sheet and scroll-snap queue strip; the dock keeps skip controls at every width.
- Made the queue fan measure the chamber instead of using fixed offsets; fixed right-edge crowding at 1280px and overlap at short heights.
- Embedded Inter variable (the previous claim was not backed by an `@font-face`) and added embedded JetBrains Mono for labels.
- Added coherent empty, loading, instrumental and no-lyrics states; clearing the queue now clears the platter, lyrics and dock.
- Raised muted-text contrast to WCAG AA for small labels; enlarged phone tap targets.
- Added keyboard access for cards, vinyl, tabs, ruler and dock controls; focus restoration; ARIA state for tabs, sliders and likes; reduced-motion and forced-colors handling.
- Removed unused CSS, duplicate media queries and stale `data-needle` selectors.
- Updated previews, manifest, README and the self-contained preview build.

### 4.1.3

- Fixed the Studio / Player tab showing a blank page when LastWave mounts the custom-app route before the main stage has completed layout.
- The Studio host now receives an explicit viewport/stage height, recalculates after route layout, and observes stage/parent resizes instead of relying on one early measurement.
- Added a CSS viewport-height fallback for WebKit-based views when the stage measurement is temporarily unavailable.

### 4.1.2

- Fixed the Studio page rendering blank: the page host is now sized explicitly (CSS plus a measured fallback), and any mount error is shown on the page instead of failing silently.

### 4.1.1

- Fixed the queue vortex clipping its last card on 1280px windows.
- Polished the empty queue and filter states.

### 4.1.0

- Added the Nocturne chamber variant.
- Added the song-index ruler, side flip and rotary volume encoder.
- Split the studio into its own rail tab so Home remains native.
