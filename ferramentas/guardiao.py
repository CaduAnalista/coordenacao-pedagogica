#!/usr/bin/env python3
"""Guardião de dados: procura dados sensíveis e portas abertas neste projeto.

  python3 ferramentas/guardiao.py arquivos    arquivos do projeto (inclusive os ainda não enviados)
  python3 ferramentas/guardiao.py historico   tudo o que já foi enviado ao Git
  python3 ferramentas/guardiao.py no-ar       site, login e tabelas, vistos por um desconhecido
  python3 ferramentas/guardiao.py tudo        os três
  python3 ferramentas/guardiao.py gancho      usado pelo Claude Code antes de git commit e git push

Nunca mostra o dado encontrado, só o tipo e o lugar. Sai com 1 se houver alerta e 2 se algo não pôde ser conferido.
"""
import base64
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SUPABASE = 'https://npvimubgmazpqlbcvold.supabase.co'
CHAVE_PUBLICA = 'sb_publishable_3g3K-fHHOkA6y1IAdsNLzQ_qx7VrtlB'
SITE = 'https://coordenacao-pedagogica.vercel.app'

# Código de terceiros e licenças trazem e-mails públicos dos autores.
IGNORAR = re.compile(r'^vendor/|(^|/)LICEN[CÇS]')
# Imagens conferidas, sem pessoas reais. Imagem nova gera alerta até alguém olhar e incluir aqui.
IMAGENS_CONFERIDAS = {
    'assets/cenario-computador.webp',
    'assets/cenario-celular.webp',
    'assets/cenario-celular-frente.webp',
    'assets/topo-inicio.webp',
    'assets/icone-32.png',
    'assets/icone-180.png',
}
IMAGEM = re.compile(r'\.(png|jpe?g|webp|gif|heic|avif|bmp|tiff?|mp4|mov|webm)$', re.I)
DOCUMENTO = re.compile(r'\.(xlsx?|xlsm|ods|csv|tsv|docx?|odt|pdf|pptx?|zip|rar|7z|sqlite3?|db|dump|bak|mp3|m4a|ogg|opus|wav)$', re.I)
SEGREDO_ARQUIVO = re.compile(r'(^|/)(\.env(\.(?!example$)[^/]+)?|[^/]+\.(pem|key|p12|pfx)|credentials\.json)$', re.I)

SEGREDOS = [
    ('chave secreta do Supabase', re.compile(r'sb_secret_[A-Za-z0-9_-]{10,}')),
    ('chave privada', re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY-----')),
    ('endereço de banco com senha', re.compile(r'postgres(?:ql)?://[^\s:/@]+:[^\s@\[]+@')),
    ('chave do GitHub', re.compile(r'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})')),
    ('chave de serviço', re.compile(r'\b(?:sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|vcp_[A-Za-z0-9]{20,})')),
    ('senha escrita', re.compile(r'''\b(?:senha|password|passwd|secret)["']?\s*[:=]\s*["'][^"'\s$<{]{6,}["']''', re.I)),
]
JWT = re.compile(r'\beyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+')
CPF = re.compile(r'(?<![\d.])\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?![\d])')
TELEFONE = re.compile(r'(?<!\d)(?:\+55\s?)?\(?[1-9]\d\)?\s?9\d{4}[-\s]\d{4}(?!\d)')
EMAIL = re.compile(r'\b[\w.+-]+@([\w-]+\.)+[a-z]{2,}\b', re.I)
EMAIL_LIVRE = re.compile(r'@(?:[\w-]+\.)*(?:example\.(?:com|org|net)|anthropic\.com|users\.noreply\.github\.com)$', re.I)


def git(*args):
    return subprocess.run(['git', '-C', str(RAIZ), *args], capture_output=True, text=True, errors='replace', check=True).stdout


def cpf_valido(texto):
    n = [int(c) for c in texto if c.isdigit()]
    if len(set(n)) == 1:
        return False
    for tamanho in (9, 10):
        resto = sum(v * (tamanho + 1 - i) for i, v in enumerate(n[:tamanho])) * 10 % 11 % 10
        if resto != n[tamanho]:
            return False
    return True


def chave_de_servico(corpo):
    try:
        dados = json.loads(base64.urlsafe_b64decode(corpo + '=' * (-len(corpo) % 4)))
    except ValueError:
        return False
    return isinstance(dados, dict) and dados.get('role') == 'service_role'


def tipos_na_linha(linha):
    tipos = [nome for nome, padrao in SEGREDOS if padrao.search(linha)]
    if any(chave_de_servico(m.group(1)) for m in JWT.finditer(linha)):
        tipos.append('chave de administrador do Supabase')
    if any(cpf_valido(m.group()) for m in CPF.finditer(linha)):
        tipos.append('CPF')
    if TELEFONE.search(linha):
        tipos.append('telefone')
    if any(not EMAIL_LIVRE.search(m.group()) for m in EMAIL.finditer(linha)):
        tipos.append('e-mail de pessoa')
    return tipos


def problema_no_nome(nome):
    if SEGREDO_ARQUIVO.search(nome):
        return 'arquivo de senhas ou chaves'
    if DOCUMENTO.search(nome):
        return 'planilha, documento, áudio ou cópia de banco'
    if IMAGEM.search(nome) and nome not in IMAGENS_CONFERIDAS:
        return 'imagem ou vídeo ainda não conferido (pode mostrar uma pessoa)'
    return None


def ver_arquivos():
    alertas = []
    nomes = [n for n in git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0') if n]
    for nome in sorted(set(nomes)):
        caminho = RAIZ / nome
        if IGNORAR.search(nome) or not caminho.is_file():
            continue
        if problema := problema_no_nome(nome):
            alertas.append(f'{nome}: {problema}')
        dados = caminho.read_bytes()
        if b'\0' in dados[:4096]:
            continue
        for numero, linha in enumerate(dados.decode('utf-8', 'replace').splitlines(), 1):
            alertas += [f'{nome}:{numero}: {tipo}' for tipo in tipos_na_linha(linha)]
    return alertas, []


def ver_historico():
    alertas, falhas = set(), []
    if git('rev-parse', '--is-shallow-repository').strip() == 'true':
        falhas.append('histórico: esta cópia tem só os envios mais recentes')
    commit = arquivo = ''
    for linha in git('log', '--all', '-p', '--no-color', '--no-ext-diff', '--format=commit %h').splitlines():
        if re.fullmatch(r'commit [0-9a-f]{7,}', linha):
            commit, arquivo = linha[7:], ''
        elif linha.startswith('+++ b/'):
            arquivo = linha[6:].rstrip('\t')
        elif linha.startswith('+') and arquivo and not IGNORAR.search(arquivo):
            alertas.update(f'histórico {commit}, {arquivo}: {tipo}' for tipo in tipos_na_linha(linha[1:]))
    for nome in set(git('log', '--all', '--name-only', '--diff-filter=A', '--format=').splitlines()):
        if nome and not IGNORAR.search(nome) and (problema := problema_no_nome(nome)):
            alertas.add(f'histórico, {nome}: {problema}')
    return sorted(alertas), falhas


def pedir(url, cabecalhos=None):
    pedido = urllib.request.Request(url, headers=cabecalhos or {})
    try:
        with urllib.request.urlopen(pedido, timeout=15) as r:
            return r.status, r.read(200_000).decode('utf-8', 'replace'), r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read(20_000).decode('utf-8', 'replace'), e.headers


def tabelas_do_projeto():
    nomes = set()
    for sql in (RAIZ / 'supabase' / 'migrations').glob('*.sql'):
        nomes.update(m.lower() for m in re.findall(
            r'create\s+(?:table|(?:or\s+replace\s+)?(?:materialized\s+)?view)\s+(?:if\s+not\s+exists\s+)?(?:"?public"?\.)?"?(\w+)"?(?!\s*\.)', sql.read_text(), re.I))
    return sorted(nomes)


def ver_no_ar():
    alertas, falhas = [], []

    def conferir(nome, acao):
        try:
            acao()
        except Exception as e:  # uma falha não pode esconder as outras conferências
            falhas.append(f'{nome}: não consegui conferir ({type(e).__name__})')

    chave = {'apikey': CHAVE_PUBLICA}

    def login():
        codigo, corpo, _ = pedir(f'{SUPABASE}/auth/v1/settings', chave)
        if codigo != 200:
            falhas.append(f'login: o Supabase respondeu {codigo}')
            return
        ajustes = json.loads(corpo)
        if not ajustes['disable_signup']:
            alertas.append('login: o cadastro aberto está LIGADO, qualquer pessoa pode criar conta')
        if ajustes['external'].get('anonymous_users'):
            alertas.append('login: a entrada anônima está LIGADA')

    def tabelas():
        for tabela in tabelas_do_projeto():
            codigo, corpo, _ = pedir(f'{SUPABASE}/rest/v1/{tabela}?select=*&limit=1', chave)
            if codigo == 200 and json.loads(corpo):
                alertas.append(f'banco: a tabela {tabela} pode ser lida SEM login')
            elif codigo not in (200, 401, 403, 404):
                falhas.append(f'banco: {tabela} respondeu {codigo}')

    def site():
        codigo, _, cabecalhos = pedir(SITE + '/')
        if codigo != 200:
            falhas.append(f'site: respondeu {codigo}')
            return
        if 'noindex' not in (cabecalhos.get('X-Robots-Tag') or ''):
            alertas.append('site: o aviso para não aparecer no Google sumiu')
        if not cabecalhos.get('Content-Security-Policy'):
            alertas.append('site: a proteção do navegador (CSP) sumiu')
        for nome in ('CLAUDE.md', 'docs/decisoes.md', '.env', '.git/config', 'ferramentas/guardiao.py', 'assets/caricatura.webp'):
            if pedir(f'{SITE}/{nome}')[0] == 200:
                alertas.append(f'site: {nome} está exposto')

    conferir('login', login)
    conferir('banco', tabelas)
    conferir('site', site)
    return alertas, falhas


def gancho():
    comando = json.load(sys.stdin).get('tool_input', {}).get('command', '')
    if not re.search(r'\bgit\b[^;&|\n]*\b(commit|push)\b', comando):
        return 0
    alertas, _ = ver_arquivos()
    if not alertas:
        return 0
    print('GUARDIÃO DE DADOS: envio parado, há possível dado sensível.\n- ' + '\n- '.join(alertas)
          + '\nNão contorne este aviso. Tire o dado ou, se for alarme falso, explique ao dono em linguagem simples'
          ' e só então ajuste a regra em ferramentas/guardiao.py.', file=sys.stderr)
    return 2


def main():
    modo = sys.argv[1] if len(sys.argv) == 2 else ''
    if modo == 'gancho':
        return gancho()
    partes = {'arquivos': [ver_arquivos], 'historico': [ver_historico], 'no-ar': [ver_no_ar],
              'tudo': [ver_arquivos, ver_historico, ver_no_ar]}.get(modo)
    if not partes:
        print(__doc__)
        return 64
    alertas, falhas = [], []
    for parte in partes:
        a, f = parte()
        alertas += a
        falhas += f
    for a in alertas:
        print('ALERTA', a)
    for f in falhas:
        print('NÃO CONFERIDO', f)
    if not alertas and not falhas:
        print('Tudo certo: nenhum alerta.')
    return 1 if alertas else 2 if falhas else 0


if __name__ == '__main__':
    sys.exit(main())
