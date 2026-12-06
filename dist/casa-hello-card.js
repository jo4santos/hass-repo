/* casa-hello-card v0.6.4 — tira a borda aos cartões da página; faixa mais baixa no telemóvel (igual à dos controladores); no cabeçalho da vista ocupa a largura toda; com o botão do Assist o texto encolhe no telemóvel para caber; assist: true | { pipeline_id, start_listening } põe à esquerda um botão de microfone que abre o Assist; greeting: false troca a saudação pelo dia da semana (e a data por baixo), com o cabeçalho mais baixo; cabeçalho do painel das crianças, feito para quem ainda não lê números: saudação, data e relógio grande, e o tempo em desenhos:
   «vai chover?» (guarda-chuva), «frio ou calor?» (o que vestir) e o dia em três partes (manhã, tarde, noite). Depois das 19h fala de amanhã.
   Configuração: weather (weather.*); names (texto antes da data); link = { icon, name, path } botão para outra página (opcional);
   menu = [{ name, icon, path } | { name, icon, action: 'reload' | 'fullscreen' }] (reload com kiosk: true recarrega com ?kiosk) faz do botão um menu (em vez de link); menu_icon;
   greeting: false = sem «Bom dia!»: mostra o dia da semana em grande e a data por baixo;
   cold / cool / hot = limites em °C da máxima (12 / 18 / 25). */
(() => {
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RAIN = ['rainy', 'pouring', 'lightning-rainy', 'hail', 'snowy-rainy', 'lightning'], CLOUD = ['cloudy', 'fog', 'partlycloudy', 'windy', 'windy-variant'];
const RANK = { pouring: 9, 'lightning-rainy': 9, lightning: 8, hail: 8, rainy: 7, 'snowy-rainy': 7, snowy: 6, fog: 4, cloudy: 3, windy: 3, 'windy-variant': 3, partlycloudy: 2, sunny: 1, 'clear-night': 1 };
const EMO = { pouring: '🌧️', 'lightning-rainy': '⛈️', lightning: '⛈️', hail: '🌧️', rainy: '🌧️', 'snowy-rainy': '🌧️', snowy: '❄️', fog: '🌫️', cloudy: '☁️', windy: '💨', 'windy-variant': '💨', partlycloudy: '⛅', sunny: '☀️', 'clear-night': '🌙' };
const PER = [{ from: 6, k: 'm', hi: 'Bom dia!' }, { from: 12, k: 'd', hi: 'Boa tarde!' }, { from: 19, k: 'e', hi: 'Boa noite!' }, { from: 22, k: 'n', hi: 'Boa noite!' }];
const PARTS = [{ n: 'Manhã', a: 7, b: 13 }, { n: 'Tarde', a: 13, b: 19 }, { n: 'Noite', a: 19, b: 24, night: true }];
class CasaHelloCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }); this._fc = { hourly: [], daily: [] }; this._unsub = {}; }
  setConfig(c) { this._c = Object.assign({ cold: 12, cool: 18, hot: 25 }, c || {}); this._sig = ''; if (this._h) this._render(); }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 'full', rows: 'auto' }; }
  set hass(h) { this._h = h; this._sub(); this._render(); }
  connectedCallback() { if (!this._t) this._t = setInterval(() => this._render(), 10000); this._sub(); this._render(); this._fit(); }
  /* no cabeçalho da vista (hui-view-header) o HA limita o cartão a 700 px: aqui ocupa a largura toda da vista */
  _fit() {
    /* página sem bordas nos cartões (card_borders: true mantém) */
    if (this._c && this._c.card_borders !== true) { let v = this; for (let i = 0; i < 24 && v; i++) { v = v.parentNode || v.host; if (v && (v.localName === 'hui-sections-view' || v.localName === 'hui-view')) { v.style.setProperty('--ha-card-border-width', '0px'); break; } } }
    let n = this, hd = null; for (let i = 0; i < 14 && n; i++) { n = n.parentNode || n.host; if (n && n.tagName === 'HUI-VIEW-HEADER') { hd = n; break; } }
    if (!hd || typeof ResizeObserver === 'undefined') return;
    const span = () => { this.style.width = ''; this.style.left = '0px'; this.style.position = 'relative'; const a = hd.getBoundingClientRect(), b = this.getBoundingClientRect(); if (!a.width || !b.width || Math.abs(a.width - b.width) < 2) return; this.style.left = Math.round(a.left - b.left) + 'px'; this.style.width = Math.round(a.width) + 'px'; };
    if (this._ro) this._ro.disconnect(); this._ro = new ResizeObserver(span); this._ro.observe(hd); span();
  }
  disconnectedCallback() { if (this._ro) { this._ro.disconnect(); this._ro = null; } this._menu(false); clearInterval(this._t); this._t = null; for (const k of Object.keys(this._unsub)) { const p = this._unsub[k]; delete this._unsub[k]; Promise.resolve(p).then((u) => { if (typeof u === 'function') u(); }).catch(() => {}); } }
  _sub() {
    const h = this._h, c = this._c; if (!h || !c || !c.weather || !h.connection || !this.isConnected) return;
    for (const t of ['hourly', 'daily']) {
      if (this._unsub[t]) continue;
      this._unsub[t] = h.connection.subscribeMessage((m) => { this._fc[t] = (m && m.forecast) || []; this._fv = (this._fv || 0) + 1; this._render(); }, { type: 'weather/subscribe_forecast', forecast_type: t, entity_id: c.weather });
      Promise.resolve(this._unsub[t]).catch(() => { delete this._unsub[t]; });
    }
  }
  _go(path) { /* mantém ?kiosk ao mudar de página */ const q = location.search; if (q && /[?&](kiosk|hide_header|hide_sidebar)\b/.test(q) && String(path).charAt(0) === '/' && String(path).indexOf('?') < 0) { const h = String(path).indexOf('#'); path = h < 0 ? path + q : path.slice(0, h) + q + path.slice(h); } history.pushState(null, '', path); window.dispatchEvent(new CustomEvent('location-changed', { bubbles: true, composed: true })); }
  /* menu do botão: lista por baixo do botão, por cima de tudo (fixed, fora da faixa que corta o que sai) */
  _menu(open) {
    const old = this.shadowRoot.querySelector('.mn'); if (old) old.remove();
    if (this._mclose) { document.removeEventListener('click', this._mclose, true); window.removeEventListener('scroll', this._mclose, true); this._mclose = null; }
    this._mo = !!open; const b = this.shadowRoot.querySelector('.lk:not(.as)'); if (b) b.setAttribute('aria-expanded', String(this._mo));
    if (!open || !b) return;
    const r = b.getBoundingClientRect(), m = document.createElement('div'); m.className = 'mn'; m.setAttribute('role', 'menu');
    m.style.top = Math.round(r.bottom + 8) + 'px'; m.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + 'px';
    m.innerHTML = this._c.menu.map((x, i) => `<button type="button" role="menuitem" data-i="${i}"><ha-icon icon="${esc(x.icon || 'mdi:circle-small')}"></ha-icon><span>${esc(x.name || '')}</span></button>`).join('');
    m.addEventListener('click', (e) => { const t = e.target.closest('button'); if (!t) return; e.stopPropagation(); const x = this._c.menu[Number(t.dataset.i)]; this._menu(false); this._act(x); });
    this.shadowRoot.appendChild(m);
    this._mclose = (e) => { if (e.type === 'click' && e.composedPath().indexOf(m) >= 0) return; this._menu(false); };
    setTimeout(() => { if (this._mclose) { document.addEventListener('click', this._mclose, true); window.addEventListener('scroll', this._mclose, true); } }, 0);
  }
  /* abre o Assist do HA: evento hass-action (ação 'assist') e, se o diálogo não aparecer, um cartão nativo escondido com a mesma ação */
  async _assist() {
    if (this._ab) return; this._ab = true;
    const a = this._c.assist === true ? {} : (this._c.assist || {}), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let seen = false; const onDlg = (e) => { if (e && e.detail && e.detail.dialogTag === 'ha-voice-command-dialog') seen = true; };
    const t = { action: 'assist' }; if (a.pipeline_id) t.pipeline_id = String(a.pipeline_id); if (a.start_listening !== false) t.start_listening = true;
    window.addEventListener('show-dialog', onDlg, true);
    try {
      this.dispatchEvent(new CustomEvent('hass-action', { bubbles: true, composed: true, detail: { config: { tap_action: t }, action: 'tap' } }));
      for (let k = 0; k < 6 && !seen; k++) await wait(150);
      if (!seen && window.loadCardHelpers) {
        const hp = await window.loadCardHelpers(), card = hp.createCardElement({ type: 'button', name: 'Assist', icon: 'mdi:microphone-outline', tap_action: t });
        card.hass = this._h; card.style.display = 'none'; card.setAttribute('aria-hidden', 'true'); this.appendChild(card);
        try { if (card.updateComplete) await card.updateComplete; const inner = card.shadowRoot && card.shadowRoot.querySelector('ha-card'); if (inner) inner.dispatchEvent(new CustomEvent('action', { detail: { action: 'tap' } })); await wait(400); } finally { card.remove(); }
      }
    } catch (err) { console.warn('casa-hello-card: não foi possível abrir o assistente', err); } finally { window.removeEventListener('show-dialog', onDlg, true); this._ab = false; }
  }
  _act(x) {
    if (!x) return;
    if (x.action === 'reload') { if (x.kiosk && !/[?&]kiosk\b/.test(location.search)) location.replace(location.pathname + (location.search ? location.search + '&kiosk' : '?kiosk') + location.hash); else location.reload(); return; }
    if (x.action === 'fullscreen') { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {}); return; }
    if (x.path) this._go(x.path);
  }
  _wet(f) { return RAIN.indexOf(f.condition) >= 0 || Number(f.precipitation_probability) >= 50 || Number(f.precipitation) >= 0.5; }
  _render() {
    const h = this._h, c = this._c; if (!h || !c) return;
    const d = new Date(), hr = d.getHours();
    let p = PER[3]; if (hr >= 6) for (const x of PER) if (hr >= x.from) p = x;
    const clock = String(hr).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const date = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
    const wd = d.toLocaleDateString('pt-PT', { weekday: 'long' }), dm = d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
    const w = c.weather && h.states[c.weather], ok = !!w && w.state !== 'unavailable' && w.state !== 'unknown';
    const st = ok ? w.state : '';
    const kind = RAIN.indexOf(st) >= 0 ? 'rain' : CLOUD.indexOf(st) >= 0 ? 'cloud' : 'clear';
    /* o dia de que se fala: hoje até às 19h, amanhã a partir daí */
    const tom = hr >= 19, day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (tom ? 1 : 0));
    const same = (x) => x.getFullYear() === day.getFullYear() && x.getMonth() === day.getMonth() && x.getDate() === day.getDate();
    const hs = this._fc.hourly.map((f) => ({ f, t: new Date(f.datetime) })).filter((x) => same(x.t) && x.t.getTime() > d.getTime() - 3600000);
    const parts = [];
    for (const P of PARTS) {
      const xs = hs.filter((x) => x.t.getHours() >= P.a && x.t.getHours() < P.b); if (!xs.length) continue;
      let worst = xs[0].f.condition, sum = 0, n = 0, wet = false;
      for (const x of xs) { if ((RANK[x.f.condition] || 0) > (RANK[worst] || 0)) worst = x.f.condition; if (x.f.temperature != null) { sum += Number(x.f.temperature); n++; } if (this._wet(x.f)) wet = true; }
      if (wet && (RANK[worst] || 0) < 7) worst = 'rainy';
      if (P.night && worst === 'sunny') worst = 'clear-night';
      if (!P.night && worst === 'clear-night') worst = 'sunny';
      parts.push({ n: P.n, e: EMO[worst] || '☁️', t: n ? Math.round(sum / n) + '°' : '', wet });
    }
    const dayf = this._fc.daily.find((f) => same(new Date(f.datetime)));
    const win = hs.filter((x) => x.t.getHours() >= 7 && x.t.getHours() < 21);
    let rain = null, max = null;
    if (win.length) { rain = win.some((x) => this._wet(x.f)); max = Math.max.apply(null, win.map((x) => Number(x.f.temperature)).filter((v) => !isNaN(v))); if (!isFinite(max)) max = null; }
    else if (dayf) { rain = this._wet(dayf); max = dayf.temperature == null ? null : Number(dayf.temperature); }
    if (max == null && ok && !tom && w.attributes.temperature != null) max = Number(w.attributes.temperature);
    const fut = 'Vai';
    const rt = rain == null ? null : rain ? { e: '☔', a: fut + ' chover', b: 'Leva guarda-chuva', c: 'wet' } : { e: '🌂', a: 'Não chove', b: 'Sem guarda-chuva', c: '' };
    const tt = max == null ? null : max < c.cold ? { e: '🧣', a: 'Frio', b: 'Casaco quente' } : max < c.cool ? { e: '🧥', a: 'Fresco', b: 'Leva casaco' } : max < c.hot ? { e: '👕', a: 'Bom', b: 'Sem casaco' } : { e: '🩳', a: 'Calor', b: 'Roupa fresca' };
    const M = Array.isArray(c.menu) && c.menu.length ? c.menu : null, L = M ? { name: c.menu_name || 'Menu', icon: c.menu_icon || 'mdi:menu' } : (c.link && c.link.path ? c.link : null);
    const sig = [p.k, clock, date, st, this._fv || 0, tom ? 1 : 0, JSON.stringify(parts), rt && rt.a, tt && tt.a, max].join('|'); if (sig === this._sig) return; this._sig = sig;
    const sky = (kind !== 'clear' ? '<i class="kc kc1"></i><i class="kc kc2"></i><i class="kc kc3"></i>' : '')
      + (kind === 'rain' ? Array.from({ length: 14 }, (x, i) => `<i class="kd" style="left:${4 + i * 7}%;animation-delay:-${(i * 0.37) % 1.6}s"></i>`).join('') : '')
      + (p.k === 'n' ? Array.from({ length: 16 }, (x, i) => `<i class="ks" style="left:${(i * 53) % 97}%;top:${(i * 37) % 80 + 6}%;animation-delay:-${(i * 0.7) % 3}s"></i>`).join('') : '');
    const tile = (x, cls) => `<div class="tl ${cls || ''}"><span class="em">${x.e}</span><span class="ta"><b>${esc(x.a)}</b><span>${esc(x.b)}</span></span></div>`;
    const wx = rt || tt || parts.length ? `<div class="wx">${tom ? '<span class="cap">Amanhã</span>' : ''}<div class="row">${rt ? tile(rt, rt.c) : ''}${tt ? tile(tt, '') : ''}${parts.length ? `<div class="ps">${parts.map((x) => `<div class="pt"><span>${x.n}</span><span class="pe">${x.e}</span><b>${esc(x.t)}</b></div>`).join('')}</div>` : ''}</div></div>` : '';
    this.shadowRoot.innerHTML = `<style>
:host{display:block}
.b{position:relative;overflow:hidden;display:flex;align-items:center;gap:20px;padding:10px 24px;border-radius:var(--ha-card-border-radius,12px);color:#181926;container-type:inline-size;min-height:120px;box-sizing:border-box}
.b>*{position:relative;z-index:1}
.b.m{background:linear-gradient(120deg,#f5a97f,#eed49f)}
.b.d{background:linear-gradient(120deg,#8aadf4,#91d7e3)}
.b.e{background:linear-gradient(120deg,#c6a0f6,#f5bde6)}
.b.n{background:linear-gradient(120deg,#363a4f,#5b6078);color:#cad3f5}
.sky{position:absolute;inset:0;z-index:0;pointer-events:none}
.kc{position:absolute;width:220px;height:70px;border-radius:999px;background:rgba(255,255,255,.28);filter:blur(2px);animation:drift 60s linear infinite}
.kc::before{content:"";position:absolute;left:44px;top:-34px;width:110px;height:90px;border-radius:50%;background:inherit}
.n .kc{background:rgba(255,255,255,.1)}
.kc1{top:14%;left:-20%}.kc2{top:52%;left:-20%;animation-duration:85s;animation-delay:-30s;transform:scale(.7)}.kc3{top:26%;left:-20%;animation-duration:110s;animation-delay:-70s;transform:scale(1.2)}
.kd{position:absolute;top:-12%;width:3px;height:18px;border-radius:3px;background:rgba(255,255,255,.55);animation:fall 1.6s linear infinite}
.ks{position:absolute;width:4px;height:4px;border-radius:50%;background:#fff;animation:tw 3s ease-in-out infinite}
.tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.hi{font-size:38px;line-height:1.1;font-weight:800;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dt{font-size:17px;font-weight:600;opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dt::first-letter{text-transform:uppercase}
.hi.wd::first-letter{text-transform:uppercase}
.b.sm{min-height:70px}
.wx{flex:none;display:flex;flex-direction:column;gap:4px}
.cap{font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;opacity:.7;padding-left:6px}
.row{display:flex;align-items:stretch;gap:10px}
.tl{display:flex;align-items:center;gap:10px;padding:8px 16px 8px 12px;border-radius:22px;background:rgba(255,255,255,.4)}
.n .tl,.n .ps{background:rgba(255,255,255,.12)}
.tl.wet{background:#fff;color:#181926;box-shadow:0 4px 14px rgba(24,25,38,.18)}
.em{font-size:46px;line-height:1;font-family:"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif}
.tl.wet .em{animation:bob 1.6s ease-in-out infinite}
.ta{display:flex;flex-direction:column;line-height:1.15;white-space:nowrap}
.ta b{font-size:22px;font-weight:800}
.ta span{font-size:14px;font-weight:700;opacity:.75}
.ps{display:flex;gap:16px;padding:8px 18px;border-radius:22px;background:rgba(255,255,255,.4)}
.pt{display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:13px;font-weight:800;line-height:1.15}
.pe{font-size:28px;line-height:1.35;font-family:"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif}
.pt b{font-size:15px}
.lk{flex:none;width:64px;height:64px;border:0;border-radius:50%;background:rgba(255,255,255,.4);color:inherit;display:grid;place-items:center;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent}
.n .lk{background:rgba(255,255,255,.12)}
.lk ha-icon{--mdc-icon-size:30px}
.ck{flex:none;font-size:92px;line-height:.9;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
[aria-expanded="true"].lk{background:#fff;color:#181926}
.mn{position:fixed;z-index:20;min-width:230px;padding:8px;border-radius:22px;background:var(--card-background-color,#24273a);color:var(--primary-text-color,#cad3f5);box-shadow:0 12px 36px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:4px}
.mn button{display:flex;align-items:center;gap:14px;min-height:56px;padding:0 18px 0 14px;border:0;border-radius:16px;background:none;color:inherit;font:inherit;font-size:18px;font-weight:700;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.mn button:active{background:var(--secondary-background-color,#1e2030)}
.mn ha-icon{--mdc-icon-size:26px;color:var(--secondary-text-color,#a5adcb)}
@keyframes bob{0%,100%{transform:translateY(-2px) rotate(-6deg)}50%{transform:translateY(2px) rotate(6deg)}}
@keyframes tw{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes drift{to{transform:translateX(160cqi)}}
@keyframes fall{to{transform:translate(-30px,200px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
@container (max-width:1240px){.ta span{display:none}.hi{font-size:32px}}
@container (max-width:1040px){.ps{display:none}}
@container (max-width:820px){.wx{display:none}.ck{font-size:76px}}
@container (max-width:520px){.hi{font-size:26px}.dt{font-size:15px}.ck{font-size:56px}.b{padding:14px 16px;gap:12px;min-height:0}.lk{width:52px;height:52px}.b.sm{min-height:0}.b.ha{gap:10px;padding:10px 12px}.b.ha .hi{font-size:21px}.b.ha .dt{font-size:14px}.b.ha .ck{font-size:48px}.b.ha .lk{width:44px;height:44px}.b.ha .lk ha-icon{--mdc-icon-size:24px}}
</style><div class="b ${p.k}${c.greeting === false ? ' sm' : ''}${c.assist ? ' ha' : ''}"><div class="sky">${sky}</div>${c.assist ? `<button class="lk as" type="button" aria-haspopup="dialog" aria-label="Falar com o assistente" title="Falar com o assistente"><ha-icon icon="mdi:microphone-outline"></ha-icon></button>` : ''}<div class="tx">${c.greeting === false ? `<span class="hi wd">${esc(wd)}</span><span class="dt">${esc(c.names ? c.names + ' · ' + dm : dm)}</span>` : `<span class="hi">${esc(p.hi)}</span><span class="dt">${esc(c.names ? c.names + ' · ' + date : date)}</span>`}</div>${wx}${L ? `<button class="lk" type="button" aria-label="${esc(L.name || 'Abrir')}"><ha-icon icon="${esc(L.icon || 'mdi:home-outline')}"></ha-icon></button>` : ''}<span class="ck">${clock}</span></div>`;
    const as = this.shadowRoot.querySelector('.as'); if (as) as.addEventListener('click', (e) => { e.stopPropagation(); this._assist(); });
    const b = this.shadowRoot.querySelector('.lk:not(.as)'); if (b) { if (M) { b.setAttribute('aria-haspopup', 'menu'); b.addEventListener('click', (e) => { e.stopPropagation(); this._menu(!this._mo); }); } else b.addEventListener('click', () => this._go(L.path)); }
    if (this._mo) this._menu(true);
  }
}
if (!customElements.get('casa-hello-card')) customElements.define('casa-hello-card', CasaHelloCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'casa-hello-card', name: 'Casa · Olá', description: 'Cabeçalho do painel das crianças: saudação, relógio grande e o tempo em desenhos (chuva, frio ou calor, manhã/tarde/noite).' });
})();
