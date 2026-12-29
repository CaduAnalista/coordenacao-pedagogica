// Tela inicial: o Caderno do dia. O banco só entrega as linhas de quem está logado (RLS).
import { supabase } from './acesso.js';

const $ = (id) => document.getElementById(id);
const CAMPOS = 'id, texto, dia, hora, feita';
const PRAZO = 6000;

let dias = [];
let anotacoes = [];
let carregadoEm = '';
// Muda a cada entrada e saída: resposta do banco que chega atrasada, de outra vez, é ignorada.
let vez = 0;

// ---------- Datas ----------
const chave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const formato = (d, opcoes) => new Intl.DateTimeFormat('pt-BR', opcoes).format(d);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
const hojeChave = () => chave(new Date());

// Hoje e os próximos quatro dias úteis
function calcularDias() {
  const lista = [new Date()];
  for (let d = lista[0]; lista.length < 5;) {
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    if (d.getDay() % 6) lista.push(d);
  }
  return lista;
}

const horaCurta = (hora) => {
  const [h, m] = hora.split(':');
  return `${Number(h)}h${m === '00' ? '' : m}`;
};
const ordem = (a, b) => a.dia.localeCompare(b.dia) || (a.hora ?? '99').localeCompare(b.hora ?? '99');

// ---------- Recados ----------
let relogio;
function recado(texto, { problema = false, acao, aoTocar } = {}) {
  clearTimeout(relogio);
  $('recado-texto').textContent = texto;
  $('recado').classList.toggle('problema', problema);
  $('recado-acao').hidden = !acao;
  $('recado-acao').textContent = acao ?? '';
  $('recado-acao').onclick = () => { $('recado').hidden = true; aoTocar?.(); };
  $('recado').hidden = false;
  if (!(problema && acao)) relogio = setTimeout(() => { $('recado').hidden = true; }, 8000);
}

async function pedir(consulta) {
  try {
    const { data, error } = await consulta.abortSignal(AbortSignal.timeout(PRAZO));
    return error ? { falhou: true } : { data };
  } catch {
    return { falhou: true };
  }
}

// ---------- Desenho ----------
function el(tag, texto = '', classe = '') {
  return Object.assign(document.createElement(tag), { textContent: texto, className: classe });
}

function botaoApagar(nota) {
  const botao = el('button', '×', 'apagar');
  botao.type = 'button';
  botao.setAttribute('aria-label', `Apagar: ${nota.texto}`);
  botao.onclick = () => apagar(nota, botao);
  return botao;
}

function desenharHoje() {
  const hoje = hojeChave();
  const lista = anotacoes.filter((n) => n.dia <= hoje).sort(ordem);
  $('tarefas').replaceChildren(...lista.map((nota) => {
    const li = el('li');
    const rotulo = el('label');
    const caixa = el('input');
    const texto = el('span', '', 'texto');
    caixa.type = 'checkbox';
    caixa.checked = nota.feita;
    caixa.onchange = () => marcar(nota, caixa);
    texto.append(el('span', nota.hora ? `${horaCurta(nota.hora)} ${nota.texto}` : nota.texto));
    if (nota.dia < hoje) {
      const [a, m, d] = nota.dia.split('-').map(Number);
      texto.append(el('b', `de ${formato(new Date(a, m - 1, d), { day: 'numeric', month: 'short' }).replace('.', '')}`, 'atraso'));
    }
    rotulo.append(caixa, texto);
    li.append(rotulo, botaoApagar(nota));
    return li;
  }));
  if (!lista.length) $('tarefas').append(el('li', 'Nada anotado para hoje. Que tal começar pela linha aí de cima?', 'vazio'));
  contar(lista);
}

function contar(lista) {
  const feitas = lista.filter((n) => n.feita).length;
  $('placar').textContent = !lista.length ? '' : feitas === lista.length ? 'Tudo feito!' : `${feitas} de ${lista.length} feitas`;
}

function desenharSemana() {
  $('semana').replaceChildren(...dias.map((d, i) => {
    const li = el('li', '', i ? '' : 'hoje');
    const dia = el('p', formato(d, { weekday: 'short' }).replace('.', ''), 'dia');
    const lista = el('ul');
    const doDia = anotacoes.filter((n) => n.dia === chave(d) && (i || n.hora)).sort(ordem);
    dia.append(el('b', String(d.getDate())));
    doDia.forEach((nota) => {
      const item = el('li');
      const texto = el('span');
      if (nota.hora) texto.append(el('b', horaCurta(nota.hora)), ' ');
      texto.append(nota.texto);
      item.append(texto);
      if (i) item.append(botaoApagar(nota));
      lista.append(item);
    });
    if (!doDia.length) lista.append(el('li', i ? 'Nada marcado' : 'Nada com hora marcada', 'livre'));
    li.append(dia, lista);
    return li;
  }));
}

function desenhar() {
  const agora = new Date();
  const escolhido = $('quando').value;
  dias = calcularDias();
  $('saudacao').textContent = agora.getHours() < 12 ? 'Bom dia!' : agora.getHours() < 18 ? 'Boa tarde!' : 'Boa noite!';
  $('data').textContent = maiuscula(formato(agora, { weekday: 'long', day: 'numeric', month: 'long' }));
  $('quando').replaceChildren(...dias.map((d, i) => new Option(i ? maiuscula(formato(d, { weekday: 'long' }).replace('-feira', '')) : 'Hoje', chave(d))));
  if (dias.some((d) => chave(d) === escolhido)) $('quando').value = escolhido;
  desenharHoje();
  desenharSemana();
}

// ---------- Ações ----------
async function carregar() {
  const minha = vez;
  dias = calcularDias();
  const hoje = chave(dias[0]);
  // Pendências antigas, mais tudo de hoje até o fim da semana mostrada
  const { data, falhou } = await pedir(supabase.from('anotacoes').select(CAMPOS)
    .or(`feita.eq.false,dia.gte.${hoje}`).lte('dia', chave(dias.at(-1))).order('criada_em').limit(500));
  if (minha !== vez) return;
  if (falhou) {
    recado('Não consegui abrir suas anotações.', { problema: true, acao: 'Tentar de novo', aoTocar: async () => { await carregar(); if (minha === vez) desenhar(); } });
    return;
  }
  anotacoes = data;
  carregadoEm = hoje;
}

async function guardar(nota) {
  const minha = vez;
  const { data, falhou } = await pedir(supabase.from('anotacoes').insert(nota).select(CAMPOS).single());
  if (minha !== vez) return null;
  if (falhou) return false;
  anotacoes.push(data);
  desenhar();
  return true;
}

async function marcar(nota, caixa) {
  const minha = vez;
  const feita = caixa.checked;
  caixa.disabled = true;
  const { data, falhou } = await pedir(supabase.from('anotacoes').update({ feita }).eq('id', nota.id).select('id'));
  if (minha !== vez) return;
  caixa.disabled = false;
  if (falhou || !data.length) {
    caixa.checked = !feita;
    recado('Não consegui guardar. Tente de novo.', { problema: true });
    return;
  }
  nota.feita = feita;
  contar(anotacoes.filter((n) => n.dia <= hojeChave()));
}

async function apagar(nota, botao) {
  const minha = vez;
  botao.disabled = true;
  const { falhou } = await pedir(supabase.from('anotacoes').delete().eq('id', nota.id));
  if (minha !== vez) return;
  if (falhou) {
    botao.disabled = false;
    recado('Não consegui apagar. Tente de novo.', { problema: true });
    return;
  }
  anotacoes = anotacoes.filter((n) => n.id !== nota.id);
  desenhar();
  const { texto, dia, hora, feita } = nota;
  recado('Anotação apagada.', {
    acao: 'Desfazer',
    aoTocar: async () => { if (await guardar({ texto, dia, hora, feita }) === false) recado('Não consegui trazer de volta.', { problema: true }); },
  });
  $('nota').focus({ preventScroll: true });
}

// Evita envio repetido e só limpa o campo depois de guardar.
function aoEnviar(form, campo, enviar) {
  let ocupado = false;
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const texto = campo.value.trim();
    if (!texto || ocupado) { campo.focus(); return; }
    ocupado = true;
    form.setAttribute('aria-busy', 'true');
    const minha = vez;
    const guardou = await enviar(texto);
    form.removeAttribute('aria-busy');
    ocupado = false;
    if (minha !== vez) return;
    if (guardou) campo.value = '';
    else recado('Não consegui guardar. O que você escreveu continua aqui: tente de novo.', { problema: true });
    campo.focus();
  });
}

aoEnviar($('form-nota'), $('nota'), async (texto) => {
  const guardou = await guardar({ texto, dia: $('quando').value, hora: $('hora').value || null });
  if (guardou) $('hora').value = '';
  return guardou;
});
aoEnviar($('form-ideia'), $('ideia'), async (texto) => {
  const minha = vez;
  const { falhou } = await pedir(supabase.from('ideias').insert({ texto }));
  if (!falhou && minha === vez) $('ok').textContent = 'Ideia guardada. Obrigada!';
  return !falhou;
});
$('ideia').addEventListener('input', () => { $('ok').textContent = ''; });

// ---------- Menu: no computador minimiza e lembra a escolha; no celular abre por cima da tela ----------
const tela = $('tela');
const celular = matchMedia('(max-width: 860px)');
function lembrarMenu(valor) {
  try {
    if (valor === undefined) return localStorage.getItem('menu-minimizado') === '1';
    localStorage.setItem('menu-minimizado', valor ? '1' : '0');
  } catch { /* sem memória no navegador: o menu começa aberto */ }
  return false;
}
function minimizar(sim) {
  const nome = sim ? 'Abrir menu' : 'Minimizar menu';
  tela.classList.toggle('minimizado', sim);
  $('recolher').setAttribute('aria-expanded', String(!sim));
  $('recolher').setAttribute('aria-label', nome);
  $('recolher').title = nome;
}
function abrirMenu(sim) {
  tela.classList.toggle('menu-aberto', sim);
  $('abrir-menu').setAttribute('aria-expanded', String(sim));
  if (sim) $('menu').querySelector('a').focus();
  else $('abrir-menu').focus({ preventScroll: true });
}
function ajustarMenu() {
  tela.classList.remove('menu-aberto');
  $('abrir-menu').setAttribute('aria-expanded', 'false');
  minimizar(!celular.matches && lembrarMenu());
}
celular.addEventListener('change', ajustarMenu);
ajustarMenu();
$('recolher').addEventListener('click', () => {
  if (celular.matches) { abrirMenu(false); return; }
  const sim = !tela.classList.contains('minimizado');
  minimizar(sim);
  lembrarMenu(sim);
});
$('abrir-menu').addEventListener('click', () => abrirMenu(true));
$('cortina').addEventListener('click', () => abrirMenu(false));
$('menu').querySelector('a').addEventListener('click', (evento) => {
  evento.preventDefault();
  if (celular.matches) abrirMenu(false);
  $('proxima').scrollTo({ top: 0 });
});
addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && tela.classList.contains('menu-aberto')) abrirMenu(false);
});

// ---------- Entrada e saída ----------
let aberto = false;

export async function abrirCaderno() {
  vez += 1;
  anotacoes = [];
  await carregar();
  aberto = true;
  desenhar();
}

// Ao sair, nada do que foi escrito fica na tela.
export function fecharCaderno() {
  vez += 1;
  aberto = false;
  anotacoes = [];
  carregadoEm = '';
  clearTimeout(relogio);
  $('recado').hidden = true;
  $('recado-texto').textContent = '';
  $('recado-acao').onclick = null;
  $('tarefas').replaceChildren();
  $('semana').replaceChildren();
  $('form-nota').reset();
  $('form-ideia').reset();
  $('ok').textContent = '';
  ajustarMenu();
}

// Quem deixa a tela aberta de um dia para o outro encontra o dia certo ao voltar.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !aberto || carregadoEm === hojeChave()) return;
  await carregar();
  if (aberto) desenhar();
});
