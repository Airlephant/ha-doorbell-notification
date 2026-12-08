# Doorbell Notification for Home Assistant

**English** | [Deutsch](README.de.md)

Doorbell solution for Home Assistant with a Reolink doorbell: push notification with snapshot, video of the ring, two-way talk on a wall tablet, voice messages at the door and automatic return to the normal dashboard.

The package consists of these parts:

| File | Purpose |
|---|---|
| `blueprints/ha-doorbell-notification.yaml` | Automation blueprint: snapshot, video, push notification, tablet control, replies from the phone |
| `blueprints/ha-doorbell-notification-open-view.yaml` | Script blueprint: open the doorbell view on the tablet manually |
| `dist/ha-doorbell-notification.js` | Dashboard cards `custom:doorbell-notification-card` (live view with two-way talk, voice messages, light, history) and `custom:doorbell-recordings-card` (latest recordings) |
| `examples/ha-doorbell-notification-dashboard.yaml` | Example dashboard with a panel view for the card |
| `examples/ha-doorbell-notification-theme.yaml` | Example themes (dark and light) for the card colors |

The card UI is in German.

This is a community project and not an official part of Home Assistant.

## Screenshots

![Intercom card in landscape](images/intercom-landscape.png)

| Recordings card | Intercom card in portrait |
|---|---|
| ![Recordings card](images/recordings-landscape.png) | ![Intercom card in portrait](images/intercom-portrait.png) |

The screenshots show the cards with sample data. The camera image is a placeholder.

## Features

**Blueprint**
- Snapshot when the bell rings, stored under `/media` (requires login, not in the public `www` folder)
- Optional video when the bell rings (`camera.record`) with lookback, in the same folder and with the same name as the snapshot (`.mp4`)
- Push notification with snapshot to one or more phones (Companion App)
- Buttons in the notification: **Live** (camera popup or a custom view), **one fixed voice message**, **Reply** (free text is spoken at the door via TTS)
- Reply buttons stay active for a configurable time (1–15 minutes)
- After a reply, the notification is removed on all phones
- Optional: a wall tablet running [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite) switches to the doorbell view when the bell rings and returns automatically after a quiet period

**Card**
- Live view via go2rtc/WebRTC with two-way audio
- Microphone and sound can be toggled (microphone off by default, toggling without reconnecting)
- Voice messages as tiles, maintained as text helpers in the UI (collected by label)
- Toggle the front door light, optional door opener (double tap for safety)
- Volume slider for the doorbell speaker
- Time of the last ring and history of the latest snapshots; images with a video open the recordings view
- Full screen over the Home Assistant header and sidebar, layout for landscape and portrait
- Modern glass dashboard look (dark gradient, translucent tiles), colors adjustable via Home Assistant theme

**Recordings card**
- Latest doorbell videos in the same style: player on the left, list on the right
- Filters Alle / Heute / Gestern / Älter (all / today / yesterday / older), newer / older, tile back to the live view
- Preview from the blueprint snapshot; videos without a snapshot show the frame after one second
- Also reads older file names in the format `08.12.2026 - 14_32_05.mp4`

## Installation

Step-by-step guide: **[SETUP.md](SETUP.md)**

Short version: set up go2rtc with backchannel, install the card via HACS, create the dashboard, create voice messages as text helpers, import the blueprint. Requirements and network storage for snapshots are covered there as well.

## Configuration

### Card `custom:doorbell-notification-card`

| Option | Required | Default | Description |
|---|---|---|---|
| `stream` | yes | – | go2rtc stream name |
| `title` | | `Haustür` | Shown in the live badge |
| `back_path` | | `/` | Target of the close button (X, top right), e.g. the main dashboard |
| `snapshot_folder` | | `doorbell` | Folder relative to `/media`, same as in the blueprint |
| `snapshot_count` | | `6` | Number of images in the history |
| `light_entity` | | – | Door light (tile hidden otherwise) |
| `door_entity` | | – | Door opener: `lock.*`, `button.*`, `switch.*`, `script.*`, `input_boolean.*` |
| `doorbell_entity` | | – | Doorbell sensor, shows "Es klingelt" |
| `talk_player` | | – | `media_player` from Reolink Talk |
| `tts_entity` | | `tts.home_assistant_cloud` | TTS entity |
| `tts_language` | | – | TTS language, if needed |
| `volume_entity` | | `talk_player` | Volume slider: `media_player.*`, `number.*` or `input_number.*` |
| `message_label` | | – | Label of the text helpers used as voice messages |
| `messages` | | `[]` | Additional fixed messages (`name`, `text` or `entity`, `icon`, `duration`) |
| `mic_default` | | `false` | Microphone on when opened |
| `sound_default` | | `true` | Sound on when opened |
| `fullscreen` | | `true` | Full screen over header and sidebar |
| `height` | | `100vh` | Height without full screen |
| `idle_return` | | `0` | Minutes without touch, then back to `back_path` (0 = off). No return while the microphone is on. |
| `recordings_path` | | – | Path of the recordings view. Shows the "Aufnahmen" tile; tapping an image with a video plays it there. Empty = no tile, show the image full size. |

Example:

```yaml
type: custom:doorbell-notification-card
stream: haustuer
title: Haustür
back_path: /lovelace/0
snapshot_folder: doorbell
light_entity: light.haustuer
talk_player: media_player.reolink_talk_haustuer
message_label: Sprachnachricht
```

### Card `custom:doorbell-recordings-card`

| Option | Required | Default | Description |
|---|---|---|---|
| `folder` | | `doorbell` | Folder relative to `/media`, same as "Snapshot folder" in the blueprint |
| `title` | | `Haustür` | Shown in the badge |
| `count` | | `24` | Number of videos in the list |
| `back_path` | | `/` | Target of the close button (X) |
| `live_path` | | – | Target of the "Live" tile (empty = hidden) |
| `doorbell_entity` | | – | Doorbell sensor; the list reloads after a ring |
| `autoplay` | | `true` | Play the selected video right away (muted without touch) |
| `fullscreen` | | `true` | Full screen over header and sidebar |
| `height` | | `100vh` | Height without full screen |
| `idle_return` | | `0` | Minutes without touch, then back to `back_path` (not during playback) |

With `?t=2026-12-08_14-32-05` in the address the card selects the recording at that time. When opened from the live card, it adds `?from=<view>`. X and "Live" then return to that view (e.g. `mobil`) instead of `back_path` / `live_path`. One recordings view is enough for tablet and phone.

### Colors via theme

All card colors are theme variables with defaults. Variables that are not set keep the default. Add them to any existing theme, or to a separate theme selected in the view under **Theme** or in the user profile. Example: `examples/ha-doorbell-notification-theme.yaml`.

| Variable | Default | Applies to |
|---|---|---|
| `kpc-text` | `#f2f4f5` | Text |
| `kpc-text-muted` | `rgba(255,255,255,0.6)` | Secondary text, headings |
| `kpc-tile-background` | `rgba(255,255,255,0.07)` | Tiles, side panel |
| `kpc-tile-background-strong` | `rgba(255,255,255,0.11)` | Icon circles, counter |
| `kpc-border-color` | `rgba(255,255,255,0.12)` | Borders |
| `kpc-yellow` | `#f6c844` | Light on |
| `kpc-green` | `#8fd3a7` | Microphone on, live dot, message playing |
| `kpc-blue` | `#8fb3e0` | Sound on, volume slider |
| `kpc-red` | `#f06262` | Ringing dot, door opener armed |
| `kpc-on-accent` | `#1d2433` | Icon on colored circle, text of the armed door opener tile |
| `kpc-on-red` | `#ffffff` | Icon on red circle |
| `kpc-background` | dark gradient | Background (color or `linear-gradient(...)`) |
| `kpc-video-background` | `#000000` | Background behind the video |
| `kpc-badge-background` | `rgba(20,28,36,0.6)` | Live badge |
| `kpc-armed-background` | `#f4f1ea` | Door opener tile after the first tap |
| `kpc-overlay-background` | `rgba(10,14,20,0.85)` | Snapshot full view |
| `kpc-font-family` | `"Outfit", …, system-ui` | Font |

In full screen mode the card is placed outside the view. It still takes the values from the view's theme.

### Blueprint

| Field | Description |
|---|---|
| Trigger entity | Doorbell sensor (change `off` → `on`) |
| Doorbell camera | Camera entity for the snapshot |
| Snapshot folder under /media | e.g. `doorbell` or `<network-storage>/doorbell` |
| Record video | Length in seconds, 0 = no video. Same folder and name as the snapshot. |
| Lookback | Seconds before the ring; only with "Preload stream" enabled on the camera |
| Devices to notify | Phones with Companion App |
| Live button title / target | Empty = camera popup; alternatively the path of a dashboard view |
| Tablet navigation | Select entity from Kiosk Satellite (optional) |
| Doorbell view / Return view | Options of the select entity, exactly as shown there |
| Return after | Minutes after the last ring |
| Reolink Talk player | Empty = no voice buttons in the push notification |
| Text-to-speech entity | TTS entity |
| Message from the phone | Text helper for the fixed button in the push notification |
| Reply possible for | Minutes during which the phone buttons work. After a reply, the notification is removed on all selected phones. |

The texts of the push notification buttons ("Antworten", "Sprechen") are in German.

Android shows at most three buttons per notification: Live, one fixed message and Reply.

## Troubleshooting

| Problem | Cause / solution |
|---|---|
| No microphone on the tablet | Home Assistant must run over HTTPS, or Kiosk Satellite with "Proxy for secure context". Check the app's microphone permission. Wake word detection can block the microphone. |
| No sound in the Kiosk camera view | Kiosk Satellite: enable "Play sound for a single camera" |
| Voice message choppy | Do not use the go2rtc backchannel at the same time. The card removes the microphone track during announcements. Cross-check with the view closed via `tts.speak`. |
| Old card version | HACS: install the update and reload. Manual: increase the number after `?v=`. The version is shown at the bottom of the side panel. |
| go2rtc shows an old version | The built-in copy of the WebRTC integration occupies port 1984 (see [SETUP.md](SETUP.md), step 1) |
| Theme colors not applied | Reload themes, select the theme in the view or profile, check card version 1.9.0 or newer. Put values in quotes. |
| No push notification | Check the automation trace. After blueprint updates, open and save the automation once. |
| No video on a quick second ring | The camera is still recording. The blueprint skips the second recording and continues. |
| Video does not play | Browsers usually only play H.264. Set the camera stream to H.264 (for Reolink check sub and main stream). |
| No videos in the recordings card | `folder` must match the snapshot folder in the blueprint, "Record video" > 0 |
| Voice messages missing in the card | Check the label on the text helper. If the frontend does not provide labels, the card needs an admin user. |

## Security

- Snapshots and videos are stored under `/media`, not in `/config/www`. Files in `www` are accessible without login.
- Protect the go2rtc API and RTSP with a password. Do not expose port 1984 to the internet.
- Doorbell credentials are stored in plain text in `go2rtc.yaml`. Do not commit it to the repository.

## Credits

- Blueprint based on [Doorbell cam actionable notification with app launcher](https://community.home-assistant.io/t/doorbell-cam-actionable-notification-with-app-launcher/489144)
- [go2rtc](https://github.com/AlexxIT/go2rtc) and [WebRTC Camera](https://github.com/AlexxIT/WebRTC) by AlexxIT
- [Reolink Talk](https://github.com/magicx78/reolink_talk)
- [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite)

## License

MIT – see `LICENSE`.
