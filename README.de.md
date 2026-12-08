# Doorbell Notification für Home Assistant

[English](README.md) | **Deutsch**

Türklingel-Lösung für Home Assistant mit Reolink-Klingel: Push-Nachricht mit Snapshot, Video vom Klingeln, Gegensprechen am Wandtablet, Sprachnachrichten an der Tür und automatische Rückkehr zum normalen Dashboard.

Das Paket besteht aus diesen Teilen:

| Datei | Zweck |
|---|---|
| `blueprints/ha-doorbell-notification.yaml` | Automation-Blueprint: Snapshot, Video, Push-Nachricht, Tablet-Steuerung, Antworten vom Handy |
| `blueprints/ha-doorbell-notification-open-view.yaml` | Skript-Blueprint: Klingel-Ansicht am Tablet manuell öffnen |
| `dist/ha-doorbell-notification.js` | Dashboard-Karten `custom:doorbell-notification-card` (Live-Bild mit Gegensprechen, Sprachnachrichten, Licht, Verlauf) und `custom:doorbell-recordings-card` (letzte Aufnahmen) |
| `examples/ha-doorbell-notification-dashboard.yaml` | Beispiel-Dashboard mit Panel-Ansicht für die Karte |
| `examples/ha-doorbell-notification-theme.yaml` | Beispiel-Themes (dunkel und hell) für die Kartenfarben |

Community-Projekt, kein offizieller Bestandteil von Home Assistant.

## Screenshots

![Gegensprech-Karte im Querformat](images/intercom-landscape.png)

| Aufnahmen-Karte | Gegensprech-Karte im Hochformat |
|---|---|
| ![Aufnahmen-Karte](images/recordings-landscape.png) | ![Gegensprech-Karte im Hochformat](images/intercom-portrait.png) |

Die Screenshots zeigen die Karten mit Beispieldaten. Das Kamerabild ist ein Platzhalter.

## Funktionen

**Blueprint**
- Snapshot beim Klingeln, gespeichert unter `/media` (nur mit Anmeldung abrufbar, nicht im öffentlichen `www`-Ordner)
- Optional Video beim Klingeln (`camera.record`) mit Vorlauf, im selben Ordner und unter demselben Namen wie das Foto (`.mp4`)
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
- Uhrzeit des letzten Klingelns und Verlauf der letzten Snapshots; Bilder mit Video öffnen die Aufnahmen-Ansicht
- Vollbild über Header und Seitenleiste von Home Assistant, Layout für Quer- und Hochformat
- Optik im Stil moderner Glas-Dashboards (dunkler Verlauf, halbtransparente Kacheln), Farben per Home Assistant Theme anpassbar

**Aufnahmen-Karte**
- Letzte Klingel-Videos im selben Stil: Player links, Liste rechts
- Filter Alle / Heute / Gestern / Älter, Neuere / Ältere, Kachel zurück zum Live-Bild
- Vorschau aus dem Foto des Blueprints; Videos ohne Foto zeigen das Bild nach einer Sekunde
- Liest auch ältere Dateinamen im Format `08.12.2026 - 14_32_05.mp4`

## Installation

Anleitung Schritt für Schritt: **[SETUP.de.md](SETUP.de.md)**

Kurzfassung: go2rtc mit Rückkanal einrichten, Karte über HACS installieren, Dashboard anlegen, Sprachnachrichten als Text-Helfer anlegen, Blueprint importieren. Voraussetzungen und Netzwerkspeicher für Snapshots stehen ebenfalls dort.

## Konfiguration

### Karte `custom:doorbell-notification-card`

| Option | Pflicht | Standard | Beschreibung |
|---|---|---|---|
| `stream` | ja | – | go2rtc-Streamname |
| `title` | | `Haustür` | Anzeige im Live-Badge |
| `back_path` | | `/` | Ziel des Schließen-Buttons (X oben rechts), z. B. das Haupt-Dashboard |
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
| `recordings_path` | | – | Pfad der Aufnahmen-Ansicht. Zeigt die Kachel „Aufnahmen“; Tippen auf ein Bild mit Video öffnet dort das Video. Leer = keine Kachel, Bild groß anzeigen. |

Beispiel:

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

### Karte `custom:doorbell-recordings-card`

| Option | Pflicht | Standard | Beschreibung |
|---|---|---|---|
| `folder` | | `doorbell` | Ordner relativ zu `/media`, wie „Snapshot-Ordner“ im Blueprint |
| `title` | | `Haustür` | Anzeige im Badge |
| `count` | | `24` | Anzahl Videos in der Liste |
| `back_path` | | `/` | Ziel des Schließen-Buttons (X) |
| `live_path` | | – | Ziel der Kachel „Live“ (leer = ausgeblendet) |
| `doorbell_entity` | | – | Klingel-Sensor; nach dem Klingeln lädt die Liste neu |
| `autoplay` | | `true` | Gewähltes Video sofort abspielen (ohne Berührung stumm) |
| `fullscreen` | | `true` | Vollbild über Header und Seitenleiste |
| `height` | | `100vh` | Höhe ohne Vollbild |
| `idle_return` | | `0` | Minuten ohne Berührung, danach zurück zu `back_path` (nicht während der Wiedergabe) |

Mit `?t=2026-12-08_14-32-05` in der Adresse wählt die Karte die Aufnahme zu dieser Zeit. Wird sie aus der Gegensprech-Karte geöffnet, hängt diese `?from=<ansicht>` an. X und „Live“ führen dann zurück zu dieser Ansicht (z. B. `mobil`) statt zu `back_path` / `live_path`. Eine Aufnahmen-Ansicht reicht so für Tablet und Handy.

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

| Feld (Name im Blueprint) | Beschreibung |
|---|---|
| Trigger entity | Klingel-Sensor (Wechsel `off` → `on`) |
| Doorbell camera | Kamera-Entität für den Snapshot |
| Snapshot folder under /media | z. B. `doorbell` oder `<netzwerkspeicher>/doorbell` |
| Record video | Länge in Sekunden, 0 = kein Video. Gleicher Ordner und Name wie das Foto. |
| Lookback | Vorlauf in Sekunden vor dem Klingeln; nur mit „Stream vorladen“ an der Kamera |
| Devices to notify | Handys mit Companion App |
| Live button title / target | Leer = Kamera-Popup; alternativ Pfad einer Dashboard-Ansicht |
| Tablet navigation | Auswahl-Entität von Kiosk Satellite (optional) |
| Doorbell view / Return view | Optionen der Auswahl-Entität, exakt wie dort angezeigt |
| Return after | Minuten nach dem letzten Klingeln |
| Reolink Talk player | Leer = keine Sprach-Buttons in der Push-Nachricht |
| Text-to-speech entity | TTS-Entität |
| Message from the phone | Text-Helfer für den festen Button in der Push-Nachricht |
| Reply possible for | Minuten, in denen die Buttons am Handy wirken. Nach einer Antwort wird die Benachrichtigung auf allen gewählten Handys entfernt. |

Die Eingaben des Blueprints sind auf Englisch beschriftet. Die Texte der Buttons in der Push-Nachricht („Antworten“, „Sprechen“) sind deutsch.

Android zeigt höchstens drei Buttons pro Benachrichtigung: Live, eine feste Nachricht und Antworten.

## Fehlersuche

| Problem | Ursache / Lösung |
|---|---|
| Kein Mikrofon am Tablet | Home Assistant muss per HTTPS laufen oder Kiosk Satellite mit „Proxy für sicheren Kontext“. Mikrofon-Berechtigung der App prüfen. Wake-Word-Erkennung kann das Mikrofon belegen. |
| Kein Ton in der Kiosk-Kameraansicht | Kiosk Satellite: „Play sound for a single camera“ einschalten |
| Sprachnachricht abgehackt | Nicht gleichzeitig den go2rtc-Rückkanal nutzen. Die Karte entfernt die Mikrofonspur während Ansagen. Gegenprobe mit geschlossener Ansicht über `tts.speak`. |
| Alte Kartenversion | HACS: Update installieren und neu laden. Manuell: Zahl hinter `?v=` erhöhen. Die Version steht unten in der Seitenleiste. |
| go2rtc zeigt alte Version | Die eingebaute Kopie der WebRTC-Integration belegt Port 1984 (siehe [SETUP.de.md](SETUP.de.md), Schritt 1) |
| Farben aus dem Theme greifen nicht | Themes neu laden, Theme in der Ansicht oder im Profil auswählen, Kartenversion ab 1.9.0 prüfen. Werte mit Anführungszeichen eintragen. |
| Keine Push-Nachricht | Ablaufverfolgung der Automation prüfen. Nach Blueprint-Updates die Automation einmal öffnen und speichern. |
| Kein Video bei schnellem zweitem Klingeln | Die Kamera nimmt noch auf. Der Blueprint überspringt die zweite Aufnahme und macht weiter. |
| Video spielt nicht ab | Browser spielen meist nur H.264. Kamera-Stream auf H.264 stellen (bei Reolink Sub- oder Main-Stream prüfen). |
| Keine Videos in der Aufnahmen-Karte | `folder` muss dem Snapshot-Ordner im Blueprint entsprechen, „Video aufnehmen“ > 0 |
| Sprachnachrichten fehlen in der Karte | Label am Text-Helfer prüfen. Wenn das Frontend keine Labels liefert, braucht die Karte einen Admin-Benutzer. |

## Sicherheit

- Snapshots und Videos liegen unter `/media` und nicht in `/config/www`. Dateien in `www` sind ohne Anmeldung abrufbar.
- go2rtc-API und RTSP mit Passwort absichern. Port 1984 nicht ins Internet freigeben.
- Zugangsdaten der Klingel stehen im Klartext in `go2rtc.yaml`. Nicht ins Repository einchecken.

## Danksagung

- Blueprint basiert auf [Doorbell cam actionable notification with app launcher](https://community.home-assistant.io/t/doorbell-cam-actionable-notification-with-app-launcher/489144)
- [go2rtc](https://github.com/AlexxIT/go2rtc) und [WebRTC Camera](https://github.com/AlexxIT/WebRTC) von AlexxIT
- [Reolink Talk](https://github.com/magicx78/reolink_talk)
- [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite)

## Lizenz

MIT – siehe `LICENSE`.
