// As telas do app. Cada tela devolve HTML; os botões usam data-acao,
// tratados no fim deste arquivo (ACOES).
import * as C from './calculos.js';
import { esc, cabecalho, stat, linha, pill, alocacao, barras, linhaGrafico, empilhadas, formulario, aviso } from './ui.js';
import { horaCotacao } from './cotacoes.js';
import { novoId } from './db.js';

const { brl, sinalBrl, pct, sinalPct, num, dataBr, compacto } = C;
export const estado = { rfAno: null, rvAba: 'fiis', provAno: null, lifeTudo: false };

const card = (conteudo, extra = '') => `<section class="card ${extra}">${conteudo}</section>`;
const cab = (titulo, dir = '') => `<div class="cab"><h2>${esc(titulo)}</h2><small>${dir}</small></div>`;
const cls = (n) => n >= 0 ? 'pos' : 'neg';
const anoAtual = () => new Date().getFullYear();

// ============ TOTAL ============
export function total(d) {
  const t = C.totais(d);
  const ev = d.evolucao;
  const alertas = d.rendaFixa.filter((x) => x.status === 'Ativo' && C.diasAte(x.vencimento) <= 60 && C.diasAte(x.vencimento) >= 0)
    .sort((a, b) => a.vencimento < b.vencimento ? -1 : 1)
    .map((x) => linha(`${esc(x.instituicao)} · ${esc(x.rendimento)}`, `Renda fixa · vence ${dataBr(x.vencimento)}`, `${C.diasAte(x.vencimento)} dias`, brl(x.aporte, 0), 'amb'));
  for (const b of exposicaoBancos(d)) if (b.limite && b.investido > b.limite) alertas.push(linha(esc(b.instituicao), 'Acima do limite por banco', sinalBrl(b.limite - b.investido, 0), `${brl(b.investido, 0)} aplicados`, 'neg'));
  const anos = ev.anos.map((a) => String(a).slice(2));
  return cabecalho('Patrimônio total', 'Minha Carteira', `Dólar a ${brl(t.cot.v, 4)} · ${t.cot.vivo ? 'ao vivo ' + horaCotacao(t.cot.t) : 'cotação do PDF'}`)
    + card(`<span class="mu" style="font-size:12px">Patrimônio total hoje</span><span class="num grande">${brl(t.total)}</span>
      <div class="stats">${stat('Total investido', brl(t.investido))}${stat('Resultado', sinalBrl(t.ganho, 0) + ' · ' + sinalPct(t.ganho / t.investido, 1), cls(t.ganho))}</div>
      <button class="linha" data-acao="verInvestido" style="padding-bottom:0"><span class="esq"><small>Ver de onde vem cada valor</small></span><span class="dir"><small>›</small></span></button>`, 'destaque')
    + card(cab('Dólar na carteira', 'toque para editar') + `<button class="linha" data-acao="editarUsd"><span class="esq"><b class="num">US$ ${num(d.dolar.saldoUsd, 0)}</b><small>× ${brl(t.cot.v, 4)} ${t.cot.vivo ? '(ao vivo)' : '(PDF)'}</small></span><span class="dir"><b class="num amb">${brl(t.dolar)}</b><small>${pct(t.dolar / t.total, 1)} da carteira</small></span></button>`)
    + card(cab('Conta corrente', 'saldo manual · R$')
      + (d.contas || []).map((c) => `<button class="linha" data-acao="editarConta" data-id="${c.id}"><span class="esq"><b>${esc(c.nome)}</b><small>atualizado em ${dataBr(c.data)} · toque para editar</small></span><span class="dir"><b class="num">${brl(c.valor)}</b><small>${pct(c.valor / t.total, 1)} da carteira</small></span></button>`).join('')
      + `<button class="btn sec" data-acao="novaConta">Adicionar conta corrente</button>`)
    + card(cab('Alocação') + alocacao([
      { nome: 'Dólar', v: t.dolar, cor: '#F2A541', rotulo: compacto(t.dolar) },
      { nome: 'Renda fixa (valor atual)', v: t.rfAtivo, cor: '#3CC6A8', rotulo: compacto(t.rfAtivo) },
      { nome: 'Ações', v: t.acoes, cor: '#C792EA', rotulo: compacto(t.acoes) },
      { nome: 'FIIs', v: t.fiis, cor: '#7DB2FF', rotulo: compacto(t.fiis) },
      { nome: 'Life', v: t.life, cor: '#E58FD4', rotulo: compacto(t.life) },
      { nome: 'Cripto', v: t.cripto, cor: '#F78C6C', rotulo: compacto(t.cripto) },
      ...(t.conta > 0 ? [{ nome: 'Conta corrente', v: t.conta, cor: '#A8B5CC', rotulo: compacto(t.conta) }] : []),
    ]) + `<p class="nota">Renda fixa pelo valor atual (valor do banco crescendo pela taxa); ações, FIIs, dólar e cripto pelo preço do dia; Life pelo total já aportado; conta corrente pelo saldo digitado.</p>`)
    + card(cab('Evolução do patrimônio', 'R$ milhões') + barras(ev.patrimonio.map((v) => v / 1e6), anos, { destaque: anos.length - 1 })
      + `<a class="btn sec" href="#evolucao" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Ver evolução completa</a>`)
    + cardObjetivo(d, t)
    + (alertas.length ? card(cab('Atenção') + alertas.join('')) : '');
}

function cardObjetivo(d, t) {
  const o = C.objetivoCfg(d), idade = d.config.lifeIdadeAtual, meses = Math.max(0, o.idadeAlvo - idade) * 12;
  const nominal = o.rentab != null ? o.rentab : C.rentabAuto(d).taxa;
  const taxa = o.modo === 'real' ? (1 + nominal) / (1 + d.config.ipca) - 1 : nominal;
  const sim = C.simularObjetivo(t.total, o.meta, o.aporteUsdMes * t.cot.v, taxa, meses);
  const prog = Math.min(1, t.total / o.meta);
  return `<a href="#objetivo" class="card" style="text-decoration:none;color:inherit">${cab('Objetivo: ' + compacto(o.meta) + ' aos ' + o.idadeAlvo, 'ver ›')}
    <div style="height:10px;background:var(--bg);border-radius:5px;overflow:hidden"><div style="width:${(prog * 100).toFixed(1)}%;height:10px;background:var(--teal)"></div></div>
    <div class="stats">${stat('Atingido', pct(prog, 1), 'pos')}${stat('Falta', compacto(Math.max(0, o.meta - t.total)), 'amb')}${stat('Previsão', sim.mesesAte == null ? '—' : num(idade + sim.mesesAte / 12, 1) + ' anos')}</div></a>`;
}

// ============ EVOLUÇÃO ============
export function evolucao(d) {
  const ev = d.evolucao, t = C.totais(d);
  const anos = ev.anos.map((a) => String(a).slice(2));
  const ini = ev.patrimonio[0], fim = ev.patrimonio.at(-1), n = ev.anos.at(-1) - ev.anos[0];
  const cagr = Math.pow(fim / ini, 1 / n) - 1;
  const cores = ['#3CC6A8', '#7DB2FF', '#8C9EFF', '#C792EA', '#F78C6C', '#F2A541', '#E58FD4', '#A8B5CC'];
  const series = Object.entries(ev.classes).map(([nome, valores], i) => ({ nome, valores, cor: cores[i % cores.length] }));
  const rows = ev.anos.map((a, i) => `<tr><td>${a}</td><td>${num(ev.patrimonio[i])}</td><td class="${ev.aumentoCapital[i] < 0 ? 'neg' : ''}">${ev.aumentoCapital[i] == null ? '—' : num(ev.aumentoCapital[i])}</td><td>${ev.aumentoPct[i] == null ? '—' : pct(ev.aumentoPct[i], 2)}</td><td>${num(ev.totalLucro[i])}</td></tr>`).join('');
  const melhor = ev.aumentoCapital.reduce((m, v, i) => v != null && (m < 0 || v > ev.aumentoCapital[m]) ? i : m, -1);
  return `<a href="#total" style="font-size:13px;font-weight:600;min-height:44px;display:inline-flex;align-items:center">‹ Voltar ao Total</a>`
    + cabecalho('Desde o início', 'Evolução da carteira', `${ev.anos[0]} → ${ev.anos.at(-1)} · valores da planilha`)
    + card(`<div class="stats">${stat(String(ev.anos[0]), brl(ini))}${stat(String(ev.anos.at(-1)), brl(fim), 'pos')}</div><div class="stats">${stat('Multiplicou', num(fim / ini, 2) + 'x')}${stat('Média ao ano', pct(cagr, 1), 'pos')}${stat('Hoje (ao vivo)', compacto(t.total), 'amb')}</div>`, 'destaque')
    + card(cab('Patrimônio total', 'círculo laranja = hoje') + linhaGrafico(ev.patrimonio, anos, { formato: (v) => num(v / 1e6, 0) + ' mi', extra: { v: t.total } }))
    + card(cab('Composição por classe', 'R$') + empilhadas(series, anos))
    + card(cab('Aumento de capital por ano', 'R$ mil') + barras(ev.aumentoCapital.slice(1).map((v) => v / 1e3), anos.slice(1))
      + `<div class="stats">${stat('Melhor ano', `${ev.anos[melhor]} · ${sinalBrl(ev.aumentoCapital[melhor], 0)}`, 'pos')}${stat('Pior ano', (() => { const i = ev.aumentoCapital.indexOf(Math.min(...ev.aumentoCapital.filter((v) => v != null))); return `${ev.anos[i]} · ${sinalBrl(ev.aumentoCapital[i], 0)}`; })(), 'neg')}</div>`)
    + card(cab('Dólar acumulado', 'US$ mil · cotação média anual') + barras(d.dolar.historico.map((h) => h.usd / 1e3), d.dolar.historico.map((h) => String(h.ano).slice(2)), { cor: '#F2A541', legenda: d.dolar.historico.map((h) => num(h.cotacaoMedia, 2)), destaque: null }))
    + cardFechamento(d)
    + card(cab('Valores da planilha', 'conferência') + `<div class="tabela"><table><thead><tr><th>Ano</th><th>Patrimônio</th><th>Aumento</th><th>%</th><th>Lucro</th></tr></thead><tbody>${rows}</tbody></table></div><p class="nota">Até 2025 (e 2026 até o fechamento), valores exatamente como na planilha original, inclusive o lucro de 2018 (que somou os dólares). Anos fechados no app usam as cotações do dia do fechamento.</p>`);
}


// ============ FECHAMENTO DE ANO ============
function cardFechamento(d) {
  const f = d.fechamentos || {};
  const anos = Object.keys(f).sort().reverse();
  const a = anoAtual();
  const lista = anos.map((k) => `<button class="linha" data-acao="verFechamento" data-ano="${k}"><span class="esq"><b>${k}</b><small>fechado em ${dataBr(f[k].data)} · dólar ${brl(f[k].cotacaoDolar, 4)}</small></span><span class="dir"><b class="num">${brl(f[k].total)}</b><small>ver detalhe</small></span></button>`).join('');
  return card(cab('Fechamento de ano', 'histórico fixo')
    + `<p class="nota">Durante o ano, ações, FIIs, dólar e cripto variam com a cotação do dia. No fim do ano, toque em "Fechar o ano": o app grava as quantidades, os preços e o dólar daquele dia, e esse ano fica fixo na evolução. O ano em aberto aparece aqui como "hoje".</p>`
    + `<button class="btn" data-acao="fecharAno">Fechar o ano de ${f[a] ? a + ' (refazer)' : a}</button>` + lista);
}

function snapshot(d, cotFech) {
  const pos = (l) => d[l].map((x) => { const p = C.posicao(d, x); return { ticker: x.ticker, qtd: x.qtd, preco: p.preco.v, precoAoVivo: p.preco.vivo, valor: p.valor, custo: x.custoTotal }; });
  const acoes = pos('acoes'), fiis = pos('fiis');
  const cripto = d.cripto.map((c) => { const p = C.preco(d, c.simbolo, c.precoPdf); return { simbolo: c.simbolo, qtd: c.qtd, preco: p.v, valor: c.qtd * p.v, custo: c.custoTotal }; });
  const ativos = d.rendaFixa.filter((t) => t.status === 'Ativo');
  const t = C.totais(d);
  const dolar = d.dolar.saldoUsd * cotFech;
  const soma = (l) => l.reduce((x, y) => x + y.valor, 0);
  const total = t.rfAtivo + soma(acoes) + soma(fiis) + soma(cripto) + dolar + t.life + t.conta;
  return { acoes, fiis, cripto, dolar, total, life: t.life, conta: t.conta, rfAtivo: t.rfAtivo,
    rfTitulos: ativos.map((x) => ({ instituicao: x.instituicao, tipo: x.tipo, rendimento: x.rendimento, vencimento: x.vencimento, aporte: x.aporte })) };
}

function fecharAno(d) {
  const a = anoAtual();
  const cot = C.cotacaoDolar(d);
  formulario(`Fechar o ano de ${a}`, [
    { nome: 'ano', rotulo: 'Ano', tipo: 'numero', valor: a },
    { nome: 'cotFech', rotulo: 'Cotação do dólar no fechamento (R$)', tipo: 'numero', valor: num(cot.v, 4) },
    { nome: 'cotMedia', rotulo: 'Cotação média anual (média das 12 médias mensais)', tipo: 'numero', dica: 'para o histórico do dólar' },
  ], async (v) => {
    const ano = +v.ano, cotFech = C.lerNumero(v.cotFech), cotMedia = C.lerNumero(v.cotMedia);
    if (!(ano > 2000) || !(cotFech > 0)) return 'Confira o ano e a cotação do fechamento.';
    if (!(cotMedia > 0)) return 'Informe a cotação média anual do dólar.';
    const ev = d.evolucao;
    let i = ev.anos.indexOf(ano);
    const anterior = i >= 0 ? { patrimonio: ev.patrimonio[i], aumentoCapital: ev.aumentoCapital[i], totalLucro: ev.totalLucro[i] } : null;
    if (anterior && !(d.fechamentos || {})[ano] && !confirm(`${ano} já tem valores da planilha (patrimônio ${brl(anterior.patrimonio)}). Substituir pelo fechamento de hoje? Os valores antigos ficam guardados no detalhe do fechamento.`)) return null;
    const sn = snapshot(d, cotFech);
    const provAno = C.proventosDoAno(d, ano).reduce((x, p) => x + C.valorProv(p), 0);
    const rendFii = d.fiiRendimentos.filter((r) => r.ano === ano).reduce((x, r) => x + r.valor, 0);
    const resg = d.resgates.filter((r) => +r.data.slice(0, 4) === ano).reduce((x, r) => x + r.valor, 0);
    const jurosRf = d.rendaFixa.filter((t) => t.status === 'Vencido' && +t.vencimento.slice(0, 4) === ano).reduce((x, t) => x + (t.juros || 0), 0);
    const lucro = provAno + rendFii + resg + jurosRf;
    if (!ev.classes.Life) ev.classes.Life = ev.anos.map(() => 0);
    if (sn.conta && !ev.classes['Conta corrente']) ev.classes['Conta corrente'] = ev.anos.map(() => 0);
    const mapa = { 'Renda fixa (CDBs + Títulos)': sn.rfAtivo, 'FIIs + DYs de FIIs': sn.fiis.reduce((x, y) => x + y.valor, 0), 'ETFs': 0,
      'Ações + DYs de ações': sn.acoes.reduce((x, y) => x + y.valor, 0), 'Multimercado + Bitcoin': sn.cripto.reduce((x, y) => x + y.valor, 0), 'Dólares em R$': sn.dolar, 'Life': sn.life, 'Conta corrente': sn.conta };
    if (i < 0) {
      ev.anos.push(ano); ev.patrimonio.push(0); ev.aumentoCapital.push(null); ev.aumentoPct.push(null); ev.totalLucro.push(0);
      for (const k in ev.classes) ev.classes[k].push(0);
      i = ev.anos.length - 1;
    }
    ev.patrimonio[i] = sn.total;
    const prev = i > 0 ? ev.patrimonio[i - 1] : null;
    ev.aumentoCapital[i] = prev != null ? sn.total - prev : null;
    ev.aumentoPct[i] = prev != null ? (sn.total - prev) / sn.total : null;
    ev.totalLucro[i] = lucro;
    for (const k in ev.classes) ev.classes[k][i] = mapa[k] ?? 0;
    const h = d.dolar.historico, ex = h.find((x) => x.ano === ano);
    const reg = { ano, usd: d.dolar.saldoUsd, cotacaoMedia: cotMedia, valorBrl: Math.round(d.dolar.saldoUsd * cotMedia * 100) / 100 };
    if (ex) Object.assign(ex, reg); else { h.push(reg); h.sort((x, y) => x.ano - y.ano); }
    d.fechamentos = d.fechamentos || {};
    d.fechamentos[ano] = { ano, data: C.hojeIso(), cotacaoDolar: cotFech, cotacaoMediaAnual: cotMedia, saldoUsd: d.dolar.saldoUsd,
      ...sn, lucro: { proventosAcoes: provAno, rendimentosFii: rendFii, resgates: resg, jurosRendaFixa: jurosRf, total: lucro }, substituiu: anterior };
    await salvarRender(`Ano de ${ano} fechado.`);
  });
}

function verFechamento(d, ano) {
  const f = d.fechamentos[ano];
  const dlg = document.getElementById('dialogo');
  const tab = (titulo, linhas) => `<h2 style="margin-top:6px">${titulo}</h2><div class="tabela"><table><thead><tr><th>Ativo</th><th>Qtd</th><th>Preço</th><th>Valor</th><th>Custo</th></tr></thead><tbody>${linhas.map((x) => `<tr><td>${esc(x.ticker || x.simbolo)}</td><td>${num(x.qtd, x.simbolo ? 8 : 0)}</td><td>${num(x.preco)}</td><td>${num(x.valor)}</td><td>${num(x.custo)}</td></tr>`).join('')}</tbody></table></div>`;
  dlg.innerHTML = `<form method="dialog"><h2>Fechamento de ${ano}</h2><p class="sub">Gravado em ${dataBr(f.data)}</p>
    <div class="stats">${stat('Patrimônio', brl(f.total))}${stat('Dólar', `US$ ${num(f.saldoUsd, 0)} × ${num(f.cotacaoDolar, 4)}`)}${stat('Média anual', brl(f.cotacaoMediaAnual, 4))}</div>
    <div class="stats">${stat('Renda fixa (aplicado)', brl(f.rfAtivo))}${stat('Life', brl(f.life))}${f.conta ? stat('Conta corrente', brl(f.conta)) : ''}${stat('Lucro do ano', brl(f.lucro.total), 'pos')}</div>
    ${tab('Ações', f.acoes)}${tab('FIIs', f.fiis)}${tab('Cripto', f.cripto)}
    ${f.substituiu ? `<p class="nota">Antes do fechamento, a planilha tinha para ${ano}: patrimônio ${brl(f.substituiu.patrimonio)}, aumento ${brl(f.substituiu.aumentoCapital)}, lucro ${brl(f.substituiu.totalLucro)}.</p>` : ''}
    <p class="nota">Para a declaração do IR (Bens e Direitos) vale o custo de aquisição, mostrado na coluna Custo; o valor de mercado serve para o seu histórico.</p>
    <button class="btn">Fechar</button></form>`;
  dlg.showModal();
}


// ============ OBJETIVO ============
export function objetivo(d) {
  const o = C.objetivoCfg(d), t = C.totais(d);
  const idade = d.config.lifeIdadeAtual, anosAte = Math.max(0, o.idadeAlvo - idade), meses = anosAte * 12;
  const auto = C.rentabAuto(d);
  const nominal = o.rentab != null ? o.rentab : auto.taxa;
  const real = o.modo === 'real';
  const taxa = real ? (1 + nominal) / (1 + d.config.ipca) - 1 : nominal;
  const aporteBrl = o.aporteUsdMes * t.cot.v;
  const sim = C.simularObjetivo(t.total, o.meta, aporteBrl, taxa, meses);
  const prog = Math.min(1, t.total / o.meta);
  const falta = Math.max(0, o.meta - t.total);
  const quando = sim.mesesAte == null ? 'não atinge nesse ritmo' : sim.mesesAte === 0 ? 'meta atingida' :
    `${Math.floor(sim.mesesAte / 12)} anos e ${sim.mesesAte % 12} meses`;
  const idadeChega = sim.mesesAte == null ? null : idade + sim.mesesAte / 12;
  const noPrazo = sim.mesesAte != null && sim.mesesAte <= meses;
  const anos = []; const vals = [];
  for (let a = 0; a <= anosAte; a++) { anos.push(String(idade + a)); vals.push(sim.fv(a * 12)); }
  const cen = [-0.03, 0, 0.03].map((dx) => {
    const tx = Math.max(0, taxa + dx), s2 = C.simularObjetivo(t.total, o.meta, aporteBrl, tx, meses);
    return linha(`${pct(tx, 1)} a.a.`, dx < 0 ? 'Pessimista' : dx > 0 ? 'Otimista' : 'Seu ritmo', s2.mesesAte == null ? '—' : `${num(idade + s2.mesesAte / 12, 1)} anos`, `aos ${o.idadeAlvo}: ${compacto(s2.valorNaData)}`, s2.mesesAte != null && s2.mesesAte <= meses ? 'pos' : 'amb');
  }).join('');
  return cabecalho('Independência financeira', 'Objetivo', `Meta de ${brl(o.meta, 0)} aos ${o.idadeAlvo} anos`)
    + card(`<span class="mu" style="font-size:12px">Você já tem</span><span class="num grande">${pct(prog, 1)}</span>
      <div style="height:12px;background:var(--bg);border-radius:6px;overflow:hidden" role="img" aria-label="Progresso da meta"><div style="width:${(prog * 100).toFixed(1)}%;height:12px;background:var(--teal)"></div></div>
      <div class="stats">${stat('Patrimônio hoje', brl(t.total, 0))}${stat('Falta', brl(falta, 0), 'amb')}</div>`, 'destaque')
    + card(cab('Nesse ritmo', real ? 'em reais de hoje' : 'valores nominais')
      + `<div class="stats">${stat('Chega à meta em', quando, noPrazo ? 'pos' : 'amb')}${stat('Com', idadeChega == null ? '—' : num(idadeChega, 1) + ' anos', noPrazo ? 'pos' : 'amb')}</div>
      <div class="stats">${stat(`Patrimônio aos ${o.idadeAlvo}`, brl(sim.valorNaData, 0))}${stat(`Aporte mensal p/ chegar aos ${o.idadeAlvo}`, brl(sim.aporteNecessario, 0), sim.aporteNecessario <= aporteBrl ? 'pos' : 'neg')}</div>
      <p class="nota">${noPrazo ? `Você chega ${num((meses - sim.mesesAte) / 12, 1)} anos antes do prazo.` : 'Nesse ritmo a meta fica para depois do prazo: aumente o aporte ou a rentabilidade.'} Aporte atual: US$ ${num(o.aporteUsdMes, 0)}/mês = ${brl(aporteBrl, 0)} na cotação de agora.</p>`)
    + card(cab('Projeção até os ' + o.idadeAlvo, 'patrimônio por idade') + barras(vals.map((v) => v / 1e6), anos, { destaque: null, legenda: vals.map((v) => num(v / 1e6, 1)) })
      + `<p class="nota">Linha da meta: ${compacto(o.meta)}. Barras em R$ milhões.</p>`)
    + card(cab('Cenários', 'mesmo aporte') + cen)
    + card(cab('Premissas', 'toque para editar') + `<button class="linha" data-acao="editarObjetivo"><span class="esq"><b>Meta ${brl(o.meta, 0)} · ${o.idadeAlvo} anos</b><small>Aporte US$ ${num(o.aporteUsdMes, 0)}/mês · idade atual ${idade}</small></span><span class="dir"><b class="num">${pct(nominal, 2)} a.a.</b><small>${o.rentab != null ? 'informada por você' : 'calculada da carteira'}</small></span></button>
      <p class="nota">Rentabilidade calculada da carteira: renda fixa ${pct(auto.rfTaxa, 1)} a.a. (taxas dos títulos), ações e FIIs ${pct(auto.rvYield, 1)} (proventos do ano); dólar, cripto, Life e conta corrente contam 0% (conservador). ${real ? `Em reais de hoje: desconta IPCA de ${pct(d.config.ipca, 2)}.` : 'Valores nominais: a inflação não é descontada.'}</p>`);
}

// ============ DÓLAR ============
export function dolar(d) {
  const cot = C.cotacaoDolar(d);
  const valor = d.dolar.saldoUsd * cot.v;
  const h = d.dolar.historico;
  const ult = h.at(-1);
  const rows = [...h].reverse().map((x, i, arr) => {
    const ant = arr[i + 1];
    const v = ant ? x.valorBrl / ant.valorBrl - 1 : null;
    return linha(String(x.ano), `US$ ${num(x.usd, 0)} · média ${brl(x.cotacaoMedia)}`, brl(x.valorBrl, 0), v == null ? '' : sinalPct(v, 2), '', v == null ? 'mu' : cls(v));
  }).join('');
  return cabecalho('Carteira internacional', 'Dólar', 'Interactive Brokers')
    + card(cab('Saldo em dólar', 'toque para editar') + `<button class="linha" data-acao="editarUsd" style="border-top:0;padding-top:0"><span class="esq"><b class="num grande">US$ ${num(d.dolar.saldoUsd, 0)}</b><small>${esc(d.dolar.fonteSaldo || '')}</small></span></button>
      <div class="stats">${stat('Cotação ' + (cot.vivo ? 'ao vivo' : '(PDF)'), brl(cot.v, 4), cot.vivo ? 'pos' : 'mu')}${stat('Em reais', brl(valor), 'amb')}${stat('vs média ' + ult.ano, sinalPct(cot.v / ult.cotacaoMedia - 1, 2))}</div>
      <p class="nota">${cot.vivo ? 'Atualizada em ' + horaCotacao(cot.t) : 'Sem cotação ao vivo ainda: usando a de referência (' + brl(cot.v, 4) + ').'}</p>`, 'destaque')
    + card(cab('Dólares acumulados', 'US$ mil') + barras(h.map((x) => x.usd / 1e3), h.map((x) => String(x.ano).slice(2)), { cor: '#F2A541', destaque: h.length - 1 }))
    + card(cab('Histórico', 'cotação = média anual') + `<p class="nota">A cotação de cada ano é a média das 12 médias mensais. O valor de hoje usa a cotação ao vivo.</p>` + rows
      + `<button class="btn sec" data-acao="novoAnoDolar">Lançar fechamento de ano</button>`)
    + card(cab('Conversor') + `<div class="campo"><label for="conv">Valor em US$</label><input id="conv" inputmode="decimal" value="10.000" data-conv></div><p class="num" id="convRes" style="margin:0">= ${brl(10000 * cot.v)}</p>`);
}

// ============ RENDA FIXA ============
export function exposicaoBancos(d) {
  const ativos = d.rendaFixa.filter((t) => t.status === 'Ativo');
  const nomes = [...new Set(ativos.map((t) => t.instituicao))];
  const total = ativos.reduce((a, t) => a + t.aporte, 0);
  return nomes.map((n) => {
    const inv = ativos.filter((t) => t.instituicao === n).reduce((a, t) => a + t.aporte, 0);
    const r = d.bancos.find((b) => b.instituicao === n) || {};
    return { instituicao: n, investido: inv, qtd: ativos.filter((t) => t.instituicao === n).length, pct: inv / total, ratings: r.ratings || '', perspectiva: r.perspectiva || '', limite: /Tesouro/.test(n) ? null : d.config.limiteBanco };
  }).sort((a, b) => b.investido - a.investido);
}

export function rendaFixa(d) {
  const cfg = d.config;
  const anos = [...new Set(d.rendaFixa.map((t) => t.grupo))].sort();
  if (estado.rfAno == null) estado.rfAno = anos.includes(anoAtual()) ? anoAtual() : anos.at(-1);
  const ativos = d.rendaFixa.filter((t) => t.status === 'Ativo');
  const aplicado = ativos.reduce((a, t) => a + t.aporte, 0);
  const calc = ativos.map((t) => C.calcTitulo(t, cfg));
  const brutoHoje = calc.reduce((a, c, i) => a + (c.brutoHoje != null ? c.brutoHoje : ativos[i].aporte), 0);
  const ix = {}; ativos.forEach((t) => { const k = C.indexador(t); ix[k] = (ix[k] || 0) + t.aporte; });
  const venc = d.rendaFixa.filter((t) => t.status === 'Vencido');
  const lista = d.rendaFixa.filter((t) => t.grupo === estado.rfAno).sort((a, b) => a.vencimento < b.vencimento ? -1 : 1);
  const r = C.resumoAno(lista);
  const geral = C.resumoAno(d.rendaFixa);
  const itens = lista.map((t) => {
    const c = C.calcTitulo(t, cfg);
    const venceu = t.status === 'Vencido';
    const dir = venceu ? (t.liquido != null ? brl(t.liquido) : '—') : (c.brutoHoje != null ? brl(c.brutoHoje, 0) : brl(t.aporte, 0));
    const sub2 = venceu ? `líquido · ${t.pctLiq != null ? pct(t.pctLiq, 1) : ''}` : `${!t.base ? 'falta a taxa' : c.ancora ? 'banco + rend.' : 'estimado'} · ${c.diasParaVencer != null && c.diasParaVencer >= 0 ? 'vence em ' + c.diasParaVencer + ' d' : 'vencendo'}`;
    return `<button class="linha" data-acao="verTitulo" data-id="${t.id}"><span class="esq"><b>${esc(t.instituicao)}</b><small>${esc(t.tipo)} · ${esc(t.rendimento)} · ${dataBr(t.vencimento)}</small></span><span class="dir"><b class="num">${dir}</b><small>${pill(t.status, venceu ? '#3CC6A8' : '#7DB2FF')} <span class="num ${!venceu && c.diasParaVencer <= 60 ? 'amb' : 'mu'}">${sub2}</span></small></span></button>`;
  }).join('');
  const bancos = exposicaoBancos(d).map((b) => linha(esc(b.instituicao), `${b.qtd} ${b.qtd > 1 ? 'títulos' : 'título'} · ${esc(b.ratings)} · ${esc(b.perspectiva)}`, brl(b.investido, 0), b.limite ? `margem ${sinalBrl(b.limite - b.investido, 0)}` : pct(b.pct, 1), '', b.limite && b.investido > b.limite ? 'neg' : 'mu')).join('');
  return cabecalho('CDBs · LCAs · Tesouro', 'Renda Fixa', `${ativos.length} títulos ativos · ${venc.length} vencidos`)
    + card(`<span class="mu" style="font-size:12px">Aplicado em títulos ativos</span><span class="num grande">${brl(aplicado)}</span>
      <div class="stats">${stat('Valor atual estimado', brl(brutoHoje, 0), 'pos')}${stat('Rendimento até hoje', sinalBrl(brutoHoje - aplicado, 0), 'pos')}${stat('Juros já recebidos', brl(venc.reduce((a, t) => a + (t.juros || 0), 0), 0))}</div>
      <p class="nota">${ativos.filter((t) => t.valorAtual).length} de ${ativos.length} títulos com valor do banco digitado. Toque num título para atualizar o valor atual.</p>`, 'destaque')
    + cartaoTaxas(cfg)
    + card(cab('Ativos por indexador') + alocacao(['IPCA+', 'PRÉ', 'PÓS'].map((k, i) => ({ nome: k, v: ix[k] || 0, cor: ['#F2A541', '#3CC6A8', '#7DB2FF'][i], rotulo: brl(ix[k] || 0, 0) }))))
    + `<div class="chips" role="tablist">${anos.map((a) => `<button data-acao="rfAno" data-ano="${a}" class="${a === estado.rfAno ? 'on' : ''}">${a}</button>`).join('')}</div>`
    + card(cab(`Vencimentos de ${estado.rfAno}`, `${r.qtd} investimentos · ${r.vencidos} vencidos · ${r.ativos} ativos`)
      + `<div class="stats">${stat('Aporte', brl(r.aporte, 0))}${stat('Bruto', brl(r.bruto, 0))}${stat('IR', brl(r.ir, 0), 'neg')}${stat('Líquido', brl(r.liquido, 0))}${stat('Juros', brl(r.juros, 0), 'pos')}${stat('% Liq.', pct(r.pctLiq, 1))}</div>`
      + itens + `<p class="nota">Totais do ano somados dos valores do PDF. Toque num título para ver o detalhe e o IR calculado.</p>`)
    + card(cab('Bancos', 'só títulos ativos · limite ' + brl(cfg.limiteBanco, 0)) + bancos)
    + card(cab('Todos os anos', 'histórico') + `<div class="stats">${stat('Aportado no total', brl(geral.aporte, 0))}${stat('Juros líquidos', brl(geral.juros, 0), 'pos')}${stat('IR', brl(geral.ir, 0), 'neg')}</div>`
      + `<button class="btn sec" data-acao="novoTitulo">Cadastrar novo título</button>`);
}

function cartaoTaxas(cfg) {
  const x = cfg.taxasManual ? null : cfg.indices, f = x && x.focus;
  const anos = f ? [...new Set([...Object.keys(f.ipca), ...Object.keys(f.selic)])].sort() : [];
  const v = (o, a) => o[a] != null ? num(o[a], 2) + '%' : '—';
  const mes = x && x.ipca ? Object.keys(x.ipca).sort().at(-1) : null;
  return card(cab('Taxas em uso', cfg.taxasManual ? 'manual' : x ? 'Banco Central · ' + horaCotacao(x.t) : 'aguardando internet')
    + `<div class="stats">${stat('Selic meta', pct(cfg.selic, 2))}${stat('CDI', pct(cfg.cdi, 2))}${stat('IPCA próx. 12 meses', pct(cfg.ipca, 2))}</div>`
    + (f ? `<div class="tabela"><table><thead><tr><th>Focus de ${dataBr(f.data)}</th>${anos.map((a) => `<th>${a}</th>`).join('')}</tr></thead><tbody>
      <tr><td>IPCA no ano</td>${anos.map((a) => `<td>${v(f.ipca, a)}</td>`).join('')}</tr><tr><td>Selic no fim do ano</td>${anos.map((a) => `<td>${v(f.selic, a)}</td>`).join('')}</tr></tbody></table></div>` : '')
    + `<p class="nota">${x ? `Até hoje: CDI diário${x.cdiAte ? ' publicado até ' + dataBr(x.cdiAte) : ''} e IPCA oficial${mes ? ' até ' + mes.slice(5) + '/' + mes.slice(0, 4) : ''}. Daqui ao vencimento: medianas do Focus; depois do último ano, repete a última.` : 'Usando taxas fixas dos Ajustes.'}</p>`);
}

function detalheTitulo(d, id) {
  const t = d.rendaFixa.find((x) => x.id === id);
  const c = C.calcTitulo(t, d.config);
  const dlg = document.getElementById('dialogo');
  const L = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  dlg.innerHTML = `<form method="dialog"><h2>${esc(t.instituicao)}</h2><p class="sub">${esc(t.tipo)} · ${esc(t.rendimento)} · ${pill(t.status, '#7DB2FF')}</p>
    <div class="tabela"><table><tbody>
    ${L('Compra', dataBr(t.compra))}${L('Vencimento', dataBr(t.vencimento))}${L('Prazo', c.dias + ' dias')}${L('Aporte', brl(t.aporte))}
    ${L('Bruto (PDF)', brl(t.bruto))}${L('IR informado (PDF)', brl(t.ir))}${L('Líquido (PDF)', brl(t.liquido))}${L('Juros (PDF)', brl(t.juros))}${L('% Liq. (PDF)', pct(t.pctLiq, 1))}
    ${c.brutoVencEst != null ? L('Bruto no vencimento (est.)', brl(c.brutoVencEst)) : ''}${L('Alíquota IR', pct(c.aliq, 1))}${L('IR calculado', brl(c.irCalc) + (c.estimado ? ' (est.)' : ''))}${L('Líquido calculado', brl(c.liqCalc) + (c.estimado ? ' (est.)' : ''))}
    ${c.rentAA != null ? L('Rentab. líquida a.a.', pct(c.rentAA, 2)) : ''}
    ${t.valorAtual ? L('Valor do banco', brl(t.valorAtual) + ' em ' + dataBr(t.valorAtualData)) : ''}
    ${c.brutoHoje != null ? L('Valor atual estimado hoje', brl(c.brutoHoje)) : ''}${c.taxa != null ? L('Taxa de hoje (a.a.)', pct(c.taxa, 2)) : ''}${c.taxaMercado != null ? L('Taxa de mercado no saldo', (t.base === 'IPCA' ? 'IPCA+' : '') + pct(c.taxaMercado, 2)) : ''}
    </tbody></table></div><p class="nota">Valores "(PDF)" são cópia exata do documento; os "calculados" usam a tabela regressiva do IR. "(est.)" = projeção com CDI/Selic e IPCA do Banco Central e do Focus, em dias úteis.${c.taxaMercado != null ? ' No Tesouro Pré e IPCA+, o saldo de hoje segue o mercado e o do vencimento segue a taxa contratada; o preço do dia só muda quando você digita o valor do banco.' : ''}${t.status === 'Ativo' && !t.base ? ' <b>Falta a taxa:</b> toque em Editar título e escreva o rendimento, por exemplo IPCA+7,50%.' : ''}</p>
    ${t.status === 'Ativo' ? `<h2 style="margin-top:4px">Atualizar com o valor do banco</h2>
    <div class="fila"><div class="campo"><label for="va_v">Valor bruto atual (R$)</label><input id="va_v" inputmode="decimal" value="${t.valorAtual ? num(t.valorAtual) : ''}" placeholder="0,00"></div>
    <div class="campo"><label for="va_d">Data desse valor</label><input id="va_d" value="${dataBr(C.hojeIso())}" placeholder="dd/mm/aaaa"></div></div>
    <p class="nota" id="va_e"></p><button type="button" class="btn" id="va_ok">Salvar valor atual</button>
    ${t.valorAtual ? '<button type="button" class="btn sec mini2" id="va_rm">Voltar a usar a estimativa desde a compra</button>' : ''}` : ''}
    <div class="fila"><button type="button" class="btn sec" id="t_editar">Editar título</button><button class="btn sec" style="flex:1">Fechar</button></div></form>`;
  dlg.querySelector('#t_editar').onclick = () => { dlg.close(); editarTitulo(d, t); };
  const ok = dlg.querySelector('#va_ok');
  if (ok) ok.onclick = async () => {
    const v = C.lerNumero(dlg.querySelector('#va_v').value), dt = C.lerData(dlg.querySelector('#va_d').value);
    if (!(v > 0) || !dt) { dlg.querySelector('#va_e').textContent = 'Informe o valor e a data (dd/mm/aaaa).'; return; }
    t.valorAtual = v; t.valorAtualData = dt; dlg.close(); await salvarRender('Valor atual salvo.');
  };
  const rm = dlg.querySelector('#va_rm');
  if (rm) rm.onclick = async () => { delete t.valorAtual; delete t.valorAtualData; dlg.close(); await salvarRender('Voltou à estimativa.'); };
  dlg.showModal();
}

let salvarRender = null; // definido em app.js
export const ligar = (fn) => { salvarRender = fn; };

function editarTitulo(d, t) {
  const novo = !t;
  t = t || { id: novoId('rf'), status: 'Ativo' };
  formulario(novo ? 'Novo título' : 'Editar título', [
    { nome: 'instituicao', rotulo: 'Instituição', valor: t.instituicao },
    { nome: 'tipo', rotulo: 'Tipo (CDB Pré, CDB Pós, IPCA+, LCA, Tesouro Selic...)', valor: t.tipo },
    { nome: 'rendimento', rotulo: 'Rendimento (13,95% · 105% CDI · CDI+0,35% · IPCA+7,5% · Selic)', valor: t.rendimento },
    { nome: 'compra', rotulo: 'Compra', tipo: 'data', valor: t.compra ? dataBr(t.compra) : '' },
    { nome: 'vencimento', rotulo: 'Vencimento', tipo: 'data', valor: t.vencimento ? dataBr(t.vencimento) : '' },
    { nome: 'aporte', rotulo: 'Aporte (R$)', tipo: 'numero', valor: t.aporte != null ? num(t.aporte) : '' },
    { nome: 'bruto', rotulo: 'Bruto recebido (R$) — ao vencer', tipo: 'numero', valor: t.bruto != null ? num(t.bruto) : '' },
    { nome: 'ir', rotulo: 'IR retido (R$)', tipo: 'numero', valor: t.ir != null ? num(t.ir) : '' },
    { nome: 'liquido', rotulo: 'Líquido recebido (R$)', tipo: 'numero', valor: t.liquido != null ? num(t.liquido) : '' },
    { nome: 'status', rotulo: 'Status', tipo: 'select', valor: t.status, opcoes: ['Ativo', 'Vencido'] },
  ], async (v) => {
    const compra = C.lerData(v.compra), venc = C.lerData(v.vencimento), aporte = C.lerNumero(v.aporte);
    if (!v.instituicao || !compra || !venc || !(aporte > 0)) return 'Preencha instituição, datas (dd/mm/aaaa) e aporte.';
    const regra = C.lerRendimento(v.tipo, v.rendimento);
    if (v.status === 'Ativo' && !regra.base) return 'Escreva o rendimento com a taxa. Ex.: 13,95%, 105% CDI, CDI+0,35%, IPCA+7,5% ou Selic.';
    const opt = (x) => { const n = C.lerNumero(x); return isNaN(n) ? null : n; };
    Object.assign(t, { instituicao: v.instituicao.trim(), tipo: v.tipo.trim(), rendimento: v.rendimento.trim(), compra, vencimento: venc, aporte, bruto: opt(v.bruto), ir: opt(v.ir), liquido: opt(v.liquido), status: v.status, ...regra });
    t.juros = t.liquido != null ? t.liquido - t.aporte : null;
    t.pctLiq = t.juros != null ? t.juros / t.aporte : null;
    if (novo) { t.grupo = +venc.slice(0, 4); d.rendaFixa.push(t); }
    await salvarRender('Título salvo.');
  }, { botaoApagar: novo ? null : async () => { d.rendaFixa = d.rendaFixa.filter((x) => x.id !== t.id); await salvarRender('Título apagado.'); } });
}

function editarRendFii(d, r) {
  const novo = !r;
  const ano0 = estado.provAno || anoAtual();
  formulario(novo ? 'Aluguel de FII' : 'Editar aluguel de FII', [
    { nome: 'ticker', rotulo: 'FII', tipo: 'select', opcoes: d.fiis.map((f) => f.ticker), valor: r ? r.ticker : undefined },
    { nome: 'mes', rotulo: 'Mês (1 a 12)', tipo: 'numero', valor: r ? r.mes : new Date().getMonth() + 1 },
    { nome: 'ano', rotulo: 'Ano', tipo: 'numero', valor: r ? r.ano : ano0 },
    { nome: 'valor', rotulo: 'Valor recebido (R$)', tipo: 'numero', valor: r ? num(r.valor, 2) : '' },
  ], async (v) => {
    const mes = +v.mes, ano = +v.ano, valor = C.lerNumero(v.valor);
    if (!(mes >= 1 && mes <= 12) || !(ano > 2000) || !(valor > 0)) return 'Confira mês, ano e valor.';
    if (r) { Object.assign(r, { ticker: v.ticker, mes, ano, valor }); }
    else {
      const ex = d.fiiRendimentos.find((x) => x.ticker === v.ticker && x.ano === ano && x.mes === mes);
      if (ex) ex.valor = valor; else d.fiiRendimentos.push({ id: novoId('fr'), ticker: v.ticker, ano, mes, valor });
    }
    await salvarRender('Aluguel salvo.');
  }, { botaoApagar: novo ? null : async () => { d.fiiRendimentos = d.fiiRendimentos.filter((x) => x.id !== r.id); await salvarRender('Aluguel apagado.'); } });
}

// ============ RENDA VARIÁVEL ============
export function rendaVariavel(d) {
  const t = C.totais(d);
  const ano = estado.provAno || anoAtual();
  const provAno = C.proventosDoAno(d, ano).reduce((a, p) => a + C.valorProv(p), 0);
  const fiiAno = d.fiiRendimentos.filter((r) => r.ano === ano).reduce((a, r) => a + r.valor, 0);
  const abas = [['fiis', 'FIIs'], ['acoes', 'Ações'], ['alugueis', 'Aluguéis'], ['proventos', 'Proventos'], ['resgates', 'Resgates']];
  const corpo = { fiis: abaAtivos(d, 'fiis'), acoes: abaAtivos(d, 'acoes'), alugueis: abaAlugueis(d), proventos: abaProventos(d), resgates: abaResgates(d) }[estado.rvAba];
  return cabecalho('FIIs e ações', 'Renda Variável', 'Cotações da B3 com atraso de até 20–30 min nas fontes gratuitas')
    + card(`<div class="stats">${stat('Total em renda variável', brl(t.fiis + t.acoes, 0))}${stat(`Proventos ${ano}`, brl(provAno + fiiAno, 0), 'pos')}</div>`, 'destaque')
    + `<div class="abas">${abas.map(([k, n]) => `<button data-acao="rvAba" data-aba="${k}" class="${estado.rvAba === k ? 'on' : ''}">${n}</button>`).join('')}</div>` + corpo;
}

function abaAtivos(d, lista) {
  const itens = d[lista].map((a) => ({ a, p: C.posicao(d, a) })).sort((x, y) => y.p.valor - x.p.valor);
  const valor = itens.reduce((s, x) => s + x.p.valor, 0), custo = itens.reduce((s, x) => s + x.p.custo, 0);
  const ano = estado.provAno || anoAtual();
  const rend = lista === 'fiis' ? d.fiiRendimentos.filter((r) => r.ano === ano) : [];
  const rows = itens.map(({ a, p }) => {
    const r = rend.filter((x) => x.ticker === a.ticker).reduce((s, x) => s + x.valor, 0);
    return `<button class="linha" data-acao="editarAtivo" data-lista="${lista}" data-id="${a.id}"><span class="esq"><b>${esc(a.ticker)}</b><small>${esc(a.setor)} · ${num(a.qtd, 0)} × ${brl(p.preco.v)}${p.preco.vivo ? '' : ' (PDF)'}${lista === 'fiis' && r ? ` · rend. ${ano}: ${brl(r)}` : ''}</small></span><span class="dir"><b class="num">${brl(p.valor)}</b><small class="num ${cls(p.resultado)}">${sinalPct(p.pct, 1)} · médio ${brl(p.medio)}</small></span></button>`;
  }).join('');
  const rendTotal = rend.reduce((s, x) => s + x.valor, 0);
  return card(`<div class="stats">${stat('Valor de mercado', brl(valor))}${stat('Custo', brl(custo))}${stat('Resultado', sinalBrl(valor - custo, 0) + ' · ' + sinalPct(valor / custo - 1, 1), cls(valor - custo))}</div>`
    + (lista === 'fiis' ? `<div class="stats">${stat(`Rendimentos ${ano}`, brl(rendTotal), 'pos')}${stat('Yield on cost', pct(rendTotal / custo, 2))}</div>` : '')
    + rows + `<button class="btn sec" data-acao="novoAtivo" data-lista="${lista}">Adicionar ${lista === 'fiis' ? 'FII' : 'ação'}</button>`
    + (lista === 'fiis' ? `<button class="btn sec" data-acao="novoRendFii">Lançar aluguel de FII</button>` : ''));
}

function seletorAno(anos, ano, acao) {
  return `<div class="chips">${anos.map((a) => `<button data-acao="${acao}" data-ano="${a}" class="${a === ano ? 'on' : ''}">${a}</button>`).join('')}</div>`;
}

function anosProventos(d) {
  const s = new Set([...d.proventos.map((p) => +p.data.slice(0, 4)), ...d.resgates.map((p) => +p.data.slice(0, 4)), ...d.fiiRendimentos.map((r) => r.ano)]);
  const a = anoAtual(); s.add(a); s.add(a + 1);
  return [...s].sort();
}

function abaAlugueis(d) {
  const ano = estado.provAno || anoAtual();
  const lista = d.fiiRendimentos.filter((r) => r.ano === ano).sort((a, b) => a.mes - b.mes || (a.ticker < b.ticker ? -1 : 1));
  const total = lista.reduce((a, r) => a + r.valor, 0);
  const mes = new Array(12).fill(0); lista.forEach((r) => { mes[r.mes - 1] += r.valor; });
  const mesesComValor = mes.filter((v) => v > 0).length;
  const melhor = mes.indexOf(Math.max(...mes));
  const custo = d.fiis.reduce((a, x) => a + x.custoTotal, 0);
  const valorMercado = d.fiis.reduce((a, f) => a + C.posicao(d, f).valor, 0);
  const por = {}; lista.forEach((r) => { const x = por[r.ticker] || (por[r.ticker] = { v: 0, n: 0 }); x.v += r.valor; x.n++; });
  const max = Math.max(1, ...Object.values(por).map((r) => r.v));
  const ranking = Object.entries(por).sort((a, b) => b[1].v - a[1].v).map(([k, r]) => {
    const f = d.fiis.find((x) => x.ticker === k);
    const yoc = f && f.custoTotal ? ' · yield on cost ' + pct(r.v / f.custoTotal, 2) : '';
    return `<div style="display:flex;flex-direction:column;gap:5px;padding:8px 0;border-top:1px solid var(--linha)"><div class="cab"><b>${esc(k)}</b><b class="num">${brl(r.v)}</b></div><div style="height:6px;background:var(--bg);border-radius:3px"><div style="width:${(r.v / max * 100).toFixed(1)}%;height:6px;background:var(--teal);border-radius:3px"></div></div><small class="mu num">${r.n} ${r.n > 1 ? 'meses' : 'mês'} · média ${brl(r.v / r.n)}/mês · ${pct(r.v / total, 1)} do ano${yoc}</small></div>`;
  }).join('');
  const grupos = C.MESES.map((nome, i) => {
    const its = lista.filter((r) => r.mes - 1 === i);
    if (!its.length) return '';
    return `<details class="mesgrp"><summary><span><b>${nome}</b><small class="mu"> · ${its.length} FIIs</small></span><b class="num">${brl(mes[i])}</b></summary>`
      + its.map((r) => `<button class="linha" data-acao="editarRendFii" data-id="${r.id}"><span class="esq"><b>${esc(r.ticker)}</b></span><span class="dir"><b class="num">${brl(r.valor)}</b></span></button>`).join('') + '</details>';
  }).join('');
  return seletorAno(anosProventos(d), ano, 'provAno')
    + card(`<div class="cab"><span class="mu" style="font-size:12px">Aluguéis de FIIs em ${ano}</span><small>${lista.length} lançamentos</small></div><span class="num grande pos">${brl(total)}</span>
      <div class="stats">${stat('Média mensal', brl(mesesComValor ? total / mesesComValor : 0))}${stat('Yield on cost', custo ? pct(total / custo, 2) : '—', 'pos')}${stat('Melhor mês', total ? C.MESES[melhor].slice(0, 3) + ' · ' + brl(mes[melhor]) : '—')}</div>
      <div class="stats">${stat('Yield s/ valor de mercado', valorMercado ? pct(total / valorMercado, 2) : '—')}${stat('Meses com aluguel', String(mesesComValor))}</div>
      <button class="btn" data-acao="novoRendFii">Lançar aluguel de FII</button>`, 'destaque')
    + card(cab('Mês a mês', 'R$') + barras(mes, C.MESES.map((m) => m[0]), { destaque: null }))
    + (ranking ? card(cab('Por FII', String(ano)) + ranking) : '')
    + card(cab('Resumo mensal', 'toque no mês para ver os FIIs') + (grupos || '<p class="vazio">Nenhum aluguel lançado neste ano.</p>')
      + '<p class="nota">A média mensal considera só os meses que já tiveram aluguel lançado.</p>');
}

function abaProventos(d) {
  const ano = estado.provAno || anoAtual();
  const lista = C.proventosDoAno(d, ano);
  const total = lista.reduce((a, p) => a + C.valorProv(p), 0);
  const porTipo = { DY: 0, JCP: 0, AMBOS: 0 }; lista.forEach((p) => { porTipo[p.tipo] += C.valorProv(p); });
  const mes = new Array(12).fill(0); lista.forEach((p) => { mes[+p.data.slice(5, 7) - 1] += C.valorProv(p); });
  const melhor = mes.indexOf(Math.max(...mes));
  const custo = d.acoes.reduce((a, x) => a + x.custoTotal, 0);
  const por = {}; lista.forEach((p) => { const r = por[p.ticker] || (por[p.ticker] = { v: 0, n: 0, dy: 0, jcp: 0, meses: new Set() }); r.meses.add(C.MESES[+p.data.slice(5, 7) - 1].slice(0, 3)); r.v += C.valorProv(p); r.n++; r.dy += p.dy; r.jcp += p.jcp; });
  const max = Math.max(1, ...Object.values(por).map((r) => r.v));
  const ranking = Object.entries(por).sort((a, b) => b[1].v - a[1].v).map(([k, r]) =>
    `<div style="display:flex;flex-direction:column;gap:5px;padding:8px 0;border-top:1px solid var(--linha)"><div class="cab"><b>${esc(k)}</b><b class="num">${brl(r.v)}</b></div><div style="height:6px;background:var(--bg);border-radius:3px"><div style="width:${(r.v / max * 100).toFixed(1)}%;height:6px;background:var(--blue);border-radius:3px"></div></div><small class="mu num">${r.n} ${r.n > 1 ? 'pagamentos' : 'pagamento'} (${[...r.meses].join(', ')}) · ${pct(r.v / total, 1)} do ano</small></div>`).join('');
  const grupos = C.MESES.map((nome, i) => {
    const its = lista.filter((p) => +p.data.slice(5, 7) - 1 === i);
    if (!its.length) return '';
    return `<div class="cab" style="padding-top:10px"><small style="font-weight:700;text-transform:uppercase;letter-spacing:.08em">${nome}</small><small class="num" style="color:var(--tx);font-weight:700">${brl(mes[i])}</small></div>`
      + its.map((p) => `<button class="linha" data-acao="editarProv" data-id="${p.id}"><span class="esq" style="flex-direction:row;align-items:center;gap:10px"><small class="num" style="width:40px">${p.data.slice(8, 10)}/${p.data.slice(5, 7)}</small><b>${esc(p.ticker)}</b></span><span class="dir" style="flex-direction:row;align-items:center;gap:8px">${pill(C.TIPOS[p.tipo].nome, C.TIPOS[p.tipo].cor)}<b class="num">${brl(C.valorProv(p))}</b></span></button>`).join('');
  }).join('');
  return seletorAno(anosProventos(d), ano, 'provAno')
    + card(`<div class="cab"><span class="mu" style="font-size:12px">DY e JCP de ações em ${ano}</span><small>${lista.length} lançamentos</small></div><span class="num grande pos">${brl(total)}</span>
      <div class="grid3">${Object.entries(porTipo).map(([k, v]) => `<div class="mini"><b style="color:${C.TIPOS[k].cor}">${C.TIPOS[k].nome}</b><span>${brl(v)}</span><small>${total ? pct(v / total, 1) : '0%'} do ano</small></div>`).join('')}</div>
      <div class="stats">${stat('Média mensal', brl(total / 12))}${stat('Yield on cost', pct(total / custo, 2), 'pos')}${stat('Melhor mês', total ? C.MESES[melhor].slice(0, 3) + ' · ' + brl(mes[melhor]) : '—')}</div>
      <button class="btn" data-acao="novoProv">Lançar provento</button>`, 'destaque')
    + card(cab('Mês a mês', 'R$') + barras(mes, C.MESES.map((m) => m[0]), { destaque: null }))
    + (ranking ? card(cab('Por ação', String(ano)) + ranking) : '')
    + card(cab('Lançamentos', String(ano)) + (grupos || '<p class="vazio">Nenhum provento lançado neste ano.</p>')
      + (lista.some((p) => p.semDivisao) ? '<p class="nota">Os pagamentos "JCP + DY" vindos do PDF não têm a divisão entre DY e JCP; o valor total está no campo DY.</p>' : ''));
}

function abaResgates(d) {
  const ano = estado.provAno || anoAtual();
  const lista = d.resgates.filter((r) => +r.data.slice(0, 4) === ano).sort((a, b) => a.data < b.data ? -1 : 1);
  const total = lista.reduce((a, r) => a + r.valor, 0);
  const por = {}; lista.forEach((r) => { por[r.ticker] = (por[r.ticker] || 0) + r.valor; });
  return seletorAno(anosProventos(d), ano, 'provAno')
    + card(`<div class="cab"><span class="mu" style="font-size:12px">Resgates em ${ano}</span><small>${lista.length} lançamentos</small></div><span class="num grande" style="color:var(--lil)">${brl(total)}</span>
      <p class="nota">Valores devolvidos pela empresa (resgate/amortização). Ficam separados de DY e JCP e não entram no yield.</p><button class="btn" data-acao="novoResgate" style="background:var(--lil)">Lançar resgate</button>`, 'destaque')
    + (Object.keys(por).length ? card(cab('Por ação', String(ano)) + Object.entries(por).map(([k, v]) => linha(esc(k), `${lista.filter((r) => r.ticker === k).length} resgates`, brl(v))).join('')) : '')
    + card(cab('Lançamentos', String(ano)) + (lista.map((r) => `<button class="linha" data-acao="editarResgate" data-id="${r.id}"><span class="esq"><b>${esc(r.ticker)}</b><small class="num">${dataBr(r.data)}${r.obs ? ' · ' + esc(r.obs) : ''}</small></span><span class="dir"><b class="num">${brl(r.valor)}</b></span></button>`).join('') || '<p class="vazio">Nenhum resgate neste ano.</p>'));
}

function tickersAcoes(d) {
  return [...new Set([...d.acoes.map((a) => a.ticker), ...d.proventos.map((p) => p.ticker)])].sort();
}

function editarProv(d, p) {
  const novo = !p;
  p = p || { id: novoId('pv'), tipo: 'DY', dy: 0, jcp: 0 };
  formulario(novo ? 'Lançar provento' : 'Editar provento', [
    { nome: 'data', rotulo: 'Data do pagamento', tipo: 'data', valor: p.data ? dataBr(p.data) : '' },
    { nome: 'ticker', rotulo: 'Ação', tipo: 'select', valor: p.ticker, opcoes: tickersAcoes(d) },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', valor: p.tipo, opcoes: [{ v: 'DY', t: 'DY (dividendo)' }, { v: 'JCP', t: 'JCP' }, { v: 'AMBOS', t: 'JCP + DY (mesmo dia)' }] },
    { nome: 'dy', rotulo: 'Valor DY (R$) — deixe 0 se for só JCP', tipo: 'numero', valor: num(p.dy) },
    { nome: 'jcp', rotulo: 'Valor JCP líquido (R$) — já sem os 15% de IR', tipo: 'numero', valor: num(p.jcp) },
  ], async (v) => {
    const data = C.lerData(v.data); if (!data) return 'Informe a data no formato dd/mm/aaaa.';
    let dy = C.lerNumero(v.dy) || 0, jcp = C.lerNumero(v.jcp) || 0;
    if (v.tipo === 'DY') jcp = 0; if (v.tipo === 'JCP') dy = 0;
    if (dy + jcp <= 0) return 'Informe o valor recebido.';
    Object.assign(p, { data, ticker: v.ticker, tipo: v.tipo, dy, jcp }); delete p.semDivisao;
    if (novo) d.proventos.push(p);
    estado.provAno = +data.slice(0, 4);
    await salvarRender('Provento salvo.');
  }, { botaoApagar: novo ? null : async () => { d.proventos = d.proventos.filter((x) => x.id !== p.id); await salvarRender('Provento apagado.'); } });
}

function editarResgate(d, r) {
  const novo = !r;
  r = r || { id: novoId('rs') };
  formulario(novo ? 'Lançar resgate' : 'Editar resgate', [
    { nome: 'data', rotulo: 'Data', tipo: 'data', valor: r.data ? dataBr(r.data) : '' },
    { nome: 'ticker', rotulo: 'Ação', tipo: 'select', valor: r.ticker || 'AXIA3', opcoes: tickersAcoes(d) },
    { nome: 'valor', rotulo: 'Valor recebido (R$)', tipo: 'numero', valor: r.valor != null ? num(r.valor) : '' },
    { nome: 'obs', rotulo: 'Observação (opcional)', valor: r.obs || '' },
  ], async (v) => {
    const data = C.lerData(v.data), valor = C.lerNumero(v.valor);
    if (!data || !(valor > 0)) return 'Informe data (dd/mm/aaaa) e valor.';
    Object.assign(r, { data, ticker: v.ticker, valor, obs: v.obs });
    if (novo) d.resgates.push(r);
    estado.provAno = +data.slice(0, 4);
    await salvarRender('Resgate salvo.');
  }, { botaoApagar: novo ? null : async () => { d.resgates = d.resgates.filter((x) => x.id !== r.id); await salvarRender('Resgate apagado.'); } });
}

function editarAtivo(d, lista, a) {
  const novo = !a;
  a = a || { id: novoId(lista[0]), precoPdf: 0, precoTeto: null };
  formulario(novo ? 'Adicionar ativo' : `Editar ${a.ticker}`, [
    { nome: 'ticker', rotulo: 'Ticker', valor: a.ticker },
    { nome: 'nome', rotulo: 'Nome', valor: a.nome },
    { nome: 'setor', rotulo: 'Setor', valor: a.setor },
    { nome: 'qtd', rotulo: 'Quantidade', tipo: 'numero', valor: a.qtd != null ? num(a.qtd, 0) : '' },
    { nome: 'custoTotal', rotulo: 'Custo total (R$)', tipo: 'numero', valor: a.custoTotal != null ? num(a.custoTotal) : '' },
    { nome: 'precoPdf', rotulo: 'Preço de referência (usado sem internet)', tipo: 'numero', valor: num(a.precoPdf) },
  ], async (v) => {
    const qtd = C.lerNumero(v.qtd), custo = C.lerNumero(v.custoTotal);
    if (!v.ticker || !(qtd >= 0) || !(custo >= 0)) return 'Preencha ticker, quantidade e custo.';
    Object.assign(a, { ticker: lista === 'acoes' ? C.normalizarTicker(v.ticker) : v.ticker.trim().toUpperCase(), nome: v.nome, setor: v.setor, qtd, custoTotal: custo, precoPdf: C.lerNumero(v.precoPdf) || 0 });
    if (novo) d[lista].push(a);
    await salvarRender('Ativo salvo.');
  }, { botaoApagar: novo ? null : async () => { d[lista] = d[lista].filter((x) => x.id !== a.id); await salvarRender('Ativo apagado.'); } });
}

// ============ CRIPTO ============
export function cripto(d) {
  const itens = d.cripto.map((c) => { const p = C.preco(d, c.simbolo, c.precoPdf); const v = c.qtd * p.v; return { c, p, v, r: v - c.custoTotal }; });
  const tv = itens.reduce((a, x) => a + x.v, 0), tc = itens.reduce((a, x) => a + x.c.custoTotal, 0);
  return cabecalho('Moedas digitais', 'Cripto', 'Preços da CoinGecko em reais')
    + card(`<span class="mu" style="font-size:12px">Valor atual</span><span class="num grande">${brl(tv)}</span><div class="stats">${stat('Custo total', brl(tc))}${stat('Resultado', sinalBrl(tv - tc), cls(tv - tc))}${stat('%', sinalPct(tv / tc - 1, 1), cls(tv - tc))}</div>`, 'destaque')
    + itens.map(({ c, p, v, r }) => card(`<button class="linha" data-acao="editarCripto" data-id="${c.id}" style="border-top:0;padding-top:0"><span class="esq"><b style="font-size:16px">${esc(c.nome)}</b><small class="num">${num(c.qtd, 8)} ${esc(c.simbolo)} · toque para editar</small></span><span class="dir"><b class="num" style="font-size:16px">${brl(v)}</b><small class="num ${cls(r)}">${sinalPct(v / c.custoTotal - 1, 1)}</small></span></button>
      <div class="stats">${stat(p.vivo ? 'Preço ao vivo' : 'Preço (PDF)', brl(p.v), p.vivo ? 'pos' : 'mu')}${stat('Preço médio', brl(c.qtd ? c.custoTotal / c.qtd : 0))}${stat('Resultado', sinalBrl(r), cls(r))}</div>
      <p class="nota">${p.vivo ? 'Atualizado em ' + horaCotacao(p.t) : 'Sem cotação ao vivo ainda.'}</p>`)).join('')
    + `<button class="btn sec" data-acao="novaCripto">Adicionar moeda</button>`;
}

function editarConta(d, c) {
  const novo = !c;
  c = c || { id: novoId('cc'), nome: 'Conta corrente' };
  formulario(novo ? 'Adicionar conta corrente' : 'Editar conta corrente', [
    { nome: 'nome', rotulo: 'Banco ou nome da conta', valor: c.nome },
    { nome: 'valor', rotulo: 'Saldo atual (R$)', tipo: 'numero', valor: c.valor != null ? num(c.valor) : '' },
    { nome: 'data', rotulo: 'Data do saldo', tipo: 'data', valor: dataBr(C.hojeIso()) },
  ], async (v) => {
    const valor = C.lerNumero(v.valor), data = C.lerData(v.data);
    if (!v.nome.trim() || isNaN(valor) || !data) return 'Preencha nome, saldo e data (dd/mm/aaaa).';
    Object.assign(c, { nome: v.nome.trim(), valor, data });
    if (novo) (d.contas = d.contas || []).push(c);
    await salvarRender('Saldo da conta salvo.');
  }, { botaoApagar: novo ? null : async () => { d.contas = d.contas.filter((x) => x.id !== c.id); await salvarRender('Conta apagada.'); } });
}

function editarCripto(d, c) {
  const novo = !c;
  c = c || { id: novoId('c'), precoPdf: 0 };
  formulario(novo ? 'Adicionar moeda' : `Editar ${c.simbolo}`, [
    { nome: 'simbolo', rotulo: 'Símbolo (BTC, ETH...)', valor: c.simbolo },
    { nome: 'nome', rotulo: 'Nome', valor: c.nome },
    { nome: 'cgId', rotulo: 'ID na CoinGecko (bitcoin, ethereum, solana...)', valor: c.cgId },
    { nome: 'qtd', rotulo: 'Quantidade', tipo: 'numero', valor: c.qtd != null ? num(c.qtd, 8) : '' },
    { nome: 'custoTotal', rotulo: 'Custo total (R$)', tipo: 'numero', valor: c.custoTotal != null ? num(c.custoTotal) : '' },
  ], async (v) => {
    const qtd = C.lerNumero(v.qtd), custo = C.lerNumero(v.custoTotal);
    if (!v.simbolo || !(qtd >= 0) || !(custo >= 0)) return 'Preencha símbolo, quantidade e custo.';
    Object.assign(c, { simbolo: v.simbolo.trim().toUpperCase(), nome: v.nome, cgId: v.cgId.trim().toLowerCase(), qtd, custoTotal: custo });
    if (novo) d.cripto.push(c);
    await salvarRender('Cripto salva.');
  }, { botaoApagar: novo ? null : async () => { d.cripto = d.cripto.filter((x) => x.id !== c.id); await salvarRender('Moeda apagada.'); } });
}

// ============ LIFE ============
export function life(d) {
  const L = d.life, idade = d.config.lifeIdadeAtual;
  const atual = L.find((l) => l.idade === idade) || L[0];
  const prox = L.find((l) => l.idade === idade + 1);
  const equil = L.find((l) => l.resgate >= l.acumulado && l.resgate > 0);
  const ultimoAporte = [...L].reverse().find((l) => l.aporte > 0);
  const aos60 = L.find((l) => l.idade === 60);
  const graf = L.filter((l) => l.idade <= 60);
  const visiveis = estado.lifeTudo ? L : L.filter((l) => l.idade <= 60);
  const rows = visiveis.map((l) => `<tr class="${l.idade === idade ? 'pos' : ''}"><td>${l.idade}</td><td>${num(l.capital, 0)}</td><td>${l.aporte ? num(l.aporte) : '—'}</td><td>${num(l.acumulado, 0)}</td><td>${l.resgate ? num(l.resgate, 0) : '—'}</td><td class="${l.status < 0 ? 'neg' : 'pos'}">${l.status != null ? num(l.status, 0) : '—'}</td><td>${l.dataPago ? dataBr(l.dataPago) : ''}</td></tr>`).join('');
  return cabecalho('Seguro de vida', 'Life Insurance', 'Capital segurado e resgate')
    + card(`<span class="mu" style="font-size:12px">Capital segurado (${atual.idade} anos)</span><span class="num grande">${brl(atual.capital, 0)}</span>
      <div class="stats">${stat('Aportado até hoje', brl(atual.acumulado))}${prox ? stat(`Próximo aporte (${prox.idade} anos)`, brl(prox.aporte), 'amb') : ''}</div>
      <button class="btn sec btn mini2" data-acao="lifeIdade">Idade atual: ${idade} anos (alterar)</button>`, 'destaque')
    + card(cab('Aportado x resgate disponível', 'R$ mil por idade') + barrasDuplas(graf))
    + card(cab('Marcos')
      + (equil ? linha('Ponto de equilíbrio', 'Resgate passa o aportado', `${equil.idade} anos`, brl(equil.resgate, 0), 'pos') : '')
      + (ultimoAporte ? linha('Último aporte', `Aportes até ${ultimoAporte.idade} anos`, `${ultimoAporte.idade} anos`, `${brl(ultimoAporte.acumulado, 0)} no total`) : '')
      + (aos60 ? linha('Resgate aos 60', 'Sem novos aportes', brl(aos60.resgate, 0), num(aos60.resgate / aos60.acumulado, 1) + 'x o aportado', 'pos') : '')
      + (aos60 ? linha('Capital segurado aos 60', 'Cresce 5% ao ano', brl(aos60.capital, 0), '') : ''))
    + card(cab('Tabela do seguro', 'cópia do PDF') + `<div class="tabela"><table><thead><tr><th>Idade</th><th>Capital</th><th>Aporte</th><th>Acumulado</th><th>Resgate</th><th>Status</th><th>Pago em</th></tr></thead><tbody>${rows}</tbody></table></div>
      <button class="btn sec btn mini2" data-acao="lifeTudo">${estado.lifeTudo ? 'Mostrar até 60 anos' : 'Mostrar até 89 anos'}</button>`);
}

function barrasDuplas(L) {
  const W = 340, H = 140, base = 16, n = L.length, max = Math.max(...L.map((l) => Math.max(l.acumulado, l.resgate)));
  const bw = (W - 4) / n; let s = '';
  L.forEach((l, i) => {
    const x = 2 + i * bw + bw * 0.1, w = bw * 0.38;
    const h1 = l.acumulado / max * (H - base - 4), h2 = l.resgate / max * (H - base - 4);
    s += `<rect x="${x.toFixed(1)}" y="${(H - base - h1).toFixed(1)}" width="${w.toFixed(1)}" height="${h1.toFixed(1)}" fill="#C792EA" rx="2"/>`;
    s += `<rect x="${(x + w + 1).toFixed(1)}" y="${(H - base - h2).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(h2, 1).toFixed(1)}" fill="#3CC6A8" rx="2"/>`;
    s += `<text x="${(x + w).toFixed(1)}" y="${H - 2}" text-anchor="middle">${l.idade}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Aportado e resgate por idade">${s}</svg><div style="display:flex;gap:14px"><span class="leg"><i style="background:#C792EA"></i><span class="mu">Aportado</span></span><span class="leg"><i style="background:#3CC6A8"></i><span class="mu">Resgate disponível</span></span></div>`;
}

// ============ AJUSTES ============
export function ajustes(d) {
  const c = d.config;
  const campo = (id, rot, val, dica = '') => `<div class="campo"><label for="${id}">${rot}</label><input id="${id}" data-cfg="${id}" value="${esc(val)}" placeholder="${esc(dica)}" autocomplete="off"></div>`;
  return cabecalho('Configurações', 'Ajustes e backup', d.atualizadoEm ? 'Últimas alterações salvas em ' + horaCotacao(d.atualizadoEm) : '')
    + card(cab('Backup') + `<p class="nota">Os dados ficam só neste aparelho. Exporte um backup sempre que lançar algo importante e guarde no Google Drive.</p>
      <button class="btn" data-acao="exportar">Exportar backup (.json)</button>
      <button class="btn sec" data-acao="importar">Importar backup ou atualização da renda fixa</button><input type="file" id="arquivo" accept=".json,application/json" hidden>`)
    + card(cab('Cotações ao vivo') + campo('csvB3Url', 'Link CSV da planilha com GOOGLEFINANCE (ações e FIIs)', c.csvB3Url, 'https://docs.google.com/.../pub?output=csv')
      + campo('brapiToken', 'Token da brapi (reserva para a B3)', c.brapiToken, 'opcional') + campo('coingeckoKey', 'Chave Demo da CoinGecko', c.coingeckoKey, 'opcional')
      + `<button class="btn sec" data-acao="atualizarTudo">Atualizar cotações agora (inclui B3)</button>`)
    + card(cab('Referências da renda fixa') + `<div class="campo"><label for="taxasManual">Taxas</label><select id="taxasManual" data-cfg="taxasManual"><option value=""${c.taxasManual ? '' : ' selected'}>Automáticas (Banco Central e Focus)</option><option value="1"${c.taxasManual ? ' selected' : ''}>Manuais (usa os valores abaixo)</option></select></div><div class="fila">${campo('cdi', 'CDI a.a. (%)', num(c.cdi * 100, 2))}${campo('selic', 'Selic a.a. (%)', num(c.selic * 100, 2))}${campo('ipca', 'IPCA próx. 12m (%)', num(c.ipca * 100, 2))}</div>`
      + campo('limiteBanco', 'Limite por banco (R$)', num(c.limiteBanco, 0))
      + `<button class="btn" data-acao="salvarCfg">Salvar ajustes</button>`)
    + card(cab('Zona de perigo') + `<button class="btn perigo" data-acao="apagarTudo">Apagar todos os dados deste aparelho</button>`)
    + `<p class="nota" style="text-align:center">Dados iniciais: ${esc(d.fonte || '')}</p>`;
}

export function boasVindas() {
  return `<section class="card destaque" style="margin-top:24px"><p class="kicker">Primeiro acesso</p><h1>Bem-vindo à sua Carteira</h1>
    <p class="nota">Para começar, importe o arquivo <b>carteira-inicial.json</b> com os seus dados. Ele fica guardado só neste aparelho e o app passa a funcionar mesmo sem internet.</p>
    <button class="btn" data-acao="importar">Importar carteira-inicial.json</button><input type="file" id="arquivo" accept=".json,application/json" hidden></section>`;
}

// ============ AÇÕES DOS BOTÕES ============
export const ACOES = {
  rfAno: (d, el) => { estado.rfAno = +el.dataset.ano; },
  rvAba: (d, el) => { estado.rvAba = el.dataset.aba; },
  provAno: (d, el) => { estado.provAno = +el.dataset.ano; },
  lifeTudo: () => { estado.lifeTudo = !estado.lifeTudo; },
  fecharAno: (d) => fecharAno(d) || false,
  editarObjetivo: (d) => { const o = C.objetivoCfg(d); formulario('Objetivo', [
    { nome: 'meta', rotulo: 'Meta (R$)', tipo: 'numero', valor: num(o.meta, 0) },
    { nome: 'idadeAlvo', rotulo: 'Idade para atingir', tipo: 'numero', valor: o.idadeAlvo },
    { nome: 'aporte', rotulo: 'Aporte mensal (US$)', tipo: 'numero', valor: num(o.aporteUsdMes, 0) },
    { nome: 'rentab', rotulo: 'Rentabilidade a.a. (%) — vazio = calcular da carteira', tipo: 'numero', valor: o.rentab != null ? num(o.rentab * 100, 2) : '' },
    { nome: 'modo', rotulo: 'Como ver a meta', tipo: 'select', valor: o.modo, opcoes: [{ v: 'nominal', t: 'Valor nominal' }, { v: 'real', t: 'Em reais de hoje (desconta IPCA)' }] },
  ], async (v) => {
    const meta = C.lerNumero(v.meta), idadeAlvo = parseInt(v.idadeAlvo, 10), ap = C.lerNumero(v.aporte), r = C.lerNumero(v.rentab);
    if (!(meta > 0) || !(idadeAlvo > d.config.lifeIdadeAtual) || !(ap >= 0)) return 'Confira meta, idade (maior que a atual) e aporte.';
    d.objetivo = { meta, idadeAlvo, aporteUsdMes: ap, rentab: isNaN(r) ? null : r / 100, modo: v.modo };
    await salvarRender('Objetivo salvo.');
  }); return false; },
  verInvestido: (d) => {
    const t = C.totais(d), dlg = document.getElementById('dialogo');
    const L = (n, inv, atual) => `<tr><td>${n}</td><td>${num(inv)}</td><td>${num(atual)}</td><td class="${cls(atual - inv)}">${sinalPct(inv ? atual / inv - 1 : 0, 1)}</td></tr>`;
    dlg.innerHTML = `<form method="dialog"><h2>Investido x valor atual</h2><div class="tabela"><table><thead><tr><th>Classe</th><th>Investido</th><th>Hoje</th><th>%</th></tr></thead><tbody>
      ${L('Renda fixa', t.inv.rf, t.rfAtivo)}${L('Dólar', t.inv.dolar, t.dolar)}${L('Ações', t.inv.acoes, t.acoes)}${L('FIIs', t.inv.fiis, t.fiis)}${L('Cripto', t.inv.cripto, t.cripto)}${L('Life', t.inv.life, t.life)}${t.conta ? L('Conta corrente', t.inv.conta, t.conta) : ''}
      <tr><td><b>Total</b></td><td><b>${num(t.investido)}</b></td><td><b>${num(t.total)}</b></td><td class="${cls(t.ganho)}"><b>${sinalPct(t.ganho / t.investido, 1)}</b></td></tr></tbody></table></div>
      <p class="nota">Investido = valor aplicado na renda fixa, custo de ações, FIIs e cripto, dólar convertido pela cotação do momento (US$ ${num(d.dolar.saldoUsd, 0)} × ${brl(t.cot.v, 4)}) e aportes do Life.${t.conta ? ' A conta corrente entra igual nos dois lados.' : ''}</p><button class="btn">Fechar</button></form>`;
    dlg.showModal(); return false;
  },
  verFechamento: (d, el) => verFechamento(d, el.dataset.ano) || false,
  verTitulo: (d, el) => detalheTitulo(d, el.dataset.id) || false,
  novoTitulo: (d) => editarTitulo(d, null) || false,
  editarAtivo: (d, el) => editarAtivo(d, el.dataset.lista, d[el.dataset.lista].find((a) => a.id === el.dataset.id)) || false,
  novoAtivo: (d, el) => editarAtivo(d, el.dataset.lista, null) || false,
  novoProv: (d) => editarProv(d, null) || false,
  editarProv: (d, el) => editarProv(d, d.proventos.find((p) => p.id === el.dataset.id)) || false,
  novoResgate: (d) => editarResgate(d, null) || false,
  editarResgate: (d, el) => editarResgate(d, d.resgates.find((p) => p.id === el.dataset.id)) || false,
  editarCripto: (d, el) => editarCripto(d, d.cripto.find((c) => c.id === el.dataset.id)) || false,
  novaConta: (d) => editarConta(d, null) || false,
  editarConta: (d, el) => editarConta(d, d.contas.find((c) => c.id === el.dataset.id)) || false,
  novaCripto: (d) => editarCripto(d, null) || false,
  novoRendFii: (d) => editarRendFii(d, null) || false,
  editarRendFii: (d, el) => editarRendFii(d, d.fiiRendimentos.find((r) => r.id === el.dataset.id)) || false,
  editarUsd: (d) => { formulario('Saldo em dólar', [{ nome: 'usd', rotulo: 'Saldo em US$', tipo: 'numero', valor: num(d.dolar.saldoUsd, 2) }], async (v) => {
    const n = C.lerNumero(v.usd); if (!(n >= 0)) return 'Valor inválido.';
    d.dolar.saldoUsd = n; d.dolar.fonteSaldo = 'Editado em ' + new Date().toLocaleDateString('pt-BR');
    await salvarRender('Saldo em dólar salvo.');
  }); return false; },
  novoAnoDolar: (d) => { const h = d.dolar.historico; formulario('Fechamento de ano', [
    { nome: 'ano', rotulo: 'Ano', tipo: 'numero', valor: h.at(-1).ano + 1 },
    { nome: 'usd', rotulo: 'Saldo em US$ no fim do ano', tipo: 'numero', valor: num(d.dolar.saldoUsd, 0) },
    { nome: 'cot', rotulo: 'Cotação média anual (média das 12 médias mensais)', tipo: 'numero' },
  ], async (v) => {
    const ano = +v.ano, usd = C.lerNumero(v.usd), cot = C.lerNumero(v.cot);
    if (!(ano > 2000) || !(usd > 0) || !(cot > 0)) return 'Confira ano, saldo e cotação.';
    const ex = h.find((x) => x.ano === ano); const reg = { ano, usd, cotacaoMedia: cot, valorBrl: Math.round(usd * cot * 100) / 100 };
    if (ex) Object.assign(ex, reg); else h.push(reg);
    h.sort((a, b) => a.ano - b.ano);
    await salvarRender('Ano lançado.');
  }); return false; },
  lifeIdade: (d) => { formulario('Idade atual', [{ nome: 'idade', rotulo: 'Idade', tipo: 'numero', valor: d.config.lifeIdadeAtual }], async (v) => {
    const n = parseInt(v.idade, 10); if (!(n >= 18 && n <= 100)) return 'Idade inválida.';
    d.config.lifeIdadeAtual = n; await salvarRender('Idade salva.');
  }); return false; },
  salvarCfg: async (d) => {
    const g = (id) => document.querySelector(`[data-cfg="${id}"]`).value.trim();
    const p = (id) => C.lerNumero(g(id)) / 100;
    Object.assign(d.config, { taxasManual: g('taxasManual') === '1', csvB3Url: g('csvB3Url'), brapiToken: g('brapiToken'), coingeckoKey: g('coingeckoKey'), cdi: p('cdi'), selic: p('selic'), ipca: p('ipca'), limiteBanco: C.lerNumero(g('limiteBanco')) });
    await salvarRender('Ajustes salvos.');
    return false;
  },
};
