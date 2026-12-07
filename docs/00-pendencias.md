# Pendências

Mantida pelo `vascao`. Cada item tem ID, estado e evidência para fechar.

> Última atualização: 2026-12-07 (checkpoint do Milestone M1 selado em commit na `main`; pendentes apenas `P-006` e playtest humano de `P-008`; `docs/00-geladeira.md` vazia).

| ID | Item | Estado | Dono | Evidência para fechar |
|---|---|---|---|---|
| P-001 | Aprovar rascunhos de `docs/01-brief-do-jogo.md` e `docs/03-pilares.md` | fechado | Diretor (edição: `game-designer`) | Aprovado pelo Diretor em 2026-12-07; status atualizado em `docs/01-brief-do-jogo.md` e `docs/03-pilares.md` |
| P-002 | Definir arco de 5–10 min: papel da **luz** (`✦`) e efeito do **véu** (lacuna em `docs/01-brief-do-jogo.md`) | fechado | Diretor (spec: `game-designer`) | Decisão Opção 1 (5–10 min) em 2026-12-07; `docs/01-brief-do-jogo.md` atualizado e `docs/sistemas/veus-e-luz.md` criado |
| P-003 | Definir loop da sessão: efêmera intencional vs. persistência local leve (lacuna em `docs/01-brief-do-jogo.md`) | fechado | Diretor (spec: `game-designer`) | Decisão Opção 1 (sessão fresca + diário em `localStorage`) em 2026-12-07; `docs/01-brief-do-jogo.md` fechado e `docs/sistemas/veus-e-luz.md` alinhado |
| P-004 | Commitar trabalho solto de setup (`CLAUDE.md`, `docs/01-brief-do-jogo.md`, `docs/03-pilares.md`, `docs/00-pendencias.md`, `docs/sistemas/veus-e-luz.md`) | fechado | Diretor | Aprovado pelo Diretor em 2026-12-07; commit `631204d` criado na `main` com `git status` limpo |
| P-005 | Alinhar `README.md` com código e docs (diz "Nenhum asset externo" vs. `public/ASSETS_GUIDE.md` e `src/assets/AssetLoader.js`; omite `Tab` Carta Estelar, magnetares, buracos negros e **véu**) | fechado | `programador` | Em 2026-12-07: `README.md` atualizado pelo `programador` e conferido com assets opcionais em `public/` (fallback procedural), `Tab`/`Esc`, anomalias, Véus/Luz/Diário e `npm test` / `npm run build` |
| P-006 | Corrigir scripts `lint`/`format` no `package.json` (`eslint`/`prettier` ausentes em `devDependencies`; `npm run lint` falha sem `eslint.config.*`; `npm run format` acusa 39 arquivos fora do padrão) | aberto | `programador` | `npm run lint` e `npm run format` verdes via `devDependencies` + config versionada (ou decisão de removê-los) |
| P-007 | Criar script e suíte mínima de testes (sem script `test` em `package.json` e sem arquivos de teste no repo) | fechado | `programador` | Em 2026-12-07: `"test": "node --test"` adicionado em `package.json` + suíte em `test/`; `npm test` confirmado verde (**35/35** testes em 9 suítes) |
| P-008 | Verificar build e smoke test do M1 (`v0.1.0` + Etapa 2) | em andamento | `programador` + `analista-de-log` + `diretor-de-arte` | Parcial (2026-12-07): `npm test` verde (**35/35** em 9 suítes), `npm run build` verde (71 módulos; loaders opcionais em chunks dinâmicos), auditoria do `analista-de-log` + correções aplicadas e revalidação automatizada em `http://localhost:5173` aprovada nos 6 checks funcionais com `0` erros no console. Falta: playtest humano de 5–10 min (critério de saída do M1) + revisão visual final do `diretor-de-arte` |
| P-009 | Definir Milestone M1 (`docs/05-milestone-M1.md` via `docs/templates/milestone.md`) após fechar brief, pilares e loops | fechado | Diretor (rascunho: `game-designer`) | Aprovado pelo Diretor em 2026-12-07 (Opção 1: `1A + 2A`); `docs/05-milestone-M1.md` oficializado (`Tab — carta` nas legendas incluído no M1; centro do Buraco Negro fora do M1/backlog) e `Foco atual` atualizado em `CLAUDE.md` |
| P-010 | Fechar 3 perguntas abertas de `docs/sistemas/veus-e-luz.md` (seção 6: cálculo do Véu, relíquias em chunks revisitados, sinalização de Luz no HUD) antes do handoff | fechado | Diretor (spec: `game-designer`) | Decisão Opção 1 (`1A + 2A + 3A`) em 2026-12-07; seção 6 fechada e `docs/sistemas/veus-e-luz.md` aprovado para handoff |
| P-011 | Commitar pacote pronto do M1 sem commit (`CLAUDE.md`, `README.md`, `package.json`, `docs/02-arte.md`, `docs/05-milestone-M1.md`, `docs/21-roteiro.md`, `docs/00-pendencias.md`, `src/`, `test/`) | fechado | Diretor | Aprovado pelo Diretor em 2026-12-07 (Opção 1); checkpoint do Milestone M1 commitado na `main` com `git status` limpo |

Estados: `aberto`, `em andamento`, `aguardando decisão`, `fechado` (com a evidência anotada).

## Fila de decisões
*(Nenhuma decisão pendente no momento.)*

## Fila de jogar/testar
O que precisa ser jogado ou testado por um humano antes de fechar:

- **P-008 (Playtest humano M1 — 5–10 min):** testes unitários (**35/35**), build (`vite build`), auditoria do `analista-de-log` e revalidação automatizada no navegador (`StartScreen`, clique sem Enter, `HUD` com `tab carta` e sem Estágio de Luz, `C` diário, `Tab` Carta Estelar, `Esc`, `Q` silêncio, `0` erros no console) já passaram. Falta rodar `npm run dev`, jogar 5–10 min no navegador desktop conferindo ritmo de Véus/Luz, diário entre recargas, anomalias e silêncio (`Q`), e concluir a revisão visual final do `diretor-de-arte` para fechar o critério de saída do M1.
