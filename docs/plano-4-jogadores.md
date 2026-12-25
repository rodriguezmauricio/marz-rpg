# MarzRPG com 4 jogadores: plano

De: Claude. Para: Mauricio. Ação: LER.

Pedido de 25 dez 2026: a campanha da família (Mauricio, Fran, Karine e Josi) precisa de 4 jogadores na mesma mesa, com o Claude de mestre.

## Fases

| # | Fase | Estado | O que muda para você |
|---|---|---|---|
| 1 | Regras e estado para 2 a 6 jogadores, com testes | Feito (17 testes passando, 2 jogadores continuam iguais) | Nada visível. O site já aceita arquivo de campanha com 4 |
| 2 | Tela do projetor com 4 faixas de jogador | Falta. Precisa do seu OK num desenho A/B/C | A tela passa a mostrar as 4 fichas resumidas |
| 3 | Ficha do celular: escolher entre 4, QR por jogador, reanimar qualquer um | Falta | Cada pessoa entra com o próprio celular |
| 4 | Fagulha do casal vira Fagulha do grupo | Falta, pequeno | Texto e regra do botão |
| 5 | Lugares, mapa, inimigos e arte da campanha própria | Falta, é o maior em arte | A tela mostra a Ruína do Musgo em vez da Academia |
| 6 | Servidor para o Claude ler a sala (opcional) | Não começado | O Claude vê Vida, Mana e rolagens sem vocês falarem |

## Fase 1: o que foi feito

- `rules.js` novo: as regras que estavam dentro do `index.html` foram para um arquivo só, para poderem ser testadas.
- `fresh(n)` cria de 2 a 6 jogadores. `validate` aceita de 2 a 6 (antes recusava tudo que não fosse exatamente 2).
- Tab gira entre todos (Shift+Tab volta). Reanimar escolhe o próximo acordado. A Fagulha de cura vai para quem está com menos Vida.
- Zerar campanha mantém a quantidade de jogadores. O celular que reanima manda quem está reanimando.
- Nada mudou para quem joga com 2: conferido abrindo a mesa e testando Tab, desmaio, reanimar e cura.

## O que a fase 1 não faz ainda

Com mais de 2 jogadores a tela ainda desenha só duas fichas grandes, uma de cada lado. A criação de campanha pelo menu ainda só cria 2. A fase 2 resolve a tela.
