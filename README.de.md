# Doorbell Notification für Home Assistant

[English](README.md) | **Deutsch**

Türklingel-Lösung für Home Assistant mit Reolink-Klingel: Push-Nachricht mit Snapshot, Gegensprechen am Wandtablet, Sprachnachrichten an der Tür und automatische Rückkehr zum normalen Dashboard.

Das Paket besteht aus diesen Teilen:

| Datei | Zweck |
|---|---|
| `blueprints/ha-doorbell-notification.yaml` | Automation-Blueprint: Snapshot, Push-Nachricht, Tablet-Steuerung, Antworten vom Handy |
| `blueprints/ha-doorbell-notification-open-view.yaml` | Skript-Blueprint: Klingel-Ansicht am Tablet manuell öffnen |
| `dist/ha-doorbell-notification.js` | Lovelace-Karte `custom:ha-doorbell-notification-card`: Live-Bild mit Gegensprechen, Sprachnachrichten, Licht, Verlauf |
| `examples/ha-doorbell-notification-dashboard.yaml` | Beispiel-Dashboard mit Panel-Ansicht für die Karte |
| `examples/ha-doorbell-notification-theme.yaml` | Beispiel-Themes (dunkel und hell) für die Kartenfarben |

## Funktionen

**Blueprint**
- Snapshot beim Klingeln, gespeichert unter `/media` (nur mit Anmeldung abrufbar, nicht im öffentlichen `www`-Ordner)
- Push-Nachricht an ein oder mehrere Handys (Companion App) mit Snapshot
- Buttons in der Nachricht: **Live** (Kamera-Popup oder eigene Ansicht), **eine feste Sprachnachricht**, **Antworten** (Freitext wird per TTS an der Tür vorgelesen)
- Antwort-Buttons sind eine einstellbare Zeit aktiv (1–15 Minuten)
- Nach einer Antwort verschwindet die Benachrichtigung auf allen Handys
- Optional: Wandtablet mit [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite) wechselt beim Klingeln zur Klingel-Ansicht und nach einer Ruhezeit automatisch zurück

**Karte**
- Live-Bild über go2rtc/WebRTC mit Zwei-Wege-Audio
- Mikrofon und Ton schaltbar (Mikrofon standardmäßig aus, Umschalten ohne Neuverbindung)
- Sprachnachrichten als Kacheln, gepflegt als Text-Helfer in der UI (per Label gesammelt)
- Licht an der Haustür schalten, optional Türöffner (Doppeltipp zur Sicherheit)
- Lautstärkeregler für den Klingel-Lautsprecher
- Uhrzeit des letzten Klingelns und Verlauf der letzten Snapshots
- Vollbild über HA-Header und Seitenleiste, Layout für Quer- und Hochformat
- Optik im Stil moderner Glas-Dashboards (dunkler Verlauf, halbtransparente Kacheln), Farben per HA-Theme anpassbar

## Voraussetzungen

| Komponente | Wofür |
|---|---|
| Home Assistant 2024.x oder neuer | Blueprint-Syntax `triggers:`/`actions:`, Labels |
| [Reolink-Integration](https://www.home-assistant.io/integrations/reolink/) | Klingel-Sensor und Kamera-Entität |
| [go2rtc](https://github.com/AlexxIT/go2rtc) **ab v1.9.11** (empfohlen als Add-on) | Stream mit Rückkanal, `preload` für schnellen Start |
| [WebRTC Camera](https://github.com/AlexxIT/WebRTC) (HACS) | stellt `custom:webrtc-camera` bereit, die die Karte intern nutzt |
| [Reolink Talk](https://github.com/magicx78/reolink_talk) (HACS) | Sprachnachrichten über den Klingel-Lautsprecher |
| Companion App | Push-Nachrichten |
| Optional: [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite) mit ESPHome-Anbindung | Wandtablet automatisch umschalten |

Getestet mit einer Reolink-Videotürklingel. Andere Klingeln funktionieren, wenn go2rtc für sie einen Audio-Rückkanal anbietet.

## Installation

### 1. go2rtc einrichten

Stream mit Rückkanal und Opus-Ton für WebRTC in `/config/go2rtc.yaml`:

```yaml
api:
  listen: ":1984"
  username: "go2rtc"
  password: "<langes-passwort>"

rtsp:
  listen: "127.0.0.1:8554"
  username: "go2rtc"
  password: "<anderes-passwort>"

streams:
  haustuer:
    - rtsp://<USER>:<PASSWORT>@<KLINGEL-IP>:554/h264Preview_01_sub
    - ffmpeg:haustuer#audio=opus#audio=copy

preload:
  haustuer: "video=h264&audio=opus"
```

Prüfen, ob die Klingel einen Rückkanal hat: Stream in der go2rtc-Oberfläche starten, dann **info** öffnen. Bei der RTSP-Quelle muss eine Spur `audio, sendonly` (z. B. `PCMU/8000`) stehen.

> **Hinweis Reolink:** Gegensprechen funktioniert bei Reolink nur mit einem Admin-Konto. Wenn möglich ein separates Admin-Konto nur für go2rtc anlegen.

> **Hinweis WebRTC-Integration und Add-on:** Die WebRTC-Integration startet eine eigene go2rtc-Kopie auf Port 1984, falls dort beim Start noch keine Instanz läuft. Für das Add-on: Integration deaktivieren, Add-on starten, Integration wieder aktivieren. Danach prüfen, dass die go2rtc-Oberfläche die Add-on-Version anzeigt.

### 2. Karte installieren

**Über HACS (empfohlen)**

1. HACS → ⋮ → **Benutzerdefinierte Repositories**
2. Repository `https://github.com/Airlephant/ha-doorbell-notification`, Typ **Dashboard**, hinzufügen.
3. „Doorbell Notification“ suchen und herunterladen. HACS legt die Ressource automatisch an.
4. Browser bzw. Tablet neu laden.

Updates erscheinen danach in HACS. HACS funktioniert nur mit öffentlichen Repositories.

**Manuell**

1. `dist/ha-doorbell-notification.js` nach `/config/www/` kopieren.
2. **Einstellungen → Dashboards → ⋮ → Ressourcen → Hinzufügen**
   URL `/local/ha-doorbell-notification.js?v=1`, Typ **JavaScript-Modul**.
3. Nach jedem Update der Datei die Zahl hinter `?v=` erhöhen.

### 3. Dashboard anlegen

1. **Einstellungen → Dashboards → Dashboard hinzufügen**, URL z. B. `doorbell-notification`.
2. Bearbeiten → ⋮ → **Raw-Konfigurationseditor**, Inhalt von `examples/ha-doorbell-notification-dashboard.yaml` einfügen und anpassen.

Im Vollbildmodus verdeckt die Karte den HA-Header. Zum Bearbeiten die Ansicht mit `?edit=1` aufrufen, z. B. `/doorbell-notification/live?edit=1`.

### 4. Sprachnachrichten anlegen

1. **Einstellungen → Helfer → Helfer erstellen → Text**
   - Name = Beschriftung der Kachel (z. B. „Paket abstellen“)
   - Symbol = Symbol der Kachel
   - Max. Länge 255
2. Wert des Helfers = gesprochener Text (z. B. „Bitte das Paket vor der Tür abstellen, danke!“).
3. Dem Helfer das Label **Sprachnachricht** geben.

Die Karte zeigt automatisch alle Text-Helfer mit diesem Label, sortiert nach Namen.

### 5. Blueprint importieren

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FAirlephant%2Fha-doorbell-notification%2Fblob%2Fmain%2Fblueprints%2Fha-doorbell-notification.yaml)

Oder manuell nach `/config/blueprints/automation/ha-doorbell-notification/` kopieren und unter **Einstellungen → Automationen → Blueprints** neu laden.

### 6. Klingel-Ansicht manuell öffnen (optional)

[![Skript-Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FAirlephant%2Fha-doorbell-notification%2Fblob%2Fmain%2Fblueprints%2Fha-doorbell-notification-open-view.yaml)

Manuell: nach `/config/blueprints/script/ha-doorbell-notification/` kopieren.

Erzeugt ein Skript, das das Tablet sofort zur Klingel-Ansicht schickt. Zurück geht es über `idle_return` der Karte (nach einigen Minuten ohne Berührung) oder den Zurück-Button. Das Skript lässt sich als Kachel in jedes Dashboard legen, per Sprachbefehl auslösen oder in Automationen verwenden.

## Konfiguration

### Karte `custom:ha-doorbell-notification-card`

| Option | Pflicht | Standard | Beschreibung |
|---|---|---|---|
| `stream` | ja | – | go2rtc-Streamname |
| `title` | | `Haustür` | Anzeige im Live-Badge |
| `back_path` | | `/` | Pfad für „Zurück“ (z. B. das Haupt-Dashboard) |
| `snapshot_folder` | | `doorbell` | Ordner relativ zu `/media`, wie im Blueprint |
| `snapshot_count` | | `6` | Anzahl Bilder im Verlauf |
| `light_entity` | | – | Licht an der Tür (Kachel wird sonst ausgeblendet) |
| `door_entity` | | – | Türöffner: `lock.*`, `button.*`, `switch.*`, `script.*`, `input_boolean.*` |
| `doorbell_entity` | | – | Klingel-Sensor, zeigt „Es klingelt“ |
| `talk_player` | | – | `media_player` von Reolink Talk |
| `tts_entity` | | `tts.home_assistant_cloud` | TTS-Entität |
| `tts_language` | | – | Sprache für TTS, falls nötig |
| `volume_entity` | | `talk_player` | Lautstärkeregler: `media_player.*`, `number.*` oder `input_number.*` |
| `message_label` | | – | Label der Text-Helfer für Sprachnachrichten |
| `messages` | | `[]` | Zusätzliche feste Nachrichten (`name`, `text` oder `entity`, `icon`, `duration`) |
| `mic_default` | | `false` | Mikrofon beim Öffnen an |
| `sound_default` | | `true` | Ton beim Öffnen an |
| `fullscreen` | | `true` | Vollbild über Header und Seitenleiste |
| `height` | | `100vh` | Höhe ohne Vollbild |
| `idle_return` | | `0` | Minuten ohne Berührung, danach zurück zu `back_path` (0 = aus). Bei eingeschaltetem Mikrofon wird nicht zurückgesprungen. |

Beispiel:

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

### Farben per Theme

Alle Farben der Karte sind Theme-Variablen mit Standardwerten. Nicht gesetzte Variablen behalten den Standard. Die Variablen können in jedes bestehende Theme eingetragen werden oder in ein eigenes, das in der Ansicht unter **Theme** oder im Benutzerprofil ausgewählt wird. Beispiel: `examples/ha-doorbell-notification-theme.yaml`.

| Variable | Standard | Wirkt auf |
|---|---|---|
| `kpc-text` | `#f2f4f5` | Schrift |
| `kpc-text-muted` | `rgba(255,255,255,0.6)` | Nebentexte, Überschriften |
| `kpc-tile-background` | `rgba(255,255,255,0.07)` | Kacheln, Seitenleiste |
| `kpc-tile-background-strong` | `rgba(255,255,255,0.11)` | Symbolkreise, Zähler |
| `kpc-border-color` | `rgba(255,255,255,0.12)` | Rahmen |
| `kpc-yellow` | `#f6c844` | Licht an |
| `kpc-green` | `#8fd3a7` | Mikrofon an, Live-Punkt, laufende Ansage |
| `kpc-blue` | `#8fb3e0` | Ton an, Lautstärkeregler |
| `kpc-red` | `#f06262` | Klingel-Punkt, Türöffner scharf |
| `kpc-on-accent` | `#1d2433` | Symbol auf farbigem Kreis, Text der scharfen Türöffner-Kachel |
| `kpc-on-red` | `#ffffff` | Symbol auf rotem Kreis |
| `kpc-background` | dunkler Verlauf | Hintergrund (Farbe oder `linear-gradient(...)`) |
| `kpc-video-background` | `#000000` | Hintergrund hinter dem Video |
| `kpc-badge-background` | `rgba(20,28,36,0.6)` | Live-Badge |
| `kpc-armed-background` | `#f4f1ea` | Türöffner-Kachel nach dem ersten Tippen |
| `kpc-overlay-background` | `rgba(10,14,20,0.85)` | Snapshot-Großansicht |
| `kpc-font-family` | `"Outfit", …, system-ui` | Schriftart |

Im Vollbild hängt die Karte außerhalb der Ansicht. Sie übernimmt die Werte trotzdem vom Theme der Ansicht.

### Blueprint

| Feld | Beschreibung |
|---|---|
| Trigger entity | Klingel-Sensor (Wechsel `off` → `on`) |
| Doorbell Cam | Kamera-Entität für den Snapshot |
| Snapshot-Ordner unter /media | z. B. `doorbell` oder `<netzwerkspeicher>/doorbell` |
| Geräte für Benachrichtigung | Handys mit Companion App |
| Titel / Ziel Live-Button | Leer = Kamera-Popup; alternativ Pfad einer Dashboard-Ansicht |
| Tablet-Navigation | Auswahl-Entität von Kiosk Satellite (optional) |
| Klingel-Ansicht / Zurück-Ansicht | Optionen der Auswahl-Entität, exakt wie dort angezeigt |
| Zurück nach | Minuten nach dem letzten Klingeln |
| Reolink-Talk-Player | Leer = keine Sprach-Buttons in der Push-Nachricht |
| Sprachausgabe (TTS) | TTS-Entität |
| Nachricht fürs Handy | Text-Helfer für den festen Button in der Push-Nachricht |
| Antwort möglich für | Minuten, in denen die Buttons am Handy wirken. Nach einer Antwort wird die Benachrichtigung auf allen gewählten Handys entfernt. |

Android zeigt höchstens drei Buttons pro Benachrichtigung: Live, eine feste Nachricht und Antworten.

## Umstieg von älteren Versionen (vor 1.11.0)

Dateien und Namen heißen jetzt wie das Repository (1.10.0: `doorbell-notification`, ab 1.11.0: `ha-doorbell-notification`). Alte Installationen laufen weiter, bis umgestellt wird. Diese Schritte sind von Hand nötig:

| Alt | Neu |
|---|---|
| `klingel-panel-card.js`, `doorbell-notification.js` | `ha-doorbell-notification.js` (neue Ressource anlegen, alte löschen; HACS: entfernen und neu herunterladen) |
| `custom:klingel-panel-card`, `custom:doorbell-notification-card` | `custom:ha-doorbell-notification-card` (alte Typen funktionieren weiter als Alias) |
| `automation/klingel/doorbell_notification_media.yaml`, `automation/doorbell-notification/doorbell-notification.yaml` | `automation/ha-doorbell-notification/ha-doorbell-notification.yaml` |
| `klingel_ansicht_oeffnen.yaml`, `doorbell-notification-open-view.yaml` | `script/ha-doorbell-notification/ha-doorbell-notification-open-view.yaml` |
| Dashboard-URL `dashboard-klingel` | `doorbell-notification` |
| Themes `klingel_dunkel` / `klingel_hell` | `doorbell-notification-dark` / `doorbell-notification-light` |

Automationen und Skripte aus einem Blueprint speichern dessen Pfad (relativ zu `/config/blueprints/automation/` bzw. `/config/blueprints/script/`). In `automations.yaml` bzw. `scripts.yaml` bei `use_blueprint: path:` den neuen Pfad eintragen oder neu anlegen. Nach geänderter Dashboard-URL auch die Blueprint-Felder „Klingel-Ansicht“ und „Ziel Live-Button“ sowie die Option in Kiosk Satellite anpassen.

## Snapshots auf einem Netzwerkspeicher

Netzwerkspeicher unter **Einstellungen → System → Speicher** mit Verwendung **Medien** einbinden. Er liegt dann unter `/media/<name>`. Im Blueprint `<name>/doorbell` als Ordner eintragen. Falls HA nicht schreiben darf, den Pfad unter `allowlist_external_dirs` freigeben.

## Fehlersuche

| Problem | Ursache / Lösung |
|---|---|
| Kein Mikrofon am Tablet | HA muss per HTTPS laufen oder Kiosk Satellite mit „Proxy für sicheren Kontext“. Mikrofon-Berechtigung der App prüfen. Wake-Word-Erkennung kann das Mikrofon belegen. |
| Kein Ton in der Kiosk-Kameraansicht | Kiosk Satellite: „Play sound for a single camera“ einschalten |
| Sprachnachricht abgehackt | Nicht gleichzeitig den go2rtc-Rückkanal nutzen. Die Karte entfernt die Mikrofonspur während Ansagen. Gegenprobe mit geschlossener Ansicht über `tts.speak`. |
| Alte Kartenversion | HACS: Update installieren und neu laden. Manuell: Zahl hinter `?v=` erhöhen. Die Version steht unten in der Seitenleiste. |
| go2rtc zeigt alte Version | Die eingebaute Kopie der WebRTC-Integration belegt Port 1984 (siehe Installation, Schritt 1) |
| Farben aus dem Theme greifen nicht | Themes neu laden, Theme in der Ansicht oder im Profil auswählen, Kartenversion ab 1.9.0 prüfen. Werte mit Anführungszeichen eintragen. |
| Keine Push-Nachricht | Ablaufverfolgung der Automation prüfen. Nach Blueprint-Updates die Automation einmal öffnen und speichern. |
| Sprachnachrichten fehlen in der Karte | Label am Text-Helfer prüfen. Wenn das Frontend keine Labels liefert, braucht die Karte einen Admin-Benutzer. |

## Sicherheit

- Snapshots liegen unter `/media` und nicht in `/config/www`. Dateien in `www` sind ohne Anmeldung abrufbar.
- go2rtc-API und RTSP mit Passwort absichern. Port 1984 nicht ins Internet freigeben.
- Zugangsdaten der Klingel stehen im Klartext in `go2rtc.yaml`. Nicht ins Repository einchecken.

## Danksagung

- Blueprint basiert auf [Doorbell cam actionable notification with app launcher](https://community.home-assistant.io/t/doorbell-cam-actionable-notification-with-app-launcher/489144)
- [go2rtc](https://github.com/AlexxIT/go2rtc) und [WebRTC Camera](https://github.com/AlexxIT/WebRTC) von AlexxIT
- [Reolink Talk](https://github.com/magicx78/reolink_talk)
- [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite)

## Lizenz

MIT – siehe `LICENSE`.
