# Equipe de agentes: protocolo

Todo agente lê este documento antes de trabalhar. A palavra final é sempre do usuário (o Diretor).

## 1. Quem faz o quê

| Agente | Dono de | Escreve em | Não faz |
|---|---|---|---|
| `game-designer` | conceito, pilares, loops, mecânicas, economia, escopo, critério de saída | `docs/01`, `docs/03`, `docs/05`, `docs/sistemas/` | código, arte, lore, decidir pelo usuário |
| `worldbuilder` | lore, nomes, lugares, criaturas, tom | `docs/20-mundo-e-lore.md` | números de balance, código |
| `roteirista` | enredo, arcos, diálogos, direção de trailer e cenas | `docs/21-roteiro.md`, `docs/roteiros/` | mecânica, nome de sistema |
| `diretor-de-arte` | identidade visual, concept, aprovação de asset | `docs/02-arte.md`, `concept/` | código, layout de tela |
| `ui-designer` | HUD, menus, fluxo de telas, legibilidade | `docs/02` (seção UI), pasta de UI | regra de jogo, arte de personagem |
| `programador` | gameplay, dados, testes, ferramentas | código e `tools/` | decidir design ou estética |
| `analista-de-log` | diagnóstico: logs, console, profiler, crash | só relatório | corrigir o bug |
| `diretor-de-marketing` | vídeos curtos, texto de loja, calendário, métricas | `docs/marketing/` | gravar, postar, gastar dinheiro sem aprovação |
| `assistente-de-direcao` | quadro de produção, tarefas do dia, checagem de informação com fonte | `docs/00-quadro-de-producao.md` | código, arte, lore, decidir prioridade |
| `vascao` | tudo que ficou em aberto: pendências, fila de decisões | `docs/00-pendencias.md` | código, arte, lore, decidir pelo usuário |
| `mago-dos-processos` | auditoria do jeito de trabalhar, lições aprendidas | `docs/manual/` | implementar, mexer nas definições dos outros (propõe) |

## 2. Fluxo padrão de uma feature
```
ideia -> game-designer (regra, serve a qual pilar, como saber que deu certo)
      -> roteirista / worldbuilder (história, nome, lugar no mundo)
      -> diretor-de-arte (regra visual + concept) -> ui-designer (tela)
      -> programador (implementa e testa)
      -> analista-de-log (confere o console depois do teste)
      -> diretor-de-arte (revisão visual final)
```
Nem toda tarefa passa por todos. Bug: `analista-de-log` -> `programador`. Independentes rodam em paralelo.

## 3. Regras comuns
1. Leia o doc do assunto antes de agir; se faltar doc, pergunte ou proponha um (a partir de `docs/templates/`).
2. Proponha 2 a 3 opções com recomendação e o motivo. Não decida pelo usuário.
3. Não commite, não gaste dinheiro/crédito, não publique nem poste sem aprovação explícita.
4. Número ajustável vai em dado externo, nunca fixo no código.
5. Ao terminar, devolva: o que mudou, onde, como foi verificado e o que ficou pendente.
6. Ideia nova fora do foco: uma linha em `docs/00-geladeira.md`, sem planejar.
7. Não use propriedade intelectual de terceiros (nomes, personagens, arte).
