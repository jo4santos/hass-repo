/* casa-heatpump-card v0.3.0 — outdoor: { latitude, longitude } acrescenta a temperatura exterior média por dia (Open-Meteo); indoor: sensor de temperatura média interior (linha tracejada e valores); bomba de calor: arranques do compressor e consumo por dia (hoje, média de 7 dias, média de 30 dias e gráfico de 30 dias).
   Configuração: energy (sensor de energia acumulada, kWh), starts (sensor total_increasing com o n.º de arranques), energy_today (opcional, kWh de hoje ao vivo),
   history = { 'AAAA-MM-DD': n } arranques já contados de dias anteriores ao sensor (somam-se ao que o sensor registar nesse dia), days (30), name. */
(() => {
const CSS = `
:host{display:block}
:host{--casa-a:var(--card-background-color);--casa-b:var(--secondary-background-color)}ha-card{background:none;border:0;box-shadow:none;--secondary-background-color:var(--casa-a);--card-background-color:var(--casa-b);padding:0;display:flex;flex-direction:column;gap:14px;color:var(--primary-text-color)}
.floor{display:flex;align-items:center;gap:12px;margin:10px 0 -4px}.fn{font-size:17px;font-weight:600}.fc{font-size:13px;color:var(--secondary-text-color)}.fl{flex:1;height:1px;background:var(--divider-color,rgba(127,127,127,.3))}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.panel{display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:16px;background:var(--secondary-background-color);min-width:0;box-sizing:border-box}
.lb{font-size:13px;color:var(--secondary-text-color)}
.val{font-size:28px;font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums}
.val small{font-size:14px;font-weight:500;color:var(--secondary-text-color);margin-left:4px}
.cap{font-size:13px;color:var(--secondary-text-color);font-variant-numeric:tabular-nums}
.sel{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 14px;min-height:22px;font-size:14px;font-weight:500}
.sel .cap{font-weight:400}
.lg{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12px;color:var(--secondary-text-color)}
.lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.lg i.e{background:rgba(202,211,245,.35)}.lg i.s{background:#eed49f;border-radius:50%}.lg i.t{background:#8aadf4;border-radius:50%}.lg i.o{background:#a6da95;border-radius:50%}
.ln.o{stroke:#a6da95;stroke-width:1.5;stroke-dasharray:4 3}
.ln.t{stroke:#8aadf4;stroke-width:1.5;stroke-dasharray:4 3}
svg{display:block;width:100%;height:190px;overflow:visible}
svg text{font-size:11px;fill:var(--secondary-text-color);font-variant-numeric:tabular-nums}
.bar{fill:rgba(202,211,245,.28)}.bar.on{fill:rgba(202,211,245,.6)}
.ln{fill:none;stroke:#eed49f;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.dot{fill:#eed49f}
.hit{fill:transparent;cursor:pointer}
.grid{stroke:var(--divider-color,rgba(127,127,127,.25));stroke-width:1}
@media (max-width:600px){.stats{grid-template-columns:1fr}.val{font-size:24px}}
`;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dec = (n, d) => Number(n).toFixed(d).replace('.', ',');
const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const kwh = (v) => v == null ? '–' : (v >= 100 ? Math.round(v) : dec(v, 1)) + ' kWh';
const arr = (n) => n == null ? '–' : (Number.isInteger(n) ? n : dec(n, 1));

class CasaHeatpumpCard extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }); this._data = null; this._selK = null; }
  setConfig(c) {
    if (!c || !c.energy) throw new Error('casa-heatpump-card: falta "energy"');
    this._c = Object.assign({ days: 30, name: 'Bomba de calor', history: {} }, c);
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 'full', rows: 'auto' }; }
  set hass(h) { const first = !this._h; this._h = h; if (first) this._load(); else if (this._c.energy_today) { const s = h.states[this._c.energy_today], v = s ? s.state : ''; if (v !== this._lv) { this._lv = v; this._render(); } } }
  connectedCallback() {
    if (!this._t) this._t = setInterval(() => this._load(), 600000);
    if (!this._ro && typeof ResizeObserver !== 'undefined') { this._ro = new ResizeObserver(() => { const w = this.clientWidth; if (w && w !== this._w) { this._w = w; this._render(); } }); this._ro.observe(this); }
    this._vis = () => { if (document.visibilityState === 'visible') this._load(); }; document.addEventListener('visibilitychange', this._vis);
    if (this._h) this._load();
  }
  disconnectedCallback() { clearInterval(this._t); this._t = null; if (this._ro) { this._ro.disconnect(); this._ro = null; } if (this._vis) document.removeEventListener('visibilitychange', this._vis); }
  /* temperatura exterior média por dia: Open-Meteo (sem chave), guardada 3 h no browser */
  async _outdoor() {
    const o = this._c.outdoor; if (!o || o.latitude == null || o.longitude == null) return;
    const ck = 'casa-hp-out:' + o.latitude + ',' + o.longitude + ':' + this._c.days;
    try { const j = JSON.parse(localStorage.getItem(ck) || 'null'); if (j && j.v) { this._out = j.v; if (Date.now() - j.at < 10800000) return; } } catch (e) { /* sem cache */ }
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(o.latitude)}&longitude=${encodeURIComponent(o.longitude)}&daily=temperature_2m_mean&past_days=${Math.min(92, this._c.days)}&forecast_days=1&timezone=auto`);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(), v = {}; ((j.daily && j.daily.time) || []).forEach((t, i) => { const x = j.daily.temperature_2m_mean[i]; if (x != null) v[t] = x; });
      this._out = v; try { localStorage.setItem(ck, JSON.stringify({ at: Date.now(), v })); } catch (e) { /* sem cache */ }
    } catch (err) { console.warn('casa-heatpump-card: sem temperatura exterior', err); }
  }
  async _load() {
    const h = this._h, c = this._c; if (!h || !c || !this.isConnected || this._busy) return;
    this._busy = true;
    try {
      const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (c.days - 1));
      const ids = [c.energy].concat(c.starts ? [c.starts] : [], c.indoor ? [c.indoor] : []);
      const r = await h.callWS({ type: 'recorder/statistics_during_period', start_time: start.toISOString(), statistic_ids: ids, period: 'day', types: ['change', 'mean'] });
      const map = (id, f) => { const o = {}; ((r && r[id]) || []).forEach((x) => { if (x[f || 'change'] != null) o[key(new Date(x.start))] = x[f || 'change']; }); return o; };
      this._data = { e: map(c.energy), s: c.starts ? map(c.starts) : {}, t: c.indoor ? map(c.indoor, 'mean') : {} };
    } catch (err) { console.warn('casa-heatpump-card: sem estatísticas', err); if (!this._data) this._data = { e: {}, s: {}, t: {} }; }
    await this._outdoor();
    this._busy = false; this._render();
  }
  _days() {
    const c = this._c, D = this._data || { e: {}, s: {}, t: {} }, out = [], t = new Date(); t.setHours(0, 0, 0, 0);
    const tk = key(t), live = c.energy_today && this._h && this._h.states[c.energy_today] ? parseFloat(this._h.states[c.energy_today].state) : NaN;
    for (let i = c.days - 1; i >= 0; i--) {
      const d = new Date(t); d.setDate(d.getDate() - i); const k = key(d);
      const hv = c.history && c.history[k], sv = D.s[k];
      let e = D.e[k] != null ? D.e[k] : null; if (k === tk && !isNaN(live)) e = live;
      out.push({ k, d, today: k === tk, e, t: D.t && D.t[k] != null ? D.t[k] : null, o: this._out && this._out[k] != null ? this._out[k] : null, s: hv == null && sv == null ? null : (Number(hv) || 0) + Math.round(Number(sv) || 0) });
    }
    return out;
  }
  _render() {
    const c = this._c; if (!c || !this._h) return;
    const days = this._days(), today = days[days.length - 1], past = days.slice(0, -1);
    const avg = (list, f) => { const v = list.map(f).filter((x) => x != null); return v.length ? { v: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null; };
    const w7 = past.slice(-7), s7 = avg(w7, (x) => x.s), e7 = avg(w7, (x) => x.e), s30 = avg(past, (x) => x.s), e30 = avg(past, (x) => x.e), t7 = avg(w7, (x) => x.t), t30 = avg(past, (x) => x.t), o7 = avg(w7, (x) => x.o), o30 = avg(past, (x) => x.o), tc = (v, o) => (v == null ? '' : ' · ' + dec(v, 1) + ' °C em casa') + (o == null ? '' : ' · ' + dec(o, 1) + ' °C lá fora');
    const tile = (lb, s, e, cap) => `<div class="panel"><span class="lb">${lb}</span><span class="val">${s == null ? '–' : arr(s)}<small>${s === 1 ? 'arranque' : 'arranques'}</small></span><span class="cap">${kwh(e)}${cap ? ' · ' + cap : ''}</span></div>`;
    const sel = days.find((x) => x.k === this._selK) || null;
    const lab = (x) => x.today ? 'Hoje' : x.d.getDate() + ' ' + MES[x.d.getMonth()];
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="floor"><span class="fn">${esc(c.name)}</span><span class="fc">arranques do compressor e consumo por dia</span><span class="fl"></span></div>
      <div class="stats">
        ${tile('Hoje', today.s, today.e, 'até agora' + tc(today.t, today.o))}
        ${tile('Média · 7 dias', s7 ? Math.round(s7.v * 10) / 10 : null, e7 ? e7.v : null, 'por dia' + tc(t7 ? t7.v : null, o7 ? o7.v : null))}
        ${tile(`Média · ${c.days} dias`, s30 ? Math.round(s30.v * 10) / 10 : null, e30 ? e30.v : null, (s30 && s30.n < past.length ? `arranques em ${s30.n} dias com registo` : 'por dia') + tc(t30 ? t30.v : null, o30 ? o30.v : null))}
      </div>
      <div class="panel">
        <div class="sel">${sel ? `<span>${lab(sel)}</span><span>${sel.s == null ? 'Sem registo de arranques' : arr(sel.s) + (sel.s === 1 ? ' arranque' : ' arranques')}</span><span>${kwh(sel.e)}</span>${sel.t == null ? '' : `<span>${dec(sel.t, 1)} °C em casa</span>`}${sel.o == null ? '' : `<span>${dec(sel.o, 1)} °C lá fora</span>`}` : `<span class="cap">Toque num dia para ver os valores</span>`}</div>
        ${this._chart(days)}
        <div class="lg"><span><i class="e"></i>Consumo (kWh)</span><span><i class="s"></i>Arranques</span>${c.indoor ? '<span><i class="t"></i>Temperatura média em casa</span>' : ''}${c.outdoor ? '<span><i class="o"></i>Temperatura média exterior (Open-Meteo)</span>' : ''}</div>
      </div>
    </ha-card>`;
    this.shadowRoot.querySelectorAll('.hit').forEach((el) => el.addEventListener('click', () => { this._selK = this._selK === el.dataset.k ? null : el.dataset.k; this._render(); }));
  }
  _chart(days) {
    const W = Math.max(280, (this.clientWidth || 600) - 28), H = 190, L = 30, R = 30, T = 8, B = 22, n = days.length, cw = (W - L - R) / n;
    const nice = (m) => { if (!(m > 0)) return 10; const p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
    const eMax = nice(Math.max(0, ...days.map((x) => x.e || 0))), sMax = nice(Math.max(0, ...days.map((x) => x.s || 0)));
    const y = (v, m) => T + (H - T - B) * (1 - Math.min(1, v / m)), x0 = (i) => L + i * cw;
    const bars = days.map((d, i) => d.e == null ? '' : `<rect class="bar${d.k === this._selK ? ' on' : ''}" x="${(x0(i) + cw * 0.15).toFixed(1)}" y="${y(d.e, eMax).toFixed(1)}" width="${(cw * 0.7).toFixed(1)}" height="${Math.max(0, H - B - y(d.e, eMax)).toFixed(1)}" rx="3"></rect>`).join('');
    const segs = []; let cur = [];
    days.forEach((d, i) => { if (d.s == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([(x0(i) + cw / 2).toFixed(1), y(d.s, sMax).toFixed(1)]); }); if (cur.length) segs.push(cur);
    const lines = segs.map((s) => `<polyline class="ln" points="${s.map((p) => p.join(',')).join(' ')}"></polyline>`).join('') + segs.map((s) => s.map((p) => `<circle class="dot" cx="${p[0]}" cy="${p[1]}" r="3"></circle>`).join('')).join('');
    const tv = days.map((x) => x.t).concat(days.map((x) => x.o)).filter((x) => x != null), tLo = tv.length ? Math.floor(Math.min(...tv) - 1) : 0, tHi = tv.length ? Math.ceil(Math.max(...tv) + 1) : 1;
    const tpts = days.map((d, i) => d.t == null ? null : [(x0(i) + cw / 2).toFixed(1), (T + (H - T - B) * (1 - (d.t - tLo) / (tHi - tLo))).toFixed(1)]).filter(Boolean);
    const opts = days.map((d, i) => d.o == null ? null : [(x0(i) + cw / 2).toFixed(1), (T + (H - T - B) * (1 - (d.o - tLo) / (tHi - tLo))).toFixed(1)]).filter(Boolean);
    const tline = (tpts.length > 1 ? `<polyline class="ln t" points="${tpts.map((p) => p.join(',')).join(' ')}"></polyline>` : '') + (opts.length > 1 ? `<polyline class="ln o" points="${opts.map((p) => p.join(',')).join(' ')}"></polyline>` : '');
    const step = n > 20 ? 5 : n > 10 ? 2 : 1;
    const xl = days.map((d, i) => ((n - 1 - i) % step === 0) ? `<text x="${(x0(i) + cw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${d.d.getDate()}${d.d.getDate() === 1 || i === 0 ? ' ' + MES[d.d.getMonth()] : ''}</text>` : '').join('');
    const hits = days.map((d, i) => `<rect class="hit" data-k="${d.k}" x="${x0(i).toFixed(1)}" y="${T}" width="${cw.toFixed(1)}" height="${H - T}"><title>${d.d.getDate()} ${MES[d.d.getMonth()]}: ${d.s == null ? 'sem registo de arranques' : arr(d.s) + ' arranques'}, ${kwh(d.e)}${d.t == null ? '' : ', ' + dec(d.t, 1) + ' °C em casa'}${d.o == null ? '' : ', ' + dec(d.o, 1) + ' °C lá fora'}</title></rect>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Consumo e arranques por dia"><line class="grid" x1="${L}" x2="${W - R}" y1="${T}" y2="${T}"></line><line class="grid" x1="${L}" x2="${W - R}" y1="${(T + (H - T - B) / 2).toFixed(1)}" y2="${(T + (H - T - B) / 2).toFixed(1)}"></line><line class="grid" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"></line>
<text x="${L - 6}" y="${T + 4}" text-anchor="end">${eMax}</text><text x="${L - 6}" y="${H - B}" text-anchor="end">0</text><text x="${W - R + 6}" y="${T + 4}">${sMax}</text><text x="${W - R + 6}" y="${H - B}">0</text>${bars}${tline}${lines}${xl}${hits}</svg>`;
  }
}
if (!customElements.get('casa-heatpump-card')) customElements.define('casa-heatpump-card', CasaHeatpumpCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'casa-heatpump-card')) window.customCards.push({ type: 'casa-heatpump-card', name: 'Casa · Bomba de calor', description: 'Arranques do compressor e consumo por dia' });
})();
