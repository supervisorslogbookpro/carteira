// Todos os cálculos ficam aqui. Valores copiados do PDF nunca são alterados:
// o que é calculado aparece ao lado do valor informado.

export const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const data = (iso) => new Date(iso + 'T00:00:00');
export const dias = (a, b) => Math.round((data(b) - data(a)) / 86400000);
export const diasAte = (iso) => Math.round((data(iso) - hoje()) / 86400000);

// ---------- formatação ----------
export const brl = (n, casas = 2) => n == null || isNaN(n) ? '—' :
  'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const sinalBrl = (n, casas = 2) => n == null ? '—' : (n >= 0 ? '+' : '−') + brl(Math.abs(n), casas);
export const num = (n, casas = 2) => n == null || isNaN(n) ? '—' :
  Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const pct = (n, casas = 1) => n == null || isNaN(n) ? '—' :
  (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) + '%';
export const sinalPct = (n, casas = 1) => n == null ? '—' : (n >= 0 ? '+' : '−') + pct(Math.abs(n), casas);
export const dataBr = (iso) => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—';
export const compacto = (n) => Math.abs(n) >= 1e6 ? 'R$ ' + num(n / 1e6, 2) + ' mi' : 'R$ ' + num(n / 1e3, 1) + ' mil';
export const lerNumero = (t) => {
  if (typeof t === 'number') return t;
  const s = String(t || '').trim();
  if (!s) return NaN;
  // aceita "1.234,56" e "1234.56"
  const n = s.includes(',') ? parseFloat(s.replace(/\./g, '').replace(',', '.')) : parseFloat(s);
  return isNaN(n) ? NaN : n;
};
export const lerData = (t) => {
  const m = String(t || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};

// ---------- renda fixa ----------
export function aliquotaIR(diasAplicados, tipo, tabela = [0.225, 0.2, 0.175, 0.15]) {
  if (/LCA|LCI/i.test(tipo || '')) return 0;
  if (diasAplicados <= 180) return tabela[0];
  if (diasAplicados <= 360) return tabela[1];
  if (diasAplicados <= 720) return tabela[2];
  return tabela[3];
}

export function indexador(t) {
  const s = `${t.tipo} ${t.rendimento}`;
  if (/IPCA/i.test(s)) return 'IPCA+';
  if (/Pré/i.test(s)) return 'PRÉ';
  return 'PÓS';
}

export function taxaEstimada(t, cfg) {
  if (t.status !== 'Ativo' || !t.base) return null;
  switch (t.base) {
    case 'PRE': return t.taxa;
    case 'CDI%': return t.taxa * cfg.cdi;
    case 'CDI+': return cfg.cdi + t.taxa;
    case 'IPCA': return (1 + cfg.ipca) * (1 + t.taxa) - 1;
    case 'SELIC': return cfg.selic + (t.taxa || 0);
    default: return null;
  }
}

export function calcTitulo(t, cfg) {
  const d = dias(t.compra, t.vencimento);
  const aliq = aliquotaIR(d, t.tipo, cfg.irTabela);
  const taxa = taxaEstimada(t, cfg);
  const fim = Math.min(hoje(), data(t.vencimento));
  // Ponto de partida: o valor do banco digitado por você (se houver); senão, o aporte na data da compra.
  const ancora = t.status === 'Ativo' && t.valorAtual > 0 && t.valorAtualData;
  const baseValor = ancora ? t.valorAtual : t.aporte;
  const baseData = ancora ? data(t.valorAtualData) : data(t.compra);
  const cresce = (ate) => taxa == null ? (ancora ? baseValor : null) : baseValor * Math.pow(1 + taxa, Math.max(0, (ate - baseData) / 86400000) / 365);
  const brutoHoje = t.status === 'Ativo' ? cresce(fim) : null;
  const brutoVencEst = t.status === 'Ativo' ? cresce(data(t.vencimento)) : null;
  const brutoUsado = t.bruto != null ? t.bruto : brutoVencEst;
  const irCalc = brutoUsado == null ? null : Math.max(0, brutoUsado - t.aporte) * aliq;
  const liqCalc = brutoUsado == null ? null : brutoUsado - irCalc;
  return {
    dias: d, aliq, taxa, brutoHoje, brutoVencEst, brutoUsado, irCalc, liqCalc,
    estimado: t.bruto == null && brutoVencEst != null, ancora: !!ancora,
    diasParaVencer: t.status === 'Ativo' ? diasAte(t.vencimento) : null,
    rentAA: t.status === 'Vencido' && t.liquido ? Math.pow(t.liquido / t.aporte, 365 / d) - 1 : null,
  };
}

export function resumoAno(lista) {
  const s = (k) => lista.reduce((a, t) => a + (t[k] || 0), 0);
  const aporte = s('aporte'), juros = s('juros');
  return {
    qtd: lista.length,
    vencidos: lista.filter((t) => t.status === 'Vencido').length,
    ativos: lista.filter((t) => t.status === 'Ativo').length,
    aporte, bruto: s('bruto'), ir: s('ir'), liquido: s('liquido'), juros,
    pctLiq: aporte ? juros / aporte : 0,
  };
}

// ---------- preços ----------
export function preco(d, ticker, fallback) {
  const c = d.cotacoes && d.cotacoes[ticker];
  return c && c.v ? { v: c.v, t: c.t, vivo: true } : { v: fallback, t: null, vivo: false };
}

export function posicao(d, a) {
  const p = preco(d, a.ticker, a.precoPdf);
  const valor = a.qtd * p.v;
  return { preco: p, valor, custo: a.custoTotal, resultado: valor - a.custoTotal, pct: a.custoTotal ? valor / a.custoTotal - 1 : 0, medio: a.qtd ? a.custoTotal / a.qtd : 0 };
}

// O dólar é só a base em US$: no investido entra convertido pela cotação do momento (sem lucro/prejuízo de câmbio).
export function custoDolar(d) {
  return d.dolar.saldoUsd * cotacaoDolar(d).v;
}

export function cotacaoDolar(d) {
  const c = d.cotacoes && d.cotacoes.USDBRL;
  return c && c.v ? { v: c.v, t: c.t, vivo: true } : { v: d.dolar.cotacaoPdf, t: null, vivo: false };
}

// ---------- totais da carteira ----------
export function totais(d) {
  const ativos = d.rendaFixa.filter((t) => t.status === 'Ativo');
  const rfAplicado = ativos.reduce((a, t) => a + t.aporte, 0);
  const rfAtual = ativos.reduce((a, t) => { const c = calcTitulo(t, d.config); return a + (c.brutoHoje != null ? c.brutoHoje : t.aporte); }, 0);
  const rfAtivo = rfAtual; // patrimônio sempre pelo valor atual
  const fiis = d.fiis.reduce((a, f) => a + posicao(d, f).valor, 0);
  const acoes = d.acoes.reduce((a, f) => a + posicao(d, f).valor, 0);
  const cot = cotacaoDolar(d);
  const dolar = d.dolar.saldoUsd * cot.v;
  const cripto = d.cripto.reduce((a, c) => a + c.qtd * preco(d, c.simbolo, c.precoPdf).v, 0);
  const pago = d.life.filter((l) => l.idade <= d.config.lifeIdadeAtual);
  const life = pago.length ? pago[pago.length - 1].acumulado : 0;
  const total = rfAtivo + fiis + acoes + dolar + cripto + life;
  // quanto foi investido (custo): aplicado na RF, custo de ações/FIIs/cripto, custo do dólar em R$ e aportes do Life
  const inv = {
    rf: rfAplicado,
    acoes: d.acoes.reduce((a, x) => a + x.custoTotal, 0),
    fiis: d.fiis.reduce((a, x) => a + x.custoTotal, 0),
    cripto: d.cripto.reduce((a, x) => a + x.custoTotal, 0),
    dolar: custoDolar(d),
    life,
  };
  const investido = Object.values(inv).reduce((a, v) => a + v, 0);
  return { rfAtivo, rfAplicado, rfAtual, fiis, acoes, dolar, cripto, life, total, cot, investido, inv, ganho: total - investido };
}

// Deixa o código da ação sempre igual (sem espaços, maiúsculo, sem o F do fracionário).
// Qualquer variação da Wiz (WIZS3 antigo, WIZC, WIZC3F...) vira WIZC3.
export function normalizarTicker(t) {
  const s = String(t ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase().replace(/(\d)F$/, '$1');
  return /^WIZ[A-Z]?\d{0,2}$/.test(s) ? 'WIZC3' : s;
}
export function normalizarTickers(d) {
  if (!d) return d;
  for (const l of ['acoes', 'proventos', 'resgates']) (d[l] || []).forEach((x) => { x.ticker = normalizarTicker(x.ticker); });
  return d;
}

export function proventosDoAno(d, ano) {
  return d.proventos.filter((p) => +p.data.slice(0, 4) === ano).sort((a, b) => a.data < b.data ? -1 : 1);
}
export const valorProv = (p) => (p.dy || 0) + (p.jcp || 0);
export const TIPOS = {
  DY: { nome: 'DY', cor: '#3CC6A8' },
  JCP: { nome: 'JCP', cor: '#7DB2FF' },
  AMBOS: { nome: 'JCP + DY', cor: '#F2A541' },
};
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// ---------- objetivo ----------
export function objetivoCfg(d) {
  return Object.assign({ meta: 11000000, idadeAlvo: 55, aporteUsdMes: 6000, rentab: null, modo: 'nominal' }, d.objetivo || {});
}

// Rentabilidade esperada automática: média ponderada do que cada classe rende (sem contar aportes).
export function rentabAuto(d) {
  const t = totais(d);
  const ativos = d.rendaFixa.filter((x) => x.status === 'Ativo');
  let rfTaxa = 0, rfPeso = 0;
  ativos.forEach((x) => { const c = calcTitulo(x, d.config); const v = c.brutoHoje || x.aporte; if (c.taxa != null) { rfTaxa += c.taxa * v; rfPeso += v; } });
  rfTaxa = rfPeso ? rfTaxa / rfPeso : d.config.cdi;
  const ano = new Date().getFullYear();
  const provAcoes = proventosDoAno(d, ano).reduce((a, p) => a + valorProv(p), 0);
  const rendFii = d.fiiRendimentos.filter((r) => r.ano === ano).reduce((a, r) => a + r.valor, 0);
  const rvYield = (t.acoes + t.fiis) ? (provAcoes + rendFii) / (t.acoes + t.fiis) : 0;
  const ganhos = t.rfAtivo * rfTaxa + (t.acoes + t.fiis) * rvYield; // dólar, cripto e Life: 0% (conservador)
  return { taxa: ganhos / t.total, rfTaxa, rvYield };
}

// Simula mês a mês: P(n) = P0(1+r)^n + A((1+r)^n - 1)/r
export function simularObjetivo(P0, meta, aporteMes, taxaAno, meses) {
  const r = Math.pow(1 + taxaAno, 1 / 12) - 1;
  const fv = (n) => r === 0 ? P0 + aporteMes * n : P0 * Math.pow(1 + r, n) + aporteMes * (Math.pow(1 + r, n) - 1) / r;
  let mesesAte = null;
  if (P0 >= meta) mesesAte = 0;
  else if (r === 0) mesesAte = aporteMes > 0 ? Math.ceil((meta - P0) / aporteMes) : null;
  else { const x = (meta + aporteMes / r) / (P0 + aporteMes / r); mesesAte = x > 0 ? Math.ceil(Math.log(x) / Math.log(1 + r)) : null; }
  const g = r === 0 ? meses : (Math.pow(1 + r, meses) - 1) / r;
  const aporteNecessario = meses > 0 ? Math.max(0, (meta - P0 * Math.pow(1 + r, meses)) / g) : null;
  return { fv, mesesAte, aporteNecessario, valorNaData: fv(meses) };
}
