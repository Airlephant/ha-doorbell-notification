# Setup – ha-doorbell-notification

**English** | [Deutsch](SETUP.de.md)

Step-by-step installation. Overview, configuration options and troubleshooting: [README.md](README.md).

## Requirements

| Component | Used for |
|---|---|
| Home Assistant 2024.x or newer | Blueprint syntax `triggers:`/`actions:`, labels |
| [Reolink integration](https://www.home-assistant.io/integrations/reolink/) | Doorbell sensor and camera entity |
| [go2rtc](https://github.com/AlexxIT/go2rtc) **v1.9.11 or newer** (add-on recommended) | Stream with backchannel, `preload` for fast start |
| [WebRTC Camera](https://github.com/AlexxIT/WebRTC) (HACS) | Provides `custom:webrtc-camera`, used internally by the card |
| [Reolink Talk](https://github.com/magicx78/reolink_talk) (HACS) | Voice messages through the doorbell speaker |
| Companion App | Push notifications |
| Optional: [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite) with ESPHome connection | Switch the wall tablet automatically |

Tested with a Reolink video doorbell. Other doorbells work if go2rtc offers an audio backchannel for them.

## Installation

### 1. Set up go2rtc

Stream with backchannel and Opus audio for WebRTC in `/config/go2rtc.yaml`:

```yaml
api:
  listen: ":1984"
  username: "go2rtc"
  password: "<long-password>"

rtsp:
  listen: "127.0.0.1:8554"
  username: "go2rtc"
  password: "<another-password>"

streams:
  haustuer:
    - rtsp://<USER>:<PASSWORD>@<DOORBELL-IP>:554/h264Preview_01_sub
    - ffmpeg:haustuer#audio=opus#audio=copy

preload:
  haustuer: "video=h264&audio=opus"
```

Check whether the doorbell has a backchannel: start the stream in the go2rtc UI, then open **info**. The RTSP source must list a track `audio, sendonly` (e.g. `PCMU/8000`).

> **Note on Reolink:** Two-way talk on Reolink only works with an admin account. If possible, create a separate admin account just for go2rtc.

> **Note on WebRTC integration and add-on:** The WebRTC integration starts its own go2rtc copy on port 1984 if no instance is running there at startup. To use the add-on: disable the integration, start the add-on, enable the integration again. Then check that the go2rtc UI shows the add-on version.

### 2. Install the card

**Via HACS (recommended)**

1. HACS → ⋮ → **Custom repositories**
2. Add repository `https://github.com/Airlephant/ha-doorbell-notification`, type **Dashboard**.
3. Search for "Doorbell Notification" and download it. HACS adds the resource automatically.
4. Reload the browser or tablet.

Updates then show up in HACS. HACS only works with public repositories.

**Manual**

1. Copy `dist/ha-doorbell-notification.js` to `/config/www/`.
2. **Settings → Dashboards → ⋮ → Resources → Add resource**
   URL `/local/ha-doorbell-notification.js?v=1`, type **JavaScript module**.
3. Increase the number after `?v=` after every update of the file.

### 3. Create the dashboard

1. **Settings → Dashboards → Add dashboard**, URL e.g. `doorbell-notification`.
2. Edit → ⋮ → **Raw configuration editor**, paste the content of `examples/ha-doorbell-notification-dashboard.yaml` and adjust it.

In full screen mode the card covers the HA header. To edit, open the view with `?edit=1`, e.g. `/doorbell-notification/live?edit=1`.

### 4. Create voice messages

1. **Settings → Helpers → Create helper → Text**
   - Name = tile caption (e.g. "Paket abstellen")
   - Icon = tile icon
   - Max length 255
2. Helper value = spoken text (e.g. "Bitte das Paket vor der Tür abstellen, danke!").
3. Give the helper the label **Sprachnachricht** (or the label set in `message_label`).

The card automatically shows all text helpers with this label, sorted by name.

### 5. Import the blueprint

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FAirlephant%2Fha-doorbell-notification%2Fblob%2Fmain%2Fblueprints%2Fha-doorbell-notification.yaml)

Or copy it manually to `/config/blueprints/automation/ha-doorbell-notification/` and reload under **Settings → Automations → Blueprints**.

### 6. Open the doorbell view manually (optional)

[![Import script blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FAirlephant%2Fha-doorbell-notification%2Fblob%2Fmain%2Fblueprints%2Fha-doorbell-notification-open-view.yaml)

Manual: copy to `/config/blueprints/script/ha-doorbell-notification/`.

Creates a script that sends the tablet to the doorbell view immediately. Returning is handled by the card's `idle_return` (after a few minutes without touch) or the back button. The script can be placed as a tile on any dashboard, triggered by voice or used in automations.

### 7. Theme (optional)

1. Copy `examples/ha-doorbell-notification-theme.yaml` to `/config/themes/doorbell-notification.yaml`.
2. In `configuration.yaml`:
   ```yaml
   frontend:
     themes: !include_dir_merge_named themes
   ```
   If this line is new, restart HA. Otherwise **Developer tools → Actions →** `frontend.reload_themes` is enough.
3. Open the view with `?edit=1`, edit the view (pencil) and select the theme under **Theme**, e.g. `doorbell-notification-light`. Or in the raw configuration editor:
   ```yaml
   views:
     - path: live
       theme: doorbell-notification-light
   ```

All theme variables: [README.md → Colors via theme](README.md#colors-via-theme).

## Snapshots on network storage

Add the network storage under **Settings → System → Storage** with usage **Media**. It is then available under `/media/<name>`. Enter `<name>/doorbell` as folder in the blueprint. If HA is not allowed to write, add the path to `allowlist_external_dirs`.

## Upgrading from older versions (before 1.11.0)

Files and names were renamed to match the repository (1.10.0: `doorbell-notification`, from 1.11.0: `ha-doorbell-notification`). Old installations keep working until you switch, but the following steps are manual:

| Old | New |
|---|---|
| `klingel-panel-card.js`, `doorbell-notification.js` | `ha-doorbell-notification.js` (add the new resource, delete the old one; HACS: remove and download again) |
| `custom:klingel-panel-card`, `custom:doorbell-notification-card` | `custom:ha-doorbell-notification-card` (the old types still work as aliases) |
| `automation/klingel/doorbell_notification_media.yaml`, `automation/doorbell-notification/doorbell-notification.yaml` | `automation/ha-doorbell-notification/ha-doorbell-notification.yaml` |
| `klingel_ansicht_oeffnen.yaml`, `doorbell-notification-open-view.yaml` | `script/ha-doorbell-notification/ha-doorbell-notification-open-view.yaml` |
| Dashboard URL `dashboard-klingel` | `doorbell-notification` |
| Themes `klingel_dunkel` / `klingel_hell` | `doorbell-notification-dark` / `doorbell-notification-light` |

Automations and scripts created from a blueprint store its path (relative to `/config/blueprints/automation/` or `/config/blueprints/script/`). Change `use_blueprint: path:` in `automations.yaml` / `scripts.yaml` or create them again. After changing the dashboard URL, update the blueprint inputs "Klingel-Ansicht" and the live button target as well as the Kiosk Satellite option.
