/* casa-remote-card v0.1.0 — comando de televisão por infravermelhos (ou outro `remote`): mosaico que abre o comando em ecrã inteiro.
   Cada tecla chama remote.send_command com `device` e o nome do comando aprendido (ou um código em bruto «b64:…»).
   Configuração: name, icon, entity (remote.*), device (nome usado em remote.learn_command),
   keys: { power, up, down, left, right, ok, back, home, play_pause, volume_up, volume_down, mute, channel_up, channel_down, menu } — nome do comando de cada tecla
     (por omissão, o próprio nome; uma tecla com valor false desaparece),
   apps: [{ name, icon, command }] (botões de aplicações), extras: [{ name, icon, command }] (botões pequenos: só ligar, HDMI…),
   state (opcional): entidade cujo estado aparece no mosaico (ex.: media_player.tv_sala).
   Manter o dedo nas setas, no volume ou nos canais repete a tecla. */
(() => {
if (customElements.get('casa-remote-card')) return;
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VARS = ['--card-background-color', '--ha-card-background', '--divider-color', '--primary-text-color', '--secondary-text-color', '--secondary-background-color', '--primary-color', '--error-color', '--ha-card-border-radius', '--ha-card-border-width', '--ha-card-border-color'];
const ICON_OK = /^[a-z0-9-]+:[a-z0-9-]+$/;
const ico = (i, d) => (ICON_OK.test(String(i || '')) ? i : d);
const KEYS = ['power', 'up', 'down', 'left', 'right', 'ok', 'back', 'home', 'play_pause', 'volume_up', 'volume_down', 'mute', 'channel_up', 'channel_down', 'menu'];
const REPEAT = { up: 1, down: 1, left: 1, right: 1, volume_up: 1, volume_down: 1, channel_up: 1, channel_down: 1 };
const BASE = `button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none}
button:disabled{opacity:.4;cursor:default}
button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.cap{font-size:13px;color:var(--secondary-text-color)}`;
const CARD_CSS = `:host{display:block}
${BASE}
ha-card{padding:12px 16px;display:flex;align-items:center;gap:14px;color:var(--primary-text-color)}
.ic{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--secondary-background-color)}
.ic ha-icon{--mdc-icon-size:22px}
.tx{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.nm{font-size:16px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.go{flex:none;min-height:44px;padding:0 16px 0 14px;border-radius:999px;background:var(--secondary-background-color);font-size:14px;font-weight:500;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.go ha-icon{--mdc-icon-size:18px}`;
const SHEET_CSS = `:host{all:initial;position:fixed;inset:0;z-index:2147483000;display:block;-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}
${BASE}
.scrim{position:fixed;inset:0;background:rgba(0,0,0,.6)}
.sheet{position:fixed;inset:0;display:flex;flex-direction:column;background:var(--ha-card-background,var(--card-background-color,#24273a));color:var(--primary-text-color);font-size:15px;line-height:1.35;outline:none;overflow:hidden}
.top{flex:none;display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 12px 10px 20px;padding-top:calc(10px + env(safe-area-inset-top,0px))}
.top .tl{display:flex;flex-direction:column;gap:2px;min-width:0;margin-right:auto}
.top h2{margin:0;font-size:20px;font-weight:600;letter-spacing:-.01em}
.x{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--secondary-background-color)}
.x ha-icon{--mdc-icon-size:20px}
.body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;align-items:center;padding:4px 20px calc(24px + env(safe-area-inset-bottom,0px))}
.rc{width:100%;max-width:340px;margin:auto 0;display:flex;flex-direction:column;gap:18px;padding:8px 0}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.k{flex:none;width:60px;height:60px;border-radius:50%;display:grid;place-items:center;background:var(--secondary-background-color);transition:transform .08s,background .12s}
.k ha-icon{--mdc-icon-size:26px}
.k:active,.k.dn{transform:scale(.93);background:color-mix(in srgb,var(--primary-color) 35%,var(--secondary-background-color))}
.k.pw{background:color-mix(in srgb,var(--error-color,#ed8796) 22%,transparent);color:var(--error-color,#ed8796)}
.k.gh{visibility:hidden}
.pad{position:relative;width:236px;height:236px;margin:0 auto;border-radius:50%;background:var(--secondary-background-color)}
.pad .a{position:absolute;width:76px;height:76px;display:grid;place-items:center;border-radius:50%;transition:background .12s}
.pad .a ha-icon{--mdc-icon-size:34px}
.pad .a:active,.pad .a.dn{background:color-mix(in srgb,var(--primary-color) 30%,transparent)}
.pad .u{top:2px;left:80px}.pad .d{bottom:2px;left:80px}.pad .l{left:2px;top:80px}.pad .r{right:2px;top:80px}
.pad .ok{position:absolute;left:66px;top:66px;width:104px;height:104px;border-radius:50%;display:grid;place-items:center;background:var(--ha-card-background,var(--card-background-color,#24273a));font-size:16px;font-weight:600;letter-spacing:.04em;transition:transform .08s,background .12s}
.pad .ok:active,.pad .ok.dn{transform:scale(.95);background:color-mix(in srgb,var(--primary-color) 30%,var(--card-background-color,#24273a))}
.rock{display:flex;justify-content:space-between;align-items:stretch;gap:12px}
.rk{flex:none;width:72px;border-radius:36px;background:var(--secondary-background-color);display:flex;flex-direction:column;align-items:center;overflow:hidden}
.rk button{width:72px;height:68px;display:grid;place-items:center;transition:background .12s}
.rk button ha-icon{--mdc-icon-size:28px}
.rk button:active,.rk button.dn{background:color-mix(in srgb,var(--primary-color) 30%,transparent)}
.rk .lb{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--secondary-text-color);padding:2px 0}
.mid{flex:1 1 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
.chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.chip{flex:1 1 0;min-width:0;min-height:48px;padding:0 14px;border-radius:999px;background:var(--secondary-background-color);font-size:14px;font-weight:500;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;transition:transform .08s,background .12s}
.chip ha-icon{--mdc-icon-size:18px;flex:none}
.chip:active,.chip.dn{transform:scale(.96);background:color-mix(in srgb,var(--primary-color) 30%,var(--secondary-background-color))}
.chips.sm .chip{flex:0 1 auto;min-height:44px;font-size:13px;background:transparent;border:1px solid var(--divider-color)}
.sep{height:1px;background:var(--divider-color);margin:2px 0}
.msg{min-height:18px;text-align:center;font-size:13px;color:var(--error-color,#ed8796)}
@media (min-width:700px){.sheet{inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:420px;height:min(860px,calc(100vh - 48px));border:1px solid var(--divider-color);border-radius:28px}}
@media (max-height:720px){.rc{gap:12px}.pad{width:204px;height:204px}.pad .a{width:64px;height:64px}.pad .u,.pad .d{left:70px}.pad .l,.pad .r{top:70px}.pad .ok{left:58px;top:58px;width:88px;height:88px}.rk button{height:56px}.k{width:54px;height:54px}}
@media (prefers-reduced-motion:reduce){.k,.chip,.pad .ok{transition:none}}`;

class CasaRemoteCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }); this._sig = ''; this._onKey = (e) => { if (e.key === 'Escape' && this._ov) { e.stopPropagation(); this._close(); } }; }
  setConfig(c) {
    if (!c || !c.entity) throw new Error('casa-remote-card: falta "entity" (remote.*)');
    this._c = Object.assign({ name: 'Comando', icon: 'mdi:remote-tv', keys: {}, apps: [], extras: [] }, c);
    this._sig = ''; this._render();
  }
  getCardSize() { return 1; }
  getGridOptions() { return { columns: 'full', rows: 'auto', min_columns: 6 }; }
  static getStubConfig() { return { entity: 'remote.smart_ir_remote', device: 'tv', name: 'Comando' }; }
  set hass(h) { this._h = h; this._render(); }
  disconnectedCallback() { this._stop(); this._close(); }
  _st(e) { return e && this._h ? this._h.states[e] : null; }
  _cmd(k) { const v = (this._c.keys || {})[k]; return v === false ? null : (v || k); }
  _sub() {
    const r = this._st(this._c.entity); if (!r || r.state === 'unavailable') return 'Emissor sem ligação';
    const s = this._st(this._c.state); if (s) return s.state === 'unavailable' ? 'Sem ligação' : (s.state === 'off' || s.state === 'standby' ? 'Desligada' : 'Ligada');
    return 'Infravermelhos';
  }
  _render() {
    const h = this._h, c = this._c; if (!h || !c) return;
    const r = this._st(c.entity), dead = !r || r.state === 'unavailable', sub = this._sub();
    const sig = [dead, sub, c.name, c.icon].join('|'); if (sig === this._sig) return; this._sig = sig;
    this.shadowRoot.innerHTML = '<style>' + CARD_CSS + '</style><ha-card><span class="ic"><ha-icon icon="' + ico(c.icon, 'mdi:remote-tv') + '"></ha-icon></span><span class="tx"><span class="nm">' + esc(c.name) + '</span><span class="cap">' + esc(sub) + '</span></span>'
      + '<button type="button" class="go" id="go" aria-haspopup="dialog"' + (dead ? ' disabled' : '') + '><ha-icon icon="mdi:remote"></ha-icon>Abrir comando</button></ha-card>';
    this.shadowRoot.getElementById('go').addEventListener('click', () => this._open());
    if (this._ov) { const cap = this._sr.querySelector('.top .cap'); if (cap) cap.textContent = sub; }
  }
  _send(cmd) {
    const h = this._h, c = this._c; if (!h || !cmd) return;
    const data = { command: cmd }; if (c.device && String(cmd).slice(0, 4) !== 'b64:') data.device = c.device;
    try { this.dispatchEvent(new CustomEvent('haptic', { bubbles: true, composed: true, detail: 'light' })); } catch (e) { /* sem vibração */ }
    Promise.resolve(h.callService('remote', 'send_command', data, { entity_id: c.entity })).then(() => this._say('')).catch(() => this._say('O emissor não respondeu.'));
  }
  _say(t) { const m = this._sr && this._sr.querySelector('.msg'); if (m) m.textContent = t; }
  _stop() { clearTimeout(this._ht); clearInterval(this._hi); this._ht = null; this._hi = null; if (this._dn) { this._dn.classList.remove('dn'); this._dn = null; } }
  _down(e) {
    const el = (e.composedPath ? e.composedPath() : [e.target]).find((x) => x && x.dataset && (x.dataset.k != null || x.dataset.c != null)); if (!el || el.disabled) return;
    this._stop(); const k = el.dataset.k, cmd = k != null ? this._cmd(k) : el.dataset.c; if (!cmd) return;
    this._dn = el; el.classList.add('dn'); this._send(cmd);
    if (k && REPEAT[k]) this._ht = setTimeout(() => { this._hi = setInterval(() => this._send(cmd), 320); }, 520);
  }
  _b(k, icon, label, cls) {
    return this._cmd(k) ? '<button type="button" class="' + cls + '" data-k="' + k + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"><ha-icon icon="' + icon + '"></ha-icon></button>' : (cls === 'k' ? '<span class="k gh"></span>' : '');
  }
  _open() {
    this._close(); if (typeof document === 'undefined' || !document.body) return; const c = this._c;
    const ov = document.createElement('div'); ov.setAttribute('data-casa-remote', '');
    const cs = getComputedStyle(this); VARS.forEach((v) => { const val = cs.getPropertyValue(v); if (val) ov.style.setProperty(v, val.trim()); });
    const font = cs.fontFamily || 'inherit', dark = !(this._h && this._h.themes && this._h.themes.darkMode === false);
    const sr = ov.attachShadow({ mode: 'open' });
    const chip = (x) => '<button type="button" class="chip" data-c="' + esc(x.command) + '">' + (x.icon ? '<ha-icon icon="' + ico(x.icon, 'mdi:application-outline') + '"></ha-icon>' : '') + esc(x.name) + '</button>';
    const apps = (c.apps || []).filter((x) => x && x.name && x.command), extras = (c.extras || []).filter((x) => x && x.name && x.command);
    const ok = this._cmd('ok');
    sr.innerHTML = '<style>' + SHEET_CSS + '</style><div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(c.name) + '" tabindex="-1" style="font-family:' + esc(font) + ';color-scheme:' + (dark ? 'dark' : 'light') + '">'
      + '<div class="top"><div class="tl"><h2>' + esc(c.name) + '</h2><span class="cap">' + esc(this._sub()) + '</span></div><button type="button" class="x" data-act="close" aria-label="Fechar"><ha-icon icon="mdi:close"></ha-icon></button></div>'
      + '<div class="body"><div class="rc">'
      + '<div class="row">' + this._b('power', 'mdi:power', 'Ligar ou desligar', 'k pw') + '<span class="k gh"></span>' + this._b('menu', 'mdi:cog-outline', 'Definições e números', 'k') + '</div>'
      + '<div class="pad">' + this._b('up', 'mdi:chevron-up', 'Cima', 'a u') + this._b('down', 'mdi:chevron-down', 'Baixo', 'a d') + this._b('left', 'mdi:chevron-left', 'Esquerda', 'a l') + this._b('right', 'mdi:chevron-right', 'Direita', 'a r')
      + (ok ? '<button type="button" class="ok" data-k="ok" aria-label="OK">OK</button>' : '') + '</div>'
      + '<div class="row">' + this._b('back', 'mdi:arrow-u-left-top', 'Voltar', 'k') + this._b('home', 'mdi:home-outline', 'Início', 'k') + this._b('play_pause', 'mdi:play-pause', 'Reproduzir ou pausar', 'k') + '</div>'
      + '<div class="rock"><div class="rk">' + this._b('volume_up', 'mdi:plus', 'Subir o volume', '') + '<span class="lb">Vol</span>' + this._b('volume_down', 'mdi:minus', 'Baixar o volume', '') + '</div>'
      + '<div class="mid">' + this._b('mute', 'mdi:volume-mute', 'Silêncio', 'k') + '</div>'
      + '<div class="rk">' + this._b('channel_up', 'mdi:chevron-up', 'Canal seguinte', '') + '<span class="lb">Canal</span>' + this._b('channel_down', 'mdi:chevron-down', 'Canal anterior', '') + '</div></div>'
      + (apps.length ? '<div class="chips">' + apps.map(chip).join('') + '</div>' : '')
      + (extras.length ? '<div class="sep"></div><div class="chips sm">' + extras.map(chip).join('') + '</div>' : '')
      + '<div class="msg" role="status"></div></div></div></div>';
    sr.addEventListener('pointerdown', (e) => this._down(e));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => sr.addEventListener(t, () => this._stop()));
    sr.addEventListener('contextmenu', (e) => e.preventDefault());
    sr.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.dataset && (e.target.dataset.k != null || e.target.dataset.c != null)) { e.preventDefault(); const k = e.target.dataset.k; this._send(k != null ? this._cmd(k) : e.target.dataset.c); } if (e.key !== 'Escape') e.stopPropagation(); });
    sr.addEventListener('click', (e) => { const el = (e.composedPath ? e.composedPath() : [e.target]).find((x) => x && x.dataset && x.dataset.act); if (el && el.dataset.act === 'close') this._close(); });
    document.body.appendChild(ov);
    if (typeof ov.showPopover === 'function') { try { ov.setAttribute('popover', 'manual'); ov.showPopover(); } catch (err) { ov.removeAttribute('popover'); } }
    this._ov = ov; this._sr = sr; window.addEventListener('keydown', this._onKey, true);
    window.addEventListener('pointerup', this._up = () => this._stop());
    const sh = sr.querySelector('.sheet'); if (sh && sh.focus) sh.focus({ preventScroll: true });
  }
  _close() {
    this._stop(); if (!this._ov) return; const ov = this._ov; this._ov = null; this._sr = null;
    window.removeEventListener('keydown', this._onKey, true); if (this._up) window.removeEventListener('pointerup', this._up);
    try { if (typeof ov.hidePopover === 'function' && ov.hasAttribute('popover')) ov.hidePopover(); } catch (e) { /* já fechado */ }
    ov.remove(); const go = this.shadowRoot.getElementById('go'); if (go && go.focus) go.focus({ preventScroll: true });
  }
}
customElements.define('casa-remote-card', CasaRemoteCard);
window.customCards = window.customCards || []; window.customCards.push({ type: 'casa-remote-card', name: 'Casa · Comando', description: 'Comando de TV por infravermelhos, em ecrã inteiro' });
})();
