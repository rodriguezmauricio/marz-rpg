# MarzRPG multiplayer: plano (dezembro de 2026)

DECISÃO (7 de dezembro de 2026, 5h03): hospedar NA NUVEM, com Vercel e Supabase Realtime ou PartyKit. A versão local fica descartada.
DECISÃO (7 de dezembro de 2026, 5h26): o MarzRPG fica no repositório próprio (rodriguezmauricio/marz-rpg). Nada de selo "Feito com MarzOS" enquanto não for verdade: até aqui ele foi feito com o Claude, o Google Flow e o ChatGPT.

Objetivo: todos na mesma sala, em tempo real. Cada jogador usa a própria ficha no celular, e a tela do projetor mostra a cena, o mapa, os dados e um resumo de cada jogador.

## Como funciona na mesa
1. A tela do projetor (/mesa) mostra um QR code com o código da sala.
2. Cada jogador escaneia o código e abre a ficha no celular (/ficha): escolhe ou cria o personagem.
3. A ficha completa (atributos, itens, anotações, botão Rolar) fica só no celular.
4. A tela mostra cena, mapa, inimigo, a rolagem em 3D no centro e uma faixa com o resumo de cada jogador: nome, cor, Vida, Magia e última rolagem.
5. O mestre (a IA por voz, ou uma pessoa) segue como hoje. Opcional: um painel /mestre para trocar cena, inimigo e Fagulhas.

## Peças necessárias
- Estado da sala num servidor, que decide tudo: campanha, cena, jogadores, inimigo, Fagulhas e histórico.
- Sincronização em tempo real com WebSocket: rolagem, mudança de Vida e Magia, troca de cena, edição de itens.
- Dado sorteado no servidor, para ninguém discutir resultado. A animação toca na tela grande.
- Reconexão automática: o celular dorme e a conexão cai (principalmente no iPhone).
- Entrada por QR code e código da sala, sem contas na primeira versão.
- Layout de 2 a 6 jogadores na faixa de resumo, com arte por jogador.
- Campanhas salvas para continuar outro dia.
- Diário da mesa salvo no banco: cada troca de cena, rolagem, dano e Fagulha, com horário (ver registro-da-campanha.md).
- Opcional: um servidor MCP (Model Context Protocol) com o estado da sala, para o Claude ler fichas e rolagens sem os jogadores precisarem ditar.

## Por que a nuvem
| | Local (no MarzOS) | Na nuvem (escolhida) |
|---|---|---|
| Internet | Não precisa, só o Wi-Fi da casa | Precisa |
| Custo | Zero | Plano grátis basta no começo |
| Configuração | O MarzOS sobe o servidor; os celulares entram pelo IP da rede | Link fixo, funciona em qualquer rede |
| Vira produto | Difícil | Sim, base para vender |
| Risco | Wi-Fi de convidados bloqueia aparelho com aparelho | Depende da internet na hora do jogo |

## MarzRPG e MarzOS, sem mentir
Até aqui, o MarzRPG foi construído com o Claude (código e direção), o Google Flow (imagens) e o ChatGPT (referência de design). O MarzOS não participou.
O MarzOS só entra no crédito quando fizer parte de verdade, e o crédito diz exatamente o que ele fez. Papéis possíveis:
- Conteúdo: o pipeline de vídeo do MarzOS (Remotion) transforma as gravações e as crônicas em reels, cortes e episódios. Crédito honesto: "vídeos produzidos com MarzOS".
- Memória da campanha: guardar crônicas, bíblias e o diário da mesa de cada sessão.
- Assistente do mestre: o Hermes lê o estado da sala e prepara cenas, inimigos e imagens entre as sessões.
- Módulo: um módulo leve do MarzOS se conecta ao MarzRPG por API. Se um dia houver marketplace, ele pode ser o primeiro item.

## Fases (refeitas para a nuvem)
1. Base: repositório no GitHub (rodriguezmauricio/marz-rpg, privado), Next.js na Vercel, projeto no Supabase. O HTML atual vira /mesa.
2. MVP: sala com código e QR, /ficha no celular para 2 jogadores, estado da sala sincronizado, dado sorteado no servidor com a animação na /mesa.
3. Campanhas salvas no banco do Supabase, de 3 a 6 jogadores e painel /mestre.
4. MCP para a IA ler o estado da sala, módulo do MarzOS (só se for usado de verdade), som e vibração no celular, expressões dos personagens.

## Fase 2 em andamento (7 de dezembro de 2026)
- Feito: /mesa (index.html) e /ficha (ficha.html), sem Next.js por enquanto. São páginas estáticas na Vercel, para sair rápido; o Next.js volta na fase 3, se precisar.
- A mesa é a autoridade: guarda o estado, sorteia os dados e transmite. O celular só pede ações (rolar, Vida e Magia, pontos, itens, nome, descansar, reanimar). Isso substitui, por ora, o "dado sorteado no servidor": quem sorteia é a tela que todos estão vendo.
- Transporte: Supabase Realtime (Broadcast), sem tabelas. Sem a chave configurada, funciona entre abas do mesmo navegador (modo local, para testes).
- Menu da mesa > Celulares (multiplayer): código da sala e um QR code por jogador.
- O resultado só chega ao celular depois da animação na tela grande, para não estragar a surpresa. O celular vibra no resultado e fica com a tela acesa durante o jogo.
- Testado: entre abas no navegador, criação da ficha, rolagem, Vida, itens e nome, com 2 celulares. Ainda não testado: a nuvem de verdade e celulares reais.
- Falta: projeto no Supabase (URL e chave pública em config.js) e ligar a Vercel ao repositório.

## A decidir
- Supabase Realtime (banco + tempo real juntos, bom para salvar campanhas) ou PartyKit (salas mais simples, ótimo para tempo real). Recomendação: Supabase, porque as campanhas precisam ficar salvas.

## Stack
TypeScript, Next.js na Vercel e Supabase (Postgres + Realtime). O HTML atual vira duas rotas, /mesa e /ficha, sobre o mesmo estado.
