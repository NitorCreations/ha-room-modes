class RoomModeCard extends HTMLElement {
  constructor() {
    super();
    this._drawerOpen = false;
  }

  setConfig(config) {
    if (!config.entity) {
      throw new Error("You need to define an entity");
    }
    this._config = {
      title: "",
      show_targets: true,
      always_expanded: false,
      room: "",
      action_label: "",
      ready_label: "",
      help_documentation: "",
      fallback_text: "",
      ...config,
    };
    // A dashboard with a single mode shows it permanently expanded: there is
    // nothing to choose between, so there is nothing to collapse back to.
    this._expanded = Boolean(this._config.always_expanded);
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._card) {
      this._renderBase();
      if (this._config.always_expanded) {
        requestAnimationFrame(() => {
          this._applyExpansion();
          this._renderState();
        });
      }
    }
    this._renderState();
  }

  getCardSize() {
    return 3;
  }

  _renderBase() {
    this.innerHTML = `
      <ha-card class="room-mode-card">
        <div class="room-mode-shell">
          <div class="room-mode-header">
            <div class="room-mode-head-main">
              <div class="sign-room" hidden></div>
              <div class="room-mode-title"></div>
              <div class="room-mode-state-line">
                <span class="room-mode-state-text"></span>
              </div>
            </div>
            <button class="back-button icon-button" type="button" aria-label="Back to all modes" hidden>
              <ha-icon icon="mdi:arrow-left"></ha-icon>
            </button>
            <div class="room-mode-header-actions">
              <button class="help-button icon-button" type="button" aria-label="Show documentation" hidden>
                <ha-icon icon="mdi:help-circle-outline"></ha-icon>
              </button>
              <button class="drawer-button icon-button" type="button" aria-label="Show action details">
                <ha-icon icon="mdi:chevron-down"></ha-icon>
              </button>
            </div>
          </div>
          <div class="room-mode-hero">
            <div class="room-mode-hero-icon-wrap">
              <ha-icon class="room-mode-hero-icon"></ha-icon>
            </div>
            <div class="room-mode-controls"></div>
          </div>
          <div class="room-mode-action-strip"></div>
          <div class="room-mode-drawer" hidden></div>
          <div class="room-mode-expanded-body" hidden></div>
          <div class="sign-footer" hidden>
            <button class="sign-action" type="button"></button>
            <div class="sign-status"></div>
            <button class="sign-help" type="button" aria-label="Show full instructions" hidden>
              <ha-icon icon="mdi:help-circle-outline"></ha-icon>
              <span>Help</span>
            </button>
          </div>
        </div>
        <dialog class="room-mode-help-dialog">
          <div class="help-dialog-header">
            <span class="help-dialog-title"></span>
            <button class="help-dialog-close icon-button" type="button" aria-label="Close">
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </div>
          <div class="help-dialog-body"></div>
        </dialog>
      </ha-card>
    `;

    this._card = this.querySelector("ha-card");
    this._title = this.querySelector(".room-mode-title");
    this._stateText = this.querySelector(".room-mode-state-text");
    this._heroIcon = this.querySelector(".room-mode-hero-icon");
    this._drawerButton = this.querySelector(".drawer-button");
    this._actionStrip = this.querySelector(".room-mode-action-strip");
    this._controls = this.querySelector(".room-mode-controls");
    this._drawer = this.querySelector(".room-mode-drawer");
    this._helpButton = this.querySelector(".help-button");
    this._backButton = this.querySelector(".back-button");
    this._expandedBody = this.querySelector(".room-mode-expanded-body");
    this._signRoom = this.querySelector(".sign-room");
    this._signFooter = this.querySelector(".sign-footer");
    this._signAction = this.querySelector(".sign-action");
    this._signStatus = this.querySelector(".sign-status");
    this._signHelp = this.querySelector(".sign-help");
    this._helpDialog = this.querySelector(".room-mode-help-dialog");
    this._helpDialogTitle = this.querySelector(".help-dialog-title");
    this._helpDialogBody = this.querySelector(".help-dialog-body");

    this._card.addEventListener("click", (event) => {
      if (event.target.closest(".room-mode-help-dialog")) {
        return;
      }

      const helpButton = event.target.closest(".help-button");
      if (helpButton) {
        event.stopPropagation();
        this._openHelp();
        return;
      }

      const controlButton = event.target.closest("[data-control-index]");
      if (controlButton) {
        event.stopPropagation();
        this._handleControl(controlButton);
        return;
      }

      const actionButton = event.target.closest("[data-action-type]");
      if (actionButton) {
        event.stopPropagation();
        this._handleActionButton(actionButton);
        return;
      }

      const signHelp = event.target.closest(".sign-help");
      if (signHelp) {
        event.stopPropagation();
        this._openHelp();
        return;
      }

      const signAction = event.target.closest(".sign-action");
      if (signAction) {
        event.stopPropagation();
        this._handleRun();
        return;
      }

      const backButton = event.target.closest(".back-button");
      if (backButton) {
        event.stopPropagation();
        this._collapse();
        return;
      }

      const drawerButton = event.target.closest(".drawer-button");
      if (drawerButton) {
        event.stopPropagation();
        this._drawerOpen = !this._drawerOpen;
        this._renderState();
        return;
      }

      // A tap switches the room to this mode. Instructions open from the
      // help button as a dialog; the card never expands over its neighbours.
      this._handleRun();
    });

    this._helpDialog.addEventListener("click", (event) => {
      if (event.target.closest(".help-dialog-close")) {
        this._helpDialog.close();
        return;
      }
      if (event.target === this._helpDialog) {
        this._helpDialog.close();
      }
    });

    this._card.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && !event.target.closest("button")) {
        event.preventDefault();
        this._handleRun();
      }
    });

    const style = document.createElement("style");
    style.textContent = `
      .room-mode-card {
        cursor: pointer;
        border: 1px solid rgba(127, 127, 127, 0.2);
        background: rgba(24, 26, 32, 0.96);
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
        transition: border-color 140ms ease, box-shadow 140ms ease, background 140ms ease, transform 140ms ease;
      }
      .room-mode-card:hover {
        transform: translateY(-1px);
      }
      .room-mode-card.mode-actionable {
        border-color: rgba(111, 99, 255, 0.6);
        box-shadow: 0 0 0 1px rgba(111, 99, 255, 0.18), 0 12px 26px rgba(46, 38, 122, 0.28);
        background: linear-gradient(180deg, rgba(58, 50, 132, 0.34), rgba(28, 29, 43, 0.96));
      }
      .room-mode-card.mode-enabled {
        border-color: rgba(56, 142, 60, 0.48);
        box-shadow: 0 0 0 1px rgba(56, 142, 60, 0.16), 0 10px 24px rgba(11, 45, 18, 0.24);
        background: linear-gradient(180deg, rgba(21, 58, 28, 0.52), rgba(22, 31, 24, 0.96));
      }
      .room-mode-card.mode-running {
        border-color: rgba(245, 124, 0, 0.55);
        box-shadow: 0 0 0 1px rgba(245, 124, 0, 0.18), 0 10px 24px rgba(77, 40, 5, 0.25);
        background: linear-gradient(180deg, rgba(78, 44, 11, 0.4), rgba(32, 25, 20, 0.96));
      }
      .room-mode-card.mode-failed {
        border-color: rgba(211, 47, 47, 0.52);
        box-shadow: 0 0 0 1px rgba(211, 47, 47, 0.16), 0 10px 24px rgba(72, 14, 14, 0.24);
        background: linear-gradient(180deg, rgba(73, 22, 22, 0.4), rgba(30, 23, 23, 0.96));
      }
      .room-mode-shell {
        padding: 12px;
        display: grid;
        gap: 8px;
        font-family: var(--primary-font-family);
      }
      .room-mode-header {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        align-items: start;
      }
      .room-mode-header-actions {
        display: flex;
        gap: 6px;
      }
      .room-mode-head-main {
        display: grid;
        gap: 2px;
      }
      .room-mode-title {
        font-size: 22px;
        font-weight: 700;
        line-height: 1.15;
      }
      .room-mode-state-line {
        min-height: 14px;
      }
      .room-mode-state-text {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .room-mode-hero {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 118px;
        position: relative;
      }
      .room-mode-hero-icon-wrap {
        width: 104px;
        height: 104px;
        border-radius: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.08);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      }
      .room-mode-hero-icon {
        --mdc-icon-size: 64px;
        color: rgba(255, 255, 255, 0.92);
      }
      .room-mode-action-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: center;
        min-height: 30px;
      }
      .room-mode-drawer {
        display: grid;
        gap: 6px;
      }
      .step-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 8px;
        align-items: center;
        border-radius: 12px;
        padding: 8px 10px;
        background: rgba(255, 255, 255, 0.045);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      .step-row.status-success {
        background: rgba(46, 125, 50, 0.2);
        border-color: rgba(70, 160, 76, 0.32);
      }
      .step-row.status-not_on {
        background: rgba(84, 74, 214, 0.22);
        border-color: rgba(117, 106, 255, 0.34);
      }
      .step-row.status-running {
        background: rgba(245, 124, 0, 0.2);
        border-color: rgba(255, 152, 54, 0.34);
      }
      .step-row.status-failed {
        background: rgba(211, 47, 47, 0.22);
        border-color: rgba(227, 87, 87, 0.34);
      }
      .step-label {
        min-width: 0;
        font-size: 14px;
        font-weight: 600;
      }
      .step-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        justify-content: end;
      }
      .icon-button {
        width: 30px;
        height: 30px;
        border: none;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.08);
        color: rgba(235, 237, 242, 0.78);
        cursor: pointer;
        position: relative;
      }
      .action-button {
        border: 1px solid rgba(255, 255, 255, 0.1);
      }
      .action-button.status-success {
        background: rgba(64, 160, 70, 0.28);
        color: #8ae28f;
      }
      .action-button.status-not_on {
        background: rgba(97, 87, 240, 0.32);
        color: #c0bbff;
      }
      .action-button.status-failed {
        background: rgba(211, 47, 47, 0.3);
        color: #ffb1b1;
      }
      .action-button.status-running {
        background: rgba(245, 124, 0, 0.32);
        color: #ffd08e;
      }
      .action-button:disabled {
        opacity: 0.75;
        cursor: default;
      }
      .drawer-button.open {
        background: rgba(255, 255, 255, 0.14);
      }
      .drawer-button.open ha-icon {
        transform: rotate(180deg);
      }
      .drawer-button ha-icon {
        transition: transform 140ms ease;
      }
      .spinner {
        width: 14px;
        height: 14px;
        border: 2px solid currentColor;
        border-right-color: transparent;
        border-radius: 50%;
        animation: room-mode-spin 0.8s linear infinite;
      }
      .action-initial {
        font-size: 12px;
        font-weight: 700;
      }
      .status-success {
        color: #8ae28f;
      }
      .status-running {
        color: #ffd08e;
      }
      .status-failed {
        color: #ffb1b1;
      }
      .status-not_on {
        color: #d4d0ff;
      }
      .status-idle {
        color: rgba(235, 237, 242, 0.72);
      }
      .mode-actionable .room-mode-hero-icon-wrap {
        background: rgba(97, 87, 240, 0.18);
        border-color: rgba(151, 143, 255, 0.24);
      }
      .mode-enabled .room-mode-hero-icon-wrap {
        background: rgba(64, 160, 70, 0.18);
        border-color: rgba(138, 226, 143, 0.22);
      }
      .mode-running .room-mode-hero-icon-wrap {
        background: rgba(245, 124, 0, 0.18);
        border-color: rgba(255, 208, 142, 0.22);
      }
      .mode-failed .room-mode-hero-icon-wrap {
        background: rgba(211, 47, 47, 0.18);
        border-color: rgba(255, 177, 177, 0.2);
      }
      .room-mode-controls {
        position: absolute;
        right: 0;
        left: calc(50% + 52px);
        top: 0;
        bottom: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
        justify-content: center;
        align-items: center;
        pointer-events: none;
      }
      .room-mode-controls:empty {
        display: none;
      }
      .control-button {
        pointer-events: auto;
      }
      .control-button {
        height: 40px;
        min-width: 40px;
        padding: 0 14px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        background: rgba(255, 255, 255, 0.08);
        color: rgba(235, 237, 242, 0.85);
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
      }
      .control-button:active {
        background: rgba(255, 255, 255, 0.18);
      }
      .back-button[hidden] {
        display: none;
      }
      .room-mode-card.mode-expanded {
        box-shadow: 0 24px 48px rgba(0, 0, 0, 0.45);
        overflow: hidden;
        box-sizing: border-box;
      }
      .room-mode-card.mode-expanded .room-mode-shell {
        box-sizing: border-box;
      }
      .room-mode-card.mode-expanded .room-mode-shell {
        height: 100%;
        display: flex;
        flex-direction: column;
      }
      .room-mode-card.mode-expanded .room-mode-title {
        font-size: 28px;
      }
      .room-mode-card.mode-expanded .room-mode-hero-icon-wrap {
        display: none;
      }
      .room-mode-expanded-body {
        flex: 1;
        overflow-y: auto;
        padding: 4px 4px 8px;
        color: rgba(235, 237, 242, 0.92);
        line-height: 1.6;
        /* Sections flow across the width instead of stacking in one narrow
           measure, so a wide card is actually used rather than leaving half
           the screen empty. */
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
        gap: 8px 32px;
        align-content: start;
      }
      .room-mode-expanded-body > * {
        break-inside: avoid;
      }
      /* Inside a grid cell there is no room for a side-by-side split, so the
         image sits under its text and takes the full cell width. */
      .room-mode-expanded-body .help-columns {
        display: block;
      }
      .room-mode-expanded-body .help-figure {
        max-width: none !important;
        width: auto !important;
      }
      .room-mode-expanded-body .help-columns-media img {
        width: 100%;
      }
      .room-mode-expanded-body[hidden] {
        display: none;
      }
      .room-mode-expanded-body h2 {
        font-size: 20px;
        margin: 18px 0 8px;
      }
      .room-mode-expanded-body h3 {
        font-size: 16px;
        margin: 14px 0 6px;
      }
      .room-mode-expanded-body img {
        max-width: 100%;
        border-radius: 10px;
      }
      .room-mode-expanded-body .help-figure {
        margin: 10px 0;
      }
      /* ---- sign mode: a single always-expanded card read from a distance ---- */
      .room-mode-card.mode-sign {
        background: #191b22;            /* one calm surface; state lives in the button */
        border: 1px solid rgba(255, 255, 255, 0.06);
        box-shadow: none;
      }
      .room-mode-card.mode-sign .room-mode-shell {
        padding: 28px 32px 24px;
        gap: 0;
      }
      .room-mode-card.mode-sign .room-mode-header {
        align-items: flex-start;
        margin-bottom: 8px;
      }
      .sign-room {
        font-size: 18px;
        font-weight: 400;
        letter-spacing: 0;
        color: rgba(235, 237, 242, 0.55);
        margin-bottom: 2px;
      }
      .sign-room[hidden] { display: none; }
      .room-mode-card.mode-sign .room-mode-title {
        font-size: 40px;
        font-weight: 300;
        line-height: 1.1;
        letter-spacing: -0.01em;
      }
      .room-mode-card.mode-sign .drawer-button,
      .room-mode-card.mode-sign .room-mode-state-line,
      .room-mode-card.mode-sign .room-mode-hero,
      .room-mode-card.mode-sign .room-mode-action-strip,
      .room-mode-card.mode-sign .room-mode-drawer {
        display: none;
      }
      .room-mode-card.mode-sign .room-mode-expanded-body {
        display: grid;
        grid-template-columns: repeat(var(--sign-steps, 3), minmax(0, 1fr));
        gap: 0 calc(40px * var(--sign-scale, 1));
        align-content: center;
        padding: 20px 0 0;
        overflow: hidden;
      }
      .sign-step { min-width: 0; }
      .sign-step h2, .sign-step h3 {
        order: 2;
        font-size: calc(34px * var(--sign-scale, 1));
        font-weight: 500;
        line-height: 1.2;
        margin: 22px 0 6px;
        color: rgba(235, 237, 242, 0.96);
      }
      .sign-step .help-columns {
        display: flex;
        flex-direction: column-reverse; /* photo first, then the sentence */
        gap: 0;
        margin: 0;
      }
      .sign-step .help-columns-text {
        font-size: calc(22px * var(--sign-scale, 1));
        max-width: 26ch;
        line-height: 1.4;
        color: rgba(235, 237, 242, 0.72);
      }
      .sign-step .help-columns-text p { margin: 0; }
      .sign-step .help-columns-media { width: 100%; }
      .sign-step .help-figure {
        margin: 0;
        max-width: none !important;
        width: auto !important;
      }
      .sign-step .help-figure img {
        display: block;
        width: 100%;
        aspect-ratio: 4 / 3;            /* photos line up regardless of source */
        object-fit: cover;
        border-radius: 14px;
      }
      .sign-step .help-figure figcaption { display: none; }
      .sign-step .help-pictogram {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        aspect-ratio: 3 / 2;
        background: rgba(255, 255, 255, 0.04);
        border-radius: 14px;
        padding: 4% 6%;
        color: #8ab4ff;                 /* the same single accent as the button */
      }
      .sign-step .help-pictogram svg {
        width: 100%;
        height: 100%;
      }
      .sign-status.is-fallback {
        font-size: 20px;
        color: #ffcf7a;
        max-width: 40ch;
        line-height: 1.35;
      }
      .sign-footer {
        display: flex;
        align-items: center;
        gap: 20px;
        margin-top: auto;               /* pinned to the bottom of the card */
        padding-top: 20px;
      }
      .sign-footer[hidden] { display: none; }
      .sign-action {
        font: inherit;
        font-size: 22px;
        font-weight: 500;
        padding: 16px 28px;
        border-radius: 14px;
        border: none;
        cursor: pointer;
        color: #101218;
        background: #8ab4ff;            /* the one accent on the sign */
        transition: background 160ms ease, color 160ms ease;
      }
      .sign-action:focus-visible { outline: 3px solid rgba(138, 180, 255, 0.55); outline-offset: 3px; }
      .sign-action.is-running { background: rgba(138, 180, 255, 0.35); color: rgba(235, 237, 242, 0.8); }
      .sign-action.is-done { background: rgba(255, 255, 255, 0.08); color: rgba(235, 237, 242, 0.9); }
      .sign-help {
        margin-left: auto;            /* bottom-right corner of the sign */
        display: inline-flex;
        align-items: center;
        gap: 12px;
        padding: 16px 30px;
        border: none;
        border-radius: 999px;
        cursor: pointer;
        font: inherit;
        font-size: 22px;
        font-weight: 500;
        color: rgba(235, 237, 242, 0.75);
        background: rgba(255, 255, 255, 0.09);
        flex: none;
      }
      .sign-help:hover { color: rgba(235, 237, 242, 0.95); }
      .sign-help:focus-visible { outline: 3px solid rgba(138, 180, 255, 0.55); outline-offset: 3px; }
      .sign-help ha-icon { --mdc-icon-size: 34px; }
      .sign-help[hidden] { display: none; }
      .sign-status {
        font-size: 17px;
        color: rgba(235, 237, 242, 0.55);
      }
      @media (prefers-reduced-motion: reduce) {
        .sign-action { transition: none; }
      }
      .help-button[hidden] {
        display: none;
      }
      .room-mode-help-dialog {
        max-width: none;
        width: calc(100vw - 48px);
        max-height: calc(100vh - 48px);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 20px;
        background: rgba(24, 26, 32, 0.98);
        color: rgba(235, 237, 242, 0.92);
        padding: 0;
        box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .room-mode-help-dialog:not([open]) {
        display: none;
      }
      .room-mode-help-dialog::backdrop {
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(4px);
      }
      .room-mode-help-dialog[open] {
        animation: help-dialog-in 200ms ease;
      }
      @keyframes help-dialog-in {
        from { opacity: 0; transform: scale(0.95) translateY(8px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .help-dialog-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 16px 12px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        flex-shrink: 0;
      }
      .help-dialog-title {
        font-size: 22px;
        font-weight: 700;
        line-height: 1.2;
      }
      .help-dialog-close {
        flex-shrink: 0;
      }
      .help-dialog-body {
        padding: 16px;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
      }
      .help-dialog-body h1 {
        font-size: 26px;
        font-weight: 700;
        margin: 16px 0 8px;
        color: rgba(255, 255, 255, 0.95);
      }
      .help-dialog-body h1:first-child {
        margin-top: 0;
      }
      .help-dialog-body h2 {
        font-size: 22px;
        font-weight: 700;
        margin: 14px 0 6px;
        color: rgba(255, 255, 255, 0.92);
      }
      .help-dialog-body h2:first-child {
        margin-top: 0;
      }
      .help-dialog-body h3 {
        font-size: 19px;
        font-weight: 600;
        margin: 12px 0 4px;
        color: rgba(255, 255, 255, 0.88);
      }
      .help-dialog-body p {
        margin: 0 0 14px;
        line-height: 1.6;
        font-size: 18px;
        color: rgba(235, 237, 242, 0.82);
      }
      .help-dialog-body figure {
        margin: 12px 0;
      }
      .help-dialog-body img {
        max-width: 100%;
        border-radius: 12px;
        display: block;
      }
      .help-dialog-body figcaption {
        font-size: 15px;
        color: rgba(235, 237, 242, 0.55);
        margin-top: 6px;
        text-align: center;
      }
      .help-dialog-body ul {
        margin: 0 0 14px;
        padding-left: 24px;
        font-size: 18px;
        line-height: 1.6;
        color: rgba(235, 237, 242, 0.82);
      }
      .help-dialog-body li {
        margin-bottom: 4px;
      }
      .help-dialog-body a {
        color: #a5a0ff;
        text-decoration: none;
      }
      .help-dialog-body a:hover {
        text-decoration: underline;
      }
      .help-dialog-body strong {
        font-weight: 700;
        color: rgba(255, 255, 255, 0.95);
      }
      .help-columns {
        display: flex;
        gap: 20px;
        align-items: start;
        margin-bottom: 14px;
      }
      .help-columns-text {
        flex: 1;
        min-width: 0;
      }
      .help-columns-media {
        flex: 1;
        min-width: 0;
      }
      .help-columns-media img {
        width: 100%;
      }
      @keyframes room-mode-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
    `;
    this._card.appendChild(style);
  }

  _renderState() {
    const stateObj = this._hass.states[this._config.entity];
    if (!stateObj) {
      this._card.className = "room-mode-card mode-failed";
      this._title.textContent = this._config.title || "Room mode";
      this._stateText.textContent = "Entity missing";
      this._stateText.className = "room-mode-state-text status-failed";
      this._heroIcon.setAttribute("icon", "mdi:alert-circle-outline");
      this._actionStrip.innerHTML = "";
      this._drawer.hidden = true;
      this._drawer.innerHTML = "";
      return;
    }

    const attrs = stateObj.attributes || {};
    const steps = Array.isArray(attrs.steps) ? attrs.steps : [];
    const enabled = Boolean(attrs.enabled);
    const lastRunStatus = attrs.last_run_status || stateObj.state || "idle";
    const running = lastRunStatus === "running";

    const sign = Boolean(this._config.always_expanded);
    this._card.className =
      `room-mode-card ${this._cardModeClass(enabled, lastRunStatus)}` +
      (this._expanded ? " mode-expanded" : "") +
      (sign ? " mode-sign" : "");
    this._title.textContent =
      this._config.title || attrs.mode_name || stateObj.attributes.friendly_name || "Room mode";
    this._stateText.textContent = this._modeStateLabel(enabled, lastRunStatus);
    this._stateText.className = `room-mode-state-text ${this._statusClass(enabled, lastRunStatus)}`;
    this._heroIcon.setAttribute("icon", this._config.icon || attrs.icon || "mdi:button-cursor");
    this._actionStrip.innerHTML = this._renderActionStrip(steps, running);

    this._controls.innerHTML = this._renderControls();
    this._drawer.hidden = !this._drawerOpen;
    this._drawer.innerHTML = this._drawerOpen ? steps.map((step) => this._renderStep(step, running)).join("") : "";
    this._drawerButton.classList.toggle("open", this._drawerOpen);
    // When expanded the documentation is on the card itself, so the dialog
    // button would just be a second route to the same text.
    this._helpButton.hidden = !this._config.documentation || this._expanded;
    this._backButton.hidden = !this._expanded || Boolean(this._config.always_expanded);
    this._expandedBody.hidden = !this._expanded;
    this._expandedBody.innerHTML = this._expanded
      ? this._parseDocumentation(this._config.documentation)
      : "";
    if (sign) {
      this._renderSign(steps, enabled, lastRunStatus, running);
    } else {
      this._signRoom.hidden = true;
      this._signFooter.hidden = true;
    }
  }

  _renderStep(step, running) {
    const actions = this._renderActions(step, running);
    return `
      <div class="step-row ${this._statusClass(false, step.status)}">
        <div class="step-label">${step.label}</div>
        <div class="step-actions">${actions}</div>
      </div>
    `;
  }

  _renderActionStrip(steps, running) {
    const icons = [];
    for (const step of steps) {
      const targets = Array.isArray(step.targets) ? step.targets : [];
      if (targets.length) {
        for (const target of targets) {
          icons.push(this._renderActionButton(step, target, running));
        }
      } else {
        icons.push(this._renderActionButton(step, null, running));
      }
    }
    return icons.join("");
  }

  _renderActions(step, running) {
    const targets = Array.isArray(step.targets) ? step.targets : [];
    if (targets.length) {
      return targets.map((target) => this._renderActionButton(step, target, running)).join("");
    }
    return this._renderActionButton(step, null, running);
  }

  _renderActionButton(step, target, running) {
    const status = target ? target.status : step.status;
    const icon = target?.icon || step.icon;
    const label = target?.label || step.label;
    const disabled = running || status === "running" || status === "success";
    const targetEntityId = target?.entity_id || "";
    const iconMarkup = status === "running"
      ? `<span class="spinner"></span>`
      : this._iconMarkup(icon, label);

    return `
      <button
        class="icon-button action-button status-${status}"
        type="button"
        title="${label}"
        aria-label="${label}"
        data-action-type="run-action"
        data-step="${step.id}"
        data-target="${targetEntityId}"
        ${disabled ? "disabled" : ""}
      >
        ${iconMarkup}
      </button>
    `;
  }

  _iconMarkup(icon, label) {
    if (icon) {
      return `<ha-icon icon="${icon}"></ha-icon>`;
    }
    const initial = (label || "?").trim().charAt(0).toUpperCase();
    return `<span class="action-initial">${initial}</span>`;
  }

  _renderControls() {
    const buttons = this._config.buttons;
    if (!Array.isArray(buttons) || !buttons.length) return "";
    return buttons
      .map(
        (btn, i) => `
      <button class="control-button" type="button" title="${btn.label || ""}" aria-label="${btn.label || ""}" data-control-index="${i}">
        ${btn.icon ? `<ha-icon icon="${btn.icon}"></ha-icon>` : `<span>${btn.label || ""}</span>`}
      </button>`
      )
      .join("");
  }

  _handleControl(button) {
    const index = parseInt(button.dataset.controlIndex, 10);
    const btn = this._config.buttons?.[index];
    if (!btn?.service) return;
    const [domain, service] = btn.service.split(".", 2);
    if (!domain || !service) return;
    this._hass.callService(domain, service, btn.service_data || {});
  }

  _renderSign(steps, enabled, lastRunStatus, running) {
    // Sign mode: the card is the only thing on the dashboard and is read at a
    // glance from standing height. Each {columns} block of the documentation
    // becomes one column of a left-to-right row - picture above, one sentence
    // below - because the instructions are a sequence and the row order is the
    // numbering. Control chrome that only makes sense on a tile is hidden.
    this._signRoom.hidden = !this._config.room;
    this._signRoom.textContent = this._config.room || "";
    this._drawerButton.hidden = true;
    this._helpButton.hidden = true;

    // Group each heading with the block that follows it so a step is one unit.
    const body = this._expandedBody;
    const nodes = Array.from(body.childNodes);
    body.innerHTML = "";
    let step = null;
    for (const node of nodes) {
      const isHeading = node.nodeType === 1 && /^H[1-3]$/.test(node.tagName);
      if (isHeading || !step) {
        step = document.createElement("div");
        step.className = "sign-step";
        body.appendChild(step);
      }
      step.appendChild(node);
    }
    const stepCount = body.children.length || 1;
    body.style.setProperty("--sign-steps", String(stepCount));
    // Four columns on a 1280px tablet leaves ~290px each, so the type has to
    // come down or every heading wraps to three lines.
    body.style.setProperty("--sign-scale", stepCount >= 4 ? "0.74" : stepCount === 3 ? "0.86" : "1");

    // The tap is the one thing the person has to do, so it gets a real button
    // whose label says what will happen, and then what happened.
    const label = this._config.action_label || "Switch the TV to this";
    if (running) {
      this._signAction.textContent = "Switching…";
    } else if (enabled) {
      this._signAction.textContent = (this._config.ready_label || "TV is ready");
    } else if (lastRunStatus === "failed" || lastRunStatus === "partial") {
      this._signAction.textContent = "Try again";
    } else {
      this._signAction.textContent = label;
    }
    this._signAction.classList.toggle("is-done", enabled && !running);
    this._signAction.classList.toggle("is-running", running);
    this._signAction.disabled = running;

    // Quiet per-step status, worded rather than iconified.
    const done = steps.filter((s) => s.status === "success").length;
    let status = "";
    if (running) status = `Step ${Math.min(done + 1, steps.length)} of ${steps.length}`;
    else if (enabled) status = "";
    else if (lastRunStatus === "failed" || lastRunStatus === "partial") {
      // Naming the failed step helps nobody standing in the room. Tell them
      // the manual way instead; the dashboard supplies the room's input name.
      status = this._config.fallback_text ||
        "Remote control failed. Turn the TV on with its remote and pick the right HDMI input.";
    }
    this._signHelp.hidden = !this._config.help_documentation;
    this._signStatus.textContent = status;
    this._signStatus.classList.toggle("is-fallback",
      lastRunStatus === "failed" || lastRunStatus === "partial");
    this._signFooter.hidden = false;
  }

  _expand() {
    if (this._expanded) return;
    this._expanded = true;
    this._applyExpansion();
    this._renderState();
  }

  _collapse() {
    if (this._config.always_expanded) return;
    this._expanded = false;
    this._clearExpansion();
    this._renderState();
  }

  _sectionElement() {
    let el = this;
    for (let i = 0; i < 20; i++) {
      el = el.parentElement || el.getRootNode()?.host;
      if (!el) return null;
      if (el.classList?.contains("section")) return el;
    }
    return null;
  }

  _expansionArea() {
    // The dashboard section this card lives in is the column it should fill.
    const section = this._sectionElement();
    if (!section) return null;
    const r = section.getBoundingClientRect();
    return r.width ? r : null;
  }

  _applyExpansion() {
    // The card leaves the flow and covers its own column, so the mode grid
    // beside it disappears while the volume column stays visible and usable.
    // Geometry comes from the host element's slot, measured while the card is
    // still in flow; the host keeps a min-height so the column does not
    // collapse underneath the overlay.
    const hostRect = this.getBoundingClientRect();
    if (!hostRect.height) return;
    const MARGIN = 16;

    // Expand to the whole column, not to this card's grid cell. The mode cards
    // sit inside a grid card within the section, so the host is one cell of
    // several - measuring it would leave the card a third of the width on a
    // dashboard whose modes are laid out in columns.
    const area = this._expansionArea() || hostRect;
    const height = Math.max(240, window.innerHeight - area.top - MARGIN);

    this.style.minHeight = `${hostRect.height}px`;
    const s = this._card.style;
    s.position = "fixed";
    s.left = `${area.left}px`;
    s.width = `${area.width}px`;
    s.top = `${area.top}px`;
    s.height = `${height}px`;
    s.zIndex = "6";

    if (!this._onEscape) {
      this._onEscape = (event) => {
        if (event.key === "Escape" && this._expanded && !this._config.always_expanded) {
          this._collapse();
        }
      };
      window.addEventListener("keydown", this._onEscape);
    }

    if (!this._onExpandResize) {
      this._onExpandResize = () => {
        if (!this._expanded) return;
        this._clearExpansion(true);
        this._applyExpansion();
      };
      window.addEventListener("resize", this._onExpandResize);
      window.addEventListener("orientationchange", this._onExpandResize);
      // The volume card widens the section grid a frame after first paint, and
      // fonts/images settle later still - so re-measure when the section
      // moves, and a couple of times shortly after expanding.
      const section = this._sectionElement();
      if (section && "ResizeObserver" in window) {
        this._sectionObserver = new ResizeObserver(() => this._onExpandResize());
        this._sectionObserver.observe(section);
      }
      setTimeout(this._onExpandResize, 300);
      setTimeout(this._onExpandResize, 1200);
    }
  }

  disconnectedCallback() {
    if (this._onExpandResize) {
      window.removeEventListener("resize", this._onExpandResize);
      window.removeEventListener("orientationchange", this._onExpandResize);
      this._onExpandResize = null;
    }
    if (this._onEscape) {
      window.removeEventListener("keydown", this._onEscape);
      this._onEscape = null;
    }
    if (this._sectionObserver) {
      this._sectionObserver.disconnect();
      this._sectionObserver = null;
    }
  }

  _clearExpansion(keepSlot) {
    const s = this._card.style;
    s.position = "";
    s.left = "";
    s.width = "";
    s.top = "";
    s.height = "";
    s.zIndex = "";
    if (!keepSlot) this.style.minHeight = "";
  }

  _openHelp() {
    const stateObj = this._hass.states[this._config.entity];
    const attrs = stateObj?.attributes || {};
    const title = this._config.title || attrs.mode_name || attrs.friendly_name || "Room mode";
    this._helpDialogTitle.textContent = title;
    this._helpDialogBody.innerHTML = this._parseDocumentation(
      this._config.help_documentation || this._config.documentation);
    this._helpDialog.showModal();
  }

  _pictogram(name) {
    // A small wayfinding set drawn to one grammar: 2.5px strokes, rounded
    // joins, a 120x120 frame, currentColor. Referenced from documentation as
    // ![alt](pictogram:name). Drawings, not photos, because a photograph of a
    // cable looks like somebody's desk and a drawing of one looks like a sign.
    const wrap = (inner) =>
      `<svg viewBox="0 20 120 80" fill="none" stroke="currentColor" stroke-width="3" ` +
      `stroke-linecap="round" stroke-linejoin="round" role="img">${inner}</svg>`;
    const P = {
      // laptop on the left, cable looping to an HDMI plug meeting a port
      hdmi: `<path d="M64 30h48v34H64z"/><path d="M60 64h56l4 8H56z"/>
             <g stroke-width="2"><path d="M0 96c14 0 12-28 26-28h4"/>
             <rect x="30" y="62" width="12" height="12" rx="2"/>
             <path d="M42 64h8l3 2v4l-3 2h-8z"/></g>`,
      // the Join pill as it looks on the Jabra's Teams screen
      join: `<rect x="14" y="40" width="92" height="40" rx="20"/>
             <path d="M32 54h18v12H32zM50 58l8-5v14l-8-5"/>
             <text x="66" y="66" font-family="Roboto, sans-serif" font-size="17" font-weight="600"
                   fill="currentColor" stroke="none">Join</text>`,
      // a TV with a laptop screen mirrored inside it
      tv: `<rect x="8" y="28" width="104" height="58" rx="4"/><path d="M40 96h40M60 86v10"/>
           <rect x="34" y="40" width="52" height="28" rx="2"/><path d="M28 72h64"/>`,
      // Chromecast: screen with the cast arcs in one corner
      cast: `<rect x="8" y="22" width="104" height="66" rx="4"/>
             <path d="M20 78a12 12 0 0 1 12 12M20 66a24 24 0 0 1 24 24M20 54a36 36 0 0 1 36 36"/>`,
      // Apple TV / AirPlay: screen with the triangle-into-rectangle mark
      airplay: `<path d="M20 78H14a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6h92a6 6 0 0 1 6 6v44a6 6 0 0 1-6 6h-6"/>
                <path d="M60 60l30 36H30z"/>`,
      // a hand tapping
      // USB-C: same laptop as `hdmi`, but the connector is the rounded oval
      usbc: `<path d="M64 30h48v34H64z"/><path d="M60 64h56l4 8H56z"/>
             <g stroke-width="2"><path d="M0 96c14 0 12-28 26-28h4"/>
             <rect x="28" y="62" width="16" height="12" rx="2"/>
             <rect x="44" y="64" width="14" height="8" rx="4"/></g>`,
      // choosing an audio device from a dropdown: speaker in the select, tick below
      audio: `<rect x="16" y="32" width="88" height="26" rx="6"/>
              <path d="M30 41v8h4l7 5V36l-7 5z"/>
              <path d="M48 41a6 6 0 0 1 0 8" stroke-width="2"/>
              <path d="M82 42l6 6 6-6" stroke-width="2"/>
              <path d="M22 78l8 8 14-16"/>
              <path d="M52 80h44" stroke-width="2" opacity=".5"/>`,
      // a plain microphone - distinct from the speaker used in `audio`
      mic: `<rect x="50" y="24" width="20" height="38" rx="10"/>
            <path d="M40 54a20 20 0 0 0 40 0"/>
            <path d="M60 74v14M46 94h28"/>`,
      tap: `<path d="M50 26v40M50 30a10 10 0 0 1 20 0v30M70 44a8 8 0 0 1 16 0v18M86 52a8 8 0 0 1 16 0v22
             c0 16-10 26-26 26H64c-8 0-14-4-20-12L28 68a8 8 0 0 1 12-10l10 12"/>`,
    };
    return P[name] ? wrap(P[name]) : "";
  }

  _parseDocumentation(md) {
    if (!md) return "";

    const esc = (s) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const fig = (src, alt, size) => {
      if (src.startsWith("pictogram:")) {
        const svg = this._pictogram(src.slice("pictogram:".length));
        if (svg) return `<figure class="help-figure help-pictogram" aria-label="${esc(alt)}">${svg}</figure>`;
      }
      const style = size ? ` style="max-width:${size};width:fit-content"` : "";
      return `<figure class="help-figure"${style}><img src="${src}" alt="${alt}" loading="lazy">${alt ? `<figcaption>${alt}</figcaption>` : ""}</figure>`;
    };

    const inline = (text) => {
      let s = esc(text);
      s = s.replace(/!\[([^\]]*)\]\((\S+?)(?:\s+=(\S+?))?\)/g, (_, alt, src, size) => fig(src, alt, size));
      s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>");
      return s;
    };

    const parseBlocks = (text) => {
      const blocks = text.split(/\n{2,}/);
      let html = "";
      for (const block of blocks) {
        const trimmed = block.trim();
        if (!trimmed) continue;

        const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
        if (headingMatch) {
          const level = headingMatch[1].length;
          html += `<h${level}>${inline(headingMatch[2])}</h${level}>`;
          continue;
        }

        const imgMatch = trimmed.match(/^!\[([^\]]*)\]\((\S+?)(?:\s+=(\S+?))?\)$/);
        if (imgMatch) {
          const alt = esc(imgMatch[1]);
          html += fig(imgMatch[2], alt, imgMatch[3]);
          continue;
        }

        const lines = trimmed.split("\n");
        if (lines.every((l) => /^\s*[-*]\s/.test(l))) {
          html += "<ul>";
          for (const line of lines) {
            html += `<li>${inline(line.replace(/^\s*[-*]\s+/, ""))}</li>`;
          }
          html += "</ul>";
          continue;
        }

        html += `<p>${inline(trimmed.replace(/\n/g, "<br>"))}</p>`;
      }
      return html;
    };

    let html = "";
    const parts = md.split(/\{columns\}|\{\/columns\}/);
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 0) {
        html += parseBlocks(parts[i]);
      } else {
        const inner = parts[i];
        const imgRegex = /!\[([^\]]*)\]\((\S+?)(?:\s+=(\S+?))?\)/g;
        const images = [];
        let match;
        while ((match = imgRegex.exec(inner)) !== null) images.push(match);
        const textPart = inner.replace(/!\[([^\]]*)\]\((\S+?)(?:\s+=(\S+?))?\)/g, "").trim();
        const leftHtml = parseBlocks(textPart);
        let rightHtml = "";
        for (const m of images) {
          const alt = esc(m[1]);
          rightHtml += fig(m[2], alt, m[3]);
        }
        html += `<div class="help-columns"><div class="help-columns-text">${leftHtml}</div><div class="help-columns-media">${rightHtml}</div></div>`;
      }
    }

    return html;
  }

  _handleActionButton(button) {
    const modeId = this._modeId();
    const stepId = button.dataset.step;
    const targetEntityId = button.dataset.target;
    if (!modeId || !stepId) {
      return;
    }

    const payload = { mode: modeId, step: stepId };
    if (targetEntityId) {
      payload.target_entity_id = targetEntityId;
    }
    this._hass.callService("room_modes", "run_action", payload);
  }

  _handleRun() {
    const stateObj = this._hass.states[this._config.entity];
    const lastRunStatus = stateObj?.attributes?.last_run_status || stateObj?.state;
    if (lastRunStatus === "running") {
      return;
    }
    const modeId = this._modeId();
    if (!modeId) {
      return;
    }
    this._hass.callService("room_modes", "run_mode", { mode: modeId });
  }

  _modeId() {
    const stateObj = this._hass.states[this._config.entity];
    return this._config.mode || stateObj?.attributes?.mode_id;
  }

  _cardModeClass(enabled, lastRunStatus) {
    if (lastRunStatus === "running") {
      return "mode-running";
    }
    if (enabled) {
      return "mode-enabled";
    }
    if (lastRunStatus === "failed" || lastRunStatus === "partial") {
      return "mode-failed";
    }
    return "mode-actionable";
  }

  _modeStateLabel(enabled, lastRunStatus) {
    if (lastRunStatus === "running") {
      return "Running";
    }
    if (enabled) {
      return "Enabled";
    }
    if (lastRunStatus === "failed" || lastRunStatus === "partial") {
      return "Needs action";
    }
    return "Ready";
  }

  _statusClass(enabled, status) {
    if (enabled) {
      return "status-success";
    }
    return `status-${status || "idle"}`;
  }

  _formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    return date.toLocaleString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  _capitalize(value) {
    if (!value) {
      return "";
    }
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  _statusLabel(value) {
    const labels = {
      idle: "Idle",
      pending: "Not run",
      running: "Running",
      success: "Success",
      partial: "Partial",
      failed: "Failed",
      skipped: "Blocked",
      not_on: "Not on",
    };
    return labels[value] || this._capitalize(value);
  }
}

customElements.define("room-mode-card", RoomModeCard);
