/* casa-news-card v0.5.0 — painel de notícias: em ecrãs largos, barra lateral com os temas e as ações, notícia de abertura em destaque e as restantes em grelha; no telemóvel, separadores no topo e cartões; folha sem acordeões: separadores por tema («Destaques» + um por tema) e notícias sempre abertas (título, resumo, fontes e ouvir); temas editáveis na folha («Temas»: remover, sugestões e tema novo; script.noticias_temas_guardar, sensor.noticias_temas); notícias do dia por tema (geradas pelo script.noticias_gerar e guardadas em sensor.noticias_do_dia / sensor.noticias_do_dia_mais).
   Cartão baixo com os títulos; ao tocar abre a folha com a lista por tema: «Destaques» mostra a notícia principal de cada tema; cada separador de tema mostra todas as notícias desse tema, já abertas.
   «Ouvir» anuncia o boletim nas colunas (script.noticias_anunciar) e «Atualizar» volta a gerar.
   Configuração: entity, more_entity, generate_script, announce_script, title, rows (títulos no cartão, 3), exclude (ids de temas a não mostrar no cartão),
   destinations: [{ name, icon, targets: [media_player…] }] (onde ouvir; sem lista anuncia nas colunas por omissão),
   mode: 'kids' mostra só a notícia do tema kids_theme ('miudos') em letra grande, com «Ouvir» (tipo miudos) e «Outra notícia». */
(() => {
if (customElements.get('casa-news-card')) return;
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VARS = ['--card-background-color', '--ha-card-background', '--divider-color', '--primary-text-color', '--secondary-text-color', '--secondary-background-color', '--primary-color', '--error-color'];
const ICON_OK = /^[a-z0-9-]+:[a-z0-9-]+$/;
const ico = (i, d) => (ICON_OK.test(String(i || '')) ? i : d);
const slug = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
const MAX_T = 12;
const SUGG = [
  { id: 'futebol', nome: 'Futebol', icone: 'mdi:soccer', dias: 3, pedido: 'futebol português e internacional (Liga portuguesa, seleção, competições europeias)' },
  { id: 'desporto', nome: 'Desporto', icone: 'mdi:trophy-outline', dias: 3, pedido: 'desporto em geral, exceto futebol (atletas portugueses, ténis, ciclismo, atletismo, modalidades)' },
  { id: 'formula1', nome: 'Fórmula 1', icone: 'mdi:racing-helmet', dias: 5, pedido: 'Fórmula 1 e desporto motorizado' },
  { id: 'economia', nome: 'Economia', icone: 'mdi:chart-line', dias: 3, pedido: 'economia e finanças pessoais em Portugal e na Europa (juros, inflação, impostos, habitação, emprego)' },
  { id: 'ciencia', nome: 'Ciência', icone: 'mdi:flask-outline', dias: 7, pedido: 'descobertas científicas e investigação (Portugal e mundo)' },
  { id: 'espaco', nome: 'Espaço', icone: 'mdi:rocket-launch-outline', dias: 7, pedido: 'exploração espacial e astronomia (missões, lançamentos, descobertas)' },
  { id: 'saude', nome: 'Saúde', icone: 'mdi:heart-pulse', dias: 5, pedido: 'saúde e medicina (estudos novos, saúde pública em Portugal, prevenção)' },
  { id: 'ambiente', nome: 'Ambiente e clima', icone: 'mdi:sprout-outline', dias: 5, pedido: 'ambiente, clima e energia (Portugal e mundo)' },
  { id: 'energia_casa', nome: 'Energia e casa', icone: 'mdi:solar-power-variant-outline', dias: 10, pedido: 'energia solar, baterias domésticas, carros elétricos, tarifas de eletricidade e casa inteligente em Portugal e na Europa' },
  { id: 'cultura', nome: 'Cultura', icone: 'mdi:movie-open-outline', dias: 7, pedido: 'cultura e entretenimento (cinema, séries, música, livros, estreias em Portugal)' },
  { id: 'viagens', nome: 'Viagens', icone: 'mdi:airplane', dias: 10, pedido: 'viagens e turismo para famílias portuguesas (destinos, companhias aéreas, novidades)' },
  { id: 'boas', nome: 'Boas notícias', icone: 'mdi:white-balance-sunny', dias: 7, pedido: 'boas notícias: histórias positivas e inspiradoras, verdadeiras, de Portugal e do mundo' },
];
const BASE = `button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent}
button:disabled{opacity:.45;cursor:default}
button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.cap{font-size:13px;color:var(--secondary-text-color)}
h2{margin:0;font-size:20px;font-weight:600;letter-spacing:-.01em}
.chip{flex:none;min-height:44px;padding:0 16px 0 12px;border-radius:999px;background:var(--secondary-background-color);font-size:14px;font-weight:500;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.chip ha-icon{--mdc-icon-size:18px;flex:none}
.chip.pri{background:var(--primary-color);color:#181926;font-weight:600}
.th{font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--secondary-text-color)}`;
const CARD_CSS = `:host{display:block;container-type:inline-size}
ha-card{padding:16px;display:flex;flex-direction:column;gap:10px;color:var(--primary-text-color)}
${BASE}
.hd{display:flex;align-items:center;gap:12px;min-height:44px}
.hd h2{margin-right:auto}
.open{display:flex;flex-direction:column;width:100%}
.row{display:grid;grid-template-columns:22px minmax(0,1fr);align-items:start;gap:12px;padding:9px 0;border-top:1px solid var(--divider-color);min-height:45px;box-sizing:border-box}
.row ha-icon{--mdc-icon-size:18px;color:var(--secondary-text-color);margin-top:1px}
.row .tx{display:flex;flex-direction:column;gap:2px;min-width:0}
.tt{font-size:15px;font-weight:500;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.more{padding-top:8px;border-top:1px solid var(--divider-color)}
@container (max-width:340px){.chip.hear{width:44px;padding:0;justify-content:center}.chip.hear .lbl{display:none}}
.kid{display:flex;flex-direction:column;gap:10px}
.kid .kt{font-size:20px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.kid .kr{font-size:18px;line-height:1.45;overflow-wrap:anywhere}
.acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.chip.big{min-height:56px;padding:0 24px 0 18px;font-size:17px}
.chip.big ha-icon{--mdc-icon-size:24px}
.busy{opacity:.6}`;
const SHEET_CSS = `:host{all:initial;position:fixed;inset:0;z-index:2147483000;display:block;width:auto;height:auto;margin:0;padding:0;border:0;background:transparent;overflow:visible;-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}
${BASE}
.scrim{position:fixed;inset:0;background:rgba(0,0,0,.55)}
.sheet{position:fixed;left:0;right:0;bottom:0;height:94vh;height:94dvh;overflow:hidden;display:flex;flex-direction:column;gap:12px;padding:18px 16px 0;background:var(--ha-card-background,var(--card-background-color,#24273a));color:var(--primary-text-color);border:1px solid var(--divider-color);border-bottom:0;border-radius:24px 24px 0 0;font-size:15px;line-height:1.35;outline:none}
.x{position:absolute;top:14px;right:14px;z-index:2;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--secondary-background-color)}
.x ha-icon{--mdc-icon-size:20px}
.side{flex:none;display:flex;flex-direction:column;gap:12px;min-width:0}
.top{display:flex;align-items:center;min-height:44px;padding-right:52px}
.top .tl{display:flex;flex-direction:column;gap:2px;min-width:0}
.bar{display:flex;gap:8px;align-items:center;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:2px 16px}
.bar::-webkit-scrollbar,.tabs::-webkit-scrollbar{display:none}
.tabs{order:3;display:flex;gap:6px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;margin:0 -16px;padding:2px 16px;border-bottom:1px solid var(--divider-color)}
.tab{flex:none;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 4px;margin-right:12px;font-size:15px;font-weight:500;color:var(--secondary-text-color);white-space:nowrap;border-bottom:2px solid transparent}
.tab ha-icon{--mdc-icon-size:18px;flex:none}
.tab .tc{display:none}
.tab.on{color:var(--primary-text-color);font-weight:600;border-bottom-color:var(--primary-color)}
.tab.on ha-icon{color:var(--primary-color)}
.main{flex:1 1 auto;min-height:0;min-width:0;display:flex;flex-direction:column;gap:12px}
.dest{flex:none;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:color-mix(in srgb,var(--primary-text-color) 6%,transparent)}
.dest .chips{display:flex;flex-wrap:wrap;gap:8px}
.msg{flex:none;font-size:13px;color:var(--secondary-text-color);min-height:18px}
.msg.err{color:var(--error-color,#ed8796)}
.body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px;margin:0 -16px;padding:2px 16px calc(20px + env(safe-area-inset-bottom,0px));scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--primary-text-color) 18%,transparent) transparent}
.mh{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px}
.mtl{display:flex;flex-direction:column;gap:2px;min-width:0}
.mt{display:none;margin:0;font-size:28px;font-weight:700;letter-spacing:-.02em;line-height:1.15}
.grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.art{display:flex;flex-direction:column;gap:8px;padding:16px;border-radius:18px;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);min-width:0}
.art .lbl{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;min-height:28px;padding:0 10px 0 8px;margin-bottom:2px;border-radius:999px;background:color-mix(in srgb,var(--primary-color) 16%,transparent);color:var(--primary-color);font-size:12px;font-weight:600;letter-spacing:.02em}
.art .lbl ha-icon{--mdc-icon-size:14px}
.art .tt{margin:0;font-size:17px;font-weight:600;line-height:1.3;letter-spacing:-.005em;overflow-wrap:anywhere}
.art p{margin:0;font-size:15px;line-height:1.5;color:color-mix(in srgb,var(--primary-text-color) 82%,transparent);overflow-wrap:anywhere}
.art .af{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:auto;padding-top:4px}
.art .src{font-size:12px;color:var(--secondary-text-color);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.art.hero{background:color-mix(in srgb,var(--primary-color) 10%,transparent)}
.art.hero .tt{font-size:21px;line-height:1.22;letter-spacing:-.015em}
.ib{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:var(--primary-text-color);background:color-mix(in srgb,var(--primary-text-color) 9%,transparent)}
.ib ha-icon{--mdc-icon-size:18px}
@media (min-width:900px){
.sheet{left:50%;right:auto;bottom:auto;top:50%;transform:translate(-50%,-50%);width:min(1120px,calc(100vw - 48px));height:min(820px,calc(100vh - 48px));flex-direction:row;gap:0;padding:0;border:1px solid var(--divider-color);border-radius:24px}
.x{top:20px;right:20px}
.side{width:264px;gap:20px;padding:24px 16px 20px;border-right:1px solid var(--divider-color);background:color-mix(in srgb,var(--primary-text-color) 3%,transparent)}
.top{padding:0 8px}
.top h2{font-size:22px}
.tabs{order:0;flex:1 1 auto;min-height:0;flex-direction:column;gap:2px;overflow:hidden auto;margin:0;padding:0;border-bottom:0}
.tab{width:100%;min-height:44px;margin:0;padding:0 12px;gap:12px;border-radius:12px;border-bottom:0}
.tab .tn{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.tab .tc{display:inline;font-size:12px;font-weight:500;color:var(--secondary-text-color);font-variant-numeric:tabular-nums}
.tab:hover{background:color-mix(in srgb,var(--primary-text-color) 5%,transparent)}
.tab.on{background:color-mix(in srgb,var(--primary-color) 16%,transparent)}
.bar{flex-direction:column;align-items:stretch;gap:8px;overflow:visible;margin:0;padding:0}
.bar .chip{justify-content:center}
.main{padding:24px 0 0 28px;gap:14px}
.main>.ed,.main>.dest,.main>.msg{margin-right:80px}
.body{margin:0;padding:0 28px 28px 0;gap:18px}
.mh{padding-right:60px;min-height:48px}
.mt{display:block}
.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.art{padding:20px}
.art.hero{grid-column:1/-1;padding:28px;gap:12px}
.art.hero .tt{font-size:30px;line-height:1.15;letter-spacing:-.02em;max-width:26ch}
.art.hero p{font-size:17px;line-height:1.55;max-width:68ch}
}
@media (min-width:600px) and (max-width:899px){.sheet{left:50%;right:auto;transform:translateX(-50%);width:min(680px,calc(100vw - 32px))}}
.ed{flex:none;display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:16px;background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);max-height:44vh;overflow:auto;overscroll-behavior:contain}
.ed .chips{display:flex;flex-wrap:wrap;gap:8px}
.ed .chip{padding:0 12px 0 14px}
.ed .chip.sg{padding:0 14px 0 10px;background:transparent;border:1px solid var(--divider-color)}
.ed .addr{display:flex;gap:8px}
input{flex:1 1 auto;min-width:0;min-height:44px;margin:0;padding:0 14px;border:0;border-radius:999px;background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;font-size:16px;-webkit-appearance:none;appearance:none}
input:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.none{padding:16px 0}
`;

class CasaNewsCard extends HTMLElement {
  constructor() {
    super(); this.attachShadow({ mode: 'open' });
    this._tab = ''; this._dest = false; this._edit = false; this._new = ''; this._msg = ''; this._kid = 0; this._sig = '';
    this._onKey = (e) => { if (e.key === 'Escape' && this._ov) { e.stopPropagation(); e.preventDefault(); this._close(); } };
    this.shadowRoot.addEventListener('click', (e) => this._click(e));
  }
  setConfig(c) {
    this._c = Object.assign({ title: 'Notícias', entity: 'sensor.noticias_do_dia', more_entity: 'sensor.noticias_do_dia_mais', generate_script: 'script.noticias_gerar', announce_script: 'script.noticias_anunciar', themes_entity: 'sensor.noticias_temas', themes_script: 'script.noticias_temas_guardar', rows: 3, mode: 'normal', kids_theme: 'miudos', exclude: [], destinations: [] }, c || {});
    this._sig = ''; this._render();
  }
  getCardSize() { return this._c && this._c.mode === 'kids' ? 4 : 3; }
  getGridOptions() { return { columns: 'full', rows: 'auto', min_columns: 6 }; }
  static getStubConfig() { return { title: 'Notícias' }; }
  set hass(h) { this._h = h; this._render(); if (this._ov) this._paint(); }
  connectedCallback() { if (!this._tick) this._tick = setInterval(() => { this._sig = ''; this._render(); }, 60000); this._render(); }
  disconnectedCallback() { clearInterval(this._tick); this._tick = null; clearTimeout(this._mt); this._close(false); }

  /* ---- dados ---- */
  _st(e) { return this._h && this._h.states ? this._h.states[e] : null; }
  _cfgT() { const s = this._st(this._c.themes_entity); const t = s && s.attributes ? s.attributes.temas : null; const l = Array.isArray(t) ? t.filter((x) => x && x.id && x.nome) : []; return l.length ? l : null; }
  _temas() {
    const s = this._st(this._c.entity); const t = s && s.attributes ? s.attributes.temas : null; const l = Array.isArray(t) ? t.filter((x) => x && x.id && Array.isArray(x.noticias)) : [];
    const k = this._cfgT(); if (!k) return l;
    return k.map((c) => l.find((x) => x.id === c.id) || { id: c.id, nome: c.nome, icone: c.icone, noticias: [], novo: true });
  }
  _editList() { return this._cfgT() || this._temas().map((t) => ({ id: t.id, nome: t.nome, icone: t.icone, pedido: t.nome })); }
  _saveT(list, added) {
    this._call(this._c.themes_script, { temas: list }).then(() => {
      if (!added) { this._say('Tema removido.'); return; }
      if (this._busy()) { this._say('Tema adicionado. As notícias aparecem na próxima atualização.'); return; }
      this._say('Tema adicionado. A procurar as notícias…');
      setTimeout(() => { this._call(this._c.generate_script, { so: [added] }).catch(() => {}); }, 1500);
    }, () => this._say('Não foi possível guardar os temas.', true));
  }
  _addT(t) {
    const list = this._editList(); if (!t || !t.id || list.some((x) => x.id === t.id)) { this._say('Esse tema já existe.', true); return; }
    if (list.length >= MAX_T) { this._say('Máximo de ' + MAX_T + ' temas. Remove um primeiro.', true); return; }
    this._saveT(list.concat([t]), t.id);
  }
  _mais(id) { const s = this._st(this._c.more_entity); const t = s && s.attributes ? s.attributes.temas : null; const l = t && typeof t === 'object' ? t[id] : null; return Array.isArray(l) ? l : []; }
  _busy() { const s = this._st(this._c.generate_script); return !!(s && s.state === 'on'); }
  _when() {
    const s = this._st(this._c.entity); const d = s ? new Date(s.state) : null; if (!d || isNaN(d)) return '';
    const tz = (this._h.config && this._h.config.time_zone) || undefined; let hm = '', day = '', today = '';
    try { const f = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }); hm = f.format(d); const k = new Intl.DateTimeFormat('en-CA', { timeZone: tz }); day = k.format(d); today = k.format(new Date()); } catch (e) { return ''; }
    if (day === today) return 'Hoje · ' + hm;
    const y = new Date(Date.now() - 86400000); let yk = ''; try { yk = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(y); } catch (e) { /* */ }
    if (day === yk) return 'Ontem · ' + hm;
    try { return new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', timeZone: tz }).format(d); } catch (e) { return ''; }
  }
  _src(n) { const f = Array.isArray(n.fontes) ? n.fontes.filter(Boolean) : []; return f.length ? (f.length > 1 ? 'Fontes: ' : 'Fonte: ') + f.join(' / ') : ''; }
  _call(entity, data) { const p = String(entity || '').split('.'); if (!this._h || p.length !== 2) return Promise.reject(new Error('sem script')); return this._h.callService('script', p[1], data || {}); }
  _say(text, err) { this._msg = text; this._err = !!err; clearTimeout(this._mt); if (text) this._mt = setTimeout(() => { this._msg = ''; this._sig = ''; this._render(); if (this._ov) this._paint(); }, 8000); this._sig = ''; this._render(); if (this._ov) this._paint(); }
  _announce(tipo, dest, texto) {
    const d = { tipo }; if (texto) d.texto = texto; if (dest && Array.isArray(dest.targets) && dest.targets.length) d.target = dest.targets;
    this._dest = false; this._pend = null;
    this._say((texto ? 'A preparar a voz' : 'A anunciar') + (dest && dest.name ? ' · ' + dest.name : '') + (texto ? '… começa dentro de alguns segundos.' : '…'));
    this._call(this._c.announce_script, d).catch(() => this._say('Não foi possível anunciar.', true));
  }

  /* ---- cartão ---- */
  _render() {
    const h = this._h, c = this._c; if (!h || !c) return;
    const s = this._st(c.entity), busy = this._busy();
    const sig = [s ? s.state : 'x', s ? s.last_updated : '', (this._st(c.more_entity) || {}).last_updated || '', (this._st(c.themes_entity) || {}).last_updated || '', busy, this._msg, this._kid, this._when(), c.mode].join('|');
    if (sig === this._sig) return; this._sig = sig;
    const temas = this._temas();
    const head = (title, extra) => '<div class="hd"><h2>' + esc(title) + '</h2><span class="cap">' + esc(busy ? 'A atualizar…' : this._when()) + '</span>' + (extra || '') + '</div>';
    let body;
    if (c.mode === 'kids') {
      const t = temas.find((x) => x.id === c.kids_theme); const list = t ? t.noticias.concat(this._mais(t.id)) : [];
      const n = list.length ? list[this._kid % list.length] : null;
      body = head(c.title === 'Notícias' ? 'Notícia do dia' : c.title)
        + (n ? '<div class="kid"><div class="kt">' + esc(n.titulo) + '</div><div class="kr">' + esc(n.resumo) + '</div>' + (this._src(n) ? '<span class="cap">' + esc(this._src(n)) + '</span>' : '')
          + '<div class="acts"><button type="button" class="chip pri big" data-act="kid-hear"><ha-icon icon="mdi:volume-high"></ha-icon>Ouvir</button>'
          + (list.length > 1 ? '<button type="button" class="chip big" data-act="kid-next"><ha-icon icon="mdi:skip-next"></ha-icon>Outra notícia</button>' : '')
          + (this._msg ? '<span class="cap">' + esc(this._msg) + '</span>' : '') + '</div></div>'
          : '<span class="cap">' + (busy ? 'A preparar a notícia de hoje…' : 'Ainda não há notícia hoje.') + '</span>');
    } else {
      const ex = Array.isArray(c.exclude) ? c.exclude : []; const show = temas.filter((t) => t.noticias.length && ex.indexOf(t.id) < 0);
      const rows = Math.max(1, Number(c.rows) || 3); const rest = show.length - Math.min(rows, show.length);
      const hear = temas.length ? '<button type="button" class="chip hear" data-act="hear" aria-haspopup="dialog" aria-label="Ouvir as notícias nas colunas" title="Ouvir nas colunas"><ha-icon icon="mdi:volume-high"></ha-icon><span class="lbl">Ouvir</span></button>' : '';
      body = head(c.title, hear)
        + (show.length
          ? '<button type="button" class="open" data-act="open" aria-haspopup="dialog" aria-label="Abrir as notícias">'
            + show.slice(0, rows).map((t) => '<span class="row"><ha-icon icon="' + ico(t.icone, 'mdi:newspaper-variant-outline') + '"></ha-icon><span class="tx"><span class="th">' + esc(t.nome) + '</span><span class="tt">' + esc(t.noticias[0].titulo) + '</span></span></span>').join('')
            + '<span class="cap more">' + (rest > 0 ? 'Ver todas · mais ' + rest + (rest === 1 ? ' tema' : ' temas') : 'Ver todas') + '</span></button>'
          : '<button type="button" class="open" data-act="open" aria-haspopup="dialog"><span class="cap">' + (busy ? 'A procurar as notícias de hoje…' : 'Ainda não há notícias. Toca para atualizar.') + '</span></button>');
    }
    this.shadowRoot.innerHTML = '<style>' + CARD_CSS + '</style><ha-card>' + body + '</ha-card>';
  }
  _click(e) {
    const el = (e.composedPath ? e.composedPath() : [e.target]).find((x) => x && x.dataset && x.dataset.act); if (!el) return;
    const a = el.dataset.act;
    if (a === 'open') this._open(false);
    else if (a === 'hear') this._open(true);
    else if (a === 'kid-next') { this._kid += 1; this._sig = ''; this._render(); }
    else if (a === 'kid-hear') {
      const t = this._temas().find((x) => x.id === this._c.kids_theme); const list = t ? t.noticias.concat(this._mais(t.id)) : []; const n = list.length ? list[this._kid % list.length] : null; if (!n) return;
      const dest = { targets: this._c.kids_targets };
      if (this._kid % list.length === 0) this._announce('miudos', dest);
      else this._announce('texto', dest, this._txt(n));
    }
  }

  /* ---- folha: vive em document.body, camada de topo quando o browser suporta popover ---- */
  _open(dest) {
    this._close(false); if (typeof document === 'undefined' || !document.body) return;
    const ov = document.createElement('div'); ov.setAttribute('data-casa-news-sheet', '');
    const cs = getComputedStyle(this); VARS.forEach((v) => { const val = cs.getPropertyValue(v); if (val) ov.style.setProperty(v, val.trim()); });
    this._font = cs.fontFamily || 'inherit'; this._dark = !(this._h && this._h.themes && this._h.themes.darkMode === false);
    const sr = ov.attachShadow({ mode: 'open' });
    sr.addEventListener('click', (e) => this._sheetClick(e));
    sr.addEventListener('input', (e) => { const t = e.target; if (t && t.id === 'nw') this._new = t.value; });
    sr.addEventListener('pointerdown', () => { this._kbd = false; });
    sr.addEventListener('keydown', (e) => { this._kbd = true; if (e.key === 'Tab') this._trap(e); if (e.key === 'Enter' && e.target && e.target.id === 'nw') { e.preventDefault(); this._addNew(); } if (e.key !== 'Escape') e.stopPropagation(); });
    document.body.appendChild(ov);
    if (typeof ov.showPopover === 'function') { try { ov.setAttribute('popover', 'manual'); ov.showPopover(); } catch (err) { ov.removeAttribute('popover'); } }
    this._ov = ov; this._sr = sr; this._dest = !!dest; this._pend = null; this._psig = '';
    window.addEventListener('keydown', this._onKey, true);
    this._paint();
    const sh = sr.querySelector('.sheet'); if (sh && sh.focus) sh.focus({ preventScroll: true });
  }
  _close(refocus) {
    if (!this._ov) return; const ov = this._ov; this._ov = null; this._sr = null; this._dest = false; this._pend = null; this._edit = false; this._new = ''; window.removeEventListener('keydown', this._onKey, true);
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    if (refocus !== false) { const b = this.shadowRoot.querySelector('[data-act="open"]'); if (b && b.focus) b.focus({ preventScroll: true }); }
  }
  _trap(e) {
    const sr = this._sr; if (!sr) return; const sh = sr.querySelector('.sheet');
    const f = [...sh.querySelectorAll('button,input')].filter((x) => !x.disabled && x.getClientRects().length); if (!f.length) { e.preventDefault(); return; }
    const a = sr.activeElement, first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (a === first || a === sh)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }
  _txt(n) { return [n.titulo, n.resumo].map((x) => String(x || '').trim()).filter(Boolean).map((x) => (/[.!?…]$/.test(x) ? x : x + '.')).join(' '); }
  _find(key) { const p = String(key).split(':'); const t = this._temas().find((x) => x.id === p[0]); if (!t || p.length < 2) return null; return p[1].charAt(0) === 'm' ? this._mais(t.id)[Number(p[1].slice(1))] : t.noticias[Number(p[1])]; }
  _hear(texto, label) {
    if (!texto) return; const dests = (this._c.destinations || []).filter((x) => x && x.name);
    if (!dests.length) { this._announce('texto', null, texto); return; }
    this._pend = { texto, label }; this._dest = true; this._edit = false; this._psig = ''; this._paint();
  }
  _item(key, n, tema, hero) {
    return '<article class="art' + (hero ? ' hero' : '') + '">' + (tema ? '<button type="button" class="lbl" data-tab="' + esc(tema.id) + '"><ha-icon icon="' + ico(tema.icone, 'mdi:newspaper-variant-outline') + '"></ha-icon>' + esc(tema.nome) + '</button>' : '')
      + '<h3 class="tt">' + esc(n.titulo) + '</h3><p>' + esc(n.resumo) + '</p>'
      + '<div class="af"><span class="src">' + esc(this._src(n) || '') + '</span><button type="button" class="ib" data-say="' + esc(key) + '" aria-label="Ouvir esta notícia" title="Ouvir esta notícia"><ha-icon icon="mdi:volume-high"></ha-icon></button></div></article>';
  }
  _paint() {
    const sr = this._sr; if (!sr) return; const c = this._c, temas = this._temas(), busy = this._busy();
    const s = this._st(c.entity);
    const sig = [s ? s.last_updated : '', (this._st(c.more_entity) || {}).last_updated || '', (this._st(c.themes_entity) || {}).last_updated || '', busy, this._msg, this._dest, this._edit, this._tab || '', this._pend ? this._pend.label : ''].join('|');
    if (sig === this._psig) return; this._psig = sig;
    const act = sr.activeElement; const caret = act && act.id === 'nw' ? act.selectionStart : null; const keep = act && act.id === 'nw' ? '#nw' : act && act.dataset ? (act.dataset.tab != null ? '.tabs [data-tab="' + act.dataset.tab + '"]' : act.dataset.act ? '[data-act="' + act.dataset.act + '"]' : '') : '';
    const body = sr.querySelector('.body'); const top = body ? body.scrollTop : 0;
    const dests = Array.isArray(c.destinations) ? c.destinations.filter((d) => d && d.name) : [];
    const cur = temas.find((t) => t.id === this._tab) || null; if (!cur) this._tab = '';
    const cnt = (t) => t.noticias.length + this._mais(t.id).length;
    const tabs = temas.length ? '<nav class="tabs" role="tablist" aria-label="Temas"><button type="button" class="tab' + (cur ? '' : ' on') + '" role="tab" aria-selected="' + !cur + '" data-tab=""><ha-icon icon="mdi:star-four-points-outline"></ha-icon><span class="tn">Destaques</span></button>'
      + temas.map((t) => '<button type="button" class="tab' + (cur === t ? ' on' : '') + '" role="tab" aria-selected="' + (cur === t) + '" data-tab="' + esc(t.id) + '"><ha-icon icon="' + ico(t.icone, 'mdi:newspaper-variant-outline') + '"></ha-icon><span class="tn">' + esc(t.nome) + '</span>' + (cnt(t) ? '<span class="tc">' + cnt(t) + '</span>' : '') + '</button>').join('') + '</nav>' : '';
    let arts, head;
    if (cur) {
      arts = cur.noticias.map((n, i) => this._item(cur.id + ':' + i, n, null, i === 0)).concat(this._mais(cur.id).map((n, i) => this._item(cur.id + ':m' + i, n)));
      head = '<div class="mh"><div class="mtl"><h3 class="mt">' + esc(cur.nome) + '</h3><span class="cap">' + (arts.length ? arts.length + (arts.length === 1 ? ' notícia' : ' notícias') : (cur.novo ? (busy ? 'A procurar as notícias deste tema…' : 'Ainda sem notícias. Aparecem na próxima atualização.') : 'Sem notícias neste tema.')) + '</span></div>'
        + (arts.length ? '<button type="button" class="chip" data-sayth="' + esc(cur.id) + '"><ha-icon icon="mdi:volume-high"></ha-icon>Ouvir este tema</button>' : '') + '</div>';
    } else {
      arts = temas.filter((t) => t.noticias.length).map((t, i) => this._item(t.id + ':0', t.noticias[0], t, i === 0));
      head = '<div class="mh"><div class="mtl"><h3 class="mt">Destaques</h3><span class="cap">' + (arts.length ? 'A notícia principal de cada tema' : '') + '</span></div></div>';
    }
    const list = arts.length ? '<div class="grid">' + arts.join('') + '</div>' : '';
    sr.innerHTML = '<style>' + SHEET_CSS + '</style><div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(c.title) + '" tabindex="-1" style="font-family:' + esc(this._font) + ';color-scheme:' + (this._dark ? 'dark' : 'light') + '">'
      + '<button type="button" class="x" data-act="close" aria-label="Fechar"><ha-icon icon="mdi:close"></ha-icon></button>'
      + '<div class="side"><div class="top"><div class="tl"><h2>' + esc(c.title) + '</h2><span class="cap">' + esc(busy ? 'A atualizar… pode demorar alguns minutos' : this._when()) + '</span></div></div>'
      + tabs
      + '<div class="bar"><button type="button" class="chip pri" data-act="hear"' + (temas.length ? '' : ' disabled') + ' aria-expanded="' + this._dest + '"><ha-icon icon="mdi:volume-high"></ha-icon>Ouvir nas colunas</button>'
      + '<button type="button" class="chip" data-act="refresh"' + (busy ? ' disabled' : '') + '><ha-icon icon="mdi:refresh"></ha-icon>' + (busy ? 'A atualizar…' : 'Atualizar') + '</button>'
      + '<button type="button" class="chip" data-act="edit" aria-expanded="' + this._edit + '"><ha-icon icon="mdi:tune-variant"></ha-icon>Temas</button></div></div>'
      + '<div class="main">'
      + (this._edit ? this._editor() : '')
      + (this._dest && dests.length ? '<div class="dest"><span class="cap">' + esc(this._pend ? 'Onde queres ouvir: ' + this._pend.label + '?' : 'Onde queres ouvir o boletim?') + '</span><div class="chips">' + dests.map((d, i) => '<button type="button" class="chip" data-dest="' + i + '"><ha-icon icon="' + ico(d.icon, 'mdi:speaker') + '"></ha-icon>' + esc(d.name) + '</button>').join('') + '</div></div>' : '')
      + (this._msg ? '<div class="msg' + (this._err ? ' err' : '') + '" role="status">' + esc(this._msg) + '</div>' : '')
      + '<div class="body">' + (temas.length ? head : '') + (list || (temas.length && cur ? '' : '<span class="cap none">' + (busy ? 'A procurar as notícias de hoje…' : 'Ainda não há notícias. Toca em «Atualizar».') + '</span>')) + '</div></div></div>';
    const nb = sr.querySelector('.body'); if (nb) nb.scrollTop = top;
    const again = keep && (this._kbd || keep === '#nw') ? sr.querySelector(keep) : null; const f = again || sr.querySelector('.sheet'); if (f && f.focus) f.focus({ preventScroll: true });
    if (again && again.id === 'nw' && caret != null) { try { again.setSelectionRange(caret, caret); } catch (e) { /* */ } }
  }
  _editor() {
    const list = this._editList(), kid = this._c.kids_theme, have = list.map((t) => t.id);
    const sug = SUGG.filter((t) => have.indexOf(t.id) < 0);
    return '<div class="ed"><span class="cap">Temas ativos · toca para remover</span><div class="chips">'
      + list.map((t) => '<button type="button" class="chip" data-rm="' + esc(t.id) + '"' + (t.id === kid || list.length < 2 ? ' disabled title="Este tema fica sempre"' : ' aria-label="Remover ' + esc(t.nome) + '"') + '>' + esc(t.nome) + (t.id === kid || list.length < 2 ? '' : '<ha-icon icon="mdi:close"></ha-icon>') + '</button>').join('') + '</div>'
      + (sug.length ? '<span class="cap">Sugestões · toca para adicionar</span><div class="chips">' + sug.map((t) => '<button type="button" class="chip sg" data-sg="' + esc(t.id) + '"><ha-icon icon="mdi:plus"></ha-icon>' + esc(t.nome) + '</button>').join('') + '</div>' : '')
      + '<span class="cap">Outro tema</span><div class="addr"><input id="nw" type="text" maxlength="60" placeholder="Por exemplo: surf, xadrez, Benfica…" aria-label="Nome do tema novo" value="' + esc(this._new) + '"><button type="button" class="chip pri" data-act="add"><ha-icon icon="mdi:plus"></ha-icon>Adicionar</button></div></div>';
  }
  _addNew() {
    const nome = String(this._new || '').trim().replace(/\s+/g, ' '); const id = slug(nome); if (nome.length < 2 || !id) { this._say('Escreve o nome do tema.', true); return; }
    this._new = ''; this._psig = '';
    this._addT({ id, nome: nome.charAt(0).toUpperCase() + nome.slice(1), icone: 'mdi:newspaper-variant-outline', pedido: nome, dias: 5 });
  }
  _sheetClick(e) {
    const el = (e.composedPath ? e.composedPath() : [e.target]).find((x) => x && x.dataset && (x.dataset.act || x.dataset.tab != null || x.dataset.dest != null || x.dataset.say != null || x.dataset.sayth != null || x.dataset.rm != null || x.dataset.sg != null)); if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.rm != null) { const list = this._editList().filter((t) => t.id !== d.rm); if (list.length) this._saveT(list, null); return; }
    if (d.sg != null) { const t = SUGG.find((x) => x.id === d.sg); if (t) this._addT(Object.assign({}, t)); return; }
    if (d.act === 'add') { this._addNew(); return; }
    if (d.act === 'edit') { this._edit = !this._edit; this._dest = false; this._pend = null; this._paint(); return; }
    if (d.tab != null) { this._tab = d.tab; this._paint(); const b = this._sr.querySelector('.body'); if (b) b.scrollTop = 0; const on = this._sr.querySelector('.tabs .on'), tb = this._sr.querySelector('.tabs'); if (on && tb && tb.scrollWidth > tb.clientWidth) tb.scrollLeft = on.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2; return; }
    if (d.say != null) { const n = this._find(d.say); if (n) this._hear(this._txt(n), '«' + n.titulo + '»'); return; }
    if (d.sayth != null) {
      const t = this._temas().find((x) => x.id === d.sayth); if (!t) return;
      const l = t.noticias.concat(this._mais(t.id)).slice(0, 4); let s = 'Notícias de ' + t.nome + '.';
      l.forEach((n) => { const x = this._txt(n); if (s.length + x.length < 1500) s += ' ' + x; });
      this._hear(s, 'as notícias de ' + t.nome); return;
    }
    if (d.dest != null) { const dest = (this._c.destinations || []).filter((x) => x && x.name)[Number(d.dest)]; if (this._pend) this._announce('texto', dest, this._pend.texto); else this._announce('todas', dest); return; }
    if (d.act === 'close') this._close();
    else if (d.act === 'hear') { const dests = (this._c.destinations || []).filter((x) => x && x.name); if (!dests.length) this._announce('todas', null); else { this._dest = this._pend ? true : !this._dest; this._pend = null; this._edit = false; this._psig = ''; this._paint(); } }
    else if (d.act === 'refresh') { this._say('A procurar notícias novas. Pode demorar alguns minutos.'); this._call(this._c.generate_script, {}).catch(() => this._say('Não foi possível atualizar.', true)); }
  }
}
customElements.define('casa-news-card', CasaNewsCard);
window.customCards = window.customCards || []; window.customCards.push({ type: 'casa-news-card', name: 'Casa · Notícias', description: 'Notícias do dia por tema, com boletim nas colunas e notícia dos miúdos' });
})();
