// Menu e tela inicial, a agenda. O banco só entrega as linhas de quem está logado (RLS).
import { supabase } from './acesso.js';
import { $, cancelarPedidos, chave, deChave, el, entrada, formato, hojeChave, lembrar, limparRecado, maiuscula, pedir, recado, somar } from './comum.js';
import { fecharEvolucao, mostrarEvolucao } from './evolucao.js';

const CAMPOS = 'id, texto, dia, hora, feita';

let notas = new Map(); // id → anotação já carregada
let escolhido = new Date();
let visao = 'mes';
let carregadoEm = '';
let pagina = 'agenda';

// ---------- Datas ----------
// Semanas completas, de domingo a sábado
function diasVisiveis() {
  if (visao === 'semana') {
    const domingo = somar(escolhido, -escolhido.getDay());
    return Array.from({ length: 7 }, (_, i) => somar(domingo, i));
  }
  const primeiro = new Date(escolhido.getFullYear(), escolhido.getMonth(), 1);
  const ultimo = new Date(escolhido.getFullYear(), escolhido.getMonth() + 1, 0);
  const inicio = somar(primeiro, -primeiro.getDay());
  const total = Math.ceil((primeiro.getDay() + ultimo.getDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => somar(inicio, i));
}

const horaCurta = (hora) => {
  const [h, m] = hora.split(':');
  return `${Number(h)}h${m === '00' ? '' : m}`;
};
const ordem = (a, b) => a.dia.localeCompare(b.dia) || (a.hora ?? '99').localeCompare(b.hora ?? '99');
const doDia = (c) => [...notas.values()].filter((n) => n.dia === c).sort(ordem);

// ---------- Desenho ----------
function tituloDoPeriodo(dias) {
  if (visao === 'mes') return maiuscula(formato(escolhido, { month: 'long', year: 'numeric' }));
  const [a, b] = [dias[0], dias[6]];
  const mes = (d) => formato(d, { month: 'long' });
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} a ${b.getDate()} de ${mes(b)}`
    : `${a.getDate()} de ${mes(a)} a ${b.getDate()} de ${mes(b)}`;
}

function desenharCasa(d) {
  const c = chave(d);
  const lista = doDia(c);
  const casa = el('div', '', `casa d${d.getDay()}`);
  const botao = el('button');
  const numero = el('span', String(d.getDate()), 'numero');
  const quantas = lista.length ? `, ${lista.length} ${lista.length === 1 ? 'anotação' : 'anotações'}` : '';
  casa.classList.toggle('fora', visao === 'mes' && d.getMonth() !== escolhido.getMonth());
  casa.classList.toggle('folgada', lista.length === 1);
  casa.classList.toggle('hoje', c === hojeChave());
  casa.classList.toggle('escolhida', c === chave(escolhido));
  numero.dataset.nome = formato(d, { weekday: 'short' }).replace('.', '');
  botao.type = 'button';
  botao.dataset.dia = c;
  botao.tabIndex = c === chave(escolhido) ? 0 : -1;
  botao.setAttribute('aria-pressed', String(c === chave(escolhido)));
  botao.setAttribute('aria-label', formato(d, { weekday: 'long', day: 'numeric', month: 'long' }) + quantas);
  if (c === hojeChave()) botao.setAttribute('aria-current', 'date');
  casa.append(numero);
  const cabem = visao === 'semana' ? 10 : lista.length > 3 ? 2 : 3;
  lista.slice(0, cabem).forEach((nota) => {
    const item = el('span', '', nota.feita ? 'item feita' : 'item');
    if (nota.hora) item.append(el('b', horaCurta(nota.hora)), ' ');
    item.append(nota.texto);
    casa.append(item);
  });
  if (lista.length > cabem) casa.append(el('span', `+${lista.length - cabem}`, 'mais'));
  casa.append(botao);
  return casa;
}

function desenharCalendario() {
  const dias = diasVisiveis();
  const passo = visao === 'mes' ? 'mês' : 'semana';
  $('periodo').textContent = tituloDoPeriodo(dias);
  $('ver-mes').setAttribute('aria-pressed', String(visao === 'mes'));
  $('ver-semana').setAttribute('aria-pressed', String(visao === 'semana'));
  $('anterior').setAttribute('aria-label', visao === 'mes' ? 'Mês anterior' : 'Semana anterior');
  $('seguinte').setAttribute('aria-label', visao === 'mes' ? 'Próximo mês' : 'Próxima semana');
  $('grade').className = `grade ${passo === 'mês' ? 'mes' : 'semana'}`;
  $('nomes').replaceChildren(...dias.slice(0, 7).map((d) => el('span', formato(d, { weekday: 'short' }).replace('.', ''), `d${d.getDay()}`)));
  $('grade').replaceChildren(...dias.map(desenharCasa));
}

function linhaDaNota(nota, comData) {
  const li = el('li');
  const rotulo = el('label');
  const caixa = el('input');
  const texto = el('span', '', 'texto');
  const apagador = el('button', '×', 'apagar');
  caixa.type = 'checkbox';
  caixa.checked = nota.feita;
  caixa.onchange = () => marcar(nota, caixa);
  if (nota.hora) texto.append(el('b', horaCurta(nota.hora)), ' ');
  texto.append(nota.texto);
  if (comData) texto.append(el('span', formato(deChave(nota.dia), { day: 'numeric', month: 'short' }).replace('.', ''), 'atraso'));
  apagador.type = 'button';
  apagador.setAttribute('aria-label', `Apagar: ${nota.texto}`);
  apagador.onclick = () => apagar(nota, apagador);
  rotulo.append(caixa, texto);
  li.append(rotulo, apagador);
  return li;
}

function desenharDia() {
  const c = chave(escolhido);
  const hoje = hojeChave();
  const lista = doDia(c);
  const atrasadas = c === hoje ? [...notas.values()].filter((n) => n.dia < hoje && !n.feita).sort(ordem) : [];
  $('dia-titulo').textContent = c === hoje ? 'Hoje' : maiuscula(formato(escolhido, { weekday: 'long', day: 'numeric', month: 'long' }));
  $('tarefas').replaceChildren(...lista.map((n) => linhaDaNota(n)));
  if (!lista.length) $('tarefas').append(el('li', 'Nada anotado neste dia.', 'vazio'));
  $('atrasadas').replaceChildren(...atrasadas.map((n) => linhaDaNota(n, true)));
  $('atrasadas-parte').hidden = !atrasadas.length;
  const feitas = lista.filter((n) => n.feita).length;
  $('placar').textContent = !lista.length ? '' : feitas === lista.length ? 'Tudo feito!' : `${feitas} de ${lista.length} feitas`;
}

function desenharTopo() {
  const agora = new Date();
  const evolucao = pagina === 'evolucao';
  $('saudacao').textContent = evolucao ? 'Evolução' : agora.getHours() < 12 ? 'Bom dia!' : agora.getHours() < 18 ? 'Boa tarde!' : 'Boa noite!';
  $('data').textContent = evolucao ? 'Leitura e escrita, de 1 a 5' : maiuscula(formato(agora, { weekday: 'long', day: 'numeric', month: 'long' }));
}

function desenhar() {
  desenharTopo();
  desenharCalendario();
  desenharDia();
}

// ---------- Andar pelo calendário ----------
async function irPara(dia, { focar = false } = {}) {
  const antes = diasVisiveis().map(chave).join();
  escolhido = dia;
  desenhar();
  if (focar) $('grade').querySelector('[tabindex="0"]')?.focus();
  if (diasVisiveis().map(chave).join() === antes) return;
  const minha = entrada.vez;
  if (await carregar() && minha === entrada.vez) redesenharSemPerderFoco();
}

function redesenharSemPerderFoco() {
  const noCalendario = $('grade').contains(document.activeElement);
  desenhar();
  if (noCalendario) $('grade').querySelector('[tabindex="0"]')?.focus();
}

function andar(sentido) {
  if (visao === 'semana') return irPara(somar(escolhido, 7 * sentido));
  const ultimo = new Date(escolhido.getFullYear(), escolhido.getMonth() + sentido + 1, 0).getDate();
  return irPara(new Date(escolhido.getFullYear(), escolhido.getMonth() + sentido, Math.min(escolhido.getDate(), ultimo)));
}

async function mudarVisao(nova) {
  if (nova === visao) return;
  visao = nova;
  lembrar('agenda-visao', nova);
  desenhar();
  const minha = entrada.vez;
  if (await carregar() && minha === entrada.vez) desenhar();
}

$('anterior').addEventListener('click', () => andar(-1));
$('seguinte').addEventListener('click', () => andar(1));
$('ir-hoje').addEventListener('click', () => irPara(new Date()));
$('ver-mes').addEventListener('click', () => mudarVisao('mes'));
$('ver-semana').addEventListener('click', () => mudarVisao('semana'));
$('grade').addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-dia]');
  if (!botao) return;
  irPara(deChave(botao.dataset.dia), { focar: true });
  if (celular.matches) $('dia-titulo').scrollIntoView({ block: 'nearest' });
});
$('grade').addEventListener('keydown', (evento) => {
  const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[evento.key];
  if (!passo || !evento.target.dataset.dia) return;
  evento.preventDefault();
  irPara(somar(escolhido, passo), { focar: true });
});

// ---------- Banco ----------
let ultimoPedido = 0;
let mudancas = 0; // cresce a cada anotação criada, marcada ou apagada

// Traz o período à mostra e as pendências antigas. Devolve true se há o que redesenhar.
async function carregar() {
  const minha = entrada.vez;
  const pedido = ultimoPedido += 1;
  const antes = mudancas;
  const hoje = hojeChave();
  const dias = diasVisiveis();
  const [de, ate] = [chave(dias[0]), chave(dias.at(-1))];
  $('grade').setAttribute('aria-busy', 'true');
  const [periodo, antigas] = await Promise.all([
    pedir(supabase.from('anotacoes').select(CAMPOS).gte('dia', de).lte('dia', ate).order('criada_em').limit(1000)),
    pedir(supabase.from('anotacoes').select(CAMPOS).eq('feita', false).lt('dia', hoje).order('dia', { ascending: false }).limit(100)),
  ]);
  if (minha !== entrada.vez || pedido !== ultimoPedido) return false;
  if (mudancas !== antes) return carregar(); // a resposta pode ser de antes da mudança
  $('grade').removeAttribute('aria-busy');
  if (periodo.falhou || antigas.falhou) {
    recado('Não consegui abrir suas anotações.', { problema: true, acao: 'Tentar de novo', aoTocar: async () => { if (await carregar()) desenhar(); } });
    return false;
  }
  notas.forEach((n, id) => { if ((n.dia >= de && n.dia <= ate) || (n.dia < hoje && !n.feita)) notas.delete(id); });
  [...antigas.data, ...periodo.data].forEach((n) => notas.set(n.id, n));
  carregadoEm = hoje;
  return true;
}

async function guardar(nota) {
  const minha = entrada.vez;
  const { data, falhou } = await pedir(supabase.from('anotacoes').insert(nota).select(CAMPOS).single());
  if (minha !== entrada.vez) return null;
  if (falhou) return false;
  mudancas += 1;
  notas.set(data.id, data);
  desenhar();
  return true;
}

async function marcar(nota, caixa) {
  const minha = entrada.vez;
  const feita = caixa.checked;
  caixa.disabled = true;
  const { data, falhou } = await pedir(supabase.from('anotacoes').update({ feita }).eq('id', nota.id).select('id'));
  if (minha !== entrada.vez) return;
  caixa.disabled = false;
  if (falhou || !data.length) {
    caixa.checked = !feita;
    recado('Não consegui guardar. Tente de novo.', { problema: true });
    return;
  }
  mudancas += 1;
  notas.set(nota.id, { ...nota, feita });
  const lista = caixa.closest('ul').id;
  const posicao = [...$(lista).querySelectorAll('input')].indexOf(caixa);
  desenhar();
  ($(lista).querySelectorAll('input')[posicao] ?? $('nota')).focus({ preventScroll: true });
}

async function apagar(nota, botao) {
  const minha = entrada.vez;
  botao.disabled = true;
  const { falhou } = await pedir(supabase.from('anotacoes').delete().eq('id', nota.id));
  if (minha !== entrada.vez) return;
  if (falhou) {
    botao.disabled = false;
    recado('Não consegui apagar. Tente de novo.', { problema: true });
    return;
  }
  const { texto, dia, hora, feita } = notas.get(nota.id) ?? nota;
  mudancas += 1;
  notas.delete(nota.id);
  desenhar();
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
    const minha = entrada.vez;
    const guardou = await enviar(texto);
    form.removeAttribute('aria-busy');
    ocupado = false;
    if (minha !== entrada.vez) return;
    if (guardou) campo.value = '';
    else recado('Não consegui guardar. O que você escreveu continua aqui: tente de novo.', { problema: true });
    campo.focus();
  });
}

aoEnviar($('form-nota'), $('nota'), async (texto) => {
  const guardou = await guardar({ texto, dia: chave(escolhido), hora: $('hora').value || null });
  if (guardou) $('hora').value = '';
  return guardou;
});

// ---------- Menu: no computador minimiza e lembra a escolha; no celular abre por cima da tela ----------
const tela = $('tela');
const celular = matchMedia('(max-width: 860px)');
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
  if (sim) $('menu').querySelector('[aria-current]').focus();
  else $('abrir-menu').focus({ preventScroll: true });
}
function ajustarMenu() {
  tela.classList.remove('menu-aberto');
  $('abrir-menu').setAttribute('aria-expanded', 'false');
  minimizar(!celular.matches && lembrar('menu-minimizado') === '1');
}
celular.addEventListener('change', ajustarMenu);
ajustarMenu();
$('recolher').addEventListener('click', () => {
  if (celular.matches) { abrirMenu(false); return; }
  const sim = !tela.classList.contains('minimizado');
  minimizar(sim);
  lembrar('menu-minimizado', sim ? '1' : '0');
});
$('abrir-menu').addEventListener('click', () => abrirMenu(true));
$('cortina').addEventListener('click', () => abrirMenu(false));

// ---------- Páginas do menu ----------
function mostrarPagina(nome) {
  pagina = nome;
  desenharTopo();
  $('menu').querySelectorAll('[data-pagina]').forEach((link) => {
    const atual = link.dataset.pagina === nome;
    if (atual) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    $(link.dataset.pagina).hidden = !atual;
  });
  $('proxima').scrollTo({ top: 0 });
  if (nome === 'evolucao') mostrarEvolucao();
}
$('menu').addEventListener('click', (evento) => {
  const link = evento.target.closest('[data-pagina]');
  if (!link) return;
  evento.preventDefault();
  mostrarPagina(link.dataset.pagina);
  if (celular.matches) abrirMenu(false);
});
addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && tela.classList.contains('menu-aberto')) abrirMenu(false);
});

// ---------- Entrada e saída ----------
let aberto = false;

export async function abrirCaderno() {
  entrada.vez += 1;
  notas = new Map();
  escolhido = new Date();
  visao = lembrar('agenda-visao') === 'semana' ? 'semana' : 'mes';
  mostrarPagina('agenda');
  await carregar();
  aberto = true;
  desenhar();
}

// Ao sair, nada do que foi escrito fica na tela, e o que estava a caminho é cancelado.
export function fecharCaderno() {
  entrada.vez += 1;
  aberto = false;
  cancelarPedidos();
  limparRecado();
  const ultimasNotas = fecharEvolucao();
  mostrarPagina('agenda');
  notas = new Map();
  carregadoEm = '';
  ['grade', 'tarefas', 'atrasadas'].forEach((id) => $(id).replaceChildren());
  ['placar', 'dia-titulo', 'periodo'].forEach((id) => { $(id).textContent = ''; });
  $('atrasadas-parte').hidden = true;
  $('grade').removeAttribute('aria-busy');
  $('form-nota').reset();
  ajustarMenu();
  return ultimasNotas;
}

// Quem deixa a tela aberta de um dia para o outro encontra o dia certo ao voltar.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !aberto || carregadoEm === hojeChave()) return;
  escolhido = new Date();
  desenhar();
  if (await carregar() && aberto) desenhar();
});
