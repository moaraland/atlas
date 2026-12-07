# <Nome do jogo>

<Uma frase sobre o jogo.> Engine: <Unity / Godot / Unreal / outro>. Código em `<pasta>`. Docs em `docs/` (**os docs são a verdade**).

## Idioma e tom
Responda em <português do Brasil>, curto e direto. Quem decide é o usuário (o "Diretor"); proponha opções com uma recomendação.

## Equipe
Agentes em `.claude/agents/`. Protocolo e fluxo em `docs/00-equipe-de-agentes.md`.
- Agentes não commitam. Toda chamada de agente leva `model` explícito.
- Um editor da engine aberto por vez.
- Ideia nova fora do foco atual: avise com leveza, anote uma linha em `docs/00-geladeira.md` e volte ao item atual.
- Item só é "pronto" com evidência (teste, captura ou commit).

## Foco atual
<O que está valendo agora e o que está fora da pauta. Atualize quando mudar.>

## Layout
- `<pasta do jogo>/` projeto
- `docs/` verdade do projeto (`00-pendencias.md`, `00-geladeira.md`, `templates/`)
- `tools/` scripts
