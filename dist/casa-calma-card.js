/* casa-calma-card v0.3.1 — «Pausa para respirar»: um botão por pessoa; ao tocar começa a contagem e abre um ecrã inteiro com uma bola que enche e esvazia
   (cheirar a flor 4 s, soprar a vela 6 s), um anel que se vai gastando e o tempo que falta. No fim pergunta como se sente (estou melhor / mais um bocadinho).
   Configuração: kids = [{ name, color, timer: 'timer.*', count: 'sensor.*' (opcional: n.º de pausas, mostrado em pequeno),
   reads: false (ainda não lê: só imagens, e velas que se apagam a cada sopro em vez do relógio) }]; title (opcional); count_label ('em 7 dias').
   A duração é a do próprio timer (Definições › Ajudantes). A contagem vive no Home Assistant: aparece igual em todos os painéis. */
(() => {
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IN = 4, OUT = 6, CYCLE = IN + OUT, R = 140, LEN = 2 * Math.PI * R, HOLD = 1200;
const secs = (t) => { const p = String(t || '').split(':').map(Number); return p.length === 3 && p.every((n) => n >= 0) ? p[0] * 3600 + p[1] * 60 + p[2] : 0; };
const mmss = (s) => { const n = Math.max(0, Math.ceil(s)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
class CasaCalmaCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }); this._k = {}; this._open = []; }
  setConfig(c) {
    if (!c || !Array.isArray(c.kids) || !c.kids.length || c.kids.some((k) => !k || !/^timer\./.test(k.timer || ''))) throw new Error('casa-calma-card: falta "kids" com "timer"');
    this._c = c; this._k = {}; this._open = []; this._build(); if (this._h) this.hass = this._h;
  }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 'full', rows: 'auto', min_columns: 6 }; }
  connectedCallback() { if (this._h) this._tick(); }
  disconnectedCallback() { clearInterval(this._t); this._t = null; this._closeAll(); }
  set hass(h) {
    this._h = h; if (!this._c) return;
    this._c.kids.forEach((k, i) => {
      const s = h.states[k.timer], st = this._k[i] || (this._k[i] = { state: null, end: 0, total: 0 }), now = s ? s.state : 'unavailable';
      const total = s ? secs(s.attributes.duration) : 0, stamp = s ? s.last_updated : '';
      if (total) st.total = total;
      if (now === 'active' && (st.state !== 'active' || st.stamp !== stamp)) {
        /* visto a começar em direto: conta pelo relógio deste aparelho (o do Home Assistant pode estar adiantado ou atrasado) */
        const live = st.state && st.state !== 'active' && st.state !== 'unavailable', left = (new Date(s.attributes.finishes_at) - Date.now()) / 1000;
        if (!st.mine) st.end = Date.now() + 1000 * (live ? secs(s.attributes.remaining) || total : Math.min(total, Math.max(0, left)));
        st.mine = false; st.wait = 0;
      }
      if (now !== 'active' && st.state === 'active') { if (this._open.includes(i)) { if (st.stop) this._close(i); else this._done(i); } st.stop = false; st.end = 0; }
      st.state = now; st.stamp = stamp;
      const n = k.count && h.states[k.count] ? Number(h.states[k.count].state) : NaN; st.count = Number.isFinite(n) ? n : null;
    });
    this._tick();
  }
  _on(i) { const s = this._k[i]; return !!(s && (s.state === 'active' || (s.wait && Date.now() - s.wait < 8000))); }
  _left(i) { const s = this._k[i]; return s && s.end ? Math.max(0, (s.end - Date.now()) / 1000) : 0; }
  _build() {
    const c = this._c;
    this.shadowRoot.innerHTML = `<style>${CSS}</style>${c.title ? `<div class="h"><ha-icon icon="mdi:weather-windy"></ha-icon>${esc(c.title)}</div>` : ''}<div class="g">${c.kids.map((k, i) => `<button class="b" type="button" data-i="${i}" style="--k:${esc(k.color || '#8aadf4')}"><span class="av"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"></circle></svg><b>${esc(String(k.name || '?').charAt(0))}</b><i class="e" aria-hidden="true">🌬️</i></span><span class="tx"><b>${esc(k.name)}</b><span class="s"></span><span class="c"></span></span></button>`).join('')}</div><dialog aria-label="Pausa para respirar"></dialog>`;
    this.shadowRoot.querySelectorAll('.b').forEach((b) => b.addEventListener('click', () => this._press(Number(b.dataset.i))));
    const d = this._d = this.shadowRoot.querySelector('dialog');
    d.addEventListener('cancel', (e) => { e.preventDefault(); this._closeAll(); });
    d.addEventListener('click', (e) => this._click(e));
    d.addEventListener('pointerdown', (e) => this._hold(e));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => d.addEventListener(n, () => this._unhold()));
    d.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  _press(i) {
    const st = this._k[i], s = this._h && this._h.states[this._c.kids[i].timer]; if (!st || !s || s.state === 'unavailable') return;
    if (!this._on(i)) this._start(i);
    this._show(i);
  }
  _start(i) {
    const st = this._k[i]; st.total = st.total || 120; st.end = Date.now() + st.total * 1000; st.wait = Date.now(); st.mine = true; st.fail = false; st.stop = false;
    this._h.callService('timer', 'start', { entity_id: this._c.kids[i].timer }).catch(() => { st.mine = false; });
  }
  _show(i) {
    if (!this._open.includes(i)) this._open.push(i);
    this._k[i].finished = false; this._panes(); if (!this._d.open) this._d.showModal(); this._lock(true); this._tick();
  }
  _close(i) { this._open = this._open.filter((x) => x !== i); if (this._k[i]) this._k[i].finished = false; if (!this._open.length) this._closeAll(); else this._panes(); }
  _closeAll() { this._open.forEach((i) => { if (this._k[i]) this._k[i].finished = false; }); this._open = []; this._unhold(); if (this._d && this._d.open) this._d.close(); this._lock(false); this._tick(); }
  _done(i) { this._k[i].finished = true; this._panes(); }
  async _lock(on) {
    try {
      if (on && !this._wl && navigator.wakeLock) { this._wl = await navigator.wakeLock.request('screen'); if (!this._open.length) this._lock(false); }
      else if (!on && this._wl) { const w = this._wl; this._wl = null; await w.release(); }
    } catch (e) { this._wl = null; }
  }
  _panes() {
    const c = this._c, others = c.kids.map((k, i) => i).filter((i) => !this._open.includes(i));
    this._d.innerHTML = `<div class="ps${this._open.length > 2 ? ' many' : ''}">${this._open.map((i) => {
      const k = c.kids[i], st = this._k[i], el = st.total - this._left(i), nm = esc(k.name), pic = k.reads === false, cd = Math.max(1, Math.round(st.total / CYCLE));
      return `<section class="p${pic ? ' pic' : ''}" data-i="${i}" style="--k:${esc(k.color || '#8aadf4')}">${st.finished
        ? `<div class="face">🌟</div><h2>Boa, ${nm}!</h2>${pic ? '' : '<p class="q">Como te sentes agora?</p>'}<div class="as"><button type="button" data-a="ok" aria-label="Estou melhor"><i>😊</i>${pic ? '' : 'Estou melhor'}</button><button type="button" data-a="more" class="alt" aria-label="Mais um bocadinho"><i>😟</i>${pic ? '' : 'Mais um bocadinho'}</button></div>`
        : `<h2>${nm}</h2><div class="ring"><svg viewBox="0 0 300 300" aria-hidden="true"><circle class="t" cx="150" cy="150" r="${R}"></circle><circle class="f" cx="150" cy="150" r="${R}" stroke-dasharray="${LEN}"></circle></svg><div class="ball" style="animation-delay:-${(el % CYCLE).toFixed(2)}s"></div><div class="w" aria-live="off"><i></i><span></span></div></div>${pic ? `<div class="cs" style="grid-template-columns:repeat(${Math.min(cd, 6)},auto)">${'<i>🕯️</i>'.repeat(cd)}</div>` : '<div class="n"></div>'}<button type="button" class="hold" data-a="hold"><span>Manter para parar</span></button>`}</section>`;
    }).join('')}</div><button type="button" class="x" data-a="x" aria-label="Fechar"><ha-icon icon="mdi:close"></ha-icon></button>${others.length ? `<div class="ot">${others.map((i) => `<button type="button" data-a="add" data-i="${i}" aria-label="${esc(c.kids[i].name)} também" style="--k:${esc(c.kids[i].color || '#8aadf4')}"><b>${esc(String(c.kids[i].name).charAt(0))}</b><span>${esc(c.kids[i].name)} também</span></button>`).join('')}</div>` : ''}`;
    this._tick();
  }
  _click(e) {
    const b = e.target.closest && e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, p = b.closest('.p'), i = p ? Number(p.dataset.i) : Number(b.dataset.i);
    if (a === 'x') this._closeAll(); else if (a === 'ok') this._close(i); else if (a === 'more') { this._start(i); this._show(i); } else if (a === 'add') this._press(i);
  }
  _hold(e) {
    const b = e.target.closest && e.target.closest('.hold'); if (!b) return;
    const i = Number(b.closest('.p').dataset.i); b.classList.add('go'); this._hb = b;
    this._ht = setTimeout(() => { this._unhold(); const st = this._k[i]; st.stop = true; st.wait = 0; st.mine = false; this._h.callService('timer', 'cancel', { entity_id: this._c.kids[i].timer }).catch(() => {}); this._close(i); }, HOLD);
  }
  _unhold() { clearTimeout(this._ht); if (this._hb) this._hb.classList.remove('go'); this._hb = null; }
  _tick() {
    if (!this._c || !this._h) return;
    let any = false;
    this._c.kids.forEach((k, i) => {
      const st = this._k[i]; if (!st) return;
      const on = this._on(i), left = this._left(i), b = this.shadowRoot.querySelector(`.b[data-i="${i}"]`); if (on) any = true;
      if (b) {
        const off = st.state === 'unavailable' || st.state == null, txt = off ? 'Indisponível' : on ? mmss(left) : 'Respirar';
        b.classList.toggle('on', on); b.disabled = off;
        const s = b.querySelector('.s'), n = b.querySelector('.c'), cnt = !on && !off && st.count ? `${st.count}× ${this._c.count_label || 'em 7 dias'}` : ''; if (s.textContent !== txt) s.textContent = txt; if (n.textContent !== cnt) n.textContent = cnt;
        b.querySelector('circle').style.strokeDashoffset = on && st.total ? 182.2 * (1 - left / st.total) : 0;
      }
      if (this._open.includes(i) && !st.finished) {
        const p = this._d.querySelector(`.p[data-i="${i}"]`); if (!p) return;
        const el = st.total - left, inn = el % CYCLE < IN, w = inn ? 'Cheira a flor' : 'Sopra a vela';
        const wi = p.querySelector('.w i'), ws = p.querySelector('.w span'), ne = p.querySelector('.n'), im = inn ? '🌸' : '🕯️';
        if (wi.textContent !== im) wi.textContent = im; if (ws.textContent !== w) ws.textContent = w; if (ne && ne.textContent !== mmss(left)) ne.textContent = mmss(left);
        if (!ne) p.querySelectorAll('.cs i').forEach((c, n) => c.classList.toggle('out', el >= (n + 1) * CYCLE - 1));
        p.querySelector('.f').style.strokeDashoffset = st.total ? LEN * (1 - left / st.total) : 0;
        if (!on) this._close(i);
      }
    });
    if (any && !this._t && this.isConnected) this._t = setInterval(() => this._tick(), 250); else if (!any && this._t) { clearInterval(this._t); this._t = null; }
  }
}
const CSS = `
:host{display:block}
.h{display:flex;align-items:center;gap:10px;margin:0 0 8px;font-size:17px;font-weight:700;color:var(--primary-text-color)}
.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:var(--ha-section-grid-row-gap,8px)}
button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.b{display:flex;align-items:center;gap:12px;min-height:84px;padding:10px 14px;border:0;border-radius:var(--ha-card-border-radius,12px);background:color-mix(in srgb,var(--k) 16%,var(--card-background-color,#24273a));color:var(--primary-text-color);text-align:left;min-width:0}
.b:active{transform:scale(.98)}
.b:disabled{opacity:.5;cursor:default}
.b:focus-visible,dialog button:focus-visible{outline:3px solid var(--k,#fff);outline-offset:3px}
.b.on{background:color-mix(in srgb,var(--k) 34%,var(--card-background-color,#24273a))}
.av{position:relative;flex:none;width:60px;height:60px;display:grid;place-items:center}
.av svg{position:absolute;inset:0;transform:rotate(-90deg)}
.av circle{fill:none;stroke:var(--k);stroke-width:4;stroke-dasharray:182.2;stroke-linecap:round;opacity:0;transition:stroke-dashoffset .25s linear}
.b.on .av circle{opacity:1}
.av b{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:var(--k);color:#181926;font-size:24px;font-weight:800}
.tx{min-width:0;display:flex;flex-direction:column;line-height:1.25}
.tx b{font-size:18px;font-weight:700}
.tx b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c{white-space:nowrap}
.s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px;font-weight:600;color:var(--secondary-text-color);font-variant-numeric:tabular-nums}
.e{position:absolute;right:-6px;bottom:-4px;font-style:normal;font-size:28px;line-height:1}
.c{font-size:12px;font-weight:600;color:var(--secondary-text-color);opacity:.8}
.c:empty{display:none}
.b.on .s{font-size:20px;font-weight:800;color:var(--primary-text-color)}
dialog{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#181926;color:#f4f4f8;overflow:hidden;user-select:none;-webkit-user-select:none}
dialog::backdrop{background:#181926}
.ps{display:flex;width:100%;height:100%}
.p{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:min(2.4vh,20px);padding:24px 16px;box-sizing:border-box;background:radial-gradient(circle at 50% 45%,color-mix(in srgb,var(--k) 30%,#181926),#181926 75%)}
h2{margin:0;font-size:clamp(24px,4.6vh,42px);font-weight:800}
.ring{--sz:min(56vh,82vw,520px);position:relative;width:var(--sz);height:var(--sz);display:grid;place-items:center;container-type:size}
.ps:has(.p + .p) .ring{--sz:min(48vh,42vw,460px)}
.ring svg{position:absolute;inset:0;transform:rotate(-90deg)}
.ring circle{fill:none;stroke-width:10}
.ring .t{stroke:rgba(255,255,255,.12)}
.ring .f{stroke:var(--k);stroke-linecap:round;transition:stroke-dashoffset .25s linear}
.ball{position:absolute;width:82%;height:82%;border-radius:50%;background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--k) 55%,#fff),var(--k) 70%);animation:br ${CYCLE}s infinite}
@keyframes br{0%{transform:scale(.52);animation-timing-function:ease-in-out}${(IN / CYCLE) * 100}%{transform:scale(1);animation-timing-function:ease-in-out}100%{transform:scale(.52)}}
.w{position:relative;width:46%;text-align:center;color:#181926;font-size:8.4cqw;line-height:1.1;font-weight:800}
.w i{display:block;font-style:normal;font-size:24cqw;line-height:1.15}
.pic .w i{font-size:36cqw}
.pic .w span{display:none}
.cs{display:grid;gap:4px clamp(10px,2vw,22px);justify-items:center}
.cs i{font-style:normal;font-size:clamp(26px,5.4vh,46px);line-height:1.1;transition:opacity .8s,filter .8s,transform .8s}
.cs i.out{opacity:.18;filter:grayscale(1);transform:scale(.8)}
.pic .as i{font-size:84px}
.n{font-size:clamp(44px,10vh,96px);line-height:1;font-weight:800;font-variant-numeric:tabular-nums}
.hold{position:relative;overflow:hidden;min-height:44px;padding:0 20px;border:0;border-radius:999px;background:rgba(255,255,255,.08);color:rgba(255,255,255,.75);font-size:14px;font-weight:600}
.hold::before{content:'';position:absolute;inset:0;background:rgba(255,255,255,.22);transform:scaleX(0);transform-origin:left}
.hold.go::before{transform:scaleX(1);transition:transform ${HOLD}ms linear}
.hold span{position:relative}
.face{font-size:min(26vh,180px);line-height:1}
.q{margin:0;font-size:clamp(18px,3vh,26px);font-weight:600;opacity:.85}
.as{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;margin-top:8px}
.as button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-width:170px;min-height:130px;padding:16px 20px;border:0;border-radius:24px;background:var(--k);color:#181926;font-size:19px;font-weight:800}
.as button.alt{background:rgba(255,255,255,.12);color:#f4f4f8}
.as i{font-style:normal;font-size:46px;line-height:1}
.x{position:absolute;top:max(16px,env(safe-area-inset-top));right:16px;width:52px;height:52px;display:grid;place-items:center;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#f4f4f8}
.ot{position:absolute;left:16px;right:84px;top:max(16px,env(safe-area-inset-top));display:flex;flex-wrap:wrap;gap:8px;pointer-events:none}
.ot button{flex:none;pointer-events:auto;white-space:nowrap;display:flex;align-items:center;gap:10px;min-height:52px;padding:0 18px 0 8px;border:0;border-radius:999px;background:rgba(255,255,255,.1);color:#f4f4f8;font-size:15px;font-weight:700}
.ot b{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--k);color:#181926;font-size:18px}
@media (max-width:600px) and (orientation:portrait){.ps:has(.p + .p){flex-direction:column}.ps:has(.p + .p) .ring{--sz:min(27vh,70vw)}.ps:has(.p + .p) .p{gap:8px;padding:12px}.ps:has(.p + .p) .n{font-size:32px}.ps:has(.p + .p) h2{font-size:20px}.ps:has(.p + .p) .face{font-size:64px}.ps:has(.p + .p) .as button{min-height:84px;min-width:140px;font-size:15px;padding:8px}.ps:has(.p + .p) .as i{font-size:28px}.ps:has(.p + .p) .pic .as i{font-size:52px}.ps:has(.p + .p) .cs i{font-size:22px}}
.ps.many{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr}
.ps.many .p{gap:6px;padding:8px}
.ps.many .p .ring{--sz:min(24vh,36vw)!important}
.ps.many .p h2{font-size:18px}
.ps.many .p .n{font-size:26px}
.ps.many .p .cs i{font-size:18px}
.ps.many .p .hold{min-height:36px;padding:0 14px;font-size:12px}
.ps.many .p .face{font-size:min(9vh,64px)}
.ps.many .p .q{font-size:14px}
.ps.many .p .as{gap:8px;margin-top:2px}
.ps.many .p .as button{min-width:0;min-height:64px;padding:8px 12px;font-size:12px;border-radius:16px}
.ps.many .p .as i{font-size:30px}
@media (max-width:760px){.ot button{padding:0 8px}.ot span{display:none}}
@media (prefers-reduced-motion:reduce){.ball{animation-timing-function:steps(10)}}
`;
if (!customElements.get('casa-calma-card')) customElements.define('casa-calma-card', CasaCalmaCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'casa-calma-card', name: 'Casa · Pausa para respirar', description: 'Um botão por criança que abre uma contagem em ecrã inteiro com respiração guiada.' });
})();
