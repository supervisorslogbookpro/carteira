// Inicia o app: carrega os dados do aparelho, desenha a tela da rota (#total, #dolar...)
// e liga os botões.
import * as DB from './db.js';
import * as T from './telas.js';
import { atualizar, horaCotacao } from './cotacoes.js';
import { aviso } from './ui.js';
import { brl, lerNumero, cotacaoDolar, normalizarTickers } from './calculos.js';

let dados = null;
const tela = document.getElementById('tela');
const ROTAS = { total: T.total, evolucao: T.evolucao, objetivo: T.objetivo, dolar: T.dolar, rf: T.rendaFixa, rv: T.rendaVariavel, cripto: T.cripto, life: T.life, ajustes: T.ajustes };

function rotaAtual() {
  const r = location.hash.replace('#', '');
  return ROTAS[r] ? r : 'total';
}

function render(manterRolagem = true) {
  const y = window.scrollY;
  const rota = rotaAtual();
  tela.innerHTML = dados ? ROTAS[rota](dados) : T.boasVindas();
  document.querySelectorAll('.barra a').forEach((a) => a.classList.toggle('ativa', a.dataset.rota === rota || ((rota === 'evolucao' || rota === 'objetivo') && a.dataset.rota === 'total')));
  if (manterRolagem) window.scrollTo(0, y);
  statusRede();
}

async function salvarERender(msg) {
  await DB.salvar(dados);
  render();
  if (msg) aviso(msg);
}
T.ligar(salvarERender);

function statusRede() {
  const el = document.getElementById('status-rede');
  const ult = dados && dados.cotacoes && dados.cotacoes.ultimaAtualizacao;
  el.className = 'rede ' + (navigator.onLine ? 'on' : 'off');
  el.textContent = (navigator.onLine ? 'Online' : 'Offline') + (ult ? ' · cotações de ' + horaCotacao(ult) : '');
}

async function atualizarCotacoes(incluirB3, mostrar) {
  if (!dados) return;
  const r = await atualizar(dados, incluirB3);
  await DB.salvar(dados);
  render();
  if (mostrar) aviso(r.msg);
}

// ---------- backup ----------
function exportar() {
  const blob = new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const hj = new Date(); a.download = `carteira-backup-${hj.getFullYear()}-${String(hj.getMonth() + 1).padStart(2, '0')}-${String(hj.getDate()).padStart(2, '0')}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  aviso('Backup exportado. Guarde o arquivo no Google Drive.');
}

function importar() {
  const input = document.getElementById('arquivo');
  input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (obj.tipo === 'atualizacao-rf') {          // só atualiza valores atuais, sem apagar nada
        if (!dados) { aviso('Importe primeiro a carteira-inicial.json.'); return; }
        let n = 0, novos = 0;
        for (const it of obj.itens || []) {
          const t = dados.rendaFixa.find((x) => x.id === it.id);
          if (t) { t.valorAtual = it.valorAtual; t.valorAtualData = it.valorAtualData; n++; }
        }
        for (const t of obj.novos || []) if (!dados.rendaFixa.some((x) => x.id === t.id)) { dados.rendaFixa.push(t); novos++; }
        await DB.salvar(dados);
        render(false);
        aviso(`Valores do banco aplicados em ${n} títulos` + (novos ? ` · ${novos} título novo` : '') + '.');
        return;
      }
      const erro = DB.validar(obj);
      if (erro) { aviso(erro); return; }
      if (dados && !confirm('Substituir todos os dados deste aparelho pelos do arquivo?')) return;
      obj.cotacoes = obj.cotacoes || {};
      dados = normalizarTickers(obj);
      await DB.salvar(dados);
      location.hash = '#total';
      render(false);
      aviso('Dados importados.');
      atualizarCotacoes(false, false);
    } catch (e) { aviso('Não foi possível ler o arquivo: ' + e.message); }
  };
  input.click();
}

// ---------- cliques ----------
tela.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-acao]');
  if (!el) return;
  const acao = el.dataset.acao;
  if (acao === 'exportar') return exportar();
  if (acao === 'importar') return importar();
  if (acao === 'atualizarTudo') return atualizarCotacoes(true, true);
  if (acao === 'apagarTudo') {
    if (confirm('Apagar TODOS os dados deste aparelho? Exporte um backup antes.') && confirm('Tem certeza? Isto não pode ser desfeito.')) {
      await DB.apagarTudo(); dados = null; render(false); aviso('Dados apagados.');
    }
    return;
  }
  const fn = T.ACOES[acao];
  if (!fn) return;
  const r = await fn(dados, el);
  if (r !== false) render();
});

// conversor de dólar
tela.addEventListener('input', (e) => {
  if (!e.target.matches('[data-conv]')) return;
  const v = lerNumero(e.target.value) || 0;
  const out = document.getElementById('convRes');
  if (out) out.textContent = '= ' + brl(v * cotacaoDolar(dados).v);
});

document.getElementById('btn-atualizar').addEventListener('click', () => {
  if (!navigator.onLine) return aviso('Sem internet: usando as últimas cotações salvas.');
  aviso('Atualizando cotações...');
  atualizarCotacoes(true, true);
});

window.addEventListener('hashchange', () => {
  const dlg = document.getElementById('dialogo');
  if (dlg.open) dlg.close();
  render(false); window.scrollTo(0, 0);
});
window.addEventListener('online', () => { statusRede(); atualizarCotacoes(false, false); });
window.addEventListener('offline', statusRede);

// ---------- início ----------
(async () => {
  try { dados = normalizarTickers(await DB.carregar()); } catch (e) { dados = null; }
  render(false);
  if (dados) atualizarCotacoes(false, false);
  setInterval(() => { if (dados && navigator.onLine && !document.hidden) atualizarCotacoes(false, false); }, 5 * 60 * 1000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
