class TVControlCard extends HTMLElement {
  constructor() {
    super();
    this._config = {};
  }

  setConfig(config) {
    if (!config.sliders || !config.sliders.length) {
      throw new Error("You need to define at least one slider");
    }
    this._config = {
      tv_off_entity: null,
      tv_off_service: "automation.trigger",
      tv_off_service_data: { skip_condition: true },
      tv_off_label: "TV Off",
      ...config,
    };
  }

  connectedCallback() {
    requestAnimationFrame(() => {
      if (!this._sectionStylesInjected) {
        this._injectSectionStyles();
      }
      this._fillAvailableHeight();
    });
  }

  set hass(hass) {
    this._hass = hass;
    if (this._applyHeight) this._applyHeight();
    if (!this._card) {
      this._renderBase();
    }
    this._updateState();
  }

  getCardSize() {
    return 6;
  }

  _renderBase() {
    const sliderCount = this._config.sliders.length;

    this.innerHTML = `
      <ha-card class="tv-control-card">
        <div class="tv-control-shell">
          ${this._config.tv_off_entity ? `
          <button class="tv-off-btn" type="button" aria-label="${this._config.tv_off_label}">
            <ha-icon icon="mdi:television-off"></ha-icon>
            <span class="tv-off-label">${this._config.tv_off_label}</span>
          </button>
          ` : ""}
          <div class="slider-group slider-count-${sliderCount}">
            ${this._config.sliders.map((s, i) => `
              <div class="slider-column" data-index="${i}">
                <div class="slider-track-wrap">
                  <div class="slider-fill" data-index="${i}"></div>
                  <input
                    type="range"
                    class="vertical-slider"
                    data-index="${i}"
                    min="0"
                    max="100"
                    value="0"
                    orient="vertical"
                  />
                </div>
                <div class="slider-value" data-index="${i}">0%</div>
                <div class="slider-label">${s.label || "Volume"}</div>
              </div>
            `).join("")}
          </div>
          ${this._config.music ? `<div class="music-block"></div>` : ""}
        </div>
      </ha-card>
    `;

    this._card = this.querySelector("ha-card");
    this._sliderTracks = this.querySelectorAll(".slider-track-wrap");

    // TV off button
    const tvOffBtn = this.querySelector(".tv-off-btn");
    if (tvOffBtn) {
      tvOffBtn.addEventListener("click", () => this._handleTvOff());
    }

    // DJ music block: one listener for its buttons, which it re-renders.
    this._music = this.querySelector(".music-block");
    if (this._music) {
      this._music.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-action]");
        if (btn) this._handleMusicAction(btn.dataset.action);
      });
    }

    // Slider inputs
    this._sliders = this.querySelectorAll(".vertical-slider");
    this._fills = this.querySelectorAll(".slider-fill");
    this._values = this.querySelectorAll(".slider-value");

    for (const slider of this._sliders) {
      slider.addEventListener("input", (e) => {
        const idx = parseInt(e.target.dataset.index, 10);
        const value = parseInt(e.target.value, 10);
        this._fills[idx].style.height = `${value}%`;
        this._values[idx].textContent = `${value}%`;
        this._setVolume(idx, value);
      });
    }

    this._appendStyles();
  }

  _appendStyles() {
    const style = document.createElement("style");
    style.textContent = `
      .tv-control-card {
        border: 1px solid rgba(127, 127, 127, 0.2);
        background: rgba(24, 26, 32, 0.96);
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
      }
      .tv-control-shell {
        padding: 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
      }
      .tv-off-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 10px 16px;
        border: 1px solid rgba(211, 47, 47, 0.35);
        border-radius: 12px;
        background: rgba(211, 47, 47, 0.12);
        color: #ff8a8a;
        cursor: pointer;
        font-family: var(--primary-font-family);
        font-size: 14px;
        font-weight: 600;
        transition: background 140ms ease, border-color 140ms ease;
      }
      .tv-off-btn:hover {
        background: rgba(211, 47, 47, 0.22);
        border-color: rgba(211, 47, 47, 0.5);
      }
      .tv-off-btn:active {
        background: rgba(211, 47, 47, 0.32);
      }
      .tv-off-btn ha-icon {
        --mdc-icon-size: 22px;
      }
      .slider-group {
        display: flex;
        gap: 20px;
        justify-content: center;
        width: 100%;
      }
      .slider-column {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      .slider-track-wrap {
        position: relative;
        width: 48px;
        height: 300px;
        border-radius: 24px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.08);
        overflow: hidden;
        transition: height 200ms ease;
      }
      .slider-count-2 .slider-track-wrap {
        width: 40px;
      }
      .slider-count-3 .slider-track-wrap {
        width: 32px;
        border-radius: 16px;
      }
      .slider-count-3 {
        gap: 10px;
      }
      .slider-count-3 .slider-label {
        font-size: 10px;
      }
      .slider-fill {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 0%;
        background: linear-gradient(to top, rgba(111, 99, 255, 0.5), rgba(111, 99, 255, 0.25));
        border-radius: 24px;
        transition: height 80ms ease-out;
        pointer-events: none;
      }
      .vertical-slider {
        writing-mode: vertical-lr;
        direction: rtl;
        appearance: none;
        -webkit-appearance: none;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        background: transparent;
        cursor: pointer;
        position: relative;
        z-index: 1;
      }
      .vertical-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 48px;
        height: 6px;
        border-radius: 3px;
        background: rgba(255, 255, 255, 0.85);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
        cursor: grab;
      }
      .vertical-slider::-moz-range-thumb {
        width: 48px;
        height: 6px;
        border-radius: 3px;
        border: none;
        background: rgba(255, 255, 255, 0.85);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
        cursor: grab;
      }
      .vertical-slider::-webkit-slider-runnable-track {
        background: transparent;
      }
      .vertical-slider::-moz-range-track {
        background: transparent;
      }
      .slider-count-2 .vertical-slider::-webkit-slider-thumb {
        width: 40px;
      }
      .slider-count-2 .vertical-slider::-moz-range-thumb {
        width: 40px;
      }
      .slider-count-3 .vertical-slider::-webkit-slider-thumb {
        width: 32px;
      }
      .slider-count-3 .vertical-slider::-moz-range-thumb {
        width: 32px;
      }
      .slider-value {
        font-size: 13px;
        font-weight: 700;
        color: rgba(235, 237, 242, 0.72);
        font-family: var(--primary-font-family);
      }
      .slider-label {
        font-size: 12px;
        font-weight: 600;
        color: rgba(235, 237, 242, 0.55);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        font-family: var(--primary-font-family);
      }
      .music-block {
        width: 100%;
        box-sizing: border-box;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        padding-top: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-family: var(--primary-font-family);
        color: rgba(235, 237, 242, 0.92);
      }
      .music-label {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #1db954;
      }
      .music-label ha-icon { --mdc-icon-size: 12px; }
      .music-now { display: flex; gap: 8px; align-items: center; min-width: 0; }
      .music-art {
        width: 40px;
        height: 40px;
        flex-shrink: 0;
        border-radius: 8px;
        background: rgba(29, 185, 84, 0.2) center / cover;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #1db954;
      }
      .music-text { min-width: 0; }
      .music-title, .music-sub {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .music-title {
        font-size: 13px;
        font-weight: 700;
        line-height: 1.25;
        white-space: normal;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
      }
      .music-sub { font-size: 11px; opacity: 0.6; }
      .music-actions { display: flex; gap: 6px; }
      .music-actions:empty { display: none; }
      .music-btn {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 9px 10px;
        border-radius: 12px;
        border: 1px solid rgba(29, 185, 84, 0.4);
        background: rgba(29, 185, 84, 0.16);
        color: #8ee8ad;
        font: 600 13px var(--primary-font-family);
        cursor: pointer;
        white-space: nowrap;
      }
      .music-btn ha-icon { --mdc-icon-size: 18px; }
      .music-help, .music-here {
        border-color: rgba(255, 255, 255, 0.14);
        background: rgba(255, 255, 255, 0.06);
        color: rgba(235, 237, 242, 0.8);
      }
      .music-help { flex: 0 0 40px; padding: 9px 0; }
      .music-block.is-off .music-label { color: rgba(235, 237, 242, 0.5); }
      .music-block.is-off .music-now { opacity: 0.55; }
      .music-block.is-off .music-art { filter: grayscale(1); background-color: rgba(255, 255, 255, 0.08); color: inherit; }
      .dj-music-card .music-block {
        border-top: none;
        padding-top: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 6px 16px;
      }
      .dj-music-card .music-label { grid-column: 1 / -1; }
      .dj-music-card .music-actions { min-width: 180px; }
    `;
    this._card.appendChild(style);
  }

  _fillAvailableHeight() {
    // The volume column fills the height of the view rather than matching the
    // room mode grid beside it. Matching the grid made the sliders as tall as
    // however many mode cards a room happened to have, so a room with two
    // modes got a stub of a slider and a room with six got a long one.
    if (!this._sliderTracks || !this._sliderTracks.length) return;

    const BOTTOM_MARGIN = 16;

    this._applyHeight = () => {
      if (!this._card || !this._sliderTracks.length) return;
      const cardRect = this._card.getBoundingClientRect();
      if (!cardRect.height) return; // not laid out yet
      const trackHeight = this._sliderTracks[0].getBoundingClientRect().height;
      const nonSlider = cardRect.height - trackHeight;
      const available = window.innerHeight - cardRect.top - BOTTOM_MARGIN;
      const target = Math.max(120, Math.round(available - nonSlider));
      const h = `${target}px`;
      // Guard against re-applying the same value: setting it unconditionally on
      // every hass update would thrash layout.
      if (this._lastTrackHeight === h) return;
      this._lastTrackHeight = h;
      for (const track of this._sliderTracks) {
        track.style.height = h;
      }
    };

    this._applyHeight();

    if (!this._onViewportChange) {
      this._onViewportChange = () => {
        this._lastTrackHeight = null; // force recompute
        this._applyHeight();
      };
      window.addEventListener("resize", this._onViewportChange);
      window.addEventListener("orientationchange", this._onViewportChange);
    }
  }

  _updateState() {
    if (!this._sliders) return;

    for (let i = 0; i < this._config.sliders.length; i++) {
      const cfg = this._config.sliders[i];
      const stateObj = this._hass.states[cfg.entity];
      if (!stateObj) continue;

      const volume = stateObj.attributes.volume_level || 0;
      const pct = Math.round(volume * 100);
      this._sliders[i].value = pct;
      this._fills[i].style.height = `${pct}%`;
      this._values[i].textContent = `${pct}%`;
    }
    this._renderMusic();
  }

  _musicConfig() {
    return {
      entity: "media_player.spotifyplus_nitor_toimisto",
      source: "Lounge",
      playing_in: "Lounge",
      help_source: "dj-spotify/help",
      browser_hash: "spotify-browser",
      ...this._config.music,
    };
  }

  _renderMusic() {
    // The room hears the DJ music when its speakers take the DJ bus (source
    // "Lounge") and the DJ mixer feeds that bus. Otherwise the block dims and
    // offers to route the music here.
    if (!this._music) return;
    const m = this._musicConfig();
    const st = (id) => (id ? this._hass.states[id] : undefined);
    const speakers = st(m.speakers);
    const mixer = st(m.mixer);
    const player = st(m.entity);
    const mixerLive = !mixer || (mixer.state === "on" && !mixer.attributes.is_volume_muted);
    const routed = !!speakers && speakers.state === "on" && speakers.attributes.source === m.source;
    const listening = routed && mixerLive;
    const playing = player && player.state === "playing";
    const title = playing ? player.attributes.media_title || "" : "Nothing playing";
    const sub = listening
      ? (playing ? player.attributes.media_artist || "" : "")
      : (routed ? "DJ mixer is off" : (playing ? `Playing in ${m.playing_in}` : ""));
    const art = playing ? player.attributes.entity_picture : null;
    const canPlayHere = !routed && !!speakers;
    // help-dialog-card may load after this card; redraw once it is defined.
    const hasHelp = !!customElements.get("help-dialog-card");
    const key = [listening, title, sub, art, canPlayHere, hasHelp].join("|");
    if (key === this._musicKey) return;
    this._musicKey = key;
    if (!hasHelp && !this._helpPending) {
      this._helpPending = true;
      customElements.whenDefined("help-dialog-card").then(() => this._renderMusic());
    }
    this._music.classList.toggle("is-off", !listening);
    this._music.innerHTML = `
      <div class="music-label"><ha-icon icon="mdi:spotify"></ha-icon>DJ music</div>
      <div class="music-now">
        <div class="music-art">${art ? "" : `<ha-icon icon="mdi:music"></ha-icon>`}</div>
        <div class="music-text"><div class="music-title"></div><div class="music-sub"></div></div>
      </div>
      <div class="music-actions">
        ${listening ? `
          <button type="button" class="music-btn" data-action="add"><ha-icon icon="mdi:playlist-plus"></ha-icon>Add</button>
          ${hasHelp ? `<button type="button" class="music-btn music-help" data-action="help" aria-label="How to queue"><ha-icon icon="mdi:help-circle-outline"></ha-icon></button>` : ""}
        ` : canPlayHere ? `
          <button type="button" class="music-btn music-here" data-action="here"><ha-icon icon="mdi:speaker-play"></ha-icon>Play here</button>
        ` : ""}
      </div>`;
    if (art) this._music.querySelector(".music-art").style.backgroundImage = `url("${art}")`;
    this._music.querySelector(".music-title").textContent = title;
    this._music.querySelector(".music-sub").textContent = sub;

    // The block's height changes with its state; refit the sliders around it.
    this._lastTrackHeight = null;
    if (this._applyHeight) requestAnimationFrame(() => this._applyHeight());
  }

  _handleMusicAction(action) {
    const m = this._musicConfig();
    if (action === "add") {
      // The Spotify Browser overlay opens on its hash, on top of this view.
      history.pushState(null, "", `${location.pathname}${location.search}#${m.browser_hash}`);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    } else if (action === "help") {
      if (!this._help) {
        this._help = document.createElement("help-dialog-card");
        this._help.setConfig({ label: "Queue", title: "How to queue", source: m.help_source });
        // Only its dialog is used; the top layer shows it despite the clip.
        this._help.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
        this._card.appendChild(this._help);
      }
      this._help.hass = this._hass;
      this._help._open();
    } else if (action === "here" && m.speakers) {
      this._hass.callService("media_player", "select_source", {
        entity_id: m.speakers,
        source: m.source,
      });
    }
  }

  _setVolume(index, pct) {
    const cfg = this._config.sliders[index];
    if (!cfg) return;
    this._hass.callService("media_player", "volume_set", {
      entity_id: cfg.entity,
      volume_level: pct / 100,
    });
  }

  _handleTvOff() {
    if (!this._config.tv_off_entity) return;
    const [domain, service] = this._config.tv_off_service.split(".");
    this._hass.callService(domain, service, {
      ...this._config.tv_off_service_data,
      entity_id: this._config.tv_off_entity,
    });
  }

  _injectSectionStyles() {
    // Walk up the DOM to find hui-sections-view and inject asymmetric column CSS
    const colRatio = this._config.section_columns || "5fr 1fr";
    let el = this;
    for (let i = 0; i < 20; i++) {
      el = el.parentElement || el.getRootNode()?.host;
      if (!el) break;
      if (el.tagName === "HUI-SECTIONS-VIEW") {
        const sr = el.shadowRoot;
        if (sr && !sr.querySelector("#tv-control-section-style")) {
          const s = document.createElement("style");
          s.id = "tv-control-section-style";
          s.textContent = `
            .wrapper {
              max-width: none !important;
              padding: 0 12px !important;
            }
            .content {
              grid-template-columns: ${colRatio} !important;
              gap: 12px !important;
            }
            .container {
              grid-template-columns: [content-start] ${colRatio} 0px !important;
              padding: 12px 0 !important;
            }
          `;
          sr.appendChild(s);
          this._sectionStylesInjected = true;
        }
        break;
      }
    }
  }

  disconnectedCallback() {
    if (this._onViewportChange) {
      window.removeEventListener("resize", this._onViewportChange);
      window.removeEventListener("orientationchange", this._onViewportChange);
      this._onViewportChange = null;
    }
  }
}

customElements.define("tv-control-card", TVControlCard);

// The DJ music block on its own, for views without a volume column.
// Its config is the tv-control-card `music` block.
class DJMusicCard extends TVControlCard {
  setConfig(config) {
    if (!config.speakers) {
      throw new Error("You need to define speakers");
    }
    this._config = { music: config };
  }

  connectedCallback() {}

  getCardSize() {
    return 2;
  }

  _renderBase() {
    this.innerHTML = `
      <ha-card class="tv-control-card dj-music-card">
        <div class="tv-control-shell"><div class="music-block"></div></div>
      </ha-card>`;
    this._card = this.querySelector("ha-card");
    this._music = this.querySelector(".music-block");
    this._music.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn) this._handleMusicAction(btn.dataset.action);
    });
    this._appendStyles();
  }

  _updateState() {
    this._renderMusic();
  }
}

customElements.define("dj-music-card", DJMusicCard);
