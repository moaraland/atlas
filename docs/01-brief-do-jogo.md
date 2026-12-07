# Brief do jogo (uma página)

> **Status:** Brief completo aprovado pelo Diretor em 2026-12-07 (P-001, P-002 e P-003 fechados; sem lacunas abertas).

- **Nome provisório:** Atlas Drift
- **Pitch em uma frase:** Experiência contemplativa de deriva livre em um espaço procedural infinito, onde você pilota uma sonda silenciosa para recolher relíquias luminosas e atravessar anomalias cósmicas que desafiam seu senso de direção — sem combate, sem cronômetro e sem morte.
- **Gênero e plataforma:** Exploração espacial contemplativa em 3ª pessoa; Web desktop (navegador moderno, Three.js + Vite, controle por mouse com Pointer Lock + teclado).
- **Jogador-alvo:** Pessoas que buscam sessões curtas (5 a 10 min, livres para se estender) de descompressão, atmosfera audiovisual e exploração serena no navegador, sem pressão competitiva nem curva pesada de entrada.
- **Fantasia central:** Ser uma pequena sonda errante em um cosmos vasto e melancólico, recolhendo vestígios de luz esquecidos pelo vazio enquanto aprende a fluir com — e não vencer — as forças do espaço.
- **Loop de 30 segundos *(ativo na v0.1.0)*:**
  1. Derivar livremente em 3D (`WASD`, mouse e `Shift` impulso) sob trilha procedural.
  2. Ler o entorno pelo radar circular (`E` comungar amplia alcance por 6s) ou pela Carta Estelar (`Tab`).
  3. Contornar ondas de choque, pulsos de magnetares (ambos desorientam e invertem `WASD` por 5,5s) e o puxão gravitacional de buracos negros.
  4. Aproximar-se de uma relíquia (`comum`, `raro` ou `épica`) até a atração magnética recolhê-la, recebendo retorno sonoro, pontos de **luz** (`✦`), entrada na coleção (`C`) e eventual frase poética.
- **Loop de 5 a 10 minutos *(aprovado em P-002 — ver `docs/sistemas/veus-e-luz.md`)*:**
  Progressão contemplativa sem portão: ao cruzar macro-zonas, o jogador atravessa **véus** que transformam gradualmente o cosmos (paleta e névoa, harmonia da trilha, presença de fenômenos e chance de relíquias raras/épicas). Em paralelo, a **luz** (`✦`) acumulada evolui sutilmente a presença e a percepção da sonda (aura, alcance de radar, comunhão e Carta Estelar, além de marcos poéticos), sem bloqueios de avanço, loja ou grind.
- **Loop da sessão *(aprovado em P-003)*:**
  Cada visita inicia uma deriva fresca no Véu I (preservando o ritmo e o arco completo de 5 a 10 min sem saturar a experiência), enquanto a coleção (`C`), os véus já alcançados e as descobertas persistem em `localStorage` como um diário de viagens — dando ponto natural de parada e motivo calmo para voltar. Inclui opção discreta para limpar a memória e fallback silencioso em memória caso `localStorage` esteja indisponível.
- **Referências:**
  - *Journey / ABZÛ / Exo One:* **pegar** o prazer tátil do deslocamento, a escala contemplativa e a narrativa sugerida por ambiente e música; **NÃO pegar** progressão linear fechada ou cinemáticas caras.
  - *Outer Wilds / No Man's Sky (lado exploratório):* **pegar** o assombro diante de fenômenos cósmicos e a leitura cartográfica; **NÃO pegar** sobrevivência, combate, inventário complexo, crafting ou simulação punitiva.
  - *Experiências web generativas:* **pegar** abertura imediata no navegador (núcleo 100% procedural com suporte progressivo a assets opcionais em `public/`); **NÃO pegar** passividade de screensaver sem agência de navegação.
- **Fora do escopo:** Combate, armas, barra de vida, morte/game over; cronômetros de falha; crafting, combustível/oxigênio ou gestão de inventário; loja, moedas pagas ou monetização agressiva; multiplayer em tempo real; diálogos extensos ou exposição pesada de lore; versão mobile/gamepad ou VR antes de fechar o núcleo desktop.
- **Maior risco:** Encantar nos primeiros 2 minutos pela atmosfera audiovisual, mas perder tração entre 5 e 10 minutos se as transições entre véus e a evolução por luz forem sutis demais para serem sentidas, ou se o diário persistente não transmitir senso genuíno de memória acumulada entre visitas.
