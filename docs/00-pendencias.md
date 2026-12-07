# Pendências

Mantida pelo `vascao`. Cada item tem ID, estado e evidência para fechar.

> Última auditoria: 2026-12-07 (pacote inicial de docs selado em commit na `main`; `docs/00-geladeira.md` vazia).

| ID | Item | Estado | Dono | Evidência para fechar |
|---|---|---|---|---|
| P-001 | Aprovar rascunhos de `docs/01-brief-do-jogo.md` e `docs/03-pilares.md` | fechado | Diretor (edição: `game-designer`) | Aprovado pelo Diretor em 2026-12-07; status atualizado em `docs/01-brief-do-jogo.md` e `docs/03-pilares.md` |
| P-002 | Definir arco de 5–10 min: papel da **luz** (`✦`) e efeito do **véu** (lacuna em `docs/01-brief-do-jogo.md`) | fechado | Diretor (spec: `game-designer`) | Decisão Opção 1 (5–10 min) em 2026-12-07; `docs/01-brief-do-jogo.md` atualizado e `docs/sistemas/veus-e-luz.md` criado |
| P-003 | Definir loop da sessão: efêmera intencional vs. persistência local leve (lacuna em `docs/01-brief-do-jogo.md`) | fechado | Diretor (spec: `game-designer`) | Decisão Opção 1 (sessão fresca + diário em `localStorage`) em 2026-12-07; `docs/01-brief-do-jogo.md` fechado e `docs/sistemas/veus-e-luz.md` alinhado |
| P-004 | Commitar trabalho solto de setup (`CLAUDE.md`, `docs/01-brief-do-jogo.md`, `docs/03-pilares.md`, `docs/00-pendencias.md`, `docs/sistemas/veus-e-luz.md`) | fechado | Diretor | Aprovado pelo Diretor em 2026-12-07; commit do pacote inicial criado na `main` com `git status` limpo |
| P-005 | Alinhar `README.md` com código e docs (diz "Nenhum asset externo" vs. `public/ASSETS_GUIDE.md` e `src/assets/AssetLoader.js`; omite `Tab` Carta Estelar, magnetares, buracos negros e **véu**) | aberto | `programador` | `README.md` atualizado e coerente com `docs/01-brief-do-jogo.md`, `CLAUDE.md` e `src/` |
| P-006 | Corrigir scripts `lint`/`format` no `package.json` (`eslint`/`prettier` ausentes em `devDependencies`; `npm run lint` falha sem `eslint.config.*`; `npm run format` acusa 39 arquivos fora do padrão) | aberto | `programador` | `npm run lint` e `npm run format` verdes via `devDependencies` + config versionada (ou decisão de removê-los) |
| P-007 | Criar script e suíte mínima de testes (sem script `test` em `package.json` e sem arquivos de teste no repo) | aberto | `programador` | `npm test` verde cobrindo lógica pura (`src/core/`, `Rng`, `ZoneNaming`) |
| P-008 | Verificar build e smoke test baseline da `v0.1.0` (`node_modules` ausente, `npm run build` falhou com `vite: not found`, sem auditoria de console pós-`89f164a`) | aberto | `programador` + `analista-de-log` | `npm run build` verde e relatório de console limpo em sessão real no navegador |
| P-009 | Definir Milestone M1 (`docs/05-milestone-M1.md` via `docs/templates/milestone.md`) após fechar brief, pilares e loops | aberto | `game-designer` | Doc do M1 criado com critério de saída em playtest e aprovado pelo Diretor |
| P-010 | Fechar 3 perguntas abertas de `docs/sistemas/veus-e-luz.md` (seção 6: cálculo do Véu, relíquias em chunks revisitados, sinalização de Luz no HUD) antes do handoff | fechado | Diretor (spec: `game-designer`) | Decisão Opção 1 (`1A + 2A + 3A`) em 2026-12-07; seção 6 fechada e `docs/sistemas/veus-e-luz.md` aprovado para handoff |

Estados: `aberto`, `em andamento`, `aguardando decisão`, `fechado` (com a evidência anotada).

## Fila de decisões
*(Nenhuma decisão pendente no momento.)*

## Fila de jogar/testar
O que precisa ser jogado ou testado por um humano antes de fechar:

- **P-008 (Smoke test baseline `v0.1.0`):** após instalar dependências, rodar `npm run dev`, testar 5 min no navegador desktop (Pointer Lock, `WASD`, `Shift`, `E`, `Q`, `C`, `M`, `Tab`, ondas de choque, magnetares, buracos negros, fallback procedural sem assets em `public/`) e passar o console ao `analista-de-log`.
