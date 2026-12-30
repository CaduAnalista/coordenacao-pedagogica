// O que as notas significam e como aparecem, no lançamento e no visual.
import { chave, deChave, el, formato, somar } from './comum.js';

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

// ---------- Semanas ----------
// Uma semana é a chave da sua segunda-feira e pertence ao mês em que cai a quarta: nunca fica em dois meses.
// O ano letivo vai de fevereiro a dezembro: janeiro não tem nota.
export function semanasDoMes(mes) {
  const primeiro = deChave(mes);
  let segunda = somar(primeiro, ((3 - primeiro.getDay() + 7) % 7) - 2);
  const semanas = [];
  while (somar(segunda, 2).getMonth() === primeiro.getMonth()) {
    semanas.push(chave(segunda));
    segunda = somar(segunda, 7);
  }
  return semanas;
}
export function mesDaSemana(semana) {
  const quarta = somar(deChave(semana), 2);
  return chave(new Date(quarta.getFullYear(), quarta.getMonth(), 1));
}
export function semanaDeHoje() {
  const hoje = new Date();
  const semana = chave(somar(hoje, -((hoje.getDay() + 6) % 7)));
  const mes = mesDaSemana(semana);
  return mes.slice(5, 7) === '01' ? semanasDoMes(`${mes.slice(0, 4)}-02-01`)[0] : semana;
}
export function outroMes(mes, sentido) {
  const d = deChave(mes);
  d.setMonth(d.getMonth() + sentido);
  if (d.getMonth() === 0) d.setMonth(sentido);
  return chave(d);
}
export function nomeDaSemana(semana) {
  const mes = mesDaSemana(semana);
  return `${semanasDoMes(mes).indexOf(semana) + 1}ª semana de ${formato(deChave(mes), { month: 'long' })}`;
}
// De segunda a sexta: "3 a 7"
export const diasDaSemana = (semana) => `${deChave(semana).getDate()} a ${somar(deChave(semana), 4).getDate()}`;

// Botões das semanas do mês, com os dias embaixo.
export function botoesDasSemanas(mes, escolhida, aoTocar) {
  return semanasDoMes(mes).map((semana, i) => {
    const b = el('button', `${i + 1}ª semana`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(semana === escolhida));
    b.append(el('small', diasDaSemana(semana)));
    b.onclick = () => aoTocar(semana);
    return b;
  });
}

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
