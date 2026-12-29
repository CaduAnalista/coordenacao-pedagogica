// Animação de entrada, em um movimento só: as folhas vão virando enquanto a câmera entra no livro,
// e a próxima tela já está impressa na página que a última folha revela.
// As folhas são malhas 3D (WebGL) que se curvam como papel; o cenário e a próxima tela são HTML comum.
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
    objetos: 'assets/cenario-celular-frente.webp',
    lombada: 18.8,
    largura: 60.4,
    frente: [[18.8, 24.9], [22, 24.4], [76.5, 24.4], [79.2, 25.2], [79.2, 85], [18.8, 85]],
    verso: null, // a folha sai pela esquerda da tela: o verso é o mesmo papel, sem texto
    conteudo: ['.abertura', '.campos', '.marcador'],
    zoom: { x: 49, y: 46, escala: 2.6 },
  },
};

const INICIO_FOLHAS = [0, 430, 820, 1180, 1520]; // ms; a seguinte sempre sai antes de a anterior pousar
const TEMPO_FOLHA = 1300;
const INICIO_CAMERA = 200;
const TEMPO_TOTAL = 3500;
const TEMPO_TROCA = 180;
const COLUNAS = 36;
const LINHAS = 10;
const FAIXA = [0.22, 0.88]; // parte da altura da imagem onde ficam as folhas

const suave = (t) => (1 - Math.cos(Math.PI * t)) / 2;
const limitar = (t) => Math.min(Math.max(t, 0), 1);

// ---------- Texturas ----------

const imagens = new Map();

function carregar(url) {
  if (!imagens.has(url)) {
    const pedido = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Imagem não carregada: ${url}`);
      return r.blob();
    }).then((dados) => createImageBitmap(dados));
    pedido.catch(() => imagens.delete(url));
    imagens.set(url, pedido);
  }
  return imagens.get(url);
}

const livroAtual = () => (matchMedia('(max-aspect-ratio: 4/5)').matches ? LIVROS.celular : LIVROS.computador);

// Baixa as imagens antes, para a página virar assim que o acesso for confirmado.
export function prepararVirada() {
  const livro = livroAtual();
  return Promise.all([livro.imagem, livro.objetos].filter(Boolean).map(carregar)).catch(() => {});
}

function criarTela(largura, altura) {
  const tela = document.createElement('canvas');
  tela.width = Math.round(largura);
  tela.height = Math.round(altura);
  return tela;
}

// Recorta do cenário a página dentro do contorno. x0 é a borda esquerda do recorte, em px do palco.
function pintarPagina(imagem, contorno, W, H, x0, L, R) {
  const tela = criarTela(L * R, (FAIXA[1] - FAIXA[0]) * H * R);
  const ctx = tela.getContext('2d');
  ctx.scale(R, R);
  ctx.translate(-x0, -FAIXA[0] * H);
  ctx.beginPath();
  contorno.forEach(([x, y]) => ctx.lineTo((x / 100) * W, (y / 100) * H));
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.drawImage(imagem, 0, 0, W, H);
  ctx.restore();
  return { tela, ctx };
}

function escrever(ctx, texto, estilo, x, topo, altura) {
  ctx.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
  ctx.fillStyle = estilo.color;
  const m = ctx.measureText(texto);
  ctx.fillText(texto, x, topo + (altura - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
}

function pintarMarcador(ctx, botao, base) {
  const caixa = botao.getBoundingClientRect();
  const [forma, trama, costura] = botao.querySelectorAll('svg > path');
  ctx.save();
  ctx.translate(caixa.left - base.left, caixa.top - base.top);
  ctx.scale(caixa.width / 240, caixa.height / 58);
  const fita = ctx.createLinearGradient(0, 0, 240, 0);
  botao.querySelectorAll('stop').forEach((s) => fita.addColorStop(Number(s.getAttribute('offset')), s.getAttribute('stop-color')));
  ctx.shadowColor = 'rgb(60 30 10 / .45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = fita;
  ctx.fill(new Path2D(forma.getAttribute('d')));
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgb(90 15 13 / .06)';
  ctx.fill(new Path2D(trama.getAttribute('d')));
  ctx.strokeStyle = 'rgb(255 217 201 / .75)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 4]);
  ctx.stroke(new Path2D(costura.getAttribute('d')));
  ctx.restore();
}

// Desenha na folha o que está no formulário. A senha digitada nunca é lida, só o tamanho dela.
function pintarConteudo(ctx, palco, seletores) {
  const base = palco.getBoundingClientRect();
  seletores.forEach((seletor) => {
    const raiz = palco.querySelector(`form ${seletor}`);
    const marcador = raiz.matches('.marcador');
    if (marcador) pintarMarcador(ctx, raiz, base);
    ctx.globalCompositeOperation = marcador ? 'source-over' : 'multiply';

    const textos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) {
      const no = textos.currentNode;
      if (no.data.trim() && !no.parentElement.closest('svg')) {
        const trecho = document.createRange();
        trecho.selectNodeContents(no);
        const r = trecho.getBoundingClientRect();
        escrever(ctx, no.data.trim(), getComputedStyle(no.parentElement), r.left - base.left, r.top - base.top, r.height);
      }
    }

    raiz.querySelectorAll('input').forEach((input) => {
      const r = input.getBoundingClientRect();
      const estilo = getComputedStyle(input);
      const x = r.left - base.left;
      const y = r.top - base.top;
      const recuo = parseFloat(estilo.paddingTop);
      const texto = input.name === 'senha' ? '•'.repeat(input.value.length) : input.value;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, r.width, r.height);
      ctx.clip();
      escrever(ctx, texto, estilo, x + parseFloat(estilo.paddingLeft) - input.scrollLeft, y + recuo, r.height - recuo);
      ctx.strokeStyle = '#6B5443';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y + r.height - 2);
      ctx.quadraticCurveTo(x + r.width * 0.22, y + r.height - 5, x + r.width / 2, y + r.height - 3.5);
      ctx.quadraticCurveTo(x + r.width * 0.78, y + r.height - 2, x + r.width, y + r.height - 2);
      ctx.stroke();
      ctx.restore();
    });
    ctx.globalCompositeOperation = 'source-over';
  });
}

// ---------- Folhas em 3D ----------

const VERTICE = `
attribute vec3 posicao; attribute vec2 uv; attribute float giro;
uniform vec2 tela, foco, olho; uniform float zoom, distancia;
varying vec2 vUv; varying float vGiro;
void main() {
  float w = (distancia - posicao.z) / distancia;
  vec2 p = olho + (posicao.xy - olho) / w;
  p = foco + (p - foco) * zoom;
  vec2 ndc = vec2(p.x / tela.x * 2.0 - 1.0, 1.0 - p.y / tela.y * 2.0);
  gl_Position = vec4(ndc * w, -posicao.z / distancia * 0.9 * w, w);
  vUv = uv; vGiro = giro;
}`;

const FRAGMENTO = `
precision mediump float;
uniform sampler2D frente, verso; uniform float sombraFrente, sombraVerso, espelhado, modo;
varying vec2 vUv; varying float vGiro;
void main() {
  if (modo > 1.5) { gl_FragColor = texture2D(frente, vUv); return; }
  if (modo > 0.5) {
    float a = texture2D(frente, vUv).a * sombraFrente;
    gl_FragColor = vec4(vec3(0.38, 0.21, 0.07) * a, a); return;
  }
  bool ladoFrente = gl_FrontFacing;
  vec4 cor = ladoFrente ? texture2D(frente, vUv) : texture2D(verso, vec2(mix(vUv.x, 1.0 - vUv.x, espelhado), vUv.y));
  if (cor.a < 0.02) discard;
  float s = sin(vGiro);
  float escuro = s * (ladoFrente ? 0.42 : 0.26) + (ladoFrente ? sombraFrente : sombraVerso);
  vec3 tom = mix(vec3(1.0), vec3(0.62, 0.45, 0.30), clamp(escuro, 0.0, 1.0));
  gl_FragColor = vec4(cor.rgb * tom, cor.a);
}`;

function criarPalco3D(cena, W) {
  const tela = document.createElement('canvas');
  const densidade = Math.min(devicePixelRatio || 1, 2);
  tela.className = 'virada';
  tela.setAttribute('aria-hidden', 'true');
  tela.width = cena.clientWidth * densidade;
  tela.height = cena.clientHeight * densidade;
  const gl = tela.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error('WebGL indisponível');

  const programa = gl.createProgram();
  [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]].forEach(([tipo, codigo]) => {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, codigo);
    gl.compileShader(shader);
    gl.attachShader(programa, shader);
  });
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programa) || 'Falha no WebGL');
  gl.useProgram(programa);

  const locais = new Map();
  const u = (nome) => {
    if (!locais.has(nome)) locais.set(nome, gl.getUniformLocation(programa, nome));
    return locais.get(nome);
  };
  gl.viewport(0, 0, tela.width, tela.height);
  gl.uniform2f(u('tela'), cena.clientWidth, cena.clientHeight);
  gl.uniform1f(u('distancia'), W * 1.5);
  gl.uniform1i(u('frente'), 0);
  gl.uniform1i(u('verso'), 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [['posicao', 3, 0], ['uv', 2, 12], ['giro', 1, 20]].forEach(([nome, n, inicio]) => {
    const local = gl.getAttribLocation(programa, nome);
    gl.enableVertexAttribArray(local);
    gl.vertexAttribPointer(local, n, gl.FLOAT, false, 24, inicio);
  });
  const indices = [];
  for (let l = 0; l < LINHAS; l += 1) {
    for (let c = 0; c < COLUNAS; c += 1) {
      const a = l * (COLUNAS + 1) + c;
      const b = a + COLUNAS + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  const textura = (origem) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, origem);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
      .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    return t;
  };
  return { tela, gl, u, textura, total: indices.length };
}

const vertices = new Float32Array((COLUNAS + 1) * (LINHAS + 1) * 6);

// Curva a folha: cada pedaço tem seu ângulo, e o canto de baixo levanta primeiro.
function curvar(t, eixo, L, topo, altura, afastamento) {
  let k = 0;
  for (let l = 0; l <= LINHAS; l += 1) {
    const v = l / LINHAS;
    let x = eixo;
    let z = 0;
    for (let c = 0; c <= COLUNAS; c += 1) {
      const q = c / COLUNAS;
      const giro = Math.PI * suave(limitar(t * 1.47 - 0.35 * (1 - q) - 0.12 * (1 - v)));
      if (c) {
        x += (Math.cos(giro) * L) / COLUNAS;
        z += (Math.sin(giro) * L) / COLUNAS;
      }
      vertices.set([x - Math.sin(giro) * afastamento, topo + v * altura, z + Math.cos(giro) * afastamento, q, v, giro], k);
      k += 6;
    }
  }
}

function montarFolhas({ cena, palco, livro, cenario, objetos }) {
  const W = palco.offsetWidth;
  const H = palco.offsetHeight;
  const caixa = palco.getBoundingClientRect();
  const fundo = cena.getBoundingClientRect();
  const dx = caixa.left - fundo.left;
  const dy = caixa.top - fundo.top;
  const eixo = (livro.lombada / 100) * W;
  const L = (livro.largura / 100) * W;
  const R = Math.min(3, (devicePixelRatio || 1) * 1.6);

  const palco3d = criarPalco3D(cena, W);
  const { gl, u, textura, total } = palco3d;
  const branca = textura(pintarPagina(cenario, livro.frente, W, H, eixo, L, R).tela);
  const escrita = pintarPagina(cenario, livro.frente, W, H, eixo, L, R);
  pintarConteudo(escrita.ctx, palco, livro.conteudo);
  const formulario = textura(escrita.tela);
  const verso = livro.verso ? textura(pintarPagina(cenario, livro.verso, W, H, eixo - L, L, R).tela) : branca;
  const mesa = objetos && textura(objetos);

  gl.uniform2f(u('foco'), dx + (livro.zoom.x / 100) * W, dy + (livro.zoom.y / 100) * H);
  gl.uniform2f(u('olho'), dx + eixo, dy + 0.45 * H);
  gl.uniform1f(u('espelhado'), livro.verso ? 1 : 0);
  const topo = dy + FAIXA[0] * H;
  const altura = (FAIXA[1] - FAIXA[0]) * H;

  const desenhar = (modo, frente, tras, sombraFrente = 0, sombraVerso = 0) => {
    gl.uniform1f(u('modo'), modo);
    gl.uniform1f(u('sombraFrente'), sombraFrente);
    gl.uniform1f(u('sombraVerso'), sombraVerso);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tras);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, frente);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, total, gl.UNSIGNED_SHORT, 0);
  };

  const quadro = (ms, zoom) => {
    const tempos = INICIO_FOLHAS.map((inicio) => limitar((ms - inicio) / TEMPO_FOLHA));
    // Sombra que uma folha em pé faz nas vizinhas
    const sombra = (i) => (tempos[i] === undefined ? 0 : 0.2 * Math.sin(Math.PI * suave(tempos[i])));
    gl.uniform1f(u('zoom'), zoom);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    curvar(0, dx + eixo, L, topo, altura, 0);
    desenhar(1, branca, branca, sombra(tempos.length - 1));

    gl.enable(gl.DEPTH_TEST);
    // Quem já passou da metade é desenhado depois, por cima: evita contorno nas bordas suaves.
    tempos.map((t, i) => ({ t, i, ordem: t > 0.5 ? 100 + i : 50 - i })).sort((a, b) => a.ordem - b.ordem).forEach(({ t, i }) => {
      curvar(t, dx + eixo, L, topo, altura, (tempos.length - i) * 1.2);
      desenhar(0, i ? branca : formulario, verso, sombra(i - 1), sombra(i + 1));
    });

    if (mesa) {
      gl.disable(gl.DEPTH_TEST);
      curvar(0, dx, W, dy + 0.68 * H, 0.32 * H, 0);
      desenhar(2, mesa, mesa);
    }
  };
  return { tela: palco3d.tela, quadro, encerrar: () => gl.getExtension('WEBGL_lose_context')?.loseContext() };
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

// Cópia da próxima tela, reduzida de modo que, com a câmera no fim do caminho, ela coincida com a tela real.
function imprimirProximaTela(proxima, palco, { x, y, escala }) {
  const copia = proxima.cloneNode(true);
  copia.hidden = false;
  [copia, ...copia.querySelectorAll('[id]')].forEach((el) => el.removeAttribute('id'));
  copia.inert = true;
  copia.classList.add('impressa');
  copia.setAttribute('aria-hidden', 'true');
  const caixa = palco.getBoundingClientRect();
  Object.assign(copia.style, {
    left: `${-caixa.left}px`,
    top: `${-caixa.top}px`,
    width: `${document.documentElement.clientWidth}px`,
    height: `${innerHeight}px`,
    transformOrigin: `${(x / 100) * caixa.width + caixa.left}px ${(y / 100) * caixa.height + caixa.top}px`,
    transform: `scale(${1 / escala})`,
  });
  return copia;
}

// Vira as páginas e mostra a próxima tela. Chame somente depois que o acesso for confirmado.
export async function abrirProximaTela(cena, proxima) {
  const palco = cena.querySelector('.palco');
  const focar = () => {
    scrollTo(0, 0);
    proxima.querySelector('h1')?.focus({ preventScroll: true });
  };
  cena.inert = true;

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    proxima.hidden = false;
    focar();
    return;
  }

  const livro = livroAtual();
  const { x, y, escala } = livro.zoom;
  let folhas;
  try {
    const [cenario, objetos] = await Promise.all([carregar(livro.imagem), livro.objetos && carregar(livro.objetos)]);
    folhas = montarFolhas({ cena, palco, livro, cenario, objetos });
    folhas.quadro(0, 1);
    cena.append(folhas.tela);
  } catch (erro) {
    // Sem 3D neste aparelho: a câmera entra no livro sem as folhas.
    console.warn('Virada de página indisponível:', erro);
  }

  const impressa = imprimirProximaTela(proxima, palco, livro.zoom);
  palco.querySelector('form').after(impressa);
  palco.style.transformOrigin = `${x}% ${y}%`;
  palco.classList.add('virando');

  await animar(TEMPO_TOTAL, (ms) => {
    // Escala exponencial: a aproximação parece ter velocidade constante, sem arrancar nem frear de repente.
    const zoom = escala ** suave(limitar((ms - INICIO_CAMERA) / (TEMPO_TOTAL - INICIO_CAMERA)));
    palco.style.scale = zoom;
    folhas?.quadro(ms, zoom);
  });

  // A tela real assume o lugar da impressa, no mesmo ponto e tamanho.
  proxima.hidden = false;
  await proxima.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TEMPO_TROCA }).finished;
  focar();

  // Deixa o livro pronto para uma nova entrada.
  palco.style.scale = '';
  palco.style.transformOrigin = '';
  palco.classList.remove('virando');
  folhas?.tela.remove();
  folhas?.encerrar();
  impressa.remove();
}
