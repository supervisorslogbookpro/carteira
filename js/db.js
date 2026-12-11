// Guarda todos os dados da carteira no próprio aparelho (IndexedDB).
// Funciona offline. Os dados nunca vão para o GitHub.
const NOME = 'carteira-db';
const STORE = 'dados';
const CHAVE = 'carteira';

function abrir() {
  return new Promise((ok, erro) => {
    const req = indexedDB.open(NOME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

export async function carregar() {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const req = db.transaction(STORE).objectStore(STORE).get(CHAVE);
    req.onsuccess = () => ok(req.result || null);
    req.onerror = () => erro(req.error);
  });
}

export async function salvar(dados) {
  dados.atualizadoEm = new Date().toISOString();
  const db = await abrir();
  return new Promise((ok, erro) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(dados, CHAVE);
    tx.oncomplete = () => ok();
    tx.onerror = () => erro(tx.error);
  });
}

export async function apagarTudo() {
  const db = await abrir();
  return new Promise((ok) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(CHAVE);
    tx.oncomplete = () => ok();
  });
}

export function novoId(prefixo) {
  return prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Confere se um arquivo de backup tem o formato esperado.
export function validar(obj) {
  const listas = ['rendaFixa', 'acoes', 'fiis', 'proventos', 'resgates', 'cripto', 'life'];
  if (!obj || typeof obj !== 'object') return 'Arquivo vazio ou inválido.';
  for (const l of listas) if (!Array.isArray(obj[l])) return `Falta a lista "${l}" no arquivo.`;
  if (!obj.dolar || !obj.config) return 'Faltam os dados de dólar ou de configuração.';
  return null;
}
