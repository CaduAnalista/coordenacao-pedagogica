// Evolução: turmas, alunos e notas de leitura e escrita. O banco só entrega as linhas de quem está logado (RLS).
import { supabase } from './acesso.js';
import { $, chave, deChave, el, entrada, formato, hojeChave, maiuscula, pedir, recado } from './comum.js';
import { desenharVisual, limparVisual } from './evolucao-visual.js';
import { TEMAS, arcoIris, botoesDasSemanas, mesDaSemana, nivel, nomeDaSemana, outroMes, porNome, semanaDeHoje, semanasDoMes } from './evolucao-notas.js';

const vazio = () => ({ turmas: [], alunos: [], notas: new Map(), observacoes: [] });
let dados = vazio(); // notas: "aluno|semana" → { leitura, escrita }
let carregado = false;
let modo = 'notas';
let turmaAtual = '';
let semana = semanaDeHoje();
let semanaAtual = semana; // para notar a virada da semana com a aba aberta

const chaveNota = (alunoId, qual) => `${alunoId}|${qual}`;
const alunosDa = (turmaId) => dados.alunos.filter((a) => a.turma_id === turmaId).sort(porNome);
const mesmoNome = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'accent' }) === 0;

function mudarMes(sentido) {
  [semana] = semanasDoMes(outroMes(mesDaSemana(semana), sentido));
  desenharNotas();
}

// ---------- Banco ----------
let mudancas = 0; // cresce a cada mudança feita na tela
let ultimoPedido = 0;

// O banco entrega no máximo mil linhas por vez.
async function trazerTudo(tabela, campos) {
  const linhas = [];
  for (;;) {
    const { data, falhou } = await pedir(supabase.from(tabela).select(campos).order('id').range(linhas.length, linhas.length + 999));
    if (falhou) return null;
    linhas.push(...data);
    if (data.length < 1000) return linhas;
  }
}

async function carregar() {
  const minha = entrada.vez;
  const pedido = ultimoPedido += 1;
  const antes = mudancas;
  const [turmas, alunos, notas, observacoes] = await Promise.all([
    trazerTudo('turmas', 'id, nome'), trazerTudo('alunos', 'id, nome, turma_id'),
    trazerTudo('notas', 'id, aluno_id, semana, leitura, escrita'), trazerTudo('observacoes', 'id, aluno_id, texto, dia'),
  ]);
  if (minha !== entrada.vez || pedido !== ultimoPedido) return;
  if (mudancas !== antes) { carregar(); return; } // a resposta pode ser de antes da mudança
  if (!turmas || !alunos || !notas || !observacoes) {
    if (!carregado) $('evo-espera').textContent = 'As turmas não abriram.';
    recado('Não consegui abrir as turmas.', { problema: true, acao: 'Tentar de novo', aoTocar: carregar });
    return;
  }
  dados = { turmas, alunos, observacoes, notas: new Map(notas.map((n) => [chaveNota(n.aluno_id, n.semana), { leitura: n.leitura, escrita: n.escrita }])) };
  filas.forEach((fila, k) => porNota(k, fila.nova)); // o que ainda está a caminho vale mais que a resposta
  carregado = true;
  desenhar();
}

// Ao tentar de novo o mesmo cadastro, o id é o mesmo: se o primeiro envio chegou ao banco, nada se repete.
const ids = new Map();
function criar(tabela, linhas) {
  const prontas = linhas.map((linha) => {
    const k = JSON.stringify([tabela, linha]);
    if (!ids.has(k)) ids.set(k, crypto.randomUUID());
    return { id: ids.get(k), ...linha };
  });
  return guardar(supabase.from(tabela).upsert(prontas, { onConflict: 'id', ignoreDuplicates: true }).select('id'))
    .then((r) => (r && !r.falhou ? { data: prontas } : r));
}

// Guarda, e devolve null se a pessoa saiu enquanto isso.
async function guardar(consulta) {
  const minha = entrada.vez;
  const resposta = await pedir(consulta);
  if (minha !== entrada.vez) return null;
  if (!resposta.falhou) mudancas += 1;
  return resposta;
}

// ---------- Desenho ----------
function desenhar() {
  const semTurma = carregado && !dados.turmas.length;
  $('evo-espera').hidden = carregado;
  $('evo-comeco').hidden = !semTurma;
  $('evo-notas').hidden = !carregado || semTurma || modo !== 'notas';
  $('evo-visual').hidden = !carregado || semTurma || modo !== 'visual';
  $('modo-notas').setAttribute('aria-pressed', String(modo === 'notas'));
  $('modo-visual').setAttribute('aria-pressed', String(modo === 'visual'));
  if (!carregado || semTurma) return;
  if (modo === 'notas') desenharNotas();
  else desenharVisual(dados);
}

function botao(texto, classe, aoTocar, rotulo) {
  const b = el('button', texto, classe);
  b.type = 'button';
  b.onclick = aoTocar;
  if (rotulo) b.setAttribute('aria-label', rotulo);
  return b;
}

function desenharNotas() {
  const turmas = [...dados.turmas].sort(porNome);
  if (!turmas.some((t) => t.id === turmaAtual)) turmaAtual = turmas[0].id;
  const turma = turmas.find((t) => t.id === turmaAtual);
  const alunos = alunosDa(turmaAtual);
  $('turmas').replaceChildren(...turmas.map((t) => {
    const b = botao(t.nome, '', () => { turmaAtual = t.id; desenharNotas(); $('turmas').querySelector('[aria-pressed="true"]').focus(); });
    b.setAttribute('aria-pressed', String(t.id === turmaAtual));
    return b;
  }), botao('+ Turma', 'nova', () => abrirTurma()));
  $('turma-titulo').textContent = turma.nome;
  $('mes-das-notas').textContent = maiuscula(formato(deChave(mesDaSemana(semana)), { month: 'long', year: 'numeric' }));
  $('semanas-notas').replaceChildren(...botoesDasSemanas(mesDaSemana(semana), semana, (nova) => {
    semana = nova;
    desenharNotas();
    $('semanas-notas').querySelector('[aria-pressed="true"]').focus();
  }));
  $('colunas').hidden = !alunos.length;
  $('alunos').replaceChildren(...alunos.map(linhaDoAluno));
  if (!alunos.length) $('alunos').append(el('li', 'Nenhum aluno nesta turma ainda. Toque em “Adicionar alunos”.', 'vazio'));
  desenharPlacar();
}

function desenharPlacar() {
  const alunos = alunosDa(turmaAtual);
  const prontos = alunos.filter((a) => { const n = dados.notas.get(chaveNota(a.id, semana)); return n?.leitura && n?.escrita; }).length;
  $('notas-placar').textContent = !alunos.length ? '' : prontos === alunos.length ? 'Todas as notas da semana lançadas!' : `${prontos} de ${alunos.length} com as duas notas`;
}

function linhaDoAluno(aluno) {
  const li = el('li');
  const quem = el('div', '', 'quem-e');
  const quantas = dados.observacoes.filter((o) => o.aluno_id === aluno.id).length;
  quem.append(
    el('strong', aluno.nome),
    botao(quantas ? `Anotações (${quantas})` : 'Anotar', '', () => abrirAnotacoes(aluno), `Anotações de ${aluno.nome}${quantas ? `: ${quantas}` : ''}`),
    botao('Editar', '', () => abrirAluno(aluno), `Editar ${aluno.nome}`),
  );
  li.append(quem, ...Object.keys(TEMAS).map((tema) => notaDoTema(aluno, tema)));
  return li;
}

function notaDoTema(aluno, tema) {
  const caixa = el('div', '', `tema ${tema}`);
  const mostrador = el('div', '', 'mostrador');
  const opcoes = el('div', '', 'opcoes-nota');
  const daSemana = semana;
  caixa.setAttribute('role', 'group');
  caixa.setAttribute('aria-label', `${TEMAS[tema]} de ${aluno.nome}`);
  const pintar = () => {
    const nota = dados.notas.get(chaveNota(aluno.id, daSemana))?.[tema] ?? null;
    mostrador.replaceChildren(arcoIris(nota), el('span', nota ? nivel(nota).nome : 'Sem nota'));
    [...opcoes.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === nota)));
  };
  for (let n = 1; n <= 5; n += 1) opcoes.append(botao(String(n), '', () => lancar(aluno, daSemana, tema, n), `${n}, ${nivel(n).nome}`));
  pintar();
  caixa.pintar = pintar;
  caixa.dataset.nota = `${chaveNota(aluno.id, daSemana)}|${tema}`;
  caixa.append(el('span', TEMAS[tema], 'nome-tema'), opcoes, mostrador);
  return caixa;
}

// A nota aparece na hora e é guardada em seguida, uma de cada vez. Tocar de novo na mesma nota tira.
const filas = new Map(); // "aluno|semana|tema" → notas que ainda estão a caminho do banco
function lancar(aluno, daSemana, tema, valor) {
  const minha = entrada.vez;
  const k = `${chaveNota(aluno.id, daSemana)}|${tema}`;
  const atual = dados.notas.get(chaveNota(aluno.id, daSemana))?.[tema] ?? null;
  const fila = filas.get(k) ?? { guardada: atual, fim: Promise.resolve(), versao: 0 };
  filas.set(k, fila);
  const versao = fila.versao += 1;
  const nova = atual === valor ? null : valor;
  fila.nova = nova;
  mudancas += 1;
  porNota(k, nova);
  repintar(k);
  fila.fim = fila.fim.then(async () => {
    if (versao !== fila.versao) return; // já houve outro toque: só o último vale
    // Esta gravação termina mesmo se a pessoa sair logo depois do toque.
    const { falhou } = await pedir(supabase.from('notas').upsert({ aluno_id: aluno.id, semana: daSemana, [tema]: nova }, { onConflict: 'aluno_id,semana' }).select('id'), { terminar: true });
    if (!falhou) fila.guardada = nova;
    if (versao !== fila.versao || minha !== entrada.vez) return;
    mudancas += 1;
    filas.delete(k);
    porNota(k, fila.guardada);
    repintar(k);
    if (falhou) recado(`Não consegui guardar: ${TEMAS[tema].toLowerCase()} de ${aluno.nome}, na ${nomeDaSemana(daSemana)}`, { problema: true });
  });
}
function porNota(k, valor) {
  const [alunoId, qual, tema] = k.split('|');
  const ficha = chaveNota(alunoId, qual);
  dados.notas.set(ficha, { leitura: null, escrita: null, ...dados.notas.get(ficha), [tema]: valor });
}
// Atualiza a nota que estiver à mostra agora, mesmo que a lista tenha sido refeita depois do toque.
function repintar(k) {
  if (modo === 'visual') { desenhar(); return; }
  [...$('alunos').querySelectorAll('.tema')].find((c) => c.dataset.nota === k)?.pintar();
  desenharPlacar();
}
addEventListener('beforeunload', (evento) => { if (filas.size) evento.preventDefault(); });

// ---------- Fichas ----------
const NAO_GUARDOU = 'Não consegui guardar. Tente de novo.';
const fichas = {};

// "guardar" devolve um texto quando algo impede, ou nada quando deu certo.
function prepararFicha(id, aoGuardar) {
  const ficha = $(id);
  const form = ficha.querySelector('form');
  const aviso = ficha.querySelector('.impedimento');
  let ocupado = false;
  const fechar = () => { if (!ocupado) ficha.close(); };
  const executar = async (tarefa) => {
    if (ocupado) return;
    const minha = entrada.vez;
    ocupado = true;
    aviso.textContent = '';
    form.setAttribute('aria-busy', 'true');
    const problema = await tarefa();
    form.removeAttribute('aria-busy');
    ocupado = false;
    if (minha !== entrada.vez) return;
    if (problema) aviso.textContent = problema;
    desenhar();
  };
  form.addEventListener('submit', (evento) => { evento.preventDefault(); executar(aoGuardar); });
  ficha.addEventListener('cancel', (evento) => { if (ocupado) evento.preventDefault(); });
  ficha.addEventListener('close', () => { form.reset(); aviso.textContent = ''; ids.clear(); desarmar(); });
  form.querySelector('[data-fechar]').addEventListener('click', fechar);
  fichas[id] = { executar, abrir: () => { aviso.textContent = ''; ficha.showModal(); }, fechar: () => ficha.close() };
}

// Apagar pede dois toques: o primeiro só pergunta.
let armado = null;
function desarmar() {
  if (armado) armado.botao.textContent = armado.texto;
  armado = null;
}
function apagarEmDoisToques(botaoDeApagar, pergunta, ficha, tarefa) {
  botaoDeApagar.addEventListener('click', () => {
    if (armado?.botao === botaoDeApagar) { desarmar(); fichas[ficha].executar(tarefa); return; }
    desarmar();
    armado = { botao: botaoDeApagar, texto: botaoDeApagar.textContent };
    botaoDeApagar.textContent = pergunta;
  });
}

let turmaAberta = null;
function abrirTurma(turma = null) {
  turmaAberta = turma;
  $('ficha-turma-titulo').textContent = turma ? 'Editar turma' : 'Nova turma';
  $('turma-nome').value = turma?.nome ?? '';
  $('apagar-turma').hidden = !turma;
  fichas['ficha-turma'].abrir();
}
prepararFicha('ficha-turma', async () => {
  const turma = turmaAberta;
  const nome = $('turma-nome').value.trim();
  if (!nome) return 'Escreva o nome da turma.';
  if (dados.turmas.some((t) => t.id !== turma?.id && mesmoNome(t.nome, nome))) return 'Já existe uma turma com este nome.';
  const r = turma
    ? await guardar(supabase.from('turmas').update({ nome }).eq('id', turma.id).select('id, nome'))
    : await criar('turmas', [{ nome }]);
  if (!r) return '';
  if (r.falhou) return NAO_GUARDOU;
  if (!r.data.length) return 'Esta turma não existe mais.';
  const [guardada] = r.data;
  dados.turmas = [...dados.turmas.filter((t) => t.id !== guardada.id), guardada];
  turmaAtual = guardada.id;
  if (!turma) modo = 'notas';
  fichas['ficha-turma'].fechar();
  return '';
});
apagarEmDoisToques($('apagar-turma'), 'Apagar mesmo?', 'ficha-turma', async () => {
  const turma = turmaAberta;
  if (alunosDa(turma.id).length) return 'Esta turma tem alunos. Mude os alunos de turma ou apague cada um antes.';
  const r = await guardar(supabase.from('turmas').delete().eq('id', turma.id));
  if (!r) return '';
  if (r.falhou) return 'Não consegui apagar. Tente de novo.';
  dados.turmas = dados.turmas.filter((t) => t.id !== turma.id);
  fichas['ficha-turma'].fechar();
  return '';
});

function abrirAlunos() {
  $('ficha-alunos-titulo').textContent = `Alunos para ${dados.turmas.find((t) => t.id === turmaAtual).nome}`;
  fichas['ficha-alunos'].abrir();
}
prepararFicha('ficha-alunos', async () => {
  const turmaId = turmaAtual;
  const nomes = $('alunos-nomes').value.split('\n').map((n) => n.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (!nomes.length) return 'Escreva pelo menos um nome.';
  if (nomes.length > 60) return 'São muitos de uma vez. Coloque até 60 por vez.';
  if (nomes.some((n) => n.length > 60)) return 'Há um nome comprido demais. Deixe um aluno em cada linha.';
  const jaTem = alunosDa(turmaId).map((a) => a.nome);
  const repetido = nomes.find((n, i) => [...jaTem, ...nomes.slice(0, i)].some((o) => mesmoNome(o, n)));
  if (repetido) return `“${repetido}” está repetido nesta turma. Mude a inicial para diferenciar.`;
  const r = await criar('alunos', nomes.map((nome) => ({ nome, turma_id: turmaId })));
  if (!r) return '';
  if (r.falhou) return NAO_GUARDOU;
  dados.alunos = [...dados.alunos.filter((a) => !r.data.some((n) => n.id === a.id)), ...r.data];
  fichas['ficha-alunos'].fechar();
  recado(r.data.length === 1 ? 'Aluno adicionado.' : `${r.data.length} alunos adicionados.`);
  return '';
});

let alunoAberto = null;
function abrirAluno(aluno) {
  alunoAberto = aluno;
  $('aluno-nome').value = aluno.nome;
  $('aluno-turma').replaceChildren(...[...dados.turmas].sort(porNome).map((t) => new Option(t.nome, t.id, false, t.id === aluno.turma_id)));
  fichas['ficha-aluno'].abrir();
}
prepararFicha('ficha-aluno', async () => {
  const aluno = alunoAberto;
  const mudanca = { nome: $('aluno-nome').value.trim().replace(/\s+/g, ' '), turma_id: $('aluno-turma').value };
  if (!mudanca.nome) return 'Escreva o nome do aluno.';
  if (alunosDa(mudanca.turma_id).some((a) => a.id !== aluno.id && mesmoNome(a.nome, mudanca.nome))) return 'Já existe um aluno com este nome na turma.';
  const r = await guardar(supabase.from('alunos').update(mudanca).eq('id', aluno.id).select('id, nome, turma_id').single());
  if (!r) return '';
  if (r.falhou) return NAO_GUARDOU;
  dados.alunos = dados.alunos.map((a) => (a.id === aluno.id ? r.data : a));
  fichas['ficha-aluno'].fechar();
  return '';
});
apagarEmDoisToques($('apagar-aluno'), 'Apagar com notas e anotações?', 'ficha-aluno', async () => {
  const aluno = alunoAberto;
  const r = await guardar(supabase.from('alunos').delete().eq('id', aluno.id));
  if (!r) return '';
  if (r.falhou) return 'Não consegui apagar. Tente de novo.';
  dados.alunos = dados.alunos.filter((a) => a.id !== aluno.id);
  dados.observacoes = dados.observacoes.filter((o) => o.aluno_id !== aluno.id);
  dados.notas.forEach((_, k) => { if (k.startsWith(`${aluno.id}|`)) dados.notas.delete(k); });
  fichas['ficha-aluno'].fechar();
  recado(`${aluno.nome}: notas e anotações apagadas.`);
  return '';
});

function abrirAnotacoes(aluno) {
  alunoAberto = aluno;
  $('ficha-anotacoes-titulo').textContent = `Anotações de ${aluno.nome}`;
  desenharBilhetes();
  fichas['ficha-anotacoes'].abrir();
}
function desenharBilhetes() {
  const lista = dados.observacoes.filter((o) => o.aluno_id === alunoAberto.id).sort((a, b) => b.dia.localeCompare(a.dia));
  $('bilhetes').replaceChildren(...lista.map((o) => {
    const li = el('li', o.texto);
    li.prepend(el('b', formato(deChave(o.dia), { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll('.', '')));
    const apagador = botao('×', 'apagar', null, `Apagar anotação: ${o.texto}`);
    apagarEmDoisToques(apagador, 'Apagar?', 'ficha-anotacoes', async () => {
      const r = await guardar(supabase.from('observacoes').delete().eq('id', o.id));
      if (!r) return '';
      if (r.falhou) return 'Não consegui apagar. Tente de novo.';
      dados.observacoes = dados.observacoes.filter((x) => x.id !== o.id);
      desenharBilhetes();
      $('observacao').focus();
      return '';
    });
    li.append(apagador);
    return li;
  }));
}
prepararFicha('ficha-anotacoes', async () => {
  const aluno = alunoAberto;
  const texto = $('observacao').value.trim();
  if (!texto) return 'Escreva a anotação.';
  const r = await criar('observacoes', [{ aluno_id: aluno.id, texto, dia: hojeChave() }]);
  if (!r) return '';
  if (r.falhou) return 'Não consegui guardar. O que você escreveu continua aqui: tente de novo.';
  ids.clear(); // a mesma frase pode ser anotada de novo, de propósito
  dados.observacoes = [...r.data, ...dados.observacoes.filter((o) => o.id !== r.data[0].id)];
  $('observacao').value = '';
  desenharBilhetes();
  return '';
});

// ---------- Botões da página ----------
function mudarModo(novo) {
  modo = novo;
  desenhar();
}
$('modo-notas').addEventListener('click', () => mudarModo('notas'));
$('modo-visual').addEventListener('click', () => mudarModo('visual'));
$('mes-anterior').addEventListener('click', () => mudarMes(-1));
$('mes-seguinte').addEventListener('click', () => mudarMes(1));
$('primeira-turma').addEventListener('click', () => abrirTurma());
$('editar-turma').addEventListener('click', () => abrirTurma(dados.turmas.find((t) => t.id === turmaAtual)));
$('novos-alunos').addEventListener('click', abrirAlunos);

// ---------- Entrada e saída ----------
// Aba esquecida aberta: na virada da semana, vai para a nova, e nenhuma nota cai na semana passada sem querer.
function acompanharSemana() {
  if (semanaAtual === semanaDeHoje()) return false;
  semanaAtual = semanaDeHoje();
  semana = semanaAtual;
  return true;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && acompanharSemana()) desenhar(); });

export function mostrarEvolucao() {
  acompanharSemana();
  if (!carregado) {
    $('evo-espera').textContent = 'Abrindo as turmas…';
  }
  desenhar();
  carregar();
}

// Ao sair, nenhum nome ou nota fica na tela nem na memória.
// Devolve uma promessa: as últimas notas tocadas terminam de ser guardadas antes de o acesso acabar.
export function fecharEvolucao() {
  const aCaminho = [...filas.values()].map((fila) => fila.fim);
  dados = vazio();
  carregado = false;
  modo = 'notas';
  turmaAtual = '';
  semanaAtual = semanaDeHoje();
  semana = semanaAtual;
  turmaAberta = null;
  alunoAberto = null;
  filas.clear();
  Object.keys(fichas).forEach((id) => { if ($(id).open) $(id).close(); $(id).querySelector('form').reset(); });
  ['turmas', 'alunos', 'semanas-notas', 'bilhetes', 'aluno-turma'].forEach((id) => $(id).replaceChildren());
  ['turma-titulo', 'notas-placar', 'ficha-alunos-titulo', 'ficha-anotacoes-titulo'].forEach((id) => { $(id).textContent = ''; });
  ids.clear();
  limparVisual();
  desenhar();
  return aCaminho.length ? Promise.race([Promise.all(aCaminho), new Promise((fim) => { setTimeout(fim, 3000); })]) : null;
}
