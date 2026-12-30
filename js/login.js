import { aoTerminarAcesso, entrar, estaDentro, sair } from './acesso.js';
import { abrirCaderno, fecharCaderno } from './inicio.js';
import { abrirProximaTela, prepararVirada } from './virada.js';

// Tela de login. Quem confere o acesso é js/acesso.js. Nunca coloque usuário ou senha aqui.

const form = document.getElementById('form-login');
const senha = document.getElementById('senha');
const verSenha = document.getElementById('ver-senha');
const aviso = document.getElementById('aviso');

const campos = [
  { input: document.getElementById('usuario'), erro: document.getElementById('erro-usuario'), texto: 'Digite seu e-mail.' },
  { input: senha, erro: document.getElementById('erro-senha'), texto: 'Digite sua senha.' },
];

function marcarErro({ input, erro }, texto) {
  erro.textContent = texto;
  if (texto) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function avisar(texto, falhou = false) {
  aviso.textContent = texto;
  aviso.classList.toggle('falhou', falhou);
}

campos.forEach((campo) => campo.input.addEventListener('input', () => {
  // Depois de uma entrada recusada, os dois campos ficam marcados: corrigir um limpa ambos.
  if (aviso.classList.contains('falhou')) campos.forEach((outro) => marcarErro(outro, ''));
  marcarErro(campo, '');
  avisar('');
}));

// O toque em "Mostrar" não tira o cursor do campo.
verSenha.addEventListener('mousedown', (evento) => evento.preventDefault());
verSenha.addEventListener('click', () => {
  const mostrar = senha.type === 'password';
  senha.type = mostrar ? 'text' : 'password';
  verSenha.textContent = mostrar ? 'Ocultar' : 'Mostrar';
  verSenha.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
  moverLapis();
});

const cena = document.querySelector('.cena');
const proxima = document.getElementById('proxima');
let entrando = false;
let saindo = null; // saída que ainda espera as últimas notas serem guardadas
addEventListener('load', prepararVirada);

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  avisar('');
  // Espaços fazem parte da senha; no e-mail, são ignorados.
  const vazios = campos.filter(({ input }) => !(input === senha ? input.value : input.value.trim()));
  campos.forEach((campo) => marcarErro(campo, vazios.includes(campo) ? campo.texto : ''));
  if (vazios.length) { vazios[0].input.focus(); return; }
  if (entrando) return;
  entrando = true;
  avisar('Conferindo…');
  await saindo;
  const { ok, mensagem } = await entrar(campos[0].input.value.trim(), senha.value);
  if (!ok) avisar('');
  if (ok) {
    document.activeElement?.blur();
    await abrirCaderno(); // antes da virada, para o caderno já aparecer impresso na página
    await abrirProximaTela(cena, proxima);
    avisar('');
    form.reset();
  } else {
    avisar(mensagem, true);
    campos.forEach(({ input }) => input.setAttribute('aria-invalid', 'true'));
    senha.focus();
    senha.select();
    aviso.scrollIntoView({ block: 'nearest' });
  }
  entrando = false;
});

// Lápis: aparece no campo ativo e a ponta acompanha o cursor de texto.
const lapis = document.getElementById('lapis');
const corpo = document.getElementById('lapis-corpo');
const palco = lapis.parentElement;
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const regua = document.createElement('canvas').getContext('2d');

function campoAtivo() {
  return campos.map(({ input }) => input).find((input) => input === document.activeElement);
}

function moverLapis() {
  const input = campoAtivo();
  lapis.classList.toggle('visivel', Boolean(input));
  if (!input) return;
  const estilo = getComputedStyle(input);
  const antes = input.value.slice(0, input.selectionEnd ?? input.value.length);
  regua.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
  const largura = regua.measureText(input.type === 'password' ? '•'.repeat(antes.length) : antes).width;
  const x = Math.min(Math.max(parseFloat(estilo.paddingLeft) + largura - input.scrollLeft, 0), input.clientWidth - parseFloat(estilo.paddingRight));
  const caixa = input.getBoundingClientRect();
  const base = palco.getBoundingClientRect();
  lapis.style.transform = `translate(${caixa.left - base.left + x + 3}px, ${caixa.bottom - base.top - 11}px)`;
}

function rabiscar() {
  if (semMovimento.matches) return;
  corpo.getAnimations().forEach((animacao) => animacao.cancel());
  corpo.animate(
    ['none', 'translate(2px, -7px) rotate(-5deg)', 'translate(-2px, 1px) rotate(3deg)', 'translate(3px, -4px) rotate(-3deg)', 'none']
      .map((transform) => ({ transform })),
    { duration: 230, easing: 'ease-in-out' },
  );
}

campos.forEach(({ input }) => {
  input.addEventListener('focus', moverLapis);
  input.addEventListener('blur', moverLapis);
  input.addEventListener('scroll', moverLapis);
  input.addEventListener('input', () => { moverLapis(); rabiscar(); });
});
document.addEventListener('selectionchange', moverLapis);
addEventListener('resize', moverLapis);
document.fonts?.ready.then(moverLapis);

// Primeiro limpa a tela, depois cuida do resto: em computador compartilhado, nada pode ficar à vista.
function voltarAoLogin() {
  const ultimasNotas = fecharCaderno();
  proxima.hidden = true;
  cena.inert = false;
  return ultimasNotas;
}

document.getElementById('sair').addEventListener('click', () => {
  const ultimasNotas = voltarAoLogin();
  if (ultimasNotas) {
    addEventListener('pagehide', sair, { once: true });
    saindo = ultimasNotas.then(() => { removeEventListener('pagehide', sair); sair(); });
  } else sair();
  campos[0].input.focus();
});

aoTerminarAcesso(() => {
  if (proxima.hidden) return;
  voltarAoLogin();
  avisar('Seu acesso terminou. Entre de novo.', true);
});

// Quem recarrega a página já dentro do sistema não precisa entrar de novo.
estaDentro().then(async (dentro) => {
  if (!dentro || entrando) return;
  cena.inert = true;
  await abrirCaderno();
  proxima.hidden = false;
});
