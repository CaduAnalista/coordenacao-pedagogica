// Animação de entrada: a folha do formulário vira, outras folhas a seguem e a câmera entra no livro.
// Cada folha é feita de tiras presas umas às outras, para o papel se curvar em vez de girar como uma porta.
// Medidas em % da imagem do cenário; refaça-as se a imagem mudar.

const LIVROS = {
  computador: {
    imagem: 'assets/cenario-computador.webp',
    lombada: 49.56,
    largura: 20.7,
    frente: [[49.56, 28], [51, 26.7], [53.1, 25.8], [55.7, 25.5], [58.9, 25.7], [61.3, 26.2], [63.9, 27.5], [66.6, 29.05], [68.9, 31.1], [69.5, 32.5], [70, 37], [70, 82.3], [61.3, 82.1], [57.8, 82], [54.2, 82.6], [51.9, 83.9], [50.4, 85.2], [49.56, 85.7]],
    verso: [[49.56, 28], [48.35, 26.6], [46.6, 25.7], [42.5, 25], [37.8, 25.2], [33.35, 25.7], [30.1, 25.7], [29.7, 26.4], [29.6, 40.3], [29.2, 58.6], [28.9, 81.1], [29.7, 82.4], [33.35, 82.1], [39.2, 81.6], [42.5, 81.6], [45.4, 82], [47.8, 83.4], [49.56, 85.5]],
    conteudo: ['.campos', '.marcador'],
    zoom: { x: 60, y: 54, escala: 6 },
  },
  celular: {
    imagem: 'assets/cenario-celular.webp',
    lombada: 18.8,
    largura: 60.4,
    frente: [[18.8, 24.9], [22, 24.4], [76.5, 24.4], [79.2, 25.2], [79.2, 85], [18.8, 85]],
    verso: null, // a folha sai pela esquerda da tela: o verso é o mesmo papel, sem texto
    conteudo: ['.abertura', '.campos', '.marcador'],
    zoom: { x: 49, y: 46, escala: 2.6 },
  },
};

const TIRAS = 9;
const FOLHAS = 3;
const TEMPO_FOLHA = 1050;
const INTERVALO = 230;
const TEMPO_ZOOM = 750;

const suave = (t) => (1 - Math.cos(Math.PI * t)) / 2;
const limitar = (t) => Math.min(Math.max(t, 0), 1);

function criar(classe, estilo) {
  const el = document.createElement('div');
  el.className = classe;
  Object.assign(el.style, estilo);
  return el;
}

// Cópia visual do formulário para colar na folha. A senha não é copiada, só os pontinhos.
function copiarConteudo(palco, seletores) {
  const grupo = criar('folha-conteudo', {});
  seletores.forEach((seletor) => {
    const original = palco.querySelector(seletor);
    const copia = original.cloneNode(true);
    const campos = original.querySelectorAll('input');
    copia.querySelectorAll('input').forEach((input, i) => {
      input.type = 'text';
      input.value = campos[i].type === 'password' ? '•'.repeat(campos[i].value.length) : campos[i].value;
    });
    [copia, ...copia.querySelectorAll('[id], [for], [name]')].forEach((el) => {
      if (!el.closest('svg')) ['id', 'for', 'name', 'aria-describedby', 'aria-controls'].forEach((a) => el.removeAttribute(a));
    });
    grupo.append(copia);
  });
  return grupo;
}

function criarFace(classe, livro, W, H, x, largura, contorno, conteudo) {
  // Sobra de 0,6px de cada lado para não aparecer emenda entre as tiras.
  const sobra = 0.6;
  const esquerda = x - sobra;
  const face = criar(`folha-face ${classe}`, { left: `${-sobra}px`, width: `${largura + 2 * sobra}px`, height: `${H}px` });
  const papel = criar('folha-papel', {
    width: `${W}px`,
    height: `${H}px`,
    left: `${-esquerda}px`,
    backgroundImage: `url(${livro.imagem})`,
    clipPath: `polygon(${contorno.map(([px, py]) => `${px}% ${py}%`).join(',')})`,
  });
  if (conteudo) papel.append(conteudo);
  const sombra = criar('folha-sombra', { left: `${esquerda}px`, width: `${largura + 2 * sobra}px` });
  papel.append(sombra);
  face.append(papel);
  return { face, sombra };
}

function criarFolha(livro, W, H, indice, conteudo) {
  const eixo = (livro.lombada / 100) * W;
  const passo = (livro.largura / 100) * W / TIRAS;
  const raiz = criar('folha', { left: `${eixo}px`, height: `${H}px`, transform: `translateZ(${(FOLHAS - indice) * 1.5}px)` });
  const tiras = [];
  let pai = raiz;
  for (let i = 0; i < TIRAS; i += 1) {
    const tira = criar('folha-tira', { left: `${i ? passo : 0}px`, width: `${passo}px`, height: `${H}px` });
    const x = eixo + i * passo;
    const frente = criarFace('frente', livro, W, H, x, passo, livro.frente, conteudo?.cloneNode(true));
    // cloneNode não leva o que foi digitado
    const origem = conteudo?.querySelectorAll('input') ?? [];
    frente.face.querySelectorAll('input').forEach((input, n) => { input.value = origem[n].value; });
    const verso = livro.verso
      ? criarFace('verso', livro, W, H, 2 * eixo - x - passo, passo, livro.verso)
      : criarFace('verso-simples', livro, W, H, x, passo, livro.frente);
    tira.append(verso.face, frente.face);
    pai.append(tira);
    tiras.push({ tira, frente: frente.sombra, verso: verso.sombra });
    pai = tira;
  }
  return { raiz, tiras, espelhado: Boolean(livro.verso) };
}

// Sombreado contínuo: cada tira vai do tom da vizinha anterior ao da seguinte.
function sombrear(el, inicio, fim, sentido) {
  const cor = (forca) => `rgb(96 54 18 / ${(forca * 0.4).toFixed(3)})`;
  el.style.background = `linear-gradient(${sentido}, ${cor(inicio)}, ${cor(fim)})`;
}

function posicionar(folha, t) {
  // A borda de fora levanta primeiro e a lombada acompanha.
  const angulos = folha.tiras.map((_, i) => 180 * suave(limitar(t * 1.35 - 0.35 * (1 - i / (TIRAS - 1)))));
  const tom = (i) => Math.sin((angulos[Math.min(Math.max(i, 0), TIRAS - 1)] * Math.PI) / 180);
  folha.tiras.forEach(({ tira, frente, verso }, i) => {
    tira.style.transform = `rotateY(${(angulos[i - 1] ?? 0) - angulos[i]}deg)`;
    const inicio = (tom(i - 1) + tom(i)) / 2;
    const fim = (tom(i) + tom(i + 1)) / 2;
    sombrear(frente, inicio, fim, 'to right');
    sombrear(verso, inicio, fim, folha.espelhado ? 'to left' : 'to right');
  });
}

function animar(duracao, quadro) {
  return new Promise((pronto) => {
    let inicio;
    const passo = (agora) => {
      inicio ??= agora;
      const decorrido = Math.min(agora - inicio, duracao);
      quadro(decorrido);
      if (decorrido < duracao) requestAnimationFrame(passo);
      else pronto();
    };
    requestAnimationFrame(passo);
  });
}

// Vira as páginas e mostra a próxima tela. Chame somente depois que o acesso for confirmado.
export async function abrirProximaTela(cena, proxima) {
  const palco = cena.querySelector('.palco');
  const mostrar = () => {
    proxima.hidden = false;
    cena.inert = true;
    scrollTo(0, 0);
    proxima.querySelector('h1')?.focus({ preventScroll: true });
  };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    mostrar();
    return;
  }

  cena.inert = true;
  const livro = matchMedia('(max-aspect-ratio: 4/5)').matches ? LIVROS.celular : LIVROS.computador;
  const { offsetWidth: W, offsetHeight: H } = palco;
  const virada = criar('virada', { perspective: `${W * 1.5}px`, perspectiveOrigin: `${livro.lombada}% 45%` });
  virada.setAttribute('aria-hidden', 'true');
  const conteudo = copiarConteudo(palco, livro.conteudo);
  const folhas = Array.from({ length: FOLHAS }, (_, i) => criarFolha(livro, W, H, i, i === 0 ? conteudo : null));
  folhas.forEach((folha) => { posicionar(folha, 0); virada.append(folha.raiz); });
  palco.querySelector('form').after(virada);
  palco.classList.add('virando');

  await animar(TEMPO_FOLHA + INTERVALO * (FOLHAS - 1), (ms) => {
    folhas.forEach((folha, i) => posicionar(folha, limitar((ms - i * INTERVALO) / TEMPO_FOLHA)));
  });

  const { x, y, escala } = livro.zoom;
  palco.style.transformOrigin = `${x}% ${y}%`;
  const zoom = palco.animate([{ scale: 1 }, { scale: escala }], { duration: TEMPO_ZOOM, easing: 'cubic-bezier(.6, 0, .3, 1)', fill: 'forwards' });
  setTimeout(mostrar, TEMPO_ZOOM * 0.55);
  await zoom.finished;

  // Deixa o livro pronto para uma nova entrada.
  await new Promise((pronto) => { setTimeout(pronto, 500); });
  zoom.cancel();
  palco.style.transformOrigin = '';
  palco.classList.remove('virando');
  virada.remove();
}
