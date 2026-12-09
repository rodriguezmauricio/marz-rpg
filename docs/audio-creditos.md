# Áudio do MarzRPG: origem e licença

Todos os 20 arquivos em `audio/` são obra original, sintetizada do zero por código (`audio/gerar-sons.py`, Python + NumPy + SciPy, exportado com FFmpeg/LAME). Não há amostra, gravação, loop ou trecho de terceiros.

- Autor: projeto MarzRPG (código escrito com o Claude, a pedido de Mauricio).
- Licença: CC0 1.0 (domínio público). Pode usar em vídeos no Instagram, TikTok e YouTube, inclusive monetizados, sem crédito obrigatório.
- Observação honesta: o Content ID do YouTube às vezes marca por engano sons genéricos como vento ou chuva. Se acontecer, este arquivo e o script `gerar-sons.py` são a prova de que o som foi criado aqui.

| Cena | Música (`musica-N.mp3`) | Ambiente (`ambiente-N.mp3`) |
|---|---|---|
| 1 Entrada da Academia | harpa em Ré dórico, mistério suave | vento, grilos, coruja distante |
| 2 Salão de Refeições | alaúde em Fá lídio, acolhedor | lareira, murmúrio de vozes, talheres |
| 3 Biblioteca | harpa em Ré eólio | sala silenciosa, relógio, lareira baixa, páginas |
| 4 Estufa | alaúde em Sol mixolídio | pássaros, gotas, folhas, insetos |
| 5 Catacumbas | sinos graves em Lá frígio | gotas com eco, vento de túnel, zumbido grave |
| 6 Círculo de Pedras | cordas tensas e tambor em Dó eólio | vento noturno, grilos, folhas |
| 7 Torre do Observatório | sinos em Mi dórico | vento forte no alto, relógio |
| 8 Lago Negro | sinos graves em Si eólio | água batendo, sapos, vento, grilos |
| 9 O Rei Cervo de Névoa | cordas tensas e tambor em Lá frígio | vento da floresta, folhas, zumbido escuro |
| 10 O Ritual | tambores rituais em Sol eólio | tochas, zumbido grave, vento |

Cada arquivo tem 64 s, estéreo, MP3 64 kbps (cerca de 500 KB). O jogo faz o loop cruzando o fim com o começo.

Para trocar um som por outro (por exemplo, uma gravação CC0 do Freesound), basta salvar com o mesmo nome em `audio/` e anotar a fonte e a licença nesta tabela.

Para gerar de novo: `pip install numpy scipy` e `python3 audio/gerar-sons.py audio` (ou `python3 audio/gerar-sons.py audio 3 5` só para as cenas 3 e 5).
