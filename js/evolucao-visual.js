// O visual da Evolução: a evolução por período, as semanas de um mês, o funil dos níveis e a tabela de quem está em cada um.
import { $, deChave, el, formato, maiuscula } from './comum.js';
import { NIVEIS, TEMAS, arcoIris, botoesDasSemanas, diasDaSemana, escrever, mesDaSemana, nivel, nomeDaSemana, outroMes, porNome, semanaDeHoje, semanasDoMes, svg } from './evolucao-notas.js';

// Partes do ano letivo, em meses de 1 a 12. A confirmar com a coordenadora.
const PARTES = {
  trimestre: [[2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]].map((meses, i) => ({ meses, curto: `${i + 1}º tri`, nome: `${i + 1}º trimestre` })),
  semestre: [[2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12]].map((meses, i) => ({ meses, curto: `${i + 1}º sem`, nome: `${i + 1}º semestre` })),
};

const inicial = () => ({ periodo: 'trimestre', ano: 0, quando: '', mes: '', semana: '', foco: 'periodo', turma: '', aluno: '', tema: '', nivel: '' });
// "foco" diz de qual gráfico, o de períodos ou o semanal, saem o funil e a tabela.
let filtro = inicial();
let dados = null;

const media = (lista) => (lista.length ? lista.reduce((a, b) => a + b, 0) / lista.length : null);
const temas = () => (filtro.tema ? [filtro.tema] : Object.keys(TEMAS));
const juntar = (lista) => lista.join(' e ');

// ---------- Contas ----------
function notasPorAluno() {
  const mapa = new Map();
  dados.notas.forEach((nota, k) => {
    if (!nota.leitura && !nota.escrita) return;
    const [aluno, semana] = k.split('|');
    const mes = mesDaSemana(semana);
    if (!mapa.has(aluno)) mapa.set(aluno, []);
    mapa.get(aluno).push({ ...nota, semana, ano: Number(mes.slice(0, 4)), mes: Number(mes.slice(5, 7)) });
  });
  return mapa;
}

function alunosFiltrados() {
  return dados.alunos.filter((a) => (!filtro.turma || a.turma_id === filtro.turma) && (!filtro.aluno || a.id === filtro.aluno)).sort(porNome);
}

// Um ponto do gráfico, com a média de cada aluno nas notas que servem para ele.
function montarPonto(parte, alunos, notas, serve) {
  const fichas = alunos.map((aluno) => {
    const dele = (notas.get(aluno.id) ?? []).filter(serve);
    const ficha = { aluno };
    Object.keys(TEMAS).forEach((t) => { ficha[t] = media(dele.map((n) => n[t]).filter(Boolean)); });
    ficha.media = media(temas().map((t) => ficha[t]).filter((n) => n !== null));
    return ficha;
  }).filter((f) => f.media !== null);
  const ponto = { ...parte, fichas };
  Object.keys(TEMAS).forEach((t) => { ponto[t] = media(fichas.map((f) => f[t]).filter((n) => n !== null)); });
  return ponto;
}

function montarPeriodos(alunos, notas) {
  const anos = [...new Set([...notas.values()].flat().map((n) => n.ano))].sort();
  if (!filtro.ano) filtro.ano = anos.at(-1) ?? new Date().getFullYear();
  if (filtro.periodo === 'ano') {
    return (anos.length ? anos : [filtro.ano]).map((ano) => montarPonto({ chave: String(ano), curto: String(ano), nome: String(ano), completo: String(ano) }, alunos, notas, (n) => n.ano === ano));
  }
  const { ano } = filtro;
  return PARTES[filtro.periodo].map((p) => montarPonto({ chave: `${ano}-${p.curto}`, curto: p.curto, nome: p.nome, completo: `${p.nome} de ${ano}` }, alunos, notas, (n) => n.ano === ano && p.meses.includes(n.mes)));
}

// Começa na última semana com nota, sem contar as que ainda vão chegar, e depois segue a escolha da pessoa.
function montarSemanas(alunos, notas) {
  if (!filtro.semana) {
    const hoje = semanaDeHoje();
    filtro.semana = [...notas.values()].flat().map((n) => n.semana).filter((s) => s <= hoje).sort().at(-1) ?? hoje;
    filtro.mes = mesDaSemana(filtro.semana);
  }
  return semanasDoMes(filtro.mes).map((s) => montarPonto({ chave: s, curto: diasDaSemana(s), nome: nomeDaSemana(s), completo: `${nomeDaSemana(s)} (${diasDaSemana(s)})` }, alunos, notas, (n) => n.semana === s));
}

// ---------- Desenho ----------
export function desenharVisual(novos = dados) {
  dados = novos;
  if (!dados) return;
  if (!dados.turmas.some((t) => t.id === filtro.turma)) filtro.turma = '';
  if (!dados.alunos.some((a) => a.id === filtro.aluno && (!filtro.turma || a.turma_id === filtro.turma))) filtro.aluno = '';
  desenharFiltros();
  const alunos = alunosFiltrados();
  const notas = notasPorAluno();
  const periodos = montarPeriodos(alunos, notas);
  const comNota = periodos.filter((p) => p.fichas.length);
  const semanas = montarSemanas(alunos, notas);
  const periodo = comNota.find((p) => p.chave === filtro.quando) ?? comNota.at(-1);
  const semana = semanas.find((p) => p.chave === filtro.semana);
  const naSemana = filtro.foco === 'semana';
  const escolhido = naSemana ? semana : periodo;
  desenharCabecalhos();
  desenharGrafico('grafico', 'numeros', periodos, naSemana ? null : periodo);
  desenharGrafico('grafico-semanal', 'numeros-semanal', semanas, naSemana ? semana : null);
  desenharFunil(escolhido, alunos.length);
  desenharQuem(escolhido);
  desenharAnotacoes();
}

function desenharFiltros() {
  const turmas = [...dados.turmas].sort(porNome);
  const opcoes = (turma) => dados.alunos.filter((a) => a.turma_id === turma.id).sort(porNome).map((a) => new Option(a.nome, a.id));
  $('filtro-turma').replaceChildren(new Option('Todas', ''), ...turmas.map((t) => new Option(t.nome, t.id)));
  $('filtro-aluno').replaceChildren(new Option('Todos', ''), ...(filtro.turma
    ? opcoes(turmas.find((t) => t.id === filtro.turma))
    : turmas.map((t) => { const g = el('optgroup'); g.label = t.nome; g.append(...opcoes(t)); return g; })));
  $('filtro-turma').value = filtro.turma;
  $('filtro-aluno').value = filtro.aluno;
  $('filtro-tema').value = filtro.tema;
  $('limpar-filtros').hidden = !filtro.turma && !filtro.aluno && !filtro.tema;
}

function desenharCabecalhos() {
  const aluno = dados.alunos.find((a) => a.id === filtro.aluno);
  const turma = dados.turmas.find((t) => t.id === filtro.turma);
  $('grafico-titulo').textContent = aluno ? `Evolução de ${aluno.nome}` : turma ? `Evolução: ${turma.nome}` : 'Evolução de todas as turmas';
  $('periodos').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.periodo === filtro.periodo)));
  $('passos-ano').hidden = filtro.periodo === 'ano';
  $('ano-do-grafico').textContent = filtro.ano;
  ['legenda', 'legenda-semanal'].forEach((id) => $(id).replaceChildren(...temas().map((t) => el('span', TEMAS[t], t))));
  $('mes-visual').textContent = maiuscula(formato(deChave(filtro.mes), { month: 'long', year: 'numeric' }));
  $('semanas-visual').replaceChildren(...botoesDasSemanas(filtro.mes, filtro.semana, (semana) => {
    mudar({ semana, foco: 'semana' });
    $('semanas-visual').querySelector('[aria-pressed="true"]').focus();
  }));
}

// Curva suave que passa pelos pontos sem subir nem descer além deles.
const curva = (pontos) => pontos.map(([x, y], i) => {
  if (!i) return `M${x} ${y}`;
  const [xa, ya] = pontos[i - 1];
  const meio = (xa + x) / 2;
  return `C${meio} ${ya} ${meio} ${y} ${x} ${y}`;
}).join('');

function desenharGrafico(id, idNumeros, pontos, escolhido) {
  const caixa = $(id);
  const largura = caixa.clientWidth;
  if (!largura) return;
  const [alto, esquerda, topo, base] = [270, largura < 520 ? 78 : 96, 18, 34];
  const passo = (largura - esquerda) / pontos.length;
  const x = (i) => esquerda + passo * (i + 0.5);
  const y = (n) => topo + ((5 - n) / 4) * (alto - topo - base - 12);
  const desenho = svg('svg', { width: largura, height: alto, 'aria-hidden': 'true' });
  [5, 4, 3, 2, 1].forEach((n) => desenho.append(
    svg('line', { x1: esquerda, x2: largura, y1: y(n), y2: y(n), class: 'guia' }),
    svg('text', { x: 0, y: y(n) + 5, class: 'eixo' }, `${n} ${n === 1 ? 'Ruim' : nivel(n).nome}`),
  ));
  temas().forEach((t) => {
    // Dois pontinhos de distância: quando as notas empatam, as duas linhas andam lado a lado.
    const desvio = filtro.tema ? 0 : t === 'leitura' ? -2.5 : 2.5;
    const com = pontos.map((p, i) => ({ n: p[t], p, xy: [x(i), y(p[t] ?? 0) + desvio] })).filter((c) => c.n !== null);
    desenho.append(svg('path', { d: curva(com.map((c) => c.xy)), class: `traco ${t}` }));
    com.forEach((c) => desenho.append(svg('circle', { cx: c.xy[0], cy: c.xy[1], r: c.p === escolhido ? 6 : 4, class: `ponto ${t}` })));
  });
  const colunas = pontos.map((p, i) => {
    const b = el('button', '', 'coluna');
    const valores = temas().filter((t) => p[t] !== null).map((t) => `${TEMAS[t]} ${escrever(p[t])}`);
    const dica = el('span', '', 'dica-ponto');
    b.type = 'button';
    b.style.left = `${esquerda + passo * i}px`;
    b.style.width = `${passo}px`;
    b.disabled = !p.fichas.length;
    b.setAttribute('aria-pressed', String(p === escolhido));
    b.setAttribute('aria-label', `${p.completo}: ${valores.join(', ') || 'sem notas'}`);
    b.dataset.quando = p.chave;
    b.append(el('span', p.curto, 'rotulo-ponto'));
    if (valores.length) {
      dica.append(el('b', p.nome), ...valores.map((v) => el('span', v)));
      dica.classList.toggle('a-esquerda', i > (pontos.length - 1) / 2);
      b.append(dica);
    }
    return b;
  });
  caixa.replaceChildren(...colunas, desenho);
  if (!pontos.some((p) => p.fichas.length)) caixa.append(el('p', 'Ainda não há notas aqui. Lance em “Notas” ou mude os filtros.', 'sem-notas'));

  const cabecalho = el('tr');
  cabecalho.append(...['Período', ...temas().map((t) => TEMAS[t]), 'Alunos'].map((t) => el('th', t)));
  $(idNumeros).replaceChildren(cabecalho, ...pontos.filter((p) => p.fichas.length).map((p) => {
    const tr = el('tr');
    tr.append(el('th', p.nome), ...temas().map((t) => el('td', p[t] === null ? '–' : escrever(p[t]))), el('td', String(p.fichas.length)));
    return tr;
  }));
}

function desenharFunil(ponto, total) {
  $('funil-parte').hidden = Boolean(filtro.aluno); // de um aluno só, a tabela já diz tudo
  $('par').classList.toggle('sozinho', Boolean(filtro.aluno));
  const fichas = ponto?.fichas ?? [];
  $('funil-titulo').textContent = ponto ? `Como estão: ${ponto.completo}` : 'Como estão os alunos';
  const faltam = total - fichas.length;
  $('funil-apoio').textContent = !fichas.length ? 'Ainda não há notas aqui.'
    : `${fichas.length} ${fichas.length === 1 ? 'aluno' : 'alunos'} com nota${faltam ? `, ${faltam} sem nota` : ''}. Toque em uma parte para ver quem são.`;
  // A altura de cada parte acompanha a quantidade de alunos.
  $('funil').replaceChildren(...(fichas.length ? NIVEIS : []).map((n) => {
    const quantos = fichas.filter((f) => nivel(f.media) === n).length;
    const b = el('button', '', n.id);
    b.type = 'button';
    b.disabled = !quantos;
    b.dataset.nivel = n.id;
    b.style.flexGrow = quantos;
    b.setAttribute('aria-pressed', String(filtro.nivel === n.id));
    b.append(el('b', String(quantos)), ` ${n.nome}`);
    return b;
  }));
  $('funil').classList.toggle('com-escolha', Boolean(ponto && fichas.some((f) => nivel(f.media).id === filtro.nivel)));
}

function dificuldade(ficha) {
  const em = (id) => temas().filter((t) => ficha[t] !== null && nivel(ficha[t]).id === id).map((t) => TEMAS[t].toLowerCase());
  const [ruim, razoavel] = [em('ruim'), em('razoavel')];
  if (ruim.length) return { classe: 'ruim', texto: `Dificuldade em ${juntar(ruim)}${razoavel.length ? `; razoável em ${razoavel[0]}` : ''}` };
  if (razoavel.length) return { classe: 'razoavel', texto: `Razoável em ${juntar(razoavel)}` };
  return { classe: 'bom', texto: 'Sem dificuldade' };
}

function desenharQuem(ponto) {
  const escolhido = NIVEIS.find((n) => n.id === filtro.nivel);
  const fichas = (ponto?.fichas ?? []).filter((f) => filtro.aluno || nivel(f.media) === escolhido).sort((a, b) => a.media - b.media);
  $('quem-titulo').textContent = fichas.length && escolhido ? `${escolhido.nome}: ${fichas.length} ${fichas.length === 1 ? 'aluno' : 'alunos'}` : 'Quem são';
  $('quem-apoio').textContent = fichas.length ? 'Toque no nome para ver a evolução do aluno.' : 'Toque em uma parte do funil e os alunos aparecem aqui.';
  if (filtro.aluno) {
    $('quem-titulo').textContent = ponto ? `Como está: ${ponto.completo}` : 'Como está';
    $('quem-apoio').textContent = fichas.length ? 'Toque em outro ponto dos gráficos para mudar.' : 'Ainda não há notas aqui.';
  }
  $('quem').hidden = !fichas.length;
  if (!fichas.length) { $('quem').replaceChildren(); return; }
  const cabecalho = el('tr');
  cabecalho.append(...['Aluno', ...temas().map((t) => TEMAS[t]), 'Dificuldade'].map((t) => el('th', t)));
  $('quem').replaceChildren(cabecalho, ...fichas.map((f) => {
    const tr = el('tr');
    const nome = el('th');
    const b = el('button', f.aluno.nome);
    const d = dificuldade(f);
    const aviso = el('td', '', 'dificuldade');
    b.type = 'button';
    b.dataset.aluno = f.aluno.id;
    nome.scope = 'row';
    nome.append(b, el('span', dados.turmas.find((t) => t.id === f.aluno.turma_id)?.nome ?? ''));
    aviso.append(el('span', d.texto, d.classe));
    tr.append(nome, ...temas().map((t) => {
      const td = el('td', f[t] === null ? 'Sem nota' : '');
      if (f[t] !== null) td.append(arcoIris(f[t]), el('span', nivel(f[t]).nome));
      return td;
    }), aviso);
    return tr;
  }));
}

function desenharAnotacoes() {
  const aluno = dados.alunos.find((a) => a.id === filtro.aluno);
  const lista = aluno ? dados.observacoes.filter((o) => o.aluno_id === aluno.id).sort((a, b) => b.dia.localeCompare(a.dia)) : [];
  $('visual-anotacoes').hidden = !lista.length;
  $('visual-anotacoes-titulo').textContent = lista.length ? `Anotações de ${aluno.nome}` : '';
  $('visual-bilhetes').replaceChildren(...lista.map((o) => {
    const li = el('li', o.texto);
    li.prepend(el('b', formato(deChave(o.dia), { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll('.', '')));
    return li;
  }));
}

// ---------- Botões ----------
function mudar(novo) {
  Object.assign(filtro, novo);
  desenharVisual();
}
$('filtro-turma').addEventListener('change', (e) => mudar({ turma: e.target.value }));
$('filtro-aluno').addEventListener('change', (e) => mudar({ aluno: e.target.value }));
$('filtro-tema').addEventListener('change', (e) => mudar({ tema: e.target.value }));
$('limpar-filtros').addEventListener('click', () => { mudar({ turma: '', aluno: '', tema: '' }); $('filtro-turma').focus(); });
$('ano-anterior').addEventListener('click', () => mudar({ ano: filtro.ano - 1, foco: 'periodo' }));
$('ano-seguinte').addEventListener('click', () => mudar({ ano: filtro.ano + 1, foco: 'periodo' }));
$('periodos').addEventListener('click', (e) => { if (e.target.dataset.periodo) mudar({ periodo: e.target.dataset.periodo, foco: 'periodo' }); });
function aoTocarNoGrafico(id, escolha) {
  $(id).addEventListener('click', (e) => {
    const quando = e.target.closest('[data-quando]')?.dataset.quando;
    if (!quando) return;
    mudar(escolha(quando));
    $(id).querySelector('[aria-pressed="true"]')?.focus();
  });
}
aoTocarNoGrafico('grafico', (quando) => ({ quando, foco: 'periodo' }));
aoTocarNoGrafico('grafico-semanal', (semana) => ({ semana, foco: 'semana' }));
function mudarMes(sentido) {
  const mes = outroMes(filtro.mes, sentido);
  mudar({ mes, semana: semanasDoMes(mes)[0], foco: 'semana' });
}
$('mes-visual-anterior').addEventListener('click', () => mudarMes(-1));
$('mes-visual-seguinte').addEventListener('click', () => mudarMes(1));
$('funil').addEventListener('click', (e) => {
  const escolha = e.target.closest('[data-nivel]')?.dataset.nivel;
  if (!escolha) return;
  mudar({ nivel: filtro.nivel === escolha ? '' : escolha });
  $('funil').querySelector(`[data-nivel="${escolha}"]`).focus({ preventScroll: true });
  if (filtro.nivel && matchMedia('(max-width: 1180px)').matches) $('quem-titulo').scrollIntoView({ block: 'start' });
});
$('quem').addEventListener('click', (e) => {
  const aluno = e.target.closest('[data-aluno]')?.dataset.aluno;
  if (!aluno) return;
  mudar({ aluno });
  $('filtro-aluno').focus({ preventScroll: true });
  $('evo-visual').scrollIntoView({ block: 'start' });
});

let larguraAntes = 0;
new ResizeObserver(([{ contentRect }]) => {
  if (contentRect.width === larguraAntes) return;
  larguraAntes = contentRect.width;
  if (larguraAntes) desenharVisual();
}).observe($('grafico'));

export function limparVisual() {
  filtro = inicial();
  dados = null;
  ['filtro-turma', 'filtro-aluno', 'legenda', 'legenda-semanal', 'grafico', 'grafico-semanal', 'numeros', 'numeros-semanal', 'semanas-visual', 'funil', 'quem', 'visual-bilhetes'].forEach((id) => $(id).replaceChildren());
  ['grafico-titulo', 'mes-visual', 'funil-titulo', 'funil-apoio', 'quem-titulo', 'quem-apoio', 'visual-anotacoes-titulo'].forEach((id) => { $(id).textContent = ''; });
  $('filtro-tema').value = '';
}
