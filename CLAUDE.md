# Atlas Drift

Jogo web contemplativo de flutuação livre no espaço infinito: deriva, coleta relíquias brilhantes e desvia de ondas de choque desorientadoras, com visuais procedurais, trilha principal em arquivo CC (`public/audio/ultra-deep-field.mp3`) e fallback para o pad procedural (e suporte a assets opcionais). Engine: Three.js + Vite (Web / JS ESM). Código em `src/`. Docs em `docs/` (**os docs são a verdade**).

## Idioma e tom
Responda em português do Brasil, curto e direto. Quem decide é o usuário (o "Diretor"); proponha opções com uma recomendação.

## Equipe
Agentes em `.claude/agents/`. Protocolo e fluxo em `docs/00-equipe-de-agentes.md`.
- Agentes não commitam. Toda chamada de agente leva `model` explícito.
- Uma instância do servidor/preview (`npm run dev`) aberta por vez.
- Ideia nova fora do foco atual: avise com leveza, anote uma linha em `docs/00-geladeira.md` e volte ao item atual.
- Item só é "pronto" com evidência (teste, captura ou commit).

## Foco atual
**Milestone M1 — Arco Contemplativo (Véus, Luz e Memória)** (`docs/05-milestone-M1.md`, aprovado em 2026-12-07): entregar `docs/sistemas/veus-e-luz.md`, diário local em `localStorage` (com início fresco no Véu I / Estágio 0), `Tab — carta` nas legendas e higiene técnica mínima (`P-005`, `P-006`, `P-008`). Fora da pauta no M1: centro do Buraco Negro (M2), combate/morte/loja, novas anomalias, mobile/gamepad e refatorações grandes.

## Layout
- `src/` código do jogo (`core/`, `player/`, `world/`, `fx/`, `audio/`, `ui/`, `assets/`, `utils/`, `constants.js`)
- `public/` assets (`ASSETS_GUIDE.md`, `audio/`, `models/`, `textures/`, `env/`)
- `docs/` verdade do projeto (`00-equipe-de-agentes.md`, `00-pendencias.md`, `00-geladeira.md`, `01-brief-do-jogo.md`, `03-pilares.md`, `templates/`)
- `tools/` scripts (quando criados)

