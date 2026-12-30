// Linha do tempo: os marcos que a própria pessoa traça, independentes da agenda, com aviso.
import { supabase } from './acesso.js';
import { $, chave, deChave, el, entrada, formato, hojeChave, maiuscula, pedir, recado, somar } from './comum.js';

const CAMPOS = 'id, titulo, detalhe, dia, cor, avisar_dias, adiado_ate, concluido';
const SVG = 'http://www.w3.org/2000/svg';

let marcos = new Map();
let meses = 1; // 1, 3 ou 6: sempre começa no mensal
let inicio = new Date();
let editando = null;
let falhouAoAbrir = false;

const primeiroDia = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const somarMeses = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
// Conta dias de calendário, sem se perder com horário de verão.
const diasEntre = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const ordem = (a, b) => a.dia.localeCompare(b.dia) || a.titulo.localeCompare(b.titulo);
const dataCurta = (d) => formato(d, { day: 'numeric', month: 'short' }).replace('.', '');

// ---------- Avisos ----------
const faltam = (marco) => diasEntre(new Date(), deChave(marco.dia));
function precisaAvisar(marco) {
  return !marco.concluido && marco.avisar_dias !== null && faltam(marco) <= marco.avisar_dias
    && !(marco.adiado_ate && marco.adiado_ate > hojeChave());
}
function quandoE(marco) {
  const n = faltam(marco);
  if (n === 0) return 'É hoje';
  if (n === 1) return 'É amanhã';
  if (n > 1) return `Faltam ${n} dias`;
  return n === -1 ? 'Era ontem' : `Passou há ${-n} dias`;
}

function botao(texto, fazer, nome) {
  const b = el('button', texto);
  b.type = 'button';
  if (nome) b.setAttribute('aria-label', nome);
  b.onclick = () => fazer(b);
  return b;
}

function desenharAvisos() {
  const lista = [...marcos.values()].filter(precisaAvisar).sort(ordem);
  $('lembretes').hidden = !lista.length;
  $('conta').hidden = !lista.length;
  $('conta').textContent = lista.length;
  $('conta').setAttribute('aria-label', `${lista.length} ${lista.length === 1 ? 'aviso' : 'avisos'}`);
  $('lembretes-lista').replaceChildren(...lista.map((marco) => {
    const li = el('li', '', `c${marco.cor}`);
    const texto = el('p');
    const acoes = el('div');
    texto.append(el('b', quandoE(marco)), ` ${marco.titulo} `, el('small', dataCurta(deChave(marco.dia))));
    acoes.append(
      botao('Ver', () => ver(marco), `Ver na linha do tempo: ${marco.titulo}`),
      botao('Lembrar amanhã', (b) => mudarRapido(marco, { adiado_ate: chave(somar(new Date(), 1)) }, b), `Lembrar amanhã: ${marco.titulo}`),
      botao('Já foi', (b) => mudarRapido(marco, { concluido: true }, b), `Já foi: ${marco.titulo}`),
    );
    li.append(texto, acoes);
    return li;
  }));
}

function ver(marco) {
  inicio = primeiroDia(deChave(marco.dia));
  $('lembretes').dispatchEvent(new CustomEvent('ver-marco'));
  $('marcos').querySelector(`[data-id="${CSS.escape(marco.id)}"]`)?.focus();
}

// ---------- Desenho da linha ----------
function periodo() {
  const fim = somarMeses(inicio, meses); // primeiro dia depois do período
  return { fim, dias: diasEntre(inicio, fim) };
}

function titulo() {
  const ultimo = somarMeses(inicio, meses - 1);
  const mes = (d) => formato(d, { month: 'long' });
  if (meses === 1) return maiuscula(formato(inicio, { month: 'long', year: 'numeric' }));
  return inicio.getFullYear() === ultimo.getFullYear()
    ? `${maiuscula(mes(inicio))} a ${mes(ultimo)} de ${ultimo.getFullYear()}`
    : `${maiuscula(mes(inicio))} de ${inicio.getFullYear()} a ${mes(ultimo)} de ${ultimo.getFullYear()}`;
}

function criarCartao(marco) {
  const li = el('li');
  const b = el('button', '', 'marco');
  b.type = 'button';
  b.dataset.id = marco.id;
  b.append(el('span', '', 'quando'), el('span', '', 'titulo'));
  b.onclick = () => abrirFicha(marcos.get(marco.id));
  li.append(b);
  return li;
}

function preencherCartao(li, marco) {
  const b = li.firstChild;
  const d = deChave(marco.dia);
  const atrasado = !marco.concluido && faltam(marco) < 0;
  b.className = `marco c${marco.cor}`;
  b.classList.toggle('concluido', marco.concluido);
  b.classList.toggle('atrasado', atrasado);
  b.children[0].textContent = `${formato(d, { weekday: 'short' }).replace('.', '')}, ${dataCurta(d)}`;
  b.children[1].textContent = marco.titulo;
  b.setAttribute('aria-label', [marco.titulo, formato(d, { weekday: 'long', day: 'numeric', month: 'long' }),
    marco.concluido ? 'já aconteceu' : quandoE(marco).toLowerCase(), marco.avisar_dias !== null && !marco.concluido ? 'com aviso' : ''].filter(Boolean).join(', '));
  b.classList.toggle('com-aviso', marco.avisar_dias !== null && !marco.concluido);
}

// Da direita para a esquerda: cada ramo sobe acima dos que vêm logo depois, e nenhum galho atravessa um cartão.
function distribuir(pontos, largura) {
  const lados = [[], []];
  for (let i = pontos.length - 1; i >= 0; i -= 1) {
    const ponto = pontos[i];
    const altura = (lado) => 1 + Math.max(0, ...lado.filter((p) => p.x < ponto.x + largura + 26).map((p) => p.nivel));
    const [cima, baixo] = lados.map(altura);
    ponto.lado = cima === baixo ? (i % 2) : Number(baixo < cima);
    ponto.nivel = Math.min(cima, baixo);
    lados[ponto.lado].push(ponto);
  }
}

function desenharRegua(x, dias) {
  const marcas = [];
  if (meses === 1) {
    for (let n = 0; n < dias; n += 1) {
      const d = somar(inicio, n);
      if (n === 0 || d.getDay() === 1) marcas.push([n, String(d.getDate())]);
    }
    if (marcas[1]?.[0] < 3) marcas.shift();
  } else {
    for (let m = 0; m < meses; m += 1) {
      const d = somarMeses(inicio, m);
      marcas.push([diasEntre(inicio, d), maiuscula(formato(d, { month: meses === 3 ? 'long' : 'short' }).replace('.', ''))]);
    }
  }
  $('regua').replaceChildren(...marcas.map(([n, nome]) => {
    const marca = el('span', nome);
    marca.style.left = `${x(n)}px`;
    return marca;
  }));
}

function desenharLinha() {
  if ($('linha').hidden) return;
  const { fim, dias } = periodo();
  const [de, ate] = [chave(inicio), chave(fim)];
  const lista = [...marcos.values()].filter((m) => m.dia >= de && m.dia < ate).sort(ordem);
  const largura = $('tracado').clientWidth;
  const emPe = largura < 640;
  const cartao = { 1: 178, 3: 168, 6: 168 }[meses];
  const altura = { 1: 66, 3: 66, 6: 50 }[meses];
  const degrau = altura + 14;
  const util = largura - cartao - 44;
  const x = (n) => 26 + (util * n) / dias;

  $('linha-periodo').textContent = titulo();
  $('escalas').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.meses) === meses)));
  $('tracado').classList.toggle('em-pe', emPe);
  $('tracado').classList.toggle('compacto', meses === 6);

  // Reaproveita os cartões para eles deslizarem quando o período muda.
  const antigos = new Map([...$('marcos').children].map((li) => [li.firstChild.dataset.id, li]));
  const itens = lista.map((marco) => {
    const li = antigos.get(marco.id) ?? criarCartao(marco);
    li.className = `c${marco.cor}`;
    preencherCartao(li, marco);
    return li;
  });
  const focado = document.activeElement?.dataset?.id;
  $('marcos').replaceChildren(...itens);
  if (focado) itens.find((li) => li.firstChild.dataset.id === focado)?.firstChild.focus({ preventScroll: true });

  const hoje = diasEntre(inicio, new Date());
  $('agora').hidden = hoje < 0 || hoje >= dias;
  $('ramos').replaceChildren();

  if (emPe) {
    $('tracado').style.height = '';
    $('regua').replaceChildren();
    itens.forEach((li) => { li.style.transform = ''; li.style.width = ''; });
    // "Hoje" entra na ordem certa entre os marcos.
    $('agora').style.transform = '';
    const depois = lista.findIndex((m) => m.dia >= hojeChave());
    itens.forEach((li, i) => { li.style.order = String(i * 2 + 1); });
    $('agora').style.order = String(depois < 0 ? lista.length * 2 : depois * 2);
  } else {
    const pontos = lista.map((marco) => ({ marco, x: x(diasEntre(inicio, deChave(marco.dia)) + 0.5) }));
    distribuir(pontos, cartao);
    const niveis = [0, 1].map((lado) => Math.max(1, ...pontos.filter((p) => p.lado === lado).map((p) => p.nivel)));
    const meio = 26 + niveis[0] * degrau;
    $('tracado').style.height = `${meio + 34 + niveis[1] * degrau + 14}px`;
    $('reta').style.top = `${meio}px`;
    desenharRegua(x, dias);
    $('agora').style.transform = `translate(${x(hoje + 0.5)}px, ${meio}px)`;
    // Perto do nome do mês, a etiqueta "Hoje" vai para o lado; o traço vermelho fica no dia certo.
    const doNome = x(hoje + 0.5) - x(diasEntre(inicio, primeiroDia(new Date())));
    const espaco = { 1: 0, 3: 112, 6: 76 }[meses];
    $('agora').style.setProperty('--desvio', `${Math.max(0, espaco - doNome)}px`);
    pontos.forEach((p, i) => {
      const alto = p.lado === 0;
      const centro = alto ? meio - p.nivel * degrau + altura / 2 : meio + 34 + p.nivel * degrau - altura / 2;
      const saida = alto ? meio - 1 : meio + 35;
      const ramo = document.createElementNS(SVG, 'path');
      const volta = alto ? 18 : -18;
      ramo.setAttribute('d', `M${p.x} ${saida}V${centro + volta}Q${p.x} ${centro} ${p.x + 20} ${centro}`);
      ramo.setAttribute('class', `c${p.marco.cor}`);
      const no = document.createElementNS(SVG, 'circle');
      Object.entries({ cx: p.x, cy: saida, r: 6, class: `c${p.marco.cor}` }).forEach(([k, v]) => no.setAttribute(k, v));
      $('ramos').append(ramo, no);
      itens[i].style.order = '';
      itens[i].style.width = `${cartao}px`;
      itens[i].style.transform = `translate(${p.x + 18}px, ${centro - altura / 2}px)`;
    });
  }
  desenharVazio(lista.length, ate);
}

function desenharVazio(quantos, ate) {
  const proximo = [...marcos.values()].filter((m) => m.dia >= ate).sort(ordem)[0];
  $('em-branco').hidden = quantos > 0;
  $('em-branco-texto').textContent = marcos.size
    ? 'Nada traçado neste período.'
    : 'A sua linha ainda está em branco. Comece pelo que você quer alcançar: uma entrega, um projeto, uma data que não pode passar.';
  $('em-branco-ir').hidden = !proximo;
  if (!proximo) return;
  $('em-branco-ir').textContent = `Ir para o próximo: ${proximo.titulo}`;
  $('em-branco-ir').onclick = () => { inicio = primeiroDia(deChave(proximo.dia)); desenharLinha(); };
}

function desenhar() {
  desenharAvisos();
  desenharLinha();
}

$('escalas').addEventListener('click', (evento) => {
  const n = Number(evento.target.closest('button')?.dataset.meses);
  if (n) { meses = n; desenharLinha(); }
});
$('linha-anterior').addEventListener('click', () => { inicio = somarMeses(inicio, -meses); desenharLinha(); });
$('linha-seguinte').addEventListener('click', () => { inicio = somarMeses(inicio, meses); desenharLinha(); });
$('linha-hoje').addEventListener('click', () => { inicio = primeiroDia(new Date()); desenharLinha(); });
let larguraAnterior = 0;
new ResizeObserver(([caixa]) => {
  if (Math.abs(caixa.contentRect.width - larguraAnterior) < 1) return; // só a largura interessa
  larguraAnterior = caixa.contentRect.width;
  desenharLinha();
}).observe($('tracado'));

// ---------- Ficha do marco ----------
function abrirFicha(marco = null) {
  if (ocupado) return;
  editando = marco;
  $('form-marco').reset();
  $('ficha-falha').textContent = '';
  $('ficha-titulo').textContent = marco ? 'Mudar marco' : 'Novo marco';
  $('marco-apagar').hidden = !marco;
  $('marco-feito-parte').hidden = !marco;
  const hoje = new Date();
  const padrao = hoje >= inicio && hoje < periodo().fim ? hoje : inicio;
  $('marco-titulo').value = marco?.titulo ?? '';
  $('marco-dia').value = marco?.dia ?? chave(padrao);
  $('marco-detalhe').value = marco?.detalhe ?? '';
  $('marco-avisar').value = marco ? String(marco.avisar_dias ?? '') : '3';
  $('marco-feito').checked = marco?.concluido ?? false;
  $('form-marco').elements.cor.value = String(marco?.cor ?? marcos.size % 5);
  $('ficha').showModal();
  $('marco-titulo').focus();
}
$('novo-marco').addEventListener('click', () => abrirFicha());

// Enquanto o banco responde, a ficha não fecha nem troca de marco.
let ocupado = false;
function fecharFicha() {
  if (!ocupado) $('ficha').close();
}
$('ficha-fechar').addEventListener('click', fecharFicha);
$('ficha').addEventListener('click', (evento) => { if (evento.target === $('ficha')) fecharFicha(); });
$('ficha').addEventListener('cancel', (evento) => { if (ocupado) evento.preventDefault(); });
$('ficha').addEventListener('close', () => $('form-marco').reset()); // nada escrito fica no formulário

async function comFichaOcupada(fazer) {
  if (ocupado) return;
  ocupado = true;
  $('form-marco').setAttribute('aria-busy', 'true');
  try {
    await fazer();
  } finally {
    $('form-marco').removeAttribute('aria-busy');
    ocupado = false;
  }
}

$('form-marco').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const texto = $('marco-titulo').value.trim();
  if (!texto) { $('ficha-falha').textContent = 'Escreva o que você quer marcar.'; $('marco-titulo').focus(); return; }
  const aviso = $('marco-avisar').value;
  const dados = {
    titulo: texto,
    detalhe: $('marco-detalhe').value.trim() || null,
    dia: $('marco-dia').value,
    cor: Number($('form-marco').elements.cor.value),
    avisar_dias: aviso === '' ? null : Number(aviso),
    concluido: $('marco-feito').checked,
  };
  comFichaOcupada(async () => {
    const minha = entrada.vez;
    const atual = editando;
    // Data ou aviso novo vale de novo, mesmo que o antigo tenha sido adiado.
    const novo = atual ? await gravar(atual.id, { ...dados, adiado_ate: null }) : await criar(dados);
    if (minha !== entrada.vez) return;
    if (!novo) { $('ficha-falha').textContent = 'Não consegui guardar. Tente de novo.'; return; }
    $('ficha').close();
    if (novo.dia < chave(inicio) || novo.dia >= chave(periodo().fim)) inicio = primeiroDia(deChave(novo.dia));
    desenhar();
    $('marcos').querySelector(`[data-id="${CSS.escape(novo.id)}"]`)?.focus();
  });
});

$('marco-apagar').addEventListener('click', () => comFichaOcupada(async () => {
  const minha = entrada.vez;
  const { id, titulo: t, detalhe, dia, cor, avisar_dias, concluido } = editando;
  const { falhou } = await pedir(supabase.from('marcos').delete().eq('id', id));
  if (minha !== entrada.vez) return;
  if (falhou) { $('ficha-falha').textContent = 'Não consegui apagar. Tente de novo.'; return; }
  marcos.delete(id);
  $('ficha').close();
  desenhar();
  recado('Marco apagado.', {
    acao: 'Desfazer',
    aoTocar: async () => {
      const voltou = await criar({ titulo: t, detalhe, dia, cor, avisar_dias, concluido });
      if (minha !== entrada.vez) return;
      if (voltou) desenhar(); else recado('Não consegui trazer de volta.', { problema: true });
    },
  });
}));

// ---------- Banco ----------
async function criar(dados) {
  const minha = entrada.vez;
  const { data, falhou } = await pedir(supabase.from('marcos').insert(dados).select(CAMPOS).single());
  if (falhou || minha !== entrada.vez) return null;
  marcos.set(data.id, data);
  return data;
}

async function gravar(id, dados) {
  const minha = entrada.vez;
  const { data, falhou } = await pedir(supabase.from('marcos').update(dados).eq('id', id).select(CAMPOS));
  if (falhou || !data.length || minha !== entrada.vez) return null;
  marcos.set(id, data[0]);
  return data[0];
}

async function mudarRapido(marco, dados, b) {
  const minha = entrada.vez;
  b.disabled = true;
  const novo = await gravar(marco.id, dados);
  if (minha !== entrada.vez) return;
  if (novo) { desenhar(); return; }
  b.disabled = false;
  recado('Não consegui guardar. Tente de novo.', { problema: true });
}

async function carregar() {
  const minha = entrada.vez;
  const { data, falhou } = await pedir(supabase.from('marcos').select(CAMPOS).order('dia').limit(1000));
  if (minha !== entrada.vez) return;
  falhouAoAbrir = Boolean(falhou);
  if (!falhou) marcos = new Map(data.map((m) => [m.id, m]));
  desenhar();
}

// ---------- Entrada e saída ----------
export async function abrirLinha() {
  marcos = new Map();
  meses = 1;
  inicio = primeiroDia(new Date());
  await carregar();
}

// Ao abrir a página, e quando o dia vira.
export function mostrarLinha() {
  desenhar();
  if (!falhouAoAbrir) return;
  $('em-branco').hidden = true;
  recado('Não consegui abrir a sua linha do tempo.', { problema: true, acao: 'Tentar de novo', aoTocar: carregar });
}

export function fecharLinha() {
  marcos = new Map();
  editando = null;
  falhouAoAbrir = false;
  if ($('ficha').open) $('ficha').close();
  $('form-marco').reset();
  $('ficha-falha').textContent = '';
  ['lembretes-lista', 'marcos', 'ramos', 'regua'].forEach((id) => $(id).replaceChildren());
  $('em-branco-ir').textContent = '';
  $('em-branco-ir').onclick = null;
  $('lembretes').hidden = true;
  $('conta').hidden = true;
}
