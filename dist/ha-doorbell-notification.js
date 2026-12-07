/*
 * ha-doorbell-notification-card – Gegensprech-Ansicht fuer die Haustuer im HausPanel-Stil
 * Benoetigt: WebRTC Camera (HACS) fuer custom:webrtc-camera
 * Repo: https://github.com/Airlephant/ha-doorbell-notification
 *
 * Konfiguration (Beispiel):
 *   type: custom:ha-doorbell-notification-card
 *   stream: camera.reolink_intercom_2wege   # go2rtc-Streamname (Pflicht)
 *   title: Haustür
 *   back_path: /lovelace/0                   # Ziel des Schliessen-Buttons (X)
 *   snapshot_folder: unraid/doorbell         # wie im Blueprint (relativ zu /media)
 *   snapshot_count: 6
 *   light_entity: light.licht_haustur
 *   door_entity:                             # optional: lock.*, button.*, switch.*, script.*
 *   doorbell_entity:                         # optional: Klingel-Sensor fuer "Es klingelt"
 *   talk_player: media_player.reolink_talk_intercom_reolink   # Reolink Talk (HACS)
 *   tts_entity: tts.home_assistant_cloud
 *   volume_entity:      # Lautstaerke: media_player.* oder number.* (Standard: talk_player)
 *   message_label: Sprachnachricht           # alle Text-Helfer (input_text) mit diesem Label
 *                                            # Name = Button, Symbol = Kachel, Wert = gesprochener Text
 *   messages:                                # optional zusaetzlich: feste Texte oder Skripte
 *     - name: Paket abstellen
 *       text: Bitte das Paket vor der Tür abstellen, danke!
 *       icon: mdi:package-variant-closed
 *     - name: Eigenes Skript
 *       entity: script.irgendwas
 *   mic_default: false
 *   sound_default: true
 *   height: 100vh
 *   fullscreen: true    # deckt HA-Header/Seitenleiste ab (aus im Bearbeitungsmodus ?edit=1)
 *   idle_return: 5      # Minuten ohne Beruehrung -> zurueck zu back_path (0 = aus)
 *
 * Farben: ueber Theme-Variablen kpc-* im HA-Theme (Liste KPC_THEME_VARS),
 * Beispiel in examples/ha-doorbell-notification-theme.yaml
 */

const KPC_VERSION = "1.12.0";

// Theme-Variablen, die im HA-Theme gesetzt werden koennen (ohne fuehrende --)
const KPC_THEME_VARS = [
  "kpc-text",
  "kpc-text-muted",
  "kpc-tile-background",
  "kpc-tile-background-strong",
  "kpc-border-color",
  "kpc-yellow",
  "kpc-green",
  "kpc-blue",
  "kpc-red",
  "kpc-on-accent",
  "kpc-on-red",
  "kpc-background",
  "kpc-video-background",
  "kpc-badge-background",
  "kpc-armed-background",
  "kpc-overlay-background",
  "kpc-font-family",
];

function deepAll(root, pred, out = []) {
  if (!root) return out;
  if (root instanceof Element && pred(root)) out.push(root);
  if (root.shadowRoot) deepAll(root.shadowRoot, pred, out);
  const kids = root.children ? Array.from(root.children) : [];
  for (const k of kids) deepAll(k, pred, out);
  return out;
}

function parseSnapshotTime(name) {
  const m = /(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})/.exec(name || "");
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

function fmtTime(d) {
  return d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

function fmtRelative(d) {
  const diff = Math.round((Date.now() - d.getTime()) / 60000);
  if (diff < 1) return "gerade eben";
  if (diff < 60) return `vor ${diff} Min.`;
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const yesterday = new Date(today.getTime() - 86400000).toDateString() === d.toDateString();
  if (sameDay) return `heute, ${fmtTime(d)}`;
  if (yesterday) return `gestern, ${fmtTime(d)}`;
  return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) + `, ${fmtTime(d)}`;
}

class KlingelPanelCard extends HTMLElement {
  setConfig(config) {
    if (!config || !config.stream) {
      throw new Error("ha-doorbell-notification-card: 'stream' (go2rtc-Streamname) fehlt");
    }
    this._config = {
      title: "Haustür",
      back_path: "/",
      snapshot_folder: "doorbell",
      snapshot_count: 6,
      light_entity: null,
      door_entity: null,
      doorbell_entity: null,
      messages: [],
      message_label: null,
      talk_player: null,
      tts_entity: "tts.home_assistant_cloud",
      tts_language: null,
      volume_entity: null,
      mic_default: false,
      sound_default: true,
      height: "100vh",
      fullscreen: true,
      idle_return: 0,
      ...config,
    };
    this._micOn = !!this._config.mic_default;
    this._soundOn = !!this._config.sound_default;
    this._snapshots = [];
    this._doorArmed = false;
    if (this._built) {
      this._build();
      this._createCamera();
    }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (!this._built) {
      this._build();
      this._createCamera();
    }
    if (this._cam) this._cam.hass = hass;
    if (first || hass.themes !== this._lastThemes) {
      this._lastThemes = hass.themes;
      this._syncTheme();
    }

    const bell = this._config.doorbell_entity;
    const bellChanged = bell && hass.states[bell] && hass.states[bell].last_changed !== this._lastBellChange;
    if (bell && hass.states[bell]) this._lastBellChange = hass.states[bell].last_changed;

    if (first) this._loadSnapshots();
    else if (bellChanged) {
      setTimeout(() => this._loadSnapshots(), 4000);
      this._resetIdle();
    }

    this._refreshLabelMessages(first);
    this._updateState();
  }

  getCardSize() {
    return 12;
  }

  connectedCallback() {
    if (this._portal && !this._portal.isConnected) document.body.appendChild(this._portal);
    this._syncTheme();
    this._resetIdle();
    this._clockTimer = setInterval(() => this._updateClock(), 15000);
    this._snapTimer = setInterval(() => this._loadSnapshots(), 60000);
    if (this._built) {
      this._updateClock();
      this._loadSnapshots();
      // Bei jedem Oeffnen mit den Standardwerten starten
      this._micOn = !!this._config.mic_default;
      this._soundOn = !!this._config.sound_default;
      // Portal wurde neu eingehaengt: Verbindung frisch aufbauen
      if (this._portal) this._createCamera();
      else {
        this._applyMic();
        this._applySound();
      }
      this._updateState();
    }
  }

  disconnectedCallback() {
    clearTimeout(this._idleTimer);
    if (this._portal) this._portal.remove();
    clearInterval(this._micTimer);
    clearInterval(this._clockTimer);
    clearInterval(this._snapTimer);
  }

  /* ---------- Aufbau ---------- */

  _ensureRoot() {
    if (this._isFullscreen()) {
      // Eigener Container direkt unter <body>, damit HA-Header und Container
      // das Vollbild nicht einschraenken
      if (!this._portal) {
        this._portal = document.createElement("div");
        this._portal.className = "ha-doorbell-notification-portal";
        this._portal.attachShadow({ mode: "open" });
      }
      if (this.isConnected && !this._portal.isConnected) document.body.appendChild(this._portal);
      this._sr = this._portal.shadowRoot;
    } else {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      this._sr = this.shadowRoot;
    }
  }

  _build() {
    this._ensureRoot();
    const c = this._config;
    this._syncTheme();
    this._sr.innerHTML = `
      <style>
        :host {
          /* Interne Werte: im HA-Theme ueber kpc-* ueberschreibbar (siehe README, Theme) */
          --_text: var(--kpc-text, #f2f4f5);
          --_muted: var(--kpc-text-muted, rgba(255, 255, 255, 0.6));
          --_glass: var(--kpc-tile-background, rgba(255, 255, 255, 0.07));
          --_glass-strong: var(--kpc-tile-background-strong, rgba(255, 255, 255, 0.11));
          --_border: var(--kpc-border-color, rgba(255, 255, 255, 0.12));
          --_yellow: var(--kpc-yellow, #f6c844);
          --_green: var(--kpc-green, #8fd3a7);
          --_blue: var(--kpc-blue, #8fb3e0);
          --_red: var(--kpc-red, #f06262);
          --_on-accent: var(--kpc-on-accent, #1d2433);
          --_on-red: var(--kpc-on-red, #ffffff);
          --_bg: var(--kpc-background, linear-gradient(160deg, #2d4b4f 0%, #24363f 45%, #1d2433 100%));
          --_video-bg: var(--kpc-video-background, #000000);
          --_badge-bg: var(--kpc-badge-background, rgba(20, 28, 36, 0.6));
          --_armed-bg: var(--kpc-armed-background, #f4f1ea);
          --_overlay-bg: var(--kpc-overlay-background, rgba(10, 14, 20, 0.85));
          --_font: var(--kpc-font-family, "Outfit", var(--paper-font-body1_-_font-family, system-ui), system-ui, sans-serif);
          display: block;
        }
        * { box-sizing: border-box; }
        .root {
          position: relative;
          height: ${c.height};
          width: 100%;
          max-width: 100%;
          display: flex;
          gap: 16px;
          padding: 16px;
          color: var(--_text);
          font-family: var(--_font);
          background: var(--_bg);
          overflow: hidden;
        }
        .video {
          flex: 1;
          min-width: 0;
          position: relative;
          border-radius: 22px;
          overflow: hidden;
          background: var(--_video-bg);
          border: 1px solid var(--_border);
          display: flex;
          align-items: center;
          justify-content: center;
          --ha-card-background: transparent;
          --ha-card-border-width: 0;
          --ha-card-border-radius: 0;
          --ha-card-box-shadow: none;
        }
        .root.fs {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          z-index: 5;
          width: auto;
          height: auto;
        }
        .cam { width: 100%; min-width: 0; }
        .video webrtc-camera { display: block; width: 100%; max-width: 100%; }
        .badge {
          position: absolute;
          top: 16px;
          left: 16px;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: 999px;
          background: var(--_badge-bg);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid var(--_border);
          font-size: 14px;
          font-weight: 600;
        }
        .close {
          position: absolute;
          top: 26px;
          right: 26px;
          z-index: 3;
          width: 44px;
          height: 44px;
          padding: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: var(--_badge-bg);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid var(--_border);
          color: var(--_text);
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .close:active { transform: scale(0.94); }
        .close ha-icon { --mdc-icon-size: 24px; }
        .badge .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--_red); }
        .badge.ringing .dot { animation: pulse 1s infinite; }
        .badge.live .dot { background: var(--_green); }
        @keyframes pulse { 50% { opacity: 0.2; transform: scale(1.6); } }

        .side {
          width: clamp(300px, 34vw, 420px);
          min-width: 0;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 18px 16px;
          border-radius: 24px;
          background: var(--_glass);
          border: 1px solid var(--_border);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          overflow-y: auto;
          overflow-x: hidden;
        }
        .date {
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--_muted);
        }
        .clock { font-size: 40px; font-weight: 300; line-height: 1.05; margin-top: 4px; }
        .label {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--_muted);
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .count {
          font-size: 10px;
          padding: 2px 7px;
          border-radius: 999px;
          background: var(--_glass-strong);
          color: var(--_text);
          letter-spacing: 0;
        }
        .last { display: flex; align-items: baseline; gap: 10px; }
        .last .t { font-size: 26px; font-weight: 500; }
        .last .r { font-size: 13px; color: var(--_muted); }

        .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .tile {
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 16px;
          background: var(--_glass);
          border: 1px solid var(--_border);
          color: var(--_text);
          cursor: pointer;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.15s, transform 0.1s;
          font: inherit;
          text-align: left;
        }
        .tile:active { transform: scale(0.97); }
        .tile .ic {
          width: 36px;
          height: 36px;
          flex-shrink: 0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--_glass-strong);
          color: var(--_text);
          --mdc-icon-size: 20px;
        }
        .tile .tx { min-width: 0; }
        .tile .n { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .tile .s { font-size: 12px; color: var(--_muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .tile.on-green .ic { background: var(--_green); color: var(--_on-accent); }
        .tile.on-blue .ic { background: var(--_blue); color: var(--_on-accent); }
        .tile.on-yellow .ic { background: var(--_yellow); color: var(--_on-accent); }
        .tile.armed { background: var(--_armed-bg); color: var(--_on-accent); }
        .tile.armed .s { color: var(--_on-accent); opacity: 0.7; }
        .tile.armed .ic { background: var(--_red); color: var(--_on-red); }
        .tile.wide { grid-column: 1 / -1; }
        .vol { cursor: default; }
        .vol .tx { flex: 1; }
        .vol .row { display: flex; align-items: center; gap: 10px; }
        .vol input[type="range"] {
          flex: 1;
          min-width: 0;
          height: 28px;
          accent-color: var(--_blue);
          background: transparent;
        }
        .vol .pct { font-size: 12px; color: var(--_muted); width: 38px; text-align: right; }
        .hidden { display: none !important; }

        .snaps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .snap {
          position: relative;
          aspect-ratio: 4 / 3;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid var(--_border);
          background: var(--_glass);
          cursor: pointer;
        }
        .snap img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .snap span {
          position: absolute;
          left: 0; right: 0; bottom: 0;
          padding: 3px 6px;
          font-size: 11px;
          font-weight: 600;
          background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
        }
        .empty { font-size: 13px; color: var(--_muted); }

        .spacer { flex: 1; }
        .head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 16px; padding-right: 48px; }
        .ver { font-size: 10px; color: var(--_muted); text-align: right; opacity: 0.6; }

        .overlay {
          position: fixed;
          inset: 0;
          z-index: 10;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          background: var(--_overlay-bg);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          color: var(--_text);
          font-family: inherit;
        }
        .overlay img { max-width: 92vw; max-height: 80vh; border-radius: 18px; }
        .overlay .cap { font-size: 15px; color: var(--_muted); }

        /* Hochformat (z. B. Fire HD 10 an der Wand): Video oben, Bedienung darunter */
        @media (orientation: portrait), (max-width: 700px) {
          .root { flex-direction: column; }
          .video { flex: 0 0 auto; height: 42%; min-height: 0; }
          .side { width: auto; flex: 1 1 auto; min-height: 0; }
          .head { flex-direction: row; align-items: flex-end; justify-content: space-between; gap: 16px; padding-right: 0; }
          .snaps { grid-template-columns: repeat(6, minmax(0, 1fr)); }
        }
        /* Handy: 6 Bilder nebeneinander sind zu klein, daher 3 pro Reihe */
        @media (max-width: 600px) {
          .snaps { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
      </style>

      <div class="root${this._isFullscreen() ? " fs" : ""}">
        <button class="close" id="back" title="Schließen" aria-label="Schließen"><ha-icon icon="mdi:close"></ha-icon></button>
        <div class="video">
          <div class="cam"></div>
          <div class="badge live" id="badge"><span class="dot"></span><span id="badgeText">${c.title} · Live</span></div>
        </div>

        <div class="side">
          <div class="head">
            <div>
              <div class="date" id="date"></div>
              <div class="clock" id="clock"></div>
            </div>
            <div>
              <div class="label">Zuletzt geklingelt</div>
              <div class="last"><span class="t" id="lastT">–</span><span class="r" id="lastR"></span></div>
            </div>
          </div>

          <div>
            <div class="label">Gegensprechen</div>
            <div class="tiles">
              <button class="tile" id="mic">
                <span class="ic"><ha-icon id="micIcon"></ha-icon></span>
                <span class="tx"><div class="n">Mikrofon</div><div class="s" id="micS"></div></span>
              </button>
              <button class="tile" id="sound">
                <span class="ic"><ha-icon id="soundIcon"></ha-icon></span>
                <span class="tx"><div class="n">Ton</div><div class="s" id="soundS"></div></span>
              </button>
              <button class="tile" id="light">
                <span class="ic"><ha-icon id="lightIcon" icon="mdi:lightbulb-outline"></ha-icon></span>
                <span class="tx"><div class="n">Licht</div><div class="s" id="lightS"></div></span>
              </button>
              <div class="tile wide vol" id="vol">
                <span class="ic"><ha-icon icon="mdi:bullhorn-outline"></ha-icon></span>
                <span class="tx">
                  <div class="n">Lautstärke Klingel</div>
                  <div class="row">
                    <input type="range" id="volR" min="0" max="100" step="1" />
                    <span class="pct" id="volP"></span>
                  </div>
                </span>
              </div>
              <button class="tile" id="door">
                <span class="ic"><ha-icon icon="mdi:door-open"></ha-icon></span>
                <span class="tx"><div class="n">Tür öffnen</div><div class="s" id="doorS">Antippen</div></span>
              </button>
            </div>
          </div>

          <div id="msgBox">
            <div class="label">Sprachnachrichten</div>
            <div class="tiles" id="msgs"></div>
          </div>

          <div>
            <div class="label">Verlauf <span class="count" id="snapCount">0</span></div>
            <div class="snaps" id="snaps"></div>
          </div>

          <div class="spacer"></div>
          <div class="ver">ha-doorbell-notification ${KPC_VERSION}</div>
        </div>
      </div>
    `;

    const $ = (id) => this._sr.getElementById(id);
    this._el = {
      cam: this._sr.querySelector(".cam"),
      badge: $("badge"),
      badgeText: $("badgeText"),
      date: $("date"),
      clock: $("clock"),
      lastT: $("lastT"),
      lastR: $("lastR"),
      mic: $("mic"),
      micIcon: $("micIcon"),
      micS: $("micS"),
      sound: $("sound"),
      soundIcon: $("soundIcon"),
      soundS: $("soundS"),
      light: $("light"),
      lightIcon: $("lightIcon"),
      lightS: $("lightS"),
      vol: $("vol"),
      volR: $("volR"),
      volP: $("volP"),
      door: $("door"),
      doorS: $("doorS"),
      snaps: $("snaps"),
      msgBox: $("msgBox"),
      msgs: $("msgs"),
      snapCount: $("snapCount"),
      back: $("back"),
    };

    this._el.mic.addEventListener("click", () => this._toggleMic());
    this._el.sound.addEventListener("click", () => this._toggleSound());
    this._el.light.addEventListener("click", () => this._toggleLight());
    this._el.door.addEventListener("click", () => this._openDoor());
    this._el.volR.addEventListener("input", () => {
      this._volDragging = true;
      this._el.volP.textContent = `${this._el.volR.value} %`;
    });
    this._el.volR.addEventListener("change", () => {
      this._setVolume(Number(this._el.volR.value));
      setTimeout(() => (this._volDragging = false), 1500);
    });
    this._el.back.addEventListener("click", () => this._goBack());
    this._sr.querySelector(".root").addEventListener(
      "pointerdown",
      () => {
        this._resetIdle();
        // Erste Beruehrung schaltet den blockierten Ton frei
        if (this._soundOn && this._soundBlocked) this._applySound();
      },
      { passive: true }
    );

    this._renderMessages();

    this._built = true;
    this._updateClock();
    this._renderSnapshots();
    this._updateState();
  }

  _syncTheme() {
    // Im Vollbild haengt die Karte direkt unter <body> und erbt das Theme der
    // Ansicht nicht. Deshalb die kpc-*-Werte vom Karten-Element uebernehmen.
    // Ein Theme-Wechsel greift erst nach dem Neuzeichnen der Ansicht,
    // daher einen Frame spaeter nochmal.
    const copy = () => {
      if (!this._portal || !this.isConnected) return;
      const cs = getComputedStyle(this);
      for (const name of KPC_THEME_VARS) {
        const v = cs.getPropertyValue(`--${name}`).trim();
        if (v) this._portal.style.setProperty(`--${name}`, v);
        else this._portal.style.removeProperty(`--${name}`);
      }
    };
    copy();
    requestAnimationFrame(copy);
  }

  _isFullscreen() {
    if (!this._config.fullscreen) return false;
    // Im Bearbeitungsmodus (URL enthaelt ?edit=1) nicht ueberdecken
    return !new URLSearchParams(window.location.search).has("edit");
  }

  /* ---------- Kamera ---------- */

  async _createCamera() {
    if (!this._el) return;
    await customElements.whenDefined("webrtc-camera");
    const cam = document.createElement("webrtc-camera");
    cam.setConfig({
      url: this._config.stream,
      mode: "webrtc",
      // Immer mit Mikrofon verbinden; an/aus schaltet nur die Spur (ohne Neuaufbau)
      media: "video,audio,microphone",
      muted: !this._soundOn,
      ui: false,
    });
    if (this._hass) cam.hass = this._hass;
    this._el.cam.replaceChildren(cam);
    this._cam = cam;
    // Ton- und Mikrofon-Zustand nachziehen, sobald die Verbindung steht
    setTimeout(() => this._applySound(), 1500);
    setTimeout(() => this._applySound(), 4000);
    clearInterval(this._micTimer);
    let tries = 0;
    this._micTimer = setInterval(() => {
      tries++;
      const found = this._applyMic();
      if (found || tries > 40) clearInterval(this._micTimer);
    }, 250);
  }

  _micSenders() {
    // Audio-Sender der Verbindung(en); die echte Mikrofon-Spur wird gemerkt,
    // damit sie nach replaceTrack(null) wieder eingesetzt werden kann
    const out = [];
    for (const pc of this._peerConnections()) {
      for (const t of pc.getTransceivers ? pc.getTransceivers() : []) {
        const snd = t.sender;
        if (!snd) continue;
        if (snd.track && snd.track.kind === "audio" && !snd._kpcTrack) snd._kpcTrack = snd.track;
        if (snd._kpcTrack) out.push(snd);
      }
    }
    return out;
  }

  _applyMic(forceOff = false) {
    // Aus = Spur komplett entfernen, damit keine Stille-Pakete an die Klingel gehen
    // (sonst konkurriert der Rueckkanal mit Ansagen und es klingt abgehackt)
    const on = this._micOn && !forceOff;
    const senders = this._micSenders();
    for (const snd of senders) {
      if (on) {
        snd._kpcTrack.enabled = true;
        if (snd.track !== snd._kpcTrack) snd.replaceTrack(snd._kpcTrack).catch(() => {});
      } else if (snd.track) {
        snd.replaceTrack(null).catch(() => {});
      }
    }
    return senders.length > 0;
  }

  _peerConnections() {
    if (!this._cam) return [];
    return deepAll(this._cam, (el) => el.pc && typeof el.pc.getSenders === "function").map((el) => el.pc);
  }

  _toggleMic() {
    this._micOn = !this._micOn;
    if (!this._applyMic()) {
      // Noch keine Mikrofon-Spur (Verbindung laeuft noch oder wurde abgelehnt): neu verbinden
      this._createCamera();
    }
    this._updateState();
  }

  _applySound() {
    if (!this._cam) return;
    const videos = deepAll(this._cam, (el) => el.tagName === "VIDEO");
    for (const v of videos) {
      if (!this._soundOn) {
        v.muted = true;
        continue;
      }
      v.muted = false;
      const p = v.play();
      if (p && p.catch) {
        p.then(() => {
          if (!v.muted && this._soundBlocked) {
            this._soundBlocked = false;
            this._updateState();
          }
        }).catch(() => {
          // Browser verbietet Ton ohne Beruehrung: stumm weiterspielen,
          // beim ersten Antippen wird der Ton eingeschaltet
          v.muted = true;
          v.play().catch(() => {});
          this._soundBlocked = true;
          this._updateState();
        });
      }
      // Manche Browser pausieren statt zu werfen
      setTimeout(() => {
        if (this._soundOn && (v.paused || v.muted)) {
          v.muted = true;
          v.play().catch(() => {});
          this._soundBlocked = true;
          this._updateState();
        }
      }, 800);
    }
  }

  _toggleSound() {
    this._soundOn = !this._soundOn;
    this._applySound();
    this._updateState();
  }

  /* ---------- Aktionen ---------- */

  _volumeEntity() {
    return this._config.volume_entity || this._config.talk_player || null;
  }

  // Lautstaerke als Prozent 0..100 lesen
  _readVolume() {
    const e = this._volumeEntity();
    const st = e && this._hass ? this._hass.states[e] : null;
    if (!st) return null;
    if (e.startsWith("media_player.")) {
      const v = st.attributes.volume_level;
      return typeof v === "number" ? Math.round(v * 100) : null;
    }
    const val = parseFloat(st.state);
    if (isNaN(val)) return null;
    const min = Number(st.attributes.min ?? 0);
    const max = Number(st.attributes.max ?? 100);
    return max > min ? Math.round(((val - min) / (max - min)) * 100) : null;
  }

  _setVolume(pct) {
    const e = this._volumeEntity();
    if (!e || !this._hass) return;
    if (e.startsWith("media_player.")) {
      this._hass.callService("media_player", "volume_set", { entity_id: e, volume_level: pct / 100 });
    } else {
      const st = this._hass.states[e];
      const min = Number((st && st.attributes.min) ?? 0);
      const max = Number((st && st.attributes.max) ?? 100);
      const step = Number((st && st.attributes.step) ?? 1);
      let v = min + ((max - min) * pct) / 100;
      v = Math.round(v / step) * step;
      const domain = e.split(".")[0];
      this._hass.callService(domain === "input_number" ? "input_number" : "number", "set_value", {
        entity_id: e,
        value: v,
      });
    }
  }

  _toggleLight() {
    const e = this._config.light_entity;
    if (!e || !this._hass) return;
    this._hass.callService("light", "toggle", { entity_id: e });
  }

  _openDoor() {
    const e = this._config.door_entity;
    if (!e || !this._hass) return;
    if (!this._doorArmed) {
      this._doorArmed = true;
      this._updateState();
      clearTimeout(this._doorTimer);
      this._doorTimer = setTimeout(() => {
        this._doorArmed = false;
        this._updateState();
      }, 3000);
      return;
    }
    clearTimeout(this._doorTimer);
    this._doorArmed = false;
    const domain = e.split(".")[0];
    const call = {
      lock: ["lock", "open"],
      button: ["button", "press"],
      script: ["script", "turn_on"],
      switch: ["switch", "turn_on"],
      input_boolean: ["input_boolean", "turn_on"],
    }[domain];
    if (call) this._hass.callService(call[0], call[1], { entity_id: e });
    this._el.doorS.textContent = "Geöffnet";
    setTimeout(() => this._updateState(), 2500);
  }

  _resetIdle() {
    clearTimeout(this._idleTimer);
    const min = Number(this._config && this._config.idle_return) || 0;
    if (min <= 0 || !this.isConnected) return;
    this._idleTimer = setTimeout(() => {
      // Nicht mitten im Gespraech zurueckspringen
      if (this._micOn) return this._resetIdle();
      if (this.isConnected) this._goBack();
    }, min * 60000);
  }

  _goBack() {
    clearTimeout(this._idleTimer);
    const path = this._config.back_path || "/";
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  /* ---------- Sprachnachrichten ---------- */

  _allMessages() {
    const fixed = Array.isArray(this._config.messages) ? this._config.messages : [];
    return [...fixed, ...(this._labelMessages || [])];
  }

  async _loadLabels() {
    if (!this._hass || this._labelsLoading) return;
    this._labelsLoading = true;
    try {
      this._labels = await this._hass.callWS({ type: "config/label_registry/list" });
    } catch (e) {
      this._labels = [];
    }
    // Fallback, falls das Frontend keine Labels an den Entitaeten mitliefert
    const reg = this._hass.entities || {};
    const hasLabels = Object.values(reg).some((r) => Array.isArray(r.labels));
    if (!hasLabels) {
      try {
        const full = await this._hass.callWS({ type: "config/entity_registry/list" });
        this._labelMap = {};
        for (const r of full) this._labelMap[r.entity_id] = r.labels || [];
      } catch (e) {
        this._labelMap = null;
      }
    }
    this._labelsLoadedAt = Date.now();
    this._labelsLoading = false;
    this._refreshLabelMessages(false, true);
  }

  _labelId() {
    const want = String(this._config.message_label || "").trim().toLowerCase();
    if (!want) return null;
    const hit = (this._labels || []).find(
      (l) => l.label_id === want || String(l.name || "").toLowerCase() === want
    );
    return hit ? hit.label_id : want;
  }

  _refreshLabelMessages(first, force = false) {
    if (!this._config.message_label || !this._hass) return;
    // Label-Liste beim Start und danach alle 5 Minuten neu laden
    if (first || !this._labels || Date.now() - (this._labelsLoadedAt || 0) > 300000) {
      if (!this._labelsLoading && !force) this._loadLabels();
      if (!this._labels) return;
    }
    const id = this._labelId();
    const h = this._hass;
    const reg = h.entities || {};
    const list = Object.keys(reg)
      .filter((e) => {
        if (!e.startsWith("input_text.") || !h.states[e]) return false;
        const labels = reg[e].labels || (this._labelMap && this._labelMap[e]) || [];
        return labels.includes(id);
      })
      .map((e) => {
        const st = h.states[e];
        return {
          name: st.attributes.friendly_name || e,
          icon: st.attributes.icon || reg[e].icon || "mdi:message-text-outline",
          text: st.state,
          source: e,
        };
      })
      .filter((m) => m.text && m.text !== "unknown" && m.text !== "unavailable")
      .sort((a, b) => a.name.localeCompare(b.name, "de"));
    const sig = JSON.stringify(list);
    if (sig !== this._labelSig) {
      this._labelSig = sig;
      this._labelMessages = list;
      if (this._el) this._renderMessages();
    }
  }

  _renderMessages() {
    const list = this._allMessages();
    this._el.msgBox.classList.toggle("hidden", !list.length);
    this._el.msgs.replaceChildren();
    for (const m of list) {
      if (!m || (!m.entity && !m.text)) continue;
      const b = document.createElement("button");
      b.className = "tile" + (list.length === 1 ? " wide" : "");
      b.innerHTML = `
        <span class="ic"><ha-icon></ha-icon></span>
        <span class="tx"><div class="n"></div><div class="s">Abspielen</div></span>`;
      b.querySelector("ha-icon").setAttribute("icon", m.icon || "mdi:message-text-outline");
      b.querySelector(".n").textContent = m.name || m.entity || m.text;
      b.addEventListener("click", () => this._playMessage(m, b));
      this._el.msgs.append(b);
    }
  }

  _playMessage(m, btn) {
    if (!this._hass) return;
    const c = this._config;

    // Zweites Antippen waehrend der Ansage: abbrechen
    if (btn.dataset.busy) {
      if (c.talk_player) this._hass.callService("media_player", "media_stop", { entity_id: c.talk_player });
      this._endMessage(btn);
      return;
    }

    if (m.text) {
      if (!c.talk_player) return;
      const data = { media_player_entity_id: c.talk_player, message: m.text, cache: true };
      if (c.tts_language) data.language = c.tts_language;
      this._hass.callService("tts", "speak", data, { entity_id: c.tts_entity });
    } else if (m.entity) {
      const domain = m.entity.split(".")[0];
      if (domain === "script") this._hass.callService("script", "turn_on", { entity_id: m.entity });
      else if (domain === "automation") this._hass.callService("automation", "trigger", { entity_id: m.entity });
      else if (domain === "button") this._hass.callService("button", "press", { entity_id: m.entity });
      else return;
    } else return;

    // Mikrofon-Spur waehrend der Ansage ganz abziehen
    this._applyMic(true);

    // Dauer: angegeben, sonst grob aus der Textlaenge geschaetzt (+ Vorlauf fuer TTS)
    const secs = m.duration || (m.text ? Math.ceil(m.text.length / 13) + 3 : 6);
    btn.dataset.busy = "1";
    btn.classList.add("on-green");
    btn.querySelector(".s").textContent = "Läuft · antippen = Stopp";
    clearTimeout(btn._kpcTimer);
    btn._kpcTimer = setTimeout(() => this._endMessage(btn), secs * 1000);
  }

  _endMessage(btn) {
    clearTimeout(btn._kpcTimer);
    delete btn.dataset.busy;
    btn.classList.remove("on-green");
    btn.querySelector(".s").textContent = "Abspielen";
    this._applyMic();
  }

  /* ---------- Snapshots ---------- */

  async _loadSnapshots() {
    if (!this._hass || this._loadingSnaps) return;
    this._loadingSnaps = true;
    const folder = String(this._config.snapshot_folder || "").replace(/^\/+|\/+$/g, "");
    try {
      const res = await this._hass.callWS({
        type: "media_source/browse_media",
        media_content_id: `media-source://media_source/local/${folder}`,
      });
      const files = (res.children || [])
        .filter((c) => !c.can_expand && /\.(jpe?g|png)$/i.test(c.title || ""))
        .sort((a, b) => (b.title || "").localeCompare(a.title || ""));
      this._snapTotal = files.length;
      const top = files.slice(0, this._config.snapshot_count);
      this._snapshots = await Promise.all(
        top.map(async (f) => {
          const r = await this._hass.callWS({
            type: "media_source/resolve_media",
            media_content_id: f.media_content_id,
          });
          return { title: f.title, url: r.url, time: parseSnapshotTime(f.title) };
        })
      );
      this._snapError = null;
    } catch (err) {
      this._snapError = (err && err.message) || "Ordner nicht gefunden";
      this._snapshots = [];
      this._snapTotal = 0;
    }
    this._loadingSnaps = false;
    this._renderSnapshots();
  }

  _renderSnapshots() {
    if (!this._el) return;
    const box = this._el.snaps;
    box.replaceChildren();
    this._el.snapCount.textContent = this._snapTotal || 0;

    if (this._snapError) {
      box.innerHTML = `<div class="empty" style="grid-column:1/-1">Verlauf nicht lesbar: ${this._snapError}</div>`;
    } else if (!this._snapshots.length) {
      box.innerHTML = `<div class="empty" style="grid-column:1/-1">Noch keine Aufnahmen</div>`;
    } else {
      for (const s of this._snapshots) {
        const d = document.createElement("div");
        d.className = "snap";
        const img = document.createElement("img");
        img.src = s.url;
        img.loading = "lazy";
        const cap = document.createElement("span");
        cap.textContent = s.time ? fmtTime(s.time) : "";
        d.append(img, cap);
        d.addEventListener("click", () => this._showSnapshot(s));
        box.append(d);
      }
    }

    const newest = this._snapshots[0];
    if (newest && newest.time) {
      this._el.lastT.textContent = fmtTime(newest.time);
      this._el.lastR.textContent = fmtRelative(newest.time);
    } else {
      this._el.lastT.textContent = "–";
      this._el.lastR.textContent = "";
    }
  }

  _showSnapshot(s) {
    const o = document.createElement("div");
    o.className = "overlay";
    const img = document.createElement("img");
    img.src = s.url;
    const cap = document.createElement("div");
    cap.className = "cap";
    cap.textContent = s.time ? fmtRelative(s.time) + " · zum Schließen antippen" : "Zum Schließen antippen";
    o.append(img, cap);
    o.addEventListener("click", () => o.remove());
    this._sr.append(o);
  }

  /* ---------- Anzeige ---------- */

  _updateClock() {
    if (!this._el) return;
    const now = new Date();
    this._el.date.textContent = now.toLocaleDateString("de-DE", {
      weekday: "long",
      day: "2-digit",
      month: "long",
    });
    this._el.clock.textContent = fmtTime(now);
    if (this._snapshots[0] && this._snapshots[0].time) {
      this._el.lastR.textContent = fmtRelative(this._snapshots[0].time);
    }
  }

  _updateState() {
    if (!this._el) return;
    const c = this._config;
    const h = this._hass;

    // Mikrofon
    this._el.mic.className = "tile" + (this._micOn ? " on-green" : "");
    this._el.micIcon.setAttribute("icon", this._micOn ? "mdi:microphone" : "mdi:microphone-off");
    this._el.micS.textContent = this._micOn ? "An" : "Aus";

    // Ton
    this._el.sound.className = "tile" + (this._soundOn ? " on-blue" : "");
    this._el.soundIcon.setAttribute("icon", this._soundOn ? "mdi:volume-high" : "mdi:volume-off");
    this._el.soundS.textContent = !this._soundOn ? "Aus" : this._soundBlocked ? "Antippen für Ton" : "An";

    // Licht
    const ls = c.light_entity && h ? h.states[c.light_entity] : null;
    this._el.light.classList.toggle("hidden", !c.light_entity);
    if (ls) {
      const on = ls.state === "on";
      this._el.light.className = "tile" + (on ? " on-yellow" : "");
      this._el.lightIcon.setAttribute("icon", on ? "mdi:lightbulb-on" : "mdi:lightbulb-outline");
      const bri = on && ls.attributes.brightness ? ` · ${Math.round((ls.attributes.brightness / 255) * 100)} %` : "";
      this._el.lightS.textContent = on ? "An" + bri : ls.state === "unavailable" ? "Nicht verfügbar" : "Aus";
    } else if (c.light_entity) {
      this._el.lightS.textContent = "Entität fehlt";
    }

    // Lautstaerke
    const ve = this._volumeEntity();
    this._el.vol.classList.toggle("hidden", !ve);
    if (ve && !this._volDragging) {
      const pct = this._readVolume();
      if (pct === null) {
        this._el.volP.textContent = "–";
      } else {
        this._el.volR.value = pct;
        this._el.volP.textContent = `${pct} %`;
      }
    }

    // Tuer
    this._el.door.classList.toggle("hidden", !c.door_entity);
    this._el.door.classList.toggle("armed", this._doorArmed);
    if (c.door_entity && this._el.doorS.textContent !== "Geöffnet") {
      this._el.doorS.textContent = this._doorArmed ? "Nochmal tippen" : "Antippen";
    }

    // Klingel-Badge
    const bs = c.doorbell_entity && h ? h.states[c.doorbell_entity] : null;
    const ringing = bs && bs.state === "on";
    this._el.badge.className = "badge " + (ringing ? "ringing" : "live");
    this._el.badgeText.textContent = ringing ? "Es klingelt" : `${c.title} · Live`;
  }
}

if (!customElements.get("ha-doorbell-notification-card")) {
  customElements.define("ha-doorbell-notification-card", KlingelPanelCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "ha-doorbell-notification-card",
    name: "Doorbell Notification",
    description: "Gegensprech-Ansicht fuer die Haustuer im HausPanel-Stil",
  });
  console.info(`%c HA-DOORBELL-NOTIFICATION %c ${KPC_VERSION} `, "background:#2d4b4f;color:#fff", "background:#f6c844;color:#1d2433");
}
