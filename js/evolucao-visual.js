// O visual da Evolução: um gráfico que troca de período, o funil dos níveis e a tabela de quem está em cada um.
import { $, deChave, el, formato } from './comum.js';
import { NIVEIS, TEMAS, arcoIris, escrever, nivel, porNome, svg } from './evolucao-notas.js';

// Partes do ano letivo, em meses de 1 a 12. A confirmar com a coordenadora.
const PARTES = {
  mes: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => {
    const d = new Date(2027, m - 1, 1);
    return { meses: [m], curto: formato(d, { month: 'short' }).replace('.', ''), nome: formato(d, { month: 'long' }) };
  }),
  trimestre: [[2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]].map((meses, i) => ({ meses, curto: `${i + 1}º tri`, nome: `${i + 1}º trimestre` })),
  semestre: [[2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12]].map((meses, i) => ({ meses, curto: `${i + 1}º sem`, nome: `${i + 1}º semestre` })),
};

const inicial = () => ({ periodo: 'mes', ano: 0, quando: '', turma: '', aluno: '', tema: '', nivel: '' });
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
    const [aluno, mes] = k.split('|');
    if (!mapa.has(aluno)) mapa.set(aluno, []);
    mapa.get(aluno).push({ ...nota, ano: Number(mes.slice(0, 4)), mes: Number(mes.slice(5, 7)) });
  });
  return mapa;
}

function alunosFiltrados() {
  return dados.alunos.filter((a) => (!filtro.turma || a.turma_id === filtro.turma) && (!filtro.aluno || a.id === filtro.aluno)).sort(porNome);
}

// Cada ponto do gráfico, com a média de cada aluno naquele período.
function montarPontos(alunos) {
  const notas = notasPorAluno();
  const anos = [...new Set([...notas.values()].flat().map((n) => n.ano))].sort();
  if (!filtro.ano) filtro.ano = anos.at(-1) ?? new Date().getFullYear();
  const partes = filtro.periodo === 'ano'
    ? (anos.length ? anos : [filtro.ano]).map((ano) => ({ ano, curto: String(ano), nome: String(ano) }))
    : PARTES[filtro.periodo].map((p) => ({ ...p, ano: filtro.ano }));
  return partes.map((parte) => {
    const fichas = alunos.map((aluno) => {
      const dele = (notas.get(aluno.id) ?? []).filter((n) => n.ano === parte.ano && (!parte.meses || parte.meses.includes(n.mes)));
      const ficha = { aluno };
      Object.keys(TEMAS).forEach((t) => { ficha[t] = media(dele.map((n) => n[t]).filter(Boolean)); });
      ficha.media = media(temas().map((t) => ficha[t]).filter((n) => n !== null));
      return ficha;
    }).filter((f) => f.media !== null);
    const ponto = { ...parte, chave: `${parte.ano}-${parte.curto}`, fichas };
    Object.keys(TEMAS).forEach((t) => { ponto[t] = media(fichas.map((f) => f[t]).filter((n) => n !== null)); });
    return ponto;
  });
}

const nomeCompleto = (p) => (filtro.periodo === 'ano' ? p.nome : `${p.nome} de ${p.ano}`);

// ---------- Desenho ----------
export function desenharVisual(novos = dados) {
  dados = novos;
  if (!dados) return;
  if (!dados.turmas.some((t) => t.id === filtro.turma)) filtro.turma = '';
  if (!dados.alunos.some((a) => a.id === filtro.aluno && (!filtro.turma || a.turma_id === filtro.turma))) filtro.aluno = '';
  desenharFiltros();
  const alunos = alunosFiltrados();
  const pontos = montarPontos(alunos);
  const comNota = pontos.filter((p) => p.fichas.length);
  const escolhido = comNota.find((p) => p.chave === filtro.quando) ?? comNota.at(-1);
  desenharGrafico(pontos, escolhido);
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

function desenharGrafico(pontos, escolhido) {
  const aluno = dados.alunos.find((a) => a.id === filtro.aluno);
  const turma = dados.turmas.find((t) => t.id === filtro.turma);
  $('grafico-titulo').textContent = aluno ? `Evolução de ${aluno.nome}` : turma ? `Evolução: ${turma.nome}` : 'Evolução de todas as turmas';
  $('periodos').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.periodo === filtro.periodo)));
  $('passos-ano').hidden = filtro.periodo === 'ano';
  $('ano-do-grafico').textContent = filtro.ano;
  $('legenda').replaceChildren(...temas().map((t) => el('span', TEMAS[t], t)));

  const caixa = $('grafico');
  const largura = caixa.clientWidth;
  if (!largura) return;
  const [alto, esquerda, topo, base] = [290, largura < 520 ? 78 : 96, 18, 34];
  const passo = (largura - esquerda) / pontos.length;
  const x = (i) => esquerda + passo * (i + 0.5);
  const y = (n) => topo + ((5 - n) / 4) * (alto - topo - base - 12);
  const desenho = svg('svg', { width: largura, height: alto, 'aria-hidden': 'true' });
  [5, 4, 3, 2, 1].forEach((n) => desenho.append(
    svg('line', { x1: esquerda, x2: largura, y1: y(n), y2: y(n), class: 'guia' }),
    svg('text', { x: 0, y: y(n) + 5, class: 'eixo' }, `${n} ${n === 1 ? 'Ruim' : nivel(n).nome}`),
  ));
  // A leitura é mais larga e fica por baixo: quando as notas empatam, as duas cores continuam à vista.
  temas().forEach((t) => {
    const com = pontos.map((p, i) => ({ n: p[t], i })).filter((p) => p.n !== null);
    desenho.append(svg('polyline', { points: com.map((p) => `${x(p.i)},${y(p.n)}`).join(' '), class: `traco ${t}` }));
    com.forEach((p) => desenho.append(svg('circle', { cx: x(p.i), cy: y(p.n), r: (t === 'leitura' ? 7 : 4.5) + (pontos[p.i] === escolhido ? 2 : 0), class: `ponto ${t}` })));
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
    b.setAttribute('aria-label', `${nomeCompleto(p)}: ${valores.join(', ') || 'sem notas'}`);
    b.dataset.quando = p.chave;
    b.append(el('span', passo < 22 ? p.curto[0].toUpperCase() : p.curto, 'rotulo-ponto'));
    if (valores.length) {
      dica.append(el('b', p.nome), ...valores.map((v) => el('span', v)));
      dica.classList.toggle('a-esquerda', i > (pontos.length - 1) / 2);
      b.append(dica);
    }
    return b;
  });
  caixa.replaceChildren(...colunas, desenho);
  if (!escolhido) caixa.append(el('p', 'Ainda não há notas aqui. Lance em “Notas” ou mude os filtros.', 'sem-notas'));

  const cabecalho = el('tr');
  cabecalho.append(...['Período', ...temas().map((t) => TEMAS[t]), 'Alunos'].map((t) => el('th', t)));
  $('numeros').replaceChildren(cabecalho, ...pontos.filter((p) => p.fichas.length).map((p) => {
    const tr = el('tr');
    tr.append(el('th', p.nome), ...temas().map((t) => el('td', p[t] === null ? '–' : escrever(p[t]))), el('td', String(p.fichas.length)));
    return tr;
  }));
}

function desenharFunil(ponto, total) {
  $('funil-parte').hidden = Boolean(filtro.aluno); // de um aluno só, a tabela já diz tudo
  $('par').classList.toggle('sozinho', Boolean(filtro.aluno));
  const fichas = ponto?.fichas ?? [];
  $('funil-titulo').textContent = ponto ? `Como estão em ${nomeCompleto(ponto)}` : 'Como estão os alunos';
  const faltam = total - fichas.length;
  $('funil-apoio').textContent = !ponto ? 'O funil aparece quando houver notas.'
    : `${fichas.length} ${fichas.length === 1 ? 'aluno' : 'alunos'} com nota${faltam ? `, ${faltam} sem nota` : ''}. Toque em uma parte para ver quem são.`;
  // A altura de cada parte acompanha a quantidade de alunos.
  $('funil').replaceChildren(...(ponto ? NIVEIS : []).map((n) => {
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
    $('quem-titulo').textContent = ponto ? `Como está em ${nomeCompleto(ponto)}` : 'Como está';
    $('quem-apoio').textContent = ponto ? 'Toque em outro ponto do gráfico para mudar.' : 'Ainda não há notas aqui.';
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
$('ano-anterior').addEventListener('click', () => mudar({ ano: filtro.ano - 1 }));
$('ano-seguinte').addEventListener('click', () => mudar({ ano: filtro.ano + 1 }));
$('periodos').addEventListener('click', (e) => { if (e.target.dataset.periodo) mudar({ periodo: e.target.dataset.periodo }); });
$('grafico').addEventListener('click', (e) => {
  const quando = e.target.closest('[data-quando]')?.dataset.quando;
  if (!quando) return;
  mudar({ quando });
  $('grafico').querySelector('[aria-pressed="true"]')?.focus();
});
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
  ['filtro-turma', 'filtro-aluno', 'legenda', 'grafico', 'numeros', 'funil', 'quem', 'visual-bilhetes'].forEach((id) => $(id).replaceChildren());
  ['grafico-titulo', 'funil-titulo', 'funil-apoio', 'quem-titulo', 'quem-apoio', 'visual-anotacoes-titulo'].forEach((id) => { $(id).textContent = ''; });
  $('filtro-tema').value = '';
}
