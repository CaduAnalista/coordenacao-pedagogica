# Decisões

## 2026-12-29
- Projeto separado do Prisma: repositório, ambiente e conversas próprios.
- Conversas iniciais: Central, Principal e Base comum. As demais nascem junto com cada página.
- Construção aos poucos: é a primeira experiência dela como coordenadora, então cada parte nasce
  quando ela sentir a necessidade. Sem pressa; a estrutura completa deve se firmar só no fim do ano.
- Um organograma de como o sistema vai ser será montado aos poucos, junto com os pedidos.
- Uso: ela e mais algumas pessoas, não só ela.
- Telas: funcionar bem no computador e no celular. O computador é o uso principal (parar, pensar,
  planejar); no celular, preencher na escola e consultar também precisa ser confortável.
- Login (transição aprovada pelo dono em 2026-12-29): primeira tela, em `index.html` (HTML, CSS e JavaScript simples), feita pela Central porque
  o envio à Base comum foi bloqueado. Tema: escritório em 3D, com um livro aberto cujas páginas são o
  formulário e de onde sai uma escola colorida. Fundos criados no Canva (computador e celular).
  Textos com aparência de impressos na folha, botão Entrar como marca-página de fita e um lápis que
  acompanha a digitação.
- Depois do acesso confirmado, as páginas do livro viram enquanto a câmera entra na próxima
  tela, em um movimento contínuo, como na abertura do Shrek (`js/virada.js`). A próxima tela é o Caderno do dia.
- Acesso inicial: um usuário já pronto para ela, criado no serviço de login. Nunca no código.
- A caricatura dela entra depois, a pedido do dono. Ficará em `assets/caricatura.webp`, fora do Git enquanto o repositório for público.
- Banco e login: projeto `coordenacao-pedagogica` no Supabase (id `npvimubgmazpqlbcvold`, São Paulo,
  plano grátis), na organização Central de Projetos. O Prisma fica na mesma organização, em outro
  projeto: nunca mexer nele. Os dois dividem o limite de uso grátis.
- O login é por e-mail e senha (`js/acesso.js`). O acesso termina ao fechar a aba.
  Cadastro aberto desligado e primeiro acesso criado pelo dono em 2026-12-29 (conferido).
- Toda tabela nova nasce com RLS ligado e regra que confira quem é a pessoa, não só se está logada.
- Site no ar desde 2026-12-29: https://coordenacao-pedagogica.vercel.app (projeto próprio na Vercel).
- Guardião de dados, a pedido do dono: confere os arquivos antes de cada envio, revisa mudanças
  (agente `guardiao-de-dados`) e faz uma ronda toda segunda-feira, avisando na Central.
- Conversa COORDENAÇÃO · Design criada a pedido do dono, só para criação visual. Guia em `docs/design.md`.
- Caderno do dia, aprovado pelo dono: `js/inicio.js` e tabelas `anotacoes` e `ideias`. Cada pessoa só vê e
  muda o que é seu (RLS testada com duas pessoas fictícias). Pendência antiga continua em "Hoje" até ser feita.
- A lista virou agenda com visão semanal e mensal, a pedido do dono (mesmas tabelas). As anotações antigas,
  mesmo feitas, podem ser vistas e apagadas no dia delas.
- Bilhete "Senti falta de…" retirado a pedido do dono (2026-12-29). A tabela `ideias` ficou vazia no banco.
- As anotações e os marcos são da pessoa: não ler sem ela pedir.
- Linha do tempo: `js/linha.js` e tabela `marcos`, separada da agenda. O aviso continua até a pessoa concluir ou
  adiar, e só aparece com o sistema aberto; avisar por e-mail ou celular é uma etapa futura.

## Em aberto
- Criar a tabela `marcos` no banco e publicar a linha do tempo: esperando o OK do dono (já há dados reais).
- Publicação: projeto próprio na Vercel, feita sob pedido e só com o OK do dono. Enviar ao GitHub não publica.
- Por quanto tempo guardar as anotações já feitas: hoje ficam sem prazo, visíveis na agenda.
- Deixar o repositório privado (decisão do dono).
- Primeira necessidade a atender (virá dos pedidos dela).
- Quem são as outras pessoas e o que cada uma pode ver ou alterar.
- Tecnologia, banco de dados e hospedagem.
