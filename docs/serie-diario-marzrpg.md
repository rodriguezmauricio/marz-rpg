# MarzRPG: diário de bordo para a websérie

Para quê: contar a construção do MarzRPG em vídeos curtos (Instagram, TikTok) e em episódios longos (YouTube).
Regra: a cada sessão, uma entrada nova no fim com data, o que foi pedido, o que foi feito, a decisão e as imagens de antes e depois.
As imagens ficam na pasta serie/ do repositório (e em Downloads/MarzRPG/serie), numeradas na ordem da história.

## O conceito da série
- Gancho: "Um casal joga RPG com uma IA como mestre, e o marido constrói a mesa de jogo com IA em uma noite."
- Personagens: Mauricio (designer e dev, lutador do vento) e Fran (exploradora do fogo), o mestre por voz (Claude) e as ferramentas (Claude, Google Flow, ChatGPT).
- Tensão da história: designer x desenvolvedor, "funciona" x "é bonito", e o design sendo puxado e empurrado até chegar lá.
- Regra de honestidade: cada ferramenta recebe crédito só pelo que fez de verdade.

## Linha do tempo

### Sessão 1, 6 de dezembro de 2026, das 22h às 5h30
1. 22h24: Mauricio traz um HTML feito por outro chat (01) e uma imagem do que ele queria (02). Pede para transformar um no outro.
   - Feito: o HTML refeito no visual da imagem, com cenário desenhado em código (03).
2. 23h15: "Isso é o MVP." Pede imagens, automação das regras, dicas na tela e diz que dá para usar vários agentes.
   - Feito: um agente programou as regras do briefing (7 pontos, custo de Magia, dificuldade, combate, Fagulhas, descanso, mapa trancado). Ao mesmo tempo, o Claude gerou no Google Flow 10 cenas e 2 personagens sem fundo.
   - Bastidor: no Flow, duas prompts se fundiram e tiveram que ser refeitas.
3. 23h50: Mauricio rabisca a tela (fichas mais finas, stepper, painéis transparentes, usar os cantos) e reclama que escolher o dado dá trabalho.
   - Decisão: ele mesmo vai criar o repositório no GitHub. Rolar com um toque e clicando na letra do atributo.
   - Feito: v3 (04).
4. 00h05: manda referências de molduras (art déco, linhas douradas, tarot).
   - Feito: molduras, anel do dado e brasão gerados no Flow, mais vinheta (05).
   - Decisão: aprovou as molduras de linha e rejeitou o brasão 3D ("muito realista, muito brilho").
5. 00h10: testa o editor de design pronto. Veredito: "o editor tá horrível". Volta para o HTML.
6. 00h36: nova direção, pergaminho + molduras + personagem de corpo inteiro na frente do painel (referências do Thargrim e da Valindra).
   - Feito: v6 (06), com textura, ícones gravados e personagens de corpo inteiro gerados no Flow.
7. 00h57: "A Fran tá parecendo um anão gigante." Personagens regerados com proporção de adulto, e a faixa preta das fichas some (07).
   - Pergunta dele: "Se você fosse um artista premiado, como faria essa tela?"
   - Resposta: um manuscrito iluminado sendo escrito ao vivo. Ele pede para tirar a localização (nada de Irlanda, fantasia genérica) e quer ver em imagem (08, 09).
8. 01h49: notas. O dele leva 7 (funciona) e o do Claude leva 6 como ferramenta e 8,5 como arte. Prompt para o ChatGPT forçar um design extremo, e a fusão dos dois conceitos gerada no Flow (10, 11).
9. 04h43: chega a prancha do ChatGPT (12). Nota 7,5: completa, mas convencional, e mudou as roupas.
   - Revelação: as roupas novas foram ideia do Mauricio, para outros estilos de campanha. Ele é um lutador com poder de vento, ela uma exploradora com magia de fogo, num mundo Harry Potter + D&D.
   - Decisões: o estilo dos painéis e da barra de cima está "perfeito, não mexer". Sai o selo "Sucesso brilhante". Dado em 3D no centro da tela, com qualquer número de lados e de dados. Personagens mais baixos, com o corpo atrás dos painéis de baixo e na frente das fichas. Ornamentos na parte de baixo (13).
   - Feito: 8 opções de roupa em alta resolução (14), ornamentos de livros, lanterna e poções, e a v8 (15, 16).
10. 04h57: Mauricio pergunta como seria multiplayer (ficha no celular, resumo na tela, todos na mesma sala). O plano foi para a lista, no documento plano-multiplayer.md. Às 5h03 ele decide: na nuvem, com Vercel e Supabase.
11. 05h00: decide transformar tudo numa websérie, e nasce este diário.
12. 05h06: "Como fica registrada a história da campanha? Essa é a parte importante, e todas vão ser originais." Nasce o registro em 3 camadas: a voz do mestre, o diário da mesa e a crônica da sessão.
13. 05h24: "Cria o repositório." No meio, a ideia de virar módulo do MarzOS com marketplace. Decisão: repositório próprio, com o MarzOS se conectando depois.
14. 05h27: momento de honestidade. O Claude ia colocar "Feito com MarzOS" no menu e no README, e o Mauricio para tudo: "Realmente foi feito com MarzOS? No momento foi o Claude. Eu não quero mentir." O selo sai, e a regra vira parte da série: cada ferramenta só leva crédito pelo que fez.

### 2 de janeiro de 2027: anime vira regra na fonte
- Pedido: que o RPG seja sempre em anime, consertado na fonte, sem precisar repetir.
- Causa: nenhum guia de arte dizia "anime", então cada pedido de imagem começava do zero. Cenas antigas da Academia têm cara de pintura.
- Feito: `estilo-das-imagens.md`, com um bloco único para colar em todo pedido, os outros guias apontando para ele e um teste que falha se alguém tirar a regra.
- Decisão: vale para todas as campanhas. O layout das telas não muda.
- Depois, no mesmo dia: cenas 1 (Entrada da Academia) e 8 (Lago Negro) refeitas em anime no Google Flow, com o bloco novo, a 0 créditos.

## Ideias de episódio
- "Uma noite, uma IA e uma mesa de RPG": a sessão 1 inteira em 8 a 12 minutos, do 01 ao v8.
- Reels de antes e depois: 01 → 03 → 06 → 07 → v8, um corte por versão.
- "Designer briga com a IA": o brasão rejeitado, o anão gigante, o editor horrível.
- "Três IAs, uma tela": Claude, Flow e ChatGPT lado a lado, com as notas da planilha.
- "Eu não quero mentir": o selo "Feito com MarzOS" que quase entrou, e por que saiu.
- A primeira partida de verdade com a Fran, gravada do projetor.

## O que gravar daqui para frente
- Tela do chat, da tela do jogo e do Flow gerando (gravação de tela).
- Reação da Fran ao ver a tela no projetor pela primeira vez.
- Uma frase de decisão por sessão, dita para a câmera.
