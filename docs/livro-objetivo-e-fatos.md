# Livro-jogo: objetivo sempre na tela e lista de fatos

Regras de 31 dez (valem para todo jogo marzRPG): o objetivo fica no mesmo lugar ate o fim, e existe uma lista de fatos que os jogadores podem abrir.

## No roteiro (tudo opcional; roteiro antigo segue igual)
- `objetivo` (topo): o objetivo da sessao, ate 200 letras. Diz o que eles querem, nunca o que e verdade.
- `objetivo` (em uma cena): troca o objetivo a partir dessa cena. Vale o da ultima cena ja vista que trocou.
- `fatos` (em uma cena): ate 12 frases de ate 160 letras que passam a ser verdade quando o grupo chega na cena. So aparecem depois que a cena foi vista; nunca de uma cena que ainda nao veio. Sem repetir.

## Na mesa
- Uma faixa "Objetivo: ..." fixa no alto da tela, sempre no mesmo lugar.
- Botao "Fatos": abre a lista "O que e verdade ate agora". Fecha ao mudar de cena.
- O estado guarda `vistas` (cenas ja vistas). Estado salvo antigo sem `vistas` conta a primeira cena e a atual.

## Nao incluido
- Celular do heroi (ainda nao mostra objetivo nem fatos).
- Mapa com pontos (tela nova, fora desta mudanca).

Testes: `tests/livro-objetivo.test.js` (regras) e `tests/livro-objetivo.smoke.js` (navegador, roteiro de mentira).
