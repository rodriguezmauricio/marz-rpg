# Estilo das imagens: sempre anime

**Regra fixa do Mauricio (2 de janeiro de 2027): toda imagem do MarzRPG é anime. Não é opção de campanha e não se pergunta de novo.**

- Vale para tudo que é desenhado: cenas, fundos, personagens, retratos, inimigos, itens, capas e imagens feitas durante o jogo, em todas as campanhas.
- Se outro texto do projeto disser "cena pintada", "pintura", "ilustração" ou "iluminura", a imagem continua sendo anime.
- É só sobre as imagens. O layout das telas (papéis, molduras, letras) segue a `direcao-de-arte.md` e não muda por causa desta regra.

## Como usar
Cole o bloco abaixo, inteiro, no começo de todo pedido de imagem, em qualquer ferramenta. Depois dele vem a descrição da cena. Ele fica em inglês porque vai direto para o gerador de imagens.

```text
ART STYLE (mandatory, every picture of every marzRPG game): 2D anime, classic shonen look.
- Line: confident black ink outline, thicker on the outer shape, thin inside, visible line art on backgrounds too.
- Colour: flat cel shading with hard-edged shadows. No soft gradients on skin or cloth. Night scenes: deep navy and indigo with one warm source (lantern, door, window) as the only hot colour.
- Faces: big simple expressive eyes with one small highlight each. Recognisable by hair, brows, jaw and outfit, never by a photo look.
- Hair and cloth: dynamic strands, spiky where the character is.
- Backgrounds: anime background art, painted-watercolor washes are fine but the line art stays visible. Speed lines only for motion.
- NEVER: a painting look (oil, gouache, realistic brushwork as the main look), 3D render or 3D-model look, photorealism, chibi, a generic "cinematic illustration" look, letters, numbers, logos or watermarks inside the picture, real-show logos, symbols or named costumes, blood.
- Characters: same face, hair, outfit and marks as their reference picture in every shot. If no reference exists yet, draw the character sheet first.
```

## Antes de aceitar uma imagem
1. Dá para ver a linha preta do contorno, também no fundo?
2. As sombras são chapadas, com borda dura?
3. Parece um quadro de anime, e não pintura, foto ou 3D?

Um "não" em qualquer uma: refazer.

Se o bloco mudar aqui, mude a cópia em `prompt-chatgpt.txt`. `tests/estilo-anime.test.js` avisa quando as duas ficam diferentes.
