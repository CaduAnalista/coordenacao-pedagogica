// Acesso ao sistema, pelo projeto "coordenacao-pedagogica" do Supabase (nunca o do Prisma).
// A chave abaixo é pública por natureza: só identifica o projeto. Quem protege os dados são o login
// e as regras do banco (RLS). Senhas e chaves secretas nunca entram neste repositório.
const URL_PROJETO = 'https://npvimubgmazpqlbcvold.supabase.co';
const CHAVE_PUBLICA = 'sb_publishable_3g3K-fHHOkA6y1IAdsNLzQ_qx7VrtlB';
const GUARDADO = 'coordenacao-acesso';

// O acesso vale enquanto a aba estiver aberta: em computador compartilhado, fechar já sai do sistema.
export const supabase = window.supabase.createClient(URL_PROJETO, CHAVE_PUBLICA, {
  auth: { storage: window.sessionStorage, storageKey: GUARDADO, detectSessionInUrl: false },
});

function explicar(erro) {
  if (erro.code === 'invalid_credentials') return 'E-mail ou senha não conferem.';
  if (erro.code === 'email_not_confirmed') return 'E-mail ainda não confirmado.';
  if (erro.code === 'user_banned') return 'Este acesso está bloqueado.';
  if (erro.status === 429) return 'Muitas tentativas. Espere um pouco.';
  return 'Sem conexão agora. Tente de novo.';
}

export async function entrar(email, senha) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) return { ok: false, mensagem: explicar(error) };
    return { ok: Boolean(data.session) };
  } catch (erro) {
    return { ok: false, mensagem: explicar(erro) };
  }
}

// Confirma com o servidor, e não só com o que está guardado no navegador.
export async function estaDentro() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  const { data: conta, error } = await supabase.auth.getUser();
  return !error && Boolean(conta.user);
}

// Apaga o acesso deste navegador na hora, mesmo sem internet, e avisa o servidor em seguida.
export function sair() {
  let token;
  try { token = JSON.parse(sessionStorage.getItem(GUARDADO))?.access_token; } catch { /* nada guardado */ }
  sessionStorage.removeItem(GUARDADO);
  if (!token) return;
  fetch(`${URL_PROJETO}/auth/v1/logout?scope=local`, {
    method: 'POST', keepalive: true, headers: { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

// Avisa quando o acesso termina sozinho: vencido ou cancelado no servidor.
export function aoTerminarAcesso(fazer) {
  supabase.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') fazer(); });
}
