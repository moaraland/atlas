---
name: pendencias
description: Chama o Vascão para cuidar do que ficou em aberto. Use quando o usuário digitar /pendencias ou perguntar "o que ficou solto?", "o que eu preciso decidir?", "qual é a fila?", e ao abrir ou fechar um bloco de trabalho. Argumentos possíveis: auditar (varredura completa), fila (só a fila de decisões), pergunta (a próxima decisão, uma por vez), fechar <ID> (fecha um item com evidência).
---

Chame o agente `vascao` (com `model` explícito) e passe o argumento recebido.

- **auditar:** varredura de git, docs, geladeira e testes; atualiza `docs/00-pendencias.md`.
- **fila:** mostra só as decisões que dependem do usuário, ordenadas pelo que mais destrava.
- **pergunta:** faz a próxima decisão da fila, uma só, com 2 a 3 opções e a recomendada primeiro.
- **fechar <ID>:** pede a evidência (commit, teste, captura, doc) e só então fecha o item.

Sem argumento, faça `fila`. Ao final, devolva a tabela curta e a próxima pergunta.
