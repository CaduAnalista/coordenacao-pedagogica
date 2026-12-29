// Tela de login: só visual e conferência dos campos.
// O acesso de verdade será ligado a um serviço de login. Nunca coloque usuário ou senha aqui.

const form = document.getElementById('form-login');
const senha = document.getElementById('senha');
const verSenha = document.getElementById('ver-senha');
const aviso = document.getElementById('aviso');

const campos = [
  { input: document.getElementById('usuario'), erro: document.getElementById('erro-usuario'), texto: 'Digite seu usuário ou e-mail.' },
  { input: senha, erro: document.getElementById('erro-senha'), texto: 'Digite sua senha.' },
];

function marcarErro({ input, erro }, texto) {
  erro.textContent = texto;
  if (texto) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

campos.forEach((campo) => campo.input.addEventListener('input', () => {
  marcarErro(campo, '');
  aviso.textContent = '';
}));

verSenha.addEventListener('click', () => {
  const mostrar = senha.type === 'password';
  senha.type = mostrar ? 'text' : 'password';
  verSenha.textContent = mostrar ? 'Ocultar' : 'Mostrar';
  verSenha.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
});

form.addEventListener('submit', (evento) => {
  evento.preventDefault();
  aviso.textContent = '';
  // Espaços fazem parte da senha; no usuário, são ignorados.
  const vazios = campos.filter(({ input }) => !(input === senha ? input.value : input.value.trim()));
  campos.forEach((campo) => marcarErro(campo, vazios.includes(campo) ? campo.texto : ''));
  if (vazios.length) return vazios[0].input.focus();
  aviso.textContent = 'O acesso ainda não foi ligado. Por enquanto, esta tela é só o desenho.';
});

// Sem a imagem, o mural continua inteiro.
const caricatura = document.getElementById('caricatura');
const esconder = () => { caricatura.hidden = true; };
if (caricatura.complete && !caricatura.naturalWidth) esconder();
caricatura.addEventListener('error', esconder);

// Bandeirinhas penduradas na curva do varal.
const cores = ['#FF6B4A', '#2B55E0', '#D93A7C', '#0FA58F', '#FFFDF8'];
const varal = document.getElementById('varal');
const linha = document.querySelector('.bandeirinhas path');
const total = linha.getTotalLength();
for (let i = 0, d = 18; d < total - 40; i += 1, d += 62) {
  const p = linha.getPointAtLength(d);
  const q = linha.getPointAtLength(d + 42);
  const bandeira = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  bandeira.setAttribute('d', `M${p.x} ${p.y}L${q.x} ${q.y}v54l-21-16-21 16z`);
  bandeira.setAttribute('fill', cores[i % cores.length]);
  varal.append(bandeira);
}
