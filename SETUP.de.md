# Setup – ha-doorbell-notification

[English](SETUP.md) | **Deutsch**

Installation Schritt für Schritt. Überblick, Konfigurationsoptionen und Fehlersuche: [README.de.md](README.de.md).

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

### 7. Theme (optional)

1. `examples/ha-doorbell-notification-theme.yaml` nach `/config/themes/doorbell-notification.yaml` kopieren.
2. In `configuration.yaml`:
   ```yaml
   frontend:
     themes: !include_dir_merge_named themes
   ```
   Wenn die Zeile neu ist, HA neu starten. Sonst reicht **Entwicklerwerkzeuge → Aktionen →** `frontend.reload_themes`.
3. Die Ansicht mit `?edit=1` öffnen, die Ansicht bearbeiten (Stift) und unter **Theme** z. B. `doorbell-notification-light` wählen. Oder im Raw-Konfigurationseditor:
   ```yaml
   views:
     - path: live
       theme: doorbell-notification-light
   ```

Alle Theme-Variablen: [README.de.md → Farben per Theme](README.de.md#farben-per-theme).

## Snapshots auf einem Netzwerkspeicher

Netzwerkspeicher unter **Einstellungen → System → Speicher** mit Verwendung **Medien** einbinden. Er liegt dann unter `/media/<name>`. Im Blueprint `<name>/doorbell` als Ordner eintragen. Falls HA nicht schreiben darf, den Pfad unter `allowlist_external_dirs` freigeben.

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
