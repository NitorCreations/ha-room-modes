// help-dialog-card: a chip-sized button that opens help text in a modal,
// styled like the room-mode-card ? dialog. The text comes from the first
// markdown card of a dashboard view (`source: dj-spotify/help`), so one view
// holds the wording for every dashboard; `content` is the fallback.
class HelpDialogCard extends HTMLElement {
  setConfig(config) {
    this._config = { icon: "mdi:help-circle-outline", label: "Help", title: "", ...config };
  }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) this._render();
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: 6, rows: 1 };
  }

  _render() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display: block; }
        .chip {
          display: inline-flex; align-items: center; gap: 6px;
          height: 36px; padding: 0 12px 0 9px; box-sizing: border-box;
          border-radius: 18px; cursor: pointer;
          border: 1px solid var(--divider-color, rgba(0,0,0,0.12));
          background: var(--ha-card-background, var(--card-background-color, #fff));
          color: var(--primary-text-color);
          font: inherit; font-size: 10.8px; font-weight: 700;
          box-shadow: var(--ha-card-box-shadow, none);
        }
        .chip ha-icon { --mdc-icon-size: 18px; }
        .row { display: flex; justify-content: flex-start; }
        dialog {
          width: min(760px, calc(100vw - 48px)); max-width: none;
          max-height: calc(100vh - 48px);
          border: 1px solid rgba(255,255,255,0.12); border-radius: 20px;
          background: rgba(24,26,32,0.98); color: rgba(235,237,242,0.92);
          padding: 0; box-shadow: 0 24px 48px rgba(0,0,0,0.5);
          flex-direction: column; overflow: hidden;
        }
        dialog[open] { display: flex; animation: in 200ms ease; }
        dialog::backdrop { background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); }
        @keyframes in {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to { opacity: 1; transform: none; }
        }
        .head {
          display: flex; justify-content: space-between; align-items: center;
          padding: 16px 16px 12px; border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        .title { font-size: 22px; font-weight: 700; }
        .close {
          background: rgba(255,255,255,0.08); border: none; border-radius: 50%;
          width: 44px; height: 44px; color: inherit; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
        }
        .body {
          padding: 8px 20px 20px; overflow-y: auto; font-size: 18px; line-height: 1.6;
          --primary-text-color: rgba(235,237,242,0.88);
          color: rgba(235,237,242,0.88);
        }
      </style>
      <div class="row">
        <button class="chip" type="button">
          <ha-icon></ha-icon><span class="label"></span>
        </button>
      </div>
      <dialog>
        <div class="head">
          <span class="title"></span>
          <button class="close" type="button" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button>
        </div>
        <div class="body"><ha-markdown breaks></ha-markdown></div>
      </dialog>`;
    root.querySelector(".chip ha-icon").setAttribute("icon", this._config.icon);
    root.querySelector(".label").textContent = this._config.label;
    root.querySelector(".title").textContent = this._config.title || this._config.label;
    this._dialog = root.querySelector("dialog");
    root.querySelector(".chip").addEventListener("click", () => this._open());
    this._dialog.addEventListener("click", (e) => {
      if (e.target === this._dialog || e.target.closest(".close")) this._dialog.close();
    });
  }

  async _content() {
    const src = this._config.source;
    if (src && this._hass) {
      const [dash, path] = src.split("/");
      try {
        const cfg = await this._hass.callWS({ type: "lovelace/config", url_path: dash });
        const view = (cfg.views || []).find((v) => v.path === path);
        const md = view && (view.cards || []).find((c) => c.type === "markdown");
        if (md && md.content) return md.content;
      } catch (err) {
        console.warn("[help-dialog-card] could not read", src, err);
      }
    }
    return this._config.content || "";
  }

  async _open() {
    this._dialog.querySelector("ha-markdown").content = await this._content();
    this._dialog.showModal();
  }
}

customElements.define("help-dialog-card", HelpDialogCard);
