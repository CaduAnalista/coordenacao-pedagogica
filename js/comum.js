// O que as páginas do sistema usam em comum.
export const $ = (id) => document.getElementById(id);

// Muda a cada entrada e saída: resposta do banco que chega atrasada, de outra vez, é ignorada.
export const entrada = { vez: 0 };

// ---------- Datas ----------
export const chave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const deChave = (c) => { const [a, m, d] = c.split('-').map(Number); return new Date(a, m - 1, d); };
export const somar = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const formato = (d, opcoes) => new Intl.DateTimeFormat('pt-BR', opcoes).format(d);
export const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
export const hojeChave = () => chave(new Date());

// Preferências de tela deste navegador. Nunca guardar aqui nada do que a pessoa escreve.
export function lembrar(nome, valor) {
  try {
    if (valor === undefined) return localStorage.getItem(nome);
    localStorage.setItem(nome, valor);
  } catch { /* sem memória no navegador: fica o padrão */ }
  return null;
}

// ---------- Recados ----------
let relogio;
export function recado(texto, { problema = false, acao, aoTocar } = {}) {
  clearTimeout(relogio);
  $('recado-texto').textContent = texto;
  $('recado').classList.toggle('problema', problema);
  $('recado-acao').hidden = !acao;
  $('recado-acao').textContent = acao ?? '';
  $('recado-acao').onclick = () => { $('recado').hidden = true; aoTocar?.(); };
  $('recado').hidden = false;
  if (!(problema && acao)) relogio = setTimeout(() => { $('recado').hidden = true; }, 8000);
}

export function limparRecado() {
  clearTimeout(relogio);
  $('recado').hidden = true;
  $('recado-texto').textContent = '';
  $('recado-acao').onclick = null;
}

const PRAZO = 6000;
// Pedidos em andamento, para cancelar todos quando a pessoa sair, menos os marcados com "terminar".
const pendentes = new Set();
export async function pedir(consulta, { terminar = false } = {}) {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), PRAZO);
  if (!terminar) pendentes.add(controle);
  try {
    const { data, error } = await consulta.abortSignal(controle.signal);
    return error ? { falhou: true } : { data };
  } catch {
    return { falhou: true };
  } finally {
    clearTimeout(limite);
    pendentes.delete(controle);
  }
}

export function cancelarPedidos() {
  pendentes.forEach((controle) => controle.abort());
}

// ---------- Elementos ----------
export function el(tag, texto = '', classe = '') {
  return Object.assign(document.createElement(tag), { textContent: texto, className: classe });
}
