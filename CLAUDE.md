# Atlas Drift

Jogo web contemplativo de flutuação livre no espaço infinito: deriva, coleta relíquias brilhantes e desvia de ondas de choque desorientadoras, com visuais e trilha procedural (e suporte a assets opcionais). Engine: Three.js + Vite (Web / JS ESM). Código em `src/`. Docs em `docs/` (**os docs são a verdade**).

## Idioma e tom
Responda em português do Brasil, curto e direto. Quem decide é o usuário (o "Diretor"); proponha opções com uma recomendação.

## Equipe
Agentes em `.claude/agents/`. Protocolo e fluxo em `docs/00-equipe-de-agentes.md`.
- Agentes não commitam. Toda chamada de agente leva `model` explícito.
- Uma instância do servidor/preview (`npm run dev`) aberta por vez.
- Ideia nova fora do foco atual: avise com leveza, anote uma linha em `docs/00-geladeira.md` e volte ao item atual.
- Item só é "pronto" com evidência (teste, captura ou commit).

## Foco atual
Setup inicial da documentação-verdade do projeto (brief, pilares e auditoria de pendências) sobre o protótipo v0.1.0. Fora da pauta até o Diretor aprovar: novas mecânicas, refatorações grandes e assets pagos/terceiros. (Atualize quando mudar.)

## Layout
- `src/` código do jogo (`core/`, `player/`, `world/`, `fx/`, `audio/`, `ui/`, `assets/`, `utils/`, `constants.js`)
- `public/` assets opcionais (`ASSETS_GUIDE.md`, `models/`, `textures/`, `env/`)
- `docs/` verdade do projeto (`00-equipe-de-agentes.md`, `00-pendencias.md`, `00-geladeira.md`, `01-brief-do-jogo.md`, `03-pilares.md`, `templates/`)
- `tools/` scripts (quando criados)

