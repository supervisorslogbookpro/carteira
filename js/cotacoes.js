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

// Atualiza tudo; incluirB3 = false nas atualizações automáticas para poupar a cota da brapi
export async function atualizar(d, incluirB3) {
  if (!navigator.onLine) return { ok: false, msg: 'Sem internet: usando as últimas cotações salvas.' };
  d.cotacoes = d.cotacoes || {};
  const erros = [];
  await Promise.all([
    buscarDolar(d).catch(() => erros.push('dólar')),
    buscarCripto(d).catch(() => erros.push('cripto')),
  ]);
  let b3 = null;
  // Planilha (CSV): sem limite, busca sempre. brapi: 1 vez por dia automaticamente, para poupar a cota.
  const b3Hoje = d.cotacoes.ultimaB3 && new Date(d.cotacoes.ultimaB3).toDateString() === new Date().toDateString();
  if (d.config.csvB3Url || (d.config.brapiToken && (incluirB3 || !b3Hoje))) {
    try { b3 = await buscarB3(d); if (b3) d.cotacoes.ultimaB3 = agora(); } catch (e) { erros.push('B3'); }
  }
  d.cotacoes.ultimaAtualizacao = agora();
  const partes = ['Cotações atualizadas'];
  if (b3 != null) partes.push(`${b3} ativos da B3`);
  if (erros.length) partes.push('falhou: ' + erros.join(', '));
  return { ok: !erros.length, msg: partes.join(' · ') };
}

export function horaCotacao(iso) {
  if (!iso) return 'valor do PDF';
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
