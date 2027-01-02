# Direção de arte do MarzRPG (regras que valem para tudo)

## DESIGN FINAL: o layout de papel rasgado (decisão do Mauricio, 2 jan 2027)
O layout de papéis rasgados já está definido e é o FINAL para todas as telas do marzRPG (projetor, celular, tela de entrada, tabuleiro, fim de campanha). Não inventar outro look ao lado dele e não reabrir a escolha.
- Cena pintada ocupando a tela inteira, com sombra suave em cima e embaixo. Tudo que é interface é um pedaço de papel rasgado por cima dela.
- Texturas em `papel/img/` (papel, tira, tira-alta, disco, traço, folha; cada uma com a versão `-preto`). Ícones desenhados `i-*.webp`. Fontes em `papel/f/` (Grenze nos títulos, Alegreya no texto corrido, Alegreya Sans nos rótulos). Tokens e peças em `papel.css` (na raiz, ao lado das páginas: as texturas são achadas pelo caminho `papel/img/`) (`.scrap`, `.disco`, `.faixa`, barras desenhadas à mão).
- Papel claro é o padrão; papel preto é o tema `data-tema="escuro"`. Tinta sépia sobre papel. Laranja Marz só para o que se toca ou o que importa agora.
- Sem caixas pretas lisas, sem vidro, sem cantos redondos perfeitos. Bordas são fitas rasgadas (`border-image`), com uma linha de tinta só. A regra antiga abaixo (filete escuro por fora e fio dourado por dentro) vale só para o tema Papiro antigo da Névoa de Alta.
- Pendente, perguntar ao Mauricio: o tema alternativo "Cristal celeste" (mais abaixo) e "cada campanha escolhe o seu tema" continuam valendo ou o papel rasgado os substitui? Até ele responder, nada abaixo foi removido.
- Como usar: ver `papel/LEIA-ME.md`. A primeira tela nova nesse layout é `entrada.html`.


- Nada simétrico: cantos, curvas e floreios diferentes em cada lado.
- Molduras que não são ornamento usam borda de papiro rasgado: filete escuro por fora e um fio dourado por dentro.
- Ornamentos são molduras e floreios dourados (estilo barroco orgânico), nunca objetos como livros ou velas.
- Retratos de inimigo: o rosto sempre aparece e nunca olha para a esquerda (o cartão fica no canto inferior esquerdo). Olhar para a direita ou para baixo serve. Se a arte vier olhando para a esquerda, espelhar.
- Cores: Mauricio azul, Fran laranja, sem verde na interface. Vida vermelha, Mana azul. O nome do recurso é Mana em todo o jogo.

## Tema alternativo guardado: Cristal celeste (7 de dezembro de 2026)
Ideia do Mauricio para virar o tema geral no lugar do papiro. Referência em docs/referencias/tema-cristal-celeste.png (arte de terceiros, só para consulta interna, não publicar).
- Faixas e painéis de vidro azul profundo, com brilho interno e pontos de estrela.
- Fio dourado por fora e fio azul-celeste por dentro, pontas chanfradas e diferentes em cada lado.
- Gemas em losango azul presas com ouro, nas pontas ou no topo.
- Criaturas-espírito translúcidas (cavalo, cervo, carpa) e névoa azul saindo das pontas, ornamento dourado ondulado embaixo.
- Decisão (7/12/2026): cada campanha escolhe o seu tema. A Névoa de Alta fica no Papiro; o Cristal celeste fica para uma próxima campanha. Menu > Tema desta campanha. Falta gerar no Flow as pontas com criaturas e as gemas para chegar ao nível da referência.
- Atenção: o azul do tema conflita com o azul do Mauricio; no tema cristal a cor dele precisa mudar (prata ou turquesa).
