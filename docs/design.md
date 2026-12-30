# Guia de design

Referência visual de todas as telas. Quem cuida dele é a conversa **COORDENAÇÃO · Design**; as outras
consultam antes de criar ou mudar qualquer tela. O que ainda é proposta fica no fim, separado.

## A ideia
Um livro que se abre e de onde nasce a escola. Colorido e alegre, como a coordenadora, mas fácil de
ler e de usar. O encanto fica nos momentos (entrada, passagem de página); nas telas de trabalho, ele
aparece em detalhes e nunca atrapalha a tarefa.

## Cores em uso
| Nome | Cor | Uso |
|---|---|---|
| Tinta | `#3A2A1E` | texto principal |
| Tinta suave | `#6B5443` | texto de apoio e linhas |
| Petróleo | `#0F5F66` | títulos, rótulos e ações secundárias |
| Fita | `#B8342E` | botão principal |
| Papel | `#F3E2C8` | fundo que continua a página do livro |
| Erro | `#A8201A` sobre `#FFF4F1` | avisos de erro, sempre com ícone e texto |

Do cenário, para detalhes: sol `#FFC531`, coral `#EE5A4A`, azul `#5B8DEF`, verde-água `#0F7F86`.

## Letras
- **Fredoka**: títulos e botões.
- **Nunito**: textos, rótulos e avisos.
- **Patrick Hand**: só o que a pessoa escreve à mão no livro do login. Não usar em tabelas ou textos longos.

## Elementos
- **Marca-página de fita**: a ação principal da tela. Um por tela.
- **Bilhete**: aviso de erro, com borda, ícone e texto curto que diz o que houve.
- **Lápis**: acompanha a digitação no login.
- **Virada de página**: só na entrada do sistema.
- **Ícone**: livro com arco-íris, em `assets/icone.svg` (e PNG de 32 e 180).
- **Cenários**: `assets/cenario-*.webp`, criados no Canva (arquivo "Coordenação - fundos do login").

## Tela inicial: Agenda (pedida em 2026-12-29, no lugar da lista do Caderno do dia)
- Calendário com visão **Semana** e **Mês**, sob a paisagem da escolinha (`assets/topo-inicio.webp`). Ao lado, o
  dia escolhido: anotar, marcar, apagar e, no dia de hoje, o que ficou para trás. No celular, o dia vem embaixo.
- **Cada dia da semana tem uma cor**: segunda coral, terça amarelo, quarta verde, quinta azul, sexta rosa; fim
  de semana neutro e mais estreito. A cor é só apoio: o dia também está sempre escrito.
- **Menu lateral**: lombada do livro em petróleo, com a página atual na fita vermelha e opção de minimizar.
  No celular, abre por um botão. Só entram no menu as partes que já existem.
- **Recado**: faixa no rodapé para confirmar, desfazer ou avisar de falha.

## Regras
- Funciona bem no computador (uso principal) e no celular. Sem rolagem lateral; login sem rolagem no computador.
- Texto de leitura com pelo menos 16px e contraste de 4,5:1. Alvos de toque com 44px ou mais.
- Dá para usar só com o teclado, e as animações respeitam a opção de reduzir movimento.
- Nenhum rosto de pessoa real, nome de aluno ou marca da escola no repositório ou no Canva sem o OK do dono.
- Nada do visual do Prisma.
- Imagem nova: olhar, avisar o dono e só então incluir em `IMAGENS_CONFERIDAS`, no guardião.

## Propostas em aberto
### Página Evolução (pedida pelo dono em 2026-12-30, construída com a escala do dono: 1 e 2 ruim, 3 razoável, 4 bom, 5 ótimo)
Protótipo com alunos inventados: https://claude.ai/artifact/64iANeHQgLvNe6vxmakpN8
- Notas de 1 a 5 em leitura e escrita. **Arco-íris da nota**: tem cinco faixas e acende uma por ponto, sempre com o
  número ao lado. De dentro para fora: `#6A55C8`, `#2FA0B5`, `#FFC531`, `#F58B3C`, `#E4453F`; apagada `#EADBBF`.
- Leitura é sempre azul `#3F78D8` e escrita sempre coral `#E4574A`, com o nome escrito junto.
- Visões semanal (em gráfico próprio), trimestral, semestral e anual. A nota de um período é a média das semanas dele.
- **Turma**: linha do tempo da média, quantos alunos em cada nível e lista com quem precisa de atenção.
- **Aluno**: livro aberto, com leitura na página esquerda e escrita na direita, e a linha do tempo embaixo.
- **Lançar notas** (fita): escolhe a nota tocando no arco-íris e passa ao próximo aluno. Aceita uma anotação.
- **Anotações** (pedidas pelo dono): bilhetes amarelos por aluno e da turma, com data e assunto.
- Gráficos leves, a pedido do dono: curva suave de 3 px, ponto vazado, linhas de fundo quase apagadas. Nada de linha grossa.
- Níveis no funil: ótimo `#1F7A4D`, bom `#A9CF6B`, razoável `#FFC94A`, ruim `#B8342E`, sempre com o nome.
- As classes de `css/login.css` valem na página toda: não repita nomes dela em página nova.
- Falta decidir com a coordenadora: as datas dos períodos, a regra de "atenção"
  (hoje: média abaixo de 2,5 ou queda maior que 0,3 desde o período anterior) e o que mais acompanhar.
