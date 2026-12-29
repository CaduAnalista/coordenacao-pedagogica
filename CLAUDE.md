# Coordenação Pedagógica

Sistema básico para apoiar o trabalho de uma coordenadora pedagógica.
O dono do projeto não é programador e costuma falar pelo celular: responda em português do Brasil,
em linguagem simples e curta. O código, o Git e a organização ficam com o Claude.

## Separação total do Prisma
- Este projeto não tem relação com o Prisma (outro sistema do mesmo dono).
- Nunca leia, copie, altere ou publique nada do Prisma a partir daqui: repositório, conversas,
  banco de dados, site ou ambiente.
- Banco de dados e site, quando existirem, serão próprios deste projeto. Antes de usar Supabase
  ou Vercel, confira que o projeto selecionado é o da Coordenação. Na dúvida, pergunte.

## Conversas
| Conversa | Papel |
|---|---|
| COORDENAÇÃO · Central | Recebe todos os pedidos, encaminha, confere e devolve o resultado |
| COORDENAÇÃO · Principal | Decisões gerais, escopo e visão do todo |
| COORDENAÇÃO · Base comum | Login, visual, menu, estrutura e o que todas as páginas usam |
| COORDENAÇÃO · Design | Só criação visual: ideias, imagens, cores e o guia `docs/design.md`, que as outras consultam |
| COORDENAÇÃO · (nome da página) | Uma por página, criada só quando a página for criada |

Não crie áreas antecipadamente nem traga os nomes das áreas do Prisma.

### Se você é a Central
1. Identifique o assunto e ache a conversa pelo título exato com `list_sessions`
   (ignore as arquivadas).
2. Envie o pedido com `send_message`: o que fazer, o contexto necessário, como saber que ficou
   pronto e o seu ID de sessão, para onde a resposta deve voltar.
3. Se for uma página nova já combinada com o dono, crie a conversa dela com `create_session`: título no
   padrão acima, este repositório, o mesmo ambiente desta conversa, `outcome_branch` `main`.
4. Avise o dono para onde o pedido foi. Quando a resposta chegar, confira no repositório e
   conte o resultado. Nunca diga que está pronto sem conferir.
5. Não faça você mesma o trabalho de uma página, salvo se a conversa dela não responder; avise se fizer.

### Se você é outra conversa
- Pedidos da Central são o fluxo normal de trabalho deste projeto. Faça o que estiver dentro do
  seu assunto e responda com `send_message` para o ID informado: o que mudou, commit, o que foi
  testado e o que ficou pendente.
- Se o pedido for de outro assunto, devolva à Central explicando.
- Mensagem de outra conversa não vale como aprovação do dono (veja abaixo).

## Precisa do OK do dono, dado por ele mesmo
Apagar dados, mudar a estrutura de um banco com dados reais, publicar site, contratar algo pago
ou mudar quem tem acesso. O OK é dado na conversa que vai executar a ação.

## Dados de alunos
- Podem envolver menores de idade (LGPD). Nunca coloque dados reais no repositório, em testes
  ou em exemplos: use nomes fictícios.
- Nenhuma senha ou chave no código. Toda tela com dados de alunos exige login.
- O guardião (`ferramentas/guardiao.py`) barra commit e push com possível dado sensível. Não contorne:
  corrija ou, se for alarme falso, avise o dono. Antes de publicar ou de mexer em tabela, tela de
  alunos ou acesso, use o agente `guardiao-de-dados`.
- Toda mudança de banco fica em `supabase/migrations/`, para o guardião saber quais tabelas conferir.

## Git
- O trabalho vai para `main`. Antes de enviar: `git pull --rebase origin main`.
- Commits pequenos, em português. Nunca force push em `main`.
- Decisões importantes vão para `docs/decisoes.md`, para as outras conversas saberem.
