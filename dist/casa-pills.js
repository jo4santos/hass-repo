/* casa-pills v0.1.3 — fundo igual ao dos badges do Início (cor de cartão) e as mesmas margens (16 px acima, 24 px abaixo); faixa de estado comum às páginas da Casa: uma linha de "pills" com o mesmo desenho dos badges do HA (36 px, ícone, legenda pequena + valor).
   window.__casaPills.row(items) devolve o HTML (com o estilo). Cada item: { icon, label, value, tone: 'bad' | 'warn' | 'ok', on, attrs (torna-o botão), sw (interruptor: true/false), disabled }
   ou { group: [{ name, on, attrs }], label } para uma escolha (segmentos dentro de uma pill). */
(() => {
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `
.pls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;margin:8px 0 10px}
.pls+.floor{margin-top:0}
.pl{display:inline-flex;align-items:center;gap:8px;height:36px;min-width:36px;max-width:100%;padding:0 12px;box-sizing:border-box;border-radius:18px;border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color,rgba(127,127,127,.3)));background:var(--casa-a,var(--ha-card-background,var(--card-background-color)));color:var(--primary-text-color);font:inherit;font-size:12px;font-weight:500;line-height:16px;white-space:nowrap;text-align:left;margin:0;-webkit-tap-highlight-color:transparent}
.pl:has(ha-icon){padding-left:8px}
button.pl{cursor:pointer}
button.pl:disabled{opacity:.45;cursor:default}
button.pl:focus-visible,.plg button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.pl ha-icon{--mdc-icon-size:18px;flex:none;display:inline-flex;color:var(--secondary-text-color)}
.pl .pt{display:flex;flex-direction:column;min-width:0}
.pl .pk{font-size:10px;line-height:10px;font-weight:500;color:var(--secondary-text-color)}
.pl .pv{overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.pl.bad ha-icon{color:#ed8796}.pl.warn ha-icon{color:#eed49f}.pl.ok ha-icon{color:#a6da95}
.pl.on{background:var(--primary-text-color);border-color:var(--primary-text-color);color:var(--card-background-color,#24273a)}
.pl.on ha-icon,.pl.on .pk{color:inherit}.pl.on .pk{opacity:.7}
.plg{display:inline-flex;align-items:center;gap:2px;height:36px;padding:2px;box-sizing:border-box;border-radius:18px;border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color,rgba(127,127,127,.3)));background:var(--casa-a,var(--ha-card-background,var(--card-background-color)))}
.plg button{height:30px;min-width:0;padding:0 12px;margin:0;border:0;border-radius:15px;background:none;color:var(--primary-text-color);font:inherit;font-size:12px;font-weight:500;line-height:16px;white-space:nowrap;cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent}
.plg button.on{background:var(--primary-text-color);color:var(--card-background-color,#24273a);font-weight:600}
`;
const one = (x) => {
  if (x.group) return `<span class="plg" role="group"${x.label ? ` aria-label="${esc(x.label)}"` : ''}>${x.group.map((b) => `<button type="button" class="${b.on ? 'on' : ''}" aria-pressed="${!!b.on}" ${b.attrs || ''}>${esc(b.name)}</button>`).join('')}</span>`;
  const tag = x.attrs ? 'button' : 'span', two = !!x.label && x.value != null && x.value !== '', sw = x.sw != null, on = sw ? !!x.sw : !!x.on;
  return `<${tag} ${tag === 'button' ? 'type="button" ' : ''}class="pl${on ? ' on' : ''}${x.tone ? ' ' + x.tone : ''}" ${sw ? `role="switch" aria-checked="${on}" ` : ''}${x.disabled ? 'disabled ' : ''}${x.attrs || ''}>${x.icon ? `<ha-icon icon="${esc(x.icon)}"></ha-icon>` : ''}<span class="pt">${two ? `<span class="pk">${esc(x.label)}</span>` : ''}<span class="pv">${esc(two ? x.value : x.label || x.value)}</span></span></${tag}>`;
};
window.__casaPills = { CSS, row: (items) => { const it = (items || []).filter(Boolean); return it.length ? `<style>${CSS}</style><div class="pls">${it.map(one).join('')}</div>` : ''; } };
})();
