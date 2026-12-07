# Doorbell Notification for Home Assistant

**English** | [Deutsch](README.de.md)

Doorbell solution for Home Assistant with a Reolink doorbell: push notification with snapshot, two-way talk on a wall tablet, voice messages at the door and automatic return to the normal dashboard.

The package consists of these parts:

| File | Purpose |
|---|---|
| `blueprints/ha-doorbell-notification.yaml` | Automation blueprint: snapshot, push notification, tablet control, replies from the phone |
| `blueprints/ha-doorbell-notification-open-view.yaml` | Script blueprint: open the doorbell view on the tablet manually |
| `dist/ha-doorbell-notification.js` | Lovelace card `custom:ha-doorbell-notification-card`: live view with two-way talk, voice messages, light, history |
| `examples/ha-doorbell-notification-dashboard.yaml` | Example dashboard with a panel view for the card |
| `examples/ha-doorbell-notification-theme.yaml` | Example themes (dark and light) for the card colors |

The card UI is in German.

## Features

**Blueprint**
- Snapshot when the bell rings, stored under `/media` (requires login, not in the public `www` folder)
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
- Time of the last ring and history of the latest snapshots
- Full screen over the HA header and sidebar, layout for landscape and portrait
- Modern glass dashboard look (dark gradient, translucent tiles), colors adjustable via HA theme

## Installation

Step-by-step guide: **[SETUP.md](SETUP.md)**

Short version: set up go2rtc with backchannel, install the card via HACS, create the dashboard, create voice messages as text helpers, import the blueprint. Requirements, network storage for snapshots and upgrading from older versions are covered there as well.

## Configuration

### Card `custom:ha-doorbell-notification-card`

| Option | Required | Default | Description |
|---|---|---|---|
| `stream` | yes | – | go2rtc stream name |
| `title` | | `Haustür` | Shown in the live badge |
| `back_path` | | `/` | Path for "Zurück" (e.g. the main dashboard) |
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

Example:

```yaml
type: custom:ha-doorbell-notification-card
stream: haustuer
title: Haustür
back_path: /lovelace/0
snapshot_folder: doorbell
light_entity: light.haustuer
talk_player: media_player.reolink_talk_haustuer
message_label: Sprachnachricht
```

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
| Doorbell Cam | Camera entity for the snapshot |
| Snapshot folder under /media | e.g. `doorbell` or `<network-storage>/doorbell` |
| Devices for notification | Phones with Companion App |
| Live button title / target | Empty = camera popup; alternatively the path of a dashboard view |
| Tablet navigation | Select entity from Kiosk Satellite (optional) |
| Doorbell view / return view | Options of the select entity, exactly as shown there |
| Return after | Minutes after the last ring |
| Reolink Talk player | Empty = no voice buttons in the push notification |
| Speech output (TTS) | TTS entity |
| Message for the phone | Text helper for the fixed button in the push notification |
| Reply possible for | Minutes during which the phone buttons work. After a reply, the notification is removed on all selected phones. |

The blueprint input labels are in German.

Android shows at most three buttons per notification: Live, one fixed message and Reply.

## Troubleshooting

| Problem | Cause / solution |
|---|---|
| No microphone on the tablet | HA must run over HTTPS, or Kiosk Satellite with "Proxy for secure context". Check the app's microphone permission. Wake word detection can block the microphone. |
| No sound in the Kiosk camera view | Kiosk Satellite: enable "Play sound for a single camera" |
| Voice message choppy | Do not use the go2rtc backchannel at the same time. The card removes the microphone track during announcements. Cross-check with the view closed via `tts.speak`. |
| Old card version | HACS: install the update and reload. Manual: increase the number after `?v=`. The version is shown at the bottom of the side panel. |
| go2rtc shows an old version | The built-in copy of the WebRTC integration occupies port 1984 (see [SETUP.md](SETUP.md), step 1) |
| Theme colors not applied | Reload themes, select the theme in the view or profile, check card version 1.9.0 or newer. Put values in quotes. |
| No push notification | Check the automation trace. After blueprint updates, open and save the automation once. |
| Voice messages missing in the card | Check the label on the text helper. If the frontend does not provide labels, the card needs an admin user. |

## Security

- Snapshots are stored under `/media`, not in `/config/www`. Files in `www` are accessible without login.
- Protect the go2rtc API and RTSP with a password. Do not expose port 1984 to the internet.
- Doorbell credentials are stored in plain text in `go2rtc.yaml`. Do not commit it to the repository.

## Credits

- Blueprint based on [Doorbell cam actionable notification with app launcher](https://community.home-assistant.io/t/doorbell-cam-actionable-notification-with-app-launcher/489144)
- [go2rtc](https://github.com/AlexxIT/go2rtc) and [WebRTC Camera](https://github.com/AlexxIT/WebRTC) by AlexxIT
- [Reolink Talk](https://github.com/magicx78/reolink_talk)
- [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite)

## License

MIT – see `LICENSE`.
