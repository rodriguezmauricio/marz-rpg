# MarzRPG com 4 jogadores: plano

De: Claude. Para: Mauricio. Ação: LER.

Pedido de 25 dez 2026: uma campanha de 4 jogadores na mesma mesa, com o Claude de mestre.

## Fases

| # | Fase | Estado | O que muda para você |
|---|---|---|---|
| 1 | Regras e estado para 2 a 6 jogadores, com testes | Feito (17 testes passando, 2 jogadores continuam iguais) | Nada visível. O site já aceita arquivo de campanha com 4 |
| 2 | Tela do projetor com painéis de herói (orbes de Vida e Mana) | Feito, desenho B aprovado. Com 3 a 6 jogadores a cena vira tela cheia; com 2, tudo como antes | A tela mostra um painel por jogador e um dock com dados, ficha, rolamentos e mapa |
| 3 | Ficha do celular: escolher entre 4, QR por jogador, reanimar qualquer um | Feito, conferido em 390 px | Cada pessoa entra com o próprio celular |
| 4 | Fagulha do casal vira Fagulha do grupo | Feito (textos do celular; a regra da cura já ia para quem tem menos Vida) | Texto do botão |
| 5 | Cenas, nomes e imagens de uma campanha própria, vindos de um arquivo de fora do site | Feito: Menu > Campanha de arquivo, até 40 cenas, cenas seladas com palavra do mestre. Mapa e inimigos sugeridos ficam só da Academia | A tela mostra as cenas da campanha no lugar da Academia |
| 6 | Servidor para o Claude ler a sala (opcional) | Não começado | O Claude vê Vida, Mana e rolagens sem vocês falarem |

## Fase 1: o que foi feito

- `rules.js` novo: as regras que estavam dentro do `index.html` foram para um arquivo só, para poderem ser testadas.
- `fresh(n)` cria de 2 a 6 jogadores. `validate` aceita de 2 a 6 (antes recusava tudo que não fosse exatamente 2).
- Tab gira entre todos (Shift+Tab volta). Reanimar escolhe o próximo acordado. A Fagulha de cura vai para quem está com menos Vida.
- Zerar campanha mantém a quantidade de jogadores. O celular que reanima manda quem está reanimando.
- Nada mudou para quem joga com 2: conferido abrindo a mesa e testando Tab, desmaio, reanimar e cura.

## O que ainda falta

Inimigos próprios da campanha (hoje só os da Academia ou o inimigo livre) e um mapa por campanha. As imagens e os textos de uma campanha privada nunca entram neste repositório público: vão no arquivo de campanha.

## Livro-jogo (28 dez)
Passo 1: motor sem tela (`livro.js`), roteiro selado no arquivo, desvio do inimigo e dado informado pelo jogador. Passo 2: a tela (`livro-mesa.js`): texto sobre a imagem, Escolhas, barras no corpo, caixa de dado, saída automática ou "Seguir", inimigo do roteiro no combate, andamento salvo. Falta: combate dentro do pergaminho (atacar, esquivar e truques de combate com dado do jogador), momentos de herói e poções no celular, pontos dos heróis das outras cenas, mapa com pinos.

Passo 3 (narração): `voz.js` liga cada clipe ao texto do roteiro por uma chave do texto; o áudio vai selado no arquivo com a palavra do livro (`livro.voz`), é guardado no navegador depois da palavra e toca sozinho a cada texto mostrado. Passo 4 (combate): aba Combate no pergaminho com dado do jogador (atacar, esquivar, truques de combate do roteiro). Falta: momentos de herói e poções no celular, pontos dos heróis das outras cenas, mapa com pinos.
