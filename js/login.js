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
  aviso.textContent = 'O acesso ainda não foi ligado. Esta tela ainda é só o desenho.';
});
