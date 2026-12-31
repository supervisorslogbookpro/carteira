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
  // aceita "1.234,56", "1234.56" e "150.000" (ponto de milhar sem centavos)
  if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, ''));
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

// Lê "105% CDI", "CDI+0,35%", "IPCA+7,5%", "13,95%"... e devolve a regra de cálculo do título.
export function lerRendimento(tipo, rendimento) {
  const r = String(rendimento || '').replace(/,/g, '.'), s = `${tipo || ''} ${r}`;
  const m = r.match(/(\d+(?:\.\d+)?)\s*%/), n = m ? parseFloat(m[1]) / 100 : null;
  if (/selic/i.test(s)) { const e = r.match(/selic\s*\+\s*(\d+(?:\.\d+)?)/i); return { base: 'SELIC', taxa: e ? parseFloat(e[1]) / 100 : 0 }; }
  if (n == null) return { base: null, taxa: null };
  if (/IPCA/i.test(s)) return { base: 'IPCA', taxa: n };
  if (/CDI\s*\+/i.test(r)) return { base: 'CDI+', taxa: n };
  if (/CDI/i.test(s) || (/p[óo]s/i.test(tipo || '') && n > 0.5)) return { base: 'CDI%', taxa: n };
  return { base: 'PRE', taxa: n };
}

// ---------- dias úteis (feriados nacionais, padrão do mercado: 252 dias úteis por ano) ----------
const isoDe = (d) => d.toISOString().slice(0, 10);
const nDia = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / 86400000);
const DIA0 = nDia('2015-01-01'), DIA1 = nDia('2075-12-31');
let acumUteis = null;
function montarUteis() {
  const fer = new Set();
  for (let a = 2015; a <= 2075; a++) {
    const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
    const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11));
    const l = i - ((a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7);
    const mes = 3 + Math.floor((l + 40) / 44), dia = l + 28 - 31 * Math.floor(mes / 4);
    const pascoa = Math.round(Date.UTC(a, mes - 1, dia) / 86400000);
    [-48, -47, -2, 60].forEach((k) => fer.add(pascoa + k)); // carnaval, sexta-feira santa, Corpus Christi
    ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25'].forEach((x) => fer.add(nDia(`${a}-${x}`)));
    if (a >= 2024) fer.add(nDia(`${a}-11-20`));
  }
  acumUteis = new Int32Array(DIA1 - DIA0 + 2);
  for (let n = DIA0; n <= DIA1; n++) {
    const sem = (n + 4) % 7; // 0 = domingo
    acumUteis[n - DIA0 + 1] = acumUteis[n - DIA0] + (sem !== 0 && sem !== 6 && !fer.has(n) ? 1 : 0);
  }
}
const ate = (iso) => { if (!acumUteis) montarUteis(); return acumUteis[Math.min(Math.max(nDia(iso), DIA0), DIA1) - DIA0]; };
export const diasUteis = (a, b) => Math.max(0, ate(b) - ate(a)); // conta de a (inclusive) até b (exclusive)
const maisDias = (iso, n) => isoDe(new Date((nDia(iso) + n) * 86400000));
const maior = (a, b) => (a > b ? a : b), menor = (a, b) => (a < b ? a : b);

// ---------- índices do Banco Central ----------
// cfg.indices = { cdi: [[início, % ao dia]...], cdiAte, meta, ipca: {'2026-11': 0.36}, focus: { ipca: {ano: %}, selic: {ano: %} } }
const usaBC = (cfg) => !cfg.taxasManual && cfg.indices;

// Selic meta esperada numa data: da taxa vigente até a mediana do Focus no fim de cada ano, em linha reta.
export function selicEm(cfg, iso) {
  const x = usaBC(cfg);
  if (!x || !x.focus || !x.focus.selic) return cfg.selic;
  const t = nDia(iso);
  let ant = [nDia(x.cdiAte || hojeIso()), cfg.selic];
  for (const a of Object.keys(x.focus.selic).sort()) {
    const p = [nDia(a + '-12-31'), x.focus.selic[a] / 100];
    if (p[0] <= ant[0]) continue;
    if (t <= ant[0]) return ant[1];
    if (t <= p[0]) return ant[1] + (p[1] - ant[1]) * (t - ant[0]) / (p[0] - ant[0]);
    ant = p;
  }
  return ant[1];
}

// Fator do CDI entre duas datas: taxas diárias já publicadas e, dali em diante, a trajetória do Focus.
export function fatorCdi(cfg, a, b, perc = 1) {
  const x = usaBC(cfg);
  let f = 1, de = a;
  if (x && x.cdi && x.cdi.length && a >= x.cdi[0][0]) {
    const fimPub = maisDias(x.cdiAte, 1);
    x.cdi.forEach(([ini, v], i) => {
      const i0 = maior(a, ini), i1 = menor(b, i + 1 < x.cdi.length ? x.cdi[i + 1][0] : fimPub);
      if (i1 > i0) f *= Math.pow(1 + v / 100 * perc, diasUteis(i0, i1));
    });
    de = maior(a, fimPub);
  }
  const dif = cfg.selic - cfg.cdi; // o CDI roda um pouco abaixo da meta Selic
  while (de < b) {
    const fim = menor(b, `${+de.slice(0, 4) + 1}-01-01`);
    const cdi = (selicEm(cfg, de) + selicEm(cfg, fim)) / 2 - dif;
    f *= Math.pow(1 + (Math.pow(1 + cdi, 1 / 252) - 1) * perc, diasUteis(de, fim));
    de = fim;
  }
  return f;
}

// IPCA de um mês: o publicado pelo IBGE; se ainda não saiu, a parte que falta para fechar a mediana do Focus do ano.
export function ipcaMes(cfg, am) {
  const x = usaBC(cfg), plano = Math.pow(1 + cfg.ipca, 1 / 12) - 1;
  if (!x) return plano;
  if (x.ipca && x.ipca[am] != null) return x.ipca[am] / 100;
  const foc = x.focus && x.focus.ipca, anos = foc ? Object.keys(foc).sort() : [];
  if (!anos.length) return plano;
  const ano = am.slice(0, 4);
  if (foc[ano] == null) return Math.pow(1 + foc[ano < anos[0] ? anos[0] : anos.at(-1)] / 100, 1 / 12) - 1;
  let prod = 1, faltam = 12;
  for (let m = 1; m <= 12; m++) { const v = x.ipca && x.ipca[`${ano}-${String(m).padStart(2, '0')}`]; if (v != null) { prod *= 1 + v / 100; faltam--; } }
  return Math.pow((1 + foc[ano] / 100) / prod, 1 / faltam) - 1;
}

// Fator do IPCA: como no Tesouro, o índice de cada mês é aplicado do dia 15 dele ao dia 15 do mês seguinte.
export function fatorIpca(cfg, a, b) {
  let f = 1, [ano, mes] = a.split('-').map(Number);
  if (+a.slice(8) < 15) { mes--; if (!mes) { mes = 12; ano--; } }
  for (;;) {
    const am = `${ano}-${String(mes).padStart(2, '0')}`, ini = am + '-15';
    if (ini >= b) return f;
    if (++mes > 12) { mes = 1; ano++; }
    const fim = `${ano}-${String(mes).padStart(2, '0')}-15`;
    f *= Math.pow(1 + ipcaMes(cfg, am), diasUteis(maior(a, ini), menor(b, fim)) / diasUteis(ini, fim));
  }
}

// IPCA esperado para os próximos 12 meses (Focus)
export function ipca12m(cfg) {
  let f = 1, [ano, mes] = hojeIso().split('-').map(Number);
  for (let i = 0; i < 12; i++) { if (++mes > 12) { mes = 1; ano++; } f *= 1 + ipcaMes(cfg, `${ano}-${String(mes).padStart(2, '0')}`); }
  return f - 1;
}

// Parte do rendimento que vem do índice, sem o juro contratado
function fatorIndice(t, cfg, a, b) {
  switch (t.base) {
    case 'PRE': return 1;
    case 'CDI%': return fatorCdi(cfg, a, b, t.taxa);
    case 'CDI+': case 'SELIC': return fatorCdi(cfg, a, b);
    case 'IPCA': return fatorIpca(cfg, a, b);
    default: return null;
  }
}
const juroFixo = (t) => (t.base === 'CDI%' ? 0 : t.taxa || 0);
export const fatorTitulo = (t, cfg, a, b) => fatorIndice(t, cfg, a, b) * Math.pow(1 + juroFixo(t), diasUteis(a, b) / 252);

// Taxa anual do título com os índices de hoje (só para mostrar e comparar)
export function taxaEstimada(t, cfg) {
  if (t.status !== 'Ativo' || !t.base) return null;
  switch (t.base) {
    case 'PRE': return t.taxa;
    case 'CDI%': return Math.pow(1 + (Math.pow(1 + cfg.cdi, 1 / 252) - 1) * t.taxa, 252) - 1;
    case 'CDI+': case 'SELIC': return (1 + cfg.cdi) * (1 + (t.taxa || 0)) - 1; // Tesouro Selic rende a Selic efetiva (= CDI)
    case 'IPCA': return (1 + cfg.ipca) * (1 + t.taxa) - 1;
    default: return null;
  }
}

export function calcTitulo(t, cfg) {
  const d = dias(t.compra, t.vencimento);
  const aliq = aliquotaIR(d, t.tipo, cfg.irTabela);
  const taxa = taxaEstimada(t, cfg);
  const ativo = t.status === 'Ativo', venc = t.vencimento;
  const fim = menor(hojeIso(), venc);
  // Ponto de partida: o valor do banco digitado por você (se houver); senão, o aporte na data da compra.
  const ancora = ativo && t.valorAtual > 0 && t.valorAtualData;
  const baseValor = ancora ? t.valorAtual : t.aporte;
  const baseData = ancora ? t.valorAtualData : t.compra;
  let brutoHoje = null, brutoVencEst = null, taxaMercado = null;
  if (ativo && taxa == null) brutoHoje = ancora ? baseValor : null;
  else if (ativo) {
    // Tesouro prefixado e IPCA+: o saldo é marcado a mercado, mas no vencimento vale a taxa contratada na compra.
    const marcado = ancora && /Tesouro/i.test(t.instituicao + ' ' + t.tipo) && (t.base === 'PRE' || t.base === 'IPCA') && baseData < venc;
    if (marcado) {
      brutoVencEst = t.aporte * fatorTitulo(t, cfg, t.compra, venc);
      taxaMercado = Math.pow(brutoVencEst / (baseValor * fatorIndice(t, cfg, baseData, venc)), 252 / diasUteis(baseData, venc)) - 1;
      const ate_ = maior(fim, baseData);
      brutoHoje = baseValor * fatorIndice(t, cfg, baseData, ate_) * Math.pow(1 + taxaMercado, diasUteis(baseData, ate_) / 252);
    } else {
      brutoHoje = baseValor * fatorTitulo(t, cfg, baseData, maior(fim, baseData));
      brutoVencEst = baseValor * fatorTitulo(t, cfg, baseData, maior(venc, baseData));
    }
  }
  // Título ativo usa sempre a projeção; o bruto do PDF só vale para os que já venceram.
  const brutoUsado = ativo ? (brutoVencEst != null ? brutoVencEst : t.bruto) : t.bruto;
  const irCalc = brutoUsado == null ? null : Math.max(0, brutoUsado - t.aporte) * aliq;
  const liqCalc = brutoUsado == null ? null : brutoUsado - irCalc;
  return {
    dias: d, aliq, taxa, taxaMercado, brutoHoje, brutoVencEst, brutoUsado, irCalc, liqCalc,
    estimado: brutoVencEst != null, ancora: !!ancora,
    diasParaVencer: ativo ? diasAte(venc) : null,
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
// Conta corrente: saldos em R$ digitados por você (d.contas)
export const saldoContas = (d) => (d.contas || []).reduce((a, c) => a + (c.valor || 0), 0);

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
  const conta = saldoContas(d);
  const total = rfAtivo + fiis + acoes + dolar + cripto + life + conta;
  // quanto foi investido (custo): aplicado na RF, custo de ações/FIIs/cripto, custo do dólar em R$ e aportes do Life
  const inv = {
    rf: rfAplicado,
    acoes: d.acoes.reduce((a, x) => a + x.custoTotal, 0),
    fiis: d.fiis.reduce((a, x) => a + x.custoTotal, 0),
    cripto: d.cripto.reduce((a, x) => a + x.custoTotal, 0),
    dolar: custoDolar(d),
    life,
    conta, // dinheiro parado: entra igual nos dois lados, sem lucro
  };
  const investido = Object.values(inv).reduce((a, v) => a + v, 0);
  return { rfAtivo, rfAplicado, rfAtual, fiis, acoes, dolar, cripto, life, conta, total, cot, investido, inv, ganho: total - investido };
}

// Deixa o código da ação sempre igual (sem espaços, maiúsculo, sem o F do fracionário).
// Qualquer variação da Wiz (WIZS3 antigo, WIZC, WIZC3F...) vira WIZC3.
export function normalizarTicker(t) {
  const s = String(t ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase().replace(/(\d)F$/, '$1');
  return /^WIZ[A-Z]?\d{0,2}$/.test(s) ? 'WIZC3' : s;
}
export function normalizarTickers(d) {
  if (!d) return d;
  // Versões antigas liam "150.000" como 150 ao salvar os Ajustes.
  if (d.config && d.config.limiteBanco > 0 && d.config.limiteBanco < 1000) d.config.limiteBanco *= 1000;
  // Títulos cadastrados pelo formulário antigo ficavam sem a regra de cálculo.
  (d.rendaFixa || []).forEach((t) => { if (t.status === 'Ativo' && !t.base) Object.assign(t, lerRendimento(t.tipo, t.rendimento)); });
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
