import { ipca12m } from './calculos.js';

// Busca cotações quando há internet e guarda a última com data e hora.
// Sem internet, as telas usam o último valor salvo.

async function json(url, opcoes = {}, ms = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { ...opcoes, signal: ctrl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}

async function texto(url, ms = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(timer); }
}

const agora = () => new Date().toISOString();

// Dólar: AwesomeAPI (sem chave, cache de 1 minuto no plano gratuito)
export async function buscarDolar(d) {
  const r = await json('https://economia.awesomeapi.com.br/json/last/USD-BRL');
  const v = parseFloat(r.USDBRL.bid);
  if (v > 0) d.cotacoes.USDBRL = { v, t: agora(), fonte: 'AwesomeAPI' };
}

// Cripto: CoinGecko em reais (chave Demo opcional)
export async function buscarCripto(d) {
  const ids = d.cripto.map((c) => c.cgId).filter(Boolean).join(',');
  if (!ids) return;
  const chave = d.config.coingeckoKey ? `&x_cg_demo_api_key=${encodeURIComponent(d.config.coingeckoKey)}` : '';
  const r = await json(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=brl${chave}`);
  for (const c of d.cripto) {
    const v = r[c.cgId] && r[c.cgId].brl;
    if (v > 0) d.cotacoes[c.simbolo] = { v, t: agora(), fonte: 'CoinGecko' };
  }
}

// B3: planilha publicada como CSV (colunas: ticker, preço) ou brapi com token
export async function buscarB3(d) {
  const tickers = [...d.acoes, ...d.fiis].map((a) => a.ticker);
  if (d.config.csvB3Url) {
    const csv = await texto(d.config.csvB3Url);
    let n = 0;
    for (const linha of csv.split(/\r?\n/)) {
      const [t, p] = linha.split(/[,;\t]/).map((s) => (s || '').replace(/"/g, '').trim());
      const v = parseFloat((p || '').includes(',') ? p.replace(/\./g, '').replace(',', '.') : p);
      if (tickers.includes(t) && v > 0) { d.cotacoes[t] = { v, t: agora(), fonte: 'Planilha (GOOGLEFINANCE)' }; n++; }
    }
    return n;
  }
  if (d.config.brapiToken) {
    let n = 0;
    for (const t of tickers) { // plano gratuito: 1 ticker por consulta
      try {
        const r = await json(`https://brapi.dev/api/quote/${t}?token=${encodeURIComponent(d.config.brapiToken)}`);
        const v = r.results && r.results[0] && r.results[0].regularMarketPrice;
        if (v > 0) { d.cotacoes[t] = { v, t: agora(), fonte: 'brapi' }; n++; }
      } catch (e) { /* segue para o próximo */ }
    }
    return n;
  }
  return 0;
}

// Banco Central: Selic meta, CDI diário, IPCA mensal (séries SGS) e medianas do Boletim Focus
export async function buscarIndices(d) {
  const c = d.config, x = Object.assign({}, c.indices), falhas = [];
  const br = (iso) => iso.split('-').reverse().join('/'), iso = (b) => b.split('/').reverse().join('-');
  const h = new Date(), hoje = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
  const limite = `${h.getFullYear() - 9}-01-01`; // o Banco Central libera até 10 anos por consulta
  const compras = d.rendaFixa.filter((t) => t.status === 'Ativo' && t.compra).map((t) => t.compra).sort();
  const inicio = compras.length ? (compras[0] < limite ? limite : compras[0]) : hoje;
  const mesIni = `${+inicio.slice(0, 4) - (inicio.slice(5, 7) === '01' ? 1 : 0)}-01-01`;
  const sgs = (s, i) => json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${s}/dados?formato=json&dataInicial=${br(i)}&dataFinal=${br(hoje)}`, {}, 25000);
  const focus = async (ind) => {
    const r = await json(`https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$top=5&$filter=Indicador%20eq%20'${ind}'%20and%20baseCalculo%20eq%200&$orderby=Data%20desc,DataReferencia%20asc&$format=json&$select=Data,DataReferencia,Mediana`, {}, 25000);
    const l = (r.value || []).filter((v) => v.Data === r.value[0].Data && v.Mediana != null);
    if (!l.length) throw new Error('Focus vazio');
    return { data: l[0].Data, valores: Object.fromEntries(l.map((v) => [v.DataReferencia, +v.Mediana])) };
  };
  const tenta = (nome, p) => p.catch(() => { falhas.push(nome); });
  await Promise.all([
    tenta('Selic', json('https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json').then((r) => {
      const v = parseFloat(r[0].valor); if (!(v > 0)) throw new Error('sem valor'); x.meta = v; })),
    tenta('CDI', sgs(12, new Date(Date.parse(inicio) - 15 * 86400000).toISOString().slice(0, 10)).then((r) => {
      const l = []; r.forEach((p) => { const v = parseFloat(p.valor); if (v > 0 && (!l.length || l.at(-1)[1] !== v)) l.push([iso(p.data), v]); });
      if (!l.length) throw new Error('sem valor');
      x.cdi = l; x.cdiAte = iso(r.at(-1).data); })),
    tenta('IPCA', sgs(433, mesIni).then((r) => {
      const o = {}; r.forEach((p) => { o[iso(p.data).slice(0, 7)] = parseFloat(p.valor); });
      if (!Object.keys(o).length) throw new Error('sem valor'); x.ipca = o; })),
    tenta('Focus', Promise.all([focus('IPCA'), focus('Selic')]).then(([i, s]) => { x.focus = { data: i.data, ipca: i.valores, selic: s.valores }; })),
  ]);
  if (falhas.length === 4) throw new Error('Banco Central fora do ar');
  x.t = agora(); x.inicio = inicio; x.falhas = falhas;
  c.indices = x;
  if (x.meta) c.selic = x.meta / 100;
  if (x.cdi) c.cdi = Math.round((Math.pow(1 + x.cdi.at(-1)[1] / 100, 252) - 1) * 1e4) / 1e4;
  if (x.focus) c.ipca = ipca12m(c);
  return falhas;
}

function indicesVencidos(d) {
  const x = d.config.indices;
  if (!x || !x.t || (x.falhas || []).length) return true;
  const antiga = d.rendaFixa.some((t) => t.status === 'Ativo' && t.compra < x.inicio && +x.inicio.slice(0, 4) > new Date().getFullYear() - 9);
  return antiga || Date.now() - Date.parse(x.t) > 6 * 3600 * 1000; // no máximo a cada 6 horas
}

// Atualiza tudo; incluirB3 = false nas atualizações automáticas para poupar a cota da brapi
export async function atualizar(d, incluirB3) {
  if (!navigator.onLine) return { ok: false, msg: 'Sem internet: usando as últimas cotações salvas.' };
  d.cotacoes = d.cotacoes || {};
  const erros = [];
  await Promise.all([
    buscarDolar(d).catch(() => erros.push('dólar')),
    buscarCripto(d).catch(() => erros.push('cripto')),
  ]);
  let bc = false;
  if (!d.config.taxasManual && (incluirB3 || indicesVencidos(d))) {
    try { const f = await buscarIndices(d); bc = true; if (f.length) erros.push(f.join(' e ') + ' (Banco Central)'); } catch (e) { erros.push('Banco Central'); }
  }
  let b3 = null;
  // Planilha (CSV): sem limite, busca sempre. brapi: 1 vez por dia automaticamente, para poupar a cota.
  const b3Hoje = d.cotacoes.ultimaB3 && new Date(d.cotacoes.ultimaB3).toDateString() === new Date().toDateString();
  if (d.config.csvB3Url || (d.config.brapiToken && (incluirB3 || !b3Hoje))) {
    try { b3 = await buscarB3(d); if (b3) d.cotacoes.ultimaB3 = agora(); } catch (e) { erros.push('B3'); }
  }
  d.cotacoes.ultimaAtualizacao = agora();
  const partes = ['Cotações atualizadas'];
  if (bc) partes.push('Selic, CDI, IPCA e Focus');
  if (b3 != null) partes.push(`${b3} ativos da B3`);
  if (erros.length) partes.push('falhou: ' + erros.join(', '));
  return { ok: !erros.length, msg: partes.join(' · ') };
}

export function horaCotacao(iso) {
  if (!iso) return 'valor do PDF';
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
