// Peças visuais reutilizadas pelas telas: cartões, gráficos, formulários.
import { num } from './calculos.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const cabecalho = (kicker, titulo, sub = '') =>
  `<header><p class="kicker">${esc(kicker)}</p><h1>${esc(titulo)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</header>`;

export const stat = (rotulo, valor, classe = '') =>
  `<div class="stat"><span>${esc(rotulo)}</span><span class="${classe}">${valor}</span></div>`;

export const linha = (esq, sub, dir, dsub = '', cls = '', dsubCls = 'mu') =>
  `<div class="linha"><div class="esq"><b>${esq}</b><small>${sub}</small></div><div class="dir"><b class="num ${cls}">${dir}</b><small class="num ${dsubCls}">${dsub}</small></div></div>`;

export const pill = (texto, cor) => `<span class="pill" style="color:${cor};background:${cor}22">${esc(texto)}</span>`;

export function alocacao(partes) {
  const total = partes.reduce((a, p) => a + p.v, 0) || 1;
  const barra = partes.map((p) => `<div style="width:${(p.v / total * 100).toFixed(2)}%;background:${p.cor}"></div>`).join('');
  const leg = partes.map((p) => `<div class="leg"><i style="background:${p.cor}"></i><span class="n">${esc(p.nome)}</span><span class="num mu">${p.rotulo}</span><span class="num" style="width:58px;text-align:right;font-weight:600">${num(p.v / total * 100, 2)}%</span></div>`).join('');
  return `<div class="alloc" role="img" aria-label="Alocação">${barra}</div><div style="display:flex;flex-direction:column;gap:7px">${leg}</div>`;
}

// Barras verticais simples (aceita valores negativos)
export function barras(valores, rotulos, { cor = '#3CC6A8', altura = 120, destaque = null, legenda = null } = {}) {
  const W = 340, H = altura, base = 16, n = valores.length;
  const max = Math.max(...valores.map((v) => Math.max(v, 0)), 1);
  const min = Math.min(...valores, 0);
  const faixa = max - min || 1;
  const zero = (H - base) * (max / faixa);
  const bw = (W - 4) / n;
  let s = '';
  valores.forEach((v, i) => {
    const h = Math.abs(v) / faixa * (H - base);
    const x = 2 + i * bw + bw * 0.12, w = bw * 0.76;
    const y = v >= 0 ? zero - h : zero;
    const c = v < 0 ? '#FF8A80' : (destaque == null || destaque === i ? cor : '#2E4466');
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(h, 1.5).toFixed(1)}" rx="3" fill="${c}"/>`;
    if (legenda) s += `<text x="${(x + w / 2).toFixed(1)}" y="${(v >= 0 ? y - 3 : y + h + 9).toFixed(1)}" text-anchor="middle" style="font-size:8px">${esc(legenda[i])}</text>`;
    s += `<text x="${(x + w / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle">${esc(rotulos[i])}</text>`;
  });
  if (min < 0) s += `<line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="#3A4D6E" stroke-width="1"/>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">${s}</svg>`;
}

// Linha com área
export function linhaGrafico(valores, rotulos, { cor = '#3CC6A8', altura = 170, formato = (v) => v, extra = null } = {}) {
  const W = 340, H = altura, top = 18, base = 18;
  const max = Math.max(...valores, extra ? extra.v : 0) * 1.08;
  const x = (i) => 10 + i * (W - 20) / (valores.length - 1);
  const y = (v) => top + (H - top - base) * (1 - v / max);
  const pts = valores.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  let s = '';
  for (let k = 1; k <= 4; k++) {
    const gv = max / 4 * k / 1.08;
    s += `<line x1="10" x2="${W - 10}" y1="${y(gv).toFixed(1)}" y2="${y(gv).toFixed(1)}" stroke="#22304A"/><text x="${W - 10}" y="${(y(gv) - 3).toFixed(1)}" text-anchor="end">${formato(gv)}</text>`;
  }
  s += `<polygon points="10,${H - base} ${pts} ${W - 10},${H - base}" fill="${cor}" fill-opacity=".15"/>`;
  s += `<polyline points="${pts}" fill="none" stroke="${cor}" stroke-width="2.5" stroke-linejoin="round"/>`;
  valores.forEach((v, i) => { s += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="${cor}"/><text x="${x(i).toFixed(1)}" y="${H - 4}" text-anchor="middle">${esc(rotulos[i])}</text>`; });
  if (extra) {
    const i = valores.length - 1;
    s += `<circle cx="${x(i).toFixed(1)}" cy="${y(extra.v).toFixed(1)}" r="4" fill="none" stroke="#F2A541" stroke-width="2"/>`;
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de linha">${s}</svg>`;
}

// Barras empilhadas: series = [{nome, cor, valores[]}]
export function empilhadas(series, rotulos, altura = 170) {
  const W = 340, H = altura, base = 16, n = rotulos.length;
  const tot = rotulos.map((_, i) => series.reduce((a, s) => a + (s.valores[i] || 0), 0));
  const max = Math.max(...tot) || 1;
  const bw = (W - 4) / n;
  let s = '';
  rotulos.forEach((r, i) => {
    let yAc = H - base;
    const x = 2 + i * bw + bw * 0.12, w = bw * 0.76;
    series.forEach((se) => {
      const h = (se.valores[i] || 0) / max * (H - base - 6);
      if (h > 0) { yAc -= h; s += `<rect x="${x.toFixed(1)}" y="${yAc.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${se.cor}"/>`; }
    });
    s += `<text x="${(x + w / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle">${esc(r)}</text>`;
  });
  const leg = series.map((se) => `<span class="leg" style="display:inline-flex;margin-right:10px"><i style="background:${se.cor}"></i><span class="mu" style="font-size:11px">${esc(se.nome)}</span></span>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Barras empilhadas">${s}</svg><div style="display:flex;flex-wrap:wrap;gap:6px">${leg}</div>`;
}

// ---------- avisos e formulários ----------
let timerAviso;
export function aviso(msg) {
  const el = document.getElementById('aviso');
  el.textContent = msg;
  el.classList.add('ver');
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => el.classList.remove('ver'), 3200);
}

// campos: [{nome, rotulo, tipo:'texto'|'numero'|'data'|'select', valor, opcoes, dica}]
export function formulario(titulo, campos, aoSalvar, { botaoApagar = null } = {}) {
  const dlg = document.getElementById('dialogo');
  const html = campos.map((c) => {
    const id = 'f_' + c.nome;
    const v = c.valor == null ? '' : esc(c.valor);
    if (c.tipo === 'select') {
      const op = c.opcoes.map((o) => `<option value="${esc(o.v ?? o)}" ${String(o.v ?? o) === String(c.valor) ? 'selected' : ''}>${esc(o.t ?? o)}</option>`).join('');
      return `<div class="campo"><label for="${id}">${esc(c.rotulo)}</label><select id="${id}" name="${c.nome}">${op}</select></div>`;
    }
    const mode = c.tipo === 'numero' ? 'inputmode="decimal"' : '';
    const ph = c.tipo === 'data' ? 'placeholder="dd/mm/aaaa"' : (c.dica ? `placeholder="${esc(c.dica)}"` : '');
    return `<div class="campo"><label for="${id}">${esc(c.rotulo)}</label><input id="${id}" name="${c.nome}" value="${v}" ${mode} ${ph} autocomplete="off"></div>`;
  }).join('');
  dlg.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2>${html}<p class="nota" id="f_erro" style="color:var(--red)"></p>
    <div class="fila">${botaoApagar ? '<button type="button" class="btn perigo" id="f_apagar">Apagar</button>' : ''}<button type="button" class="btn sec" id="f_cancelar">Cancelar</button><button type="submit" class="btn" style="flex:1">Salvar</button></div></form>`;
  const form = dlg.querySelector('form');
  dlg.querySelector('#f_cancelar').onclick = () => dlg.close();
  if (botaoApagar) dlg.querySelector('#f_apagar').onclick = async () => {
    if (confirm('Apagar este registro?')) { dlg.close(); await botaoApagar(); }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const valores = Object.fromEntries(new FormData(form).entries());
    const erro = await aoSalvar(valores);
    if (erro) { dlg.querySelector('#f_erro').textContent = erro; return; }
    dlg.close();
  };
  dlg.showModal();
  const primeiro = dlg.querySelector('input, select');
  if (primeiro) primeiro.focus();
}
