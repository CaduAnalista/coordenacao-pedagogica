// O que as notas significam e como aparecem, no lançamento e no visual.
export const TEMAS = { leitura: 'Leitura', escrita: 'Escrita' };

// Escala definida pelo dono: 1 e 2 ruim, 3 razoável, 4 bom, 5 ótimo.
// A média vai para o nível da nota inteira mais próxima (2,4 é ruim; 2,5 é razoável).
export const NIVEIS = [
  { id: 'otimo', nome: 'Ótimo', de: 4.5 },
  { id: 'bom', nome: 'Bom', de: 3.5 },
  { id: 'razoavel', nome: 'Razoável', de: 2.5 },
  { id: 'ruim', nome: 'Ruim', de: 0 },
];
export const arredondar = (n) => Math.round(n * 10) / 10;
export const nivel = (nota) => NIVEIS.find((n) => arredondar(nota) >= n.de);
export const escrever = (nota) => arredondar(nota).toLocaleString('pt-BR');
export const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true });

const CORES = ['#6A55C8', '#2FA0B5', '#FFC531', '#F58B3C', '#E4453F'];
const SVG = 'http://www.w3.org/2000/svg';
export function svg(tag, atributos = {}, ...filhos) {
  const e = document.createElementNS(SVG, tag);
  Object.entries(atributos).forEach(([k, v]) => e.setAttribute(k, v));
  e.append(...filhos);
  return e;
}

// Arco-íris da nota: cinco faixas, uma acesa por ponto, com o número embaixo.
export function arcoIris(nota) {
  const acesas = Math.round(nota ?? 0);
  const desenho = svg('svg', { viewBox: '0 0 100 62', class: 'arco', 'aria-hidden': 'true' }, ...CORES.map((cor, i) => {
    const r = 19 + i * 6.8;
    return svg('path', { d: `M${50 - r} 51a${r} ${r} 0 0 1 ${2 * r} 0`, fill: 'none', 'stroke-width': 5.6, stroke: i < acesas ? cor : '#EADBBF' });
  }));
  if (nota) desenho.append(svg('text', { x: 50, y: 58, 'text-anchor': 'middle' }, escrever(nota)));
  return desenho;
}
