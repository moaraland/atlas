# Pilares (4)

> **Status:** Aprovado pelo Diretor em 2026-12-07 (verdade do projeto sobre o protótipo `v0.1.0`).

Um pilar é uma promessa que decide discussões.

## Pilar 1: Deriva sem punição, com presença
- **Promessa ao jogador:** Você pode explorar, testar e se perder no espaço sem medo de morrer ou perder o que já conquistou; o cosmos oferece atrito e estranhamento, nunca castigo.
- **Na prática, isso significa:**
  - O voo inercial (`WASD`, olhar livre, `Shift` impulso) é prazeroso por si só, mesmo quando não há nada imediato para coletar.
  - Fenômenos espaciais (ondas de choque, pulsos de magnetares, gravidade de buracos negros) alteram sua percepção ou rota (como inverter controles por 5,5s ou puxar a sonda), mas não destroem o jogador nem tiram progresso.
  - O jogador controla seu próprio conforto sensorial a qualquer momento (`Q` silêncio reduz som e brilho; `M` silencia o áudio).
- **Quando duas ideias brigam, este pilar escolhe:** Entre um buraco negro que mata a sonda ou rouba luz coletada vs. um buraco negro que curva a trajetória e exige manobra para escapar (ou arremessa a sonda para outra região), este pilar escolhe o desvio sem perda.
- **O que ele proíbe:** Barra de vida, morte/game over, perda de relíquias coletadas, cronômetros de falha e qualquer forma de combate.

## Pilar 2: Silêncio que fala
- **Promessa ao jogador:** Cada som, cor e palavra tem espaço para respirar; nada grita nem disputa sua atenção de forma agressiva.
- **Na prática, isso significa:**
  - A trilha procedural e os efeitos sonoros acompanham o ritmo da deriva em vez de acelerar artificialmente o jogador.
  - Textos poéticos aparecem em minúsculas, de forma esparsa e curta, mantendo peso emocional em vez de virar ruído constante.
  - A interface permanece minimalista e secundária ao espaço 3D, revelando camadas extras (Carta Estelar, coleção) só quando chamadas.
- **Quando duas ideias brigam, este pilar escolhe:** Entre explicar uma anomalia com modal bloqueante e alerta vermelho piscando vs. comunicá-la por silhueta, som e uma pista discreta no radar/HUD, este pilar escolhe a comunicação silenciosa.
- **O que ele proíbe:** Pop-ups de recompensa estilo arcade ("+60! Combo x3!"), tutoriais longos e bloqueantes, indicadores barulhentos e paredes de texto explicando lore.

## Pilar 3: Curiosidade no infinito, não lista de tarefas
- **Promessa ao jogador:** Você escolhe o rumo, o ritmo e o momento de parar; o mundo convida com sinais sutis em vez de mandar.
- **Na prática, isso significa:**
  - Navegar alterna entre leitura imediata (radar + seta para a relíquia mais próxima + pulso `E` comungar) e leitura ampla (Carta Estelar em `Tab`), deixando o jogador escolher seu próximo destino.
  - Relíquias, zonas nomeadas e anomalias raras existem para recompensar desvio de rota e observação, sem impor caminho obrigatório.
  - Qualquer camada futura de progressão (véus, luz, descobertas) deve abrir novas sensações ou curiosidades, não obrigar repetição mecânica.
- **Quando duas ideias brigam, este pilar escolhe:** Entre uma missão fixa ("colete 10 relíquias raras para avançar de nível") vs. um fenômeno ou relíquia rara visível à distância que o jogador decide investigar por vontade própria, este pilar escolhe a atração por curiosidade.
- **O que ele proíbe:** Checklists obrigatórios, metas diárias punitivas, marcadores de objetivo fixos cobrindo o espaço 3D e grind para liberar o núcleo do jogo.

## Pilar 4: Entrada imediata e leveza procedural
- **Promessa ao jogador:** Abrir o navegador e já estar flutuando em segundos, com movimento fluido e sem atrito técnico.
- **Na prática, isso significa:**
  - Tudo no jogo funciona de forma completa a partir de geração procedural (geometrias, shaders, texturas e Web Audio) como base garantida.
  - Assets externos em `public/` são sempre opcionais e carregados progressivamente, enriquecendo a cena sem travar o início nem quebrar quando ausentes.
  - Parâmetros de "sentimento" (velocidades, cores, densidades, durações) ficam centralizados e fáceis de ajustar sem mexer na lógica.
- **Quando duas ideias brigam, este pilar escolhe:** Entre um efeito dependente de pacotes pesados de assets obrigatórios ou que derrube o framerate vs. uma solução leve em shader/procedural que preserva abertura rápida e fluidez, este pilar escolhe leveza e fluidez.
- **O que ele proíbe:** Telas longas de carregamento obrigatório, dependência rígida de assets externos para o jogo funcionar e excessos visuais que quebrem a suavidade da deriva.
