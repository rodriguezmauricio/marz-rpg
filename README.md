# MarzRPG

Construído com o Claude (código, regras e direção de arte), com imagens geradas no Google Flow e uma referência de design do ChatGPT.

Mesa de RPG para casais, duplas ou jogador solo, com uma IA como mestre por voz. A tela roda no projetor: fichas, mapa da campanha, cena, inimigo e dados 3D no centro.

## Como abrir
Abra `index.html` no navegador, em tela cheia, no computador ligado ao projetor. As imagens ficam na pasta `img/` e são carregadas sozinhas. O dado 3D usa a biblioteca three.js pela internet; sem conexão, aparece o dado simples.

## O que tem na tela
- Duas fichas com as regras do 3D&T simplificado automatizadas: 7 pontos, Vida e Mana = Resistência × 5, custo de Mana por dado extra, dificuldade, combate, Fagulhas, descanso e desmaio.
- Mapa de 10 cenas, com as cenas 6 a 10 trancadas até a 5.
- Dados 3D no meio da tela, de 1 a 10 dados com 2 a 100 lados. O resultado aparece grande e vai para o histórico.
- Som por cena em duas camadas, Música e Ambiente, com crossfade ao trocar de cena. No botão de som da mesa: volume geral, e cada camada liga, desliga e tem volume próprio (começa baixo). Sons originais em `audio/`, licença CC0: ver `docs/audio-creditos.md`.
- Atalhos: Espaço rola, Tab troca o jogador, 1 a 0 trocam a cena, M liga o som.

## Tela de entrada
`entrada.html` é a primeira tela: a pessoa escolhe **Solo, Casais ou Grupos** (três portas de papel) e vê as aventuras daquele modo: continuar a que parou (com as cenas já visitadas), começar uma nova ou ver o que vem aí. "Continuar" e "Começar" levam à mesa (`index.html`) já na campanha certa: a tela deixa um bilhete no navegador e `campanhas.js` o lê. O campo de código leva ao celular (`ficha.html?sala=...`). Não há conta nem senha: tudo vem do que a mesa já guarda no navegador. Na mesa, Menu > Tela de entrada volta para lá. Layout: papel rasgado, o design final (ver `papel/LEIA-ME.md`). Lógica pura em `entrada.js` (`tests/entrada.test.js`), tela em `entrada-tela.js` e `entrada.css` (`tests/entrada.smoke.js`). O site ainda abre direto na mesa em `/`; trocar a raiz pela entrada é decisão do Mauricio.

## Campanhas
Menu > Campanhas troca de campanha sem apagar as outras e cria campanhas novas, a dois ou solo. Na solo, a tela mostra uma ficha só. Cada campanha tem a sua pasta em `campanhas/` com o briefing do mestre e a bíblia. "Zerar campanha" zera só a que está aberta.

## Pastas
- `img/`: cenas, personagens, ícones, molduras e ornamentos. Em `img/opcoes/` ficam as 8 opções de roupa.
- `docs/`: briefing do mestre, plano do multiplayer, registro da campanha, diário da websérie, conceito artístico e prompt usado no ChatGPT.
- `serie/`: imagens de cada etapa da construção, numeradas na ordem da história.

## Testes
As regras puras ficam em `rules.js`, `jogadores.js` e `campanha-pack.js` e são testadas com `node --test tests/*.test.js` (sem instalar nada). A mesa e o celular aceitam de 2 a 6 jogadores (ver `docs/plano-4-jogadores.md`). Os testes de navegador são `tests/*.smoke.js` (precisam do Playwright: `NODE_PATH=$(npm root -g) node tests/herois.smoke.js`).

### Campanha de fora
Uma campanha com mais cenas, nomes e imagens que as 10 da Academia vem de um arquivo que o mestre abre na hora (Menu > Campanha de arquivo). O arquivo fica só no navegador de quem abriu (IndexedDB) e nada dele entra neste repositório, que é público. Cada cena pode trazer um inimigo (nome, Defesa, Vida, Dano, Mana): o combate abre quando a mesa chega na cena. O mapa da Academia fica escondido; a lista "Cenas" faz o papel de mapa. Cenas surpresa vão seladas (AES-GCM) e só abrem com a palavra do mestre. Os heróis também vêm no arquivo e podem trazer a ficha inteira (classe, atributos, Vida e Mana, ataque básico, truques, equipamento, status, retrato do corpo inteiro): as fichas já nascem prontas e travadas, sem a tela de criar personagem, e só o nome pode mudar. Cada truque tem custo de Mana e é usado na ficha grande da mesa ou na gaveta Ficha do celular; o gasto entra no histórico. Para montar o arquivo: `node tools/montar-campanha.mjs <pasta> <saida.json>` (formato no cabeçalho da ferramenta).

### Livro-jogo
O arquivo da campanha pode trazer um livro-jogo da sessão: o roteiro inteiro vai selado com uma palavra da sessão (Menu > Livro da sessão; plain text nunca entra no arquivo). Com ele aberto, a mesa mostra o texto da cena sobre a imagem, "Escolhas" em pergaminho (Fazer, Conversar, Olhar), os heróis como barras de vida e Mana no corpo de cada personagem (a cena diz onde cada um está; quem não aparece na imagem fica num cantinho de cima, fora da cena; sem ponto nenhum, os heróis vão para uma fita na borda) e uma caixa de dado: a mesa rola ou o jogador digita o número do dado dele. A lógica pura está em `livro.js` (testes em `tests/livro*.test.js`), a tela em `livro-mesa.js` (`tests/livro.smoke.js`). Formato do roteiro e das saídas: comentários no topo de `livro.js`. No celular (ficha.html), com o livro aberto na mesa, o botão **Livro** mostra o momento do herói, as ações dele (truques, como a poção) e as livres, e no combate Atacar, os truques dele e "o inimigo ataca você"; quando a mesa espera o dado dele a gaveta abre sozinha (rolar na tela ou digitar o número do dado). O celular só pede: a mesa confere de quem é a ação e aplica (`lvfPublico` e `lvfFone` em `livro.js`, `tests/livro-fone.test.js`; `tests/livro-fone.smoke.js` abre a mesa e dois celulares de verdade). O texto da história nunca vai para o celular, só rótulos. Tudo que mora no roteiro (texto, nomes, imagens) fica no arquivo, nunca neste repositório.

#### Combate no pergaminho
Quando a cena tem inimigo, o pergaminho abre na aba **Combate**: "o inimigo ataca [herói]" (o jogador rola 1d6 + Habilidade contra o desvio do inimigo; se falhar, leva o dano menos a Armadura, mínimo 1), "Atacar" (1d6 + Força ou Poder de Fogo, o que a ficha manda, contra a Defesa; acertou = atributo + 2 de dano) e os truques de combate que o roteiro traz em `acoes` com `efeito`: `bonus_dano` (fica no herói até sair da cena), `ataque_pdf` e `ataque_em_todos` (um ataque; este só uma vez por combate) e `tabela` (rola um dado). O dado é sempre do jogador: na tela ou o número do dado dele. Dados extras custam 1 de Mana cada, como nos testes. O golpe que derruba o inimigo leva a linha do dano junto da vitória do roteiro. Com os heróis mais à esquerda da cena, o pergaminho vai para a direita (o ⇄ inverte). Regras puras: `lvmArma`, `lvmDano`, `lvmEsquiva`, `lvmCombateAcoes`, `lvmTruqueUsar` em `livro.js` (`tests/livro-combate.test.js`); tela em `livro-mesa.js` (`tests/livro.smoke.js`). Com vários inimigos na cena o livro ainda trata o grupo como um inimigo só.

#### Narração do livro
O arquivo também pode trazer a voz do livro: um clipe mp3 para cada texto do roteiro, selado com a mesma palavra (`livro.voz`). Cada texto que aparece na tela toca o clipe dele; o arquivo guarda só "chave do texto -> clipe", nunca o texto. Um botão liga e desliga a voz e "Ouvir de novo" repete. A saída automática da cena espera a voz acabar. Se um texto do roteiro muda, o clipe dele deixa de casar e a cena fica muda naquele trecho até regravar (o montador avisa quais textos ficaram sem voz). Montar: `"livro_voz": "<pasta com manifesto.json e .wav>"` no `campanha.json` (ffmpeg converte para mp3 mono; `"livro_voz_kbps"`, padrão 32). A lógica pura está em `voz.js` (`tests/voz.test.js`), a tela em `livro-mesa.js` (`tests/voz.smoke.js`, precisa de ffmpeg). O resumo "para a próxima vez" nunca entra na voz: a mesa não o mostra.

#### Roteiro versão 2: lugar, viagem e pergunta antes de sair
O roteiro pode trazer, por cena: `lugar` (um nome só, mostrado na tela), `partida` e `chegada` (mudar de lugar é uma batida própria: "vocês saem de...", depois "vocês chegaram em...", depois o texto da cena), `enfase` (trechos do texto que aparecem devagar, em negrito), `antes_de_sair` (a pergunta que a mesa faz ANTES de mudar de lugar: só a opção com `vai_para` leva o grupo; as outras ficam na cena; a opção `ideia` abre uma caixa e a anota no estado da mesa) e, no topo do roteiro, `importantes_da_noite` (coisas marcadas: quando uma chega, o texto vem devagar e a mesa espera o grupo reagir antes de abrir as escolhas; `descricao_longa` pode apontar para o texto de uma cena, como `"c1.texto"`). Roteiro sem esses campos funciona como antes. A narração ganha os clipes `<cena>.partida`, `<cena>.chegada` e `<cena>.antes_de_sair`. Lógica pura em `livro.js` (`lvEnfase`, `lvEtapa`, `lvAvancar`, `lvImportante`, `lvReagir`, `lvAbrirPergunta`, `lvSairEscolher`, `lvIdeia`; `tests/livro-v2.test.js`); tela em `livro-mesa.js` (`tests/livro-v2.smoke.js`). Enquanto a mesa espera (viagem, pergunta ou reação), o celular não mostra ações. A "outra ideia" ainda não chega ao mestre: fica guardada na mesa até existir o canal com o mestre.

#### Várias sessões no mesmo arquivo, enigma, luta só se escolherem lutar
- **Uma palavra por sessão.** No arquivo, `livro` é a sessão 1 e `livros` guarda as outras (`{ sessao, selado, voz }`), cada uma selada com a sua palavra. O diálogo "Livro da sessão" lista as sessões abertas e abre outra pela palavra dela; a mesa retoma sozinha a sessão que estava aberta. Montar: `"livros": [{ "sessao": 2, "livro": "roteiro2.json", "livro_palavra": "...", "livro_voz": "pasta" }]` em `tools/montar-campanha.mjs`.
- **Cena selada.** Se a sessão usa uma cena selada do arquivo, o montador põe a palavra dela dentro do livro selado (`liberar_cenas`) e a mesa abre a cena só quando o grupo chega nela, sem o aviso de cena selada.
- **Enigma.** `quebra_cabeca: { pistas, em_jogo, solucao }`: todas as pistas e a linha do que está em jogo ficam na tela antes da escolha; a solução nunca entra no roteiro limpo.
- **Olhar antes.** `requer: { pistas_vistas: [ids de coisas da cena] }` liga a ação só depois de olhar todas elas.
- **Luta só se escolherem lutar.** `inimigo.so_se_marca`: a luta só abre quando o grupo tem a marca, mesmo no meio da cena. A ação de ataque da cena vira a escolha de lutar enquanto a luta não abriu.
- **Final por escolha** (`texto_se` com marca), **fatos do começo** (`fatos_iniciais`), id próprio por sessão (`sessao2`...) e saída pela pergunta "antes de sair" quando a cena não tem `regra_de_saida`.
- Testes: `tests/livro-sessoes.test.js`, `tests/livro-pack.test.js`, e as fumaças `tests/livro-sessoes.smoke.js`, `tests/livro-sessoes-pack.smoke.js`, `tests/livro-selada.smoke.js`.

## Histórico
Cada commit é uma versão da tela, do HTML original (v0) até a v8. O diário completo está em `docs/serie-diario-marzrpg.md`.

## Próximo passo
Multiplayer na nuvem (Vercel + Supabase): ficha no celular e a tela do projetor como mesa. Ver `docs/plano-multiplayer.md`.
