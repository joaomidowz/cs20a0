# Mapa da carreira: o que falta e o que está fraco

Notas colhidas jogando e lendo o código durante a atualização da temporada 2026. Base para o mapeamento, ainda sem decisão do dono.

## Prioridade 1: peso das escolhas
1. **Clube não pesa.** Um jogador de 16 anos passou por cinco times, do Tier C ao S, em uma temporada. Quem é cortado recebe oferta do mesmo tier. **Feito:** uma troca por temporada; cortado só recebe oferta de nível abaixo (no Tier C, do mesmo).
2. **Corte cedo e sem aviso.** Pode vir depois de 2 campeonatos, sem meta para salvar a vaga. **Feito:** o clube avisa e dá 2 campeonatos com uma média para cumprir; quem reage fica.
3. **Sem objetivo de temporada.** O que falta para subir de tier agora aparece na tela, mas não há meta do clube nem pessoal. **Feito:** meta do clube na Central, com a mesma régua da renovação e da dispensa. Meta pessoal feita (`personalGoals.ts`).
4. **Evolução parada.** O overall foi 70, 71, 70 em duas temporadas, mesmo treinando. **Medido:** com treino toda semana o prodígio vai a 89 aos 19 anos, sem treino a 73. O motor anda; a tela não mostrava. Agora mostra quantas semanas faltam para +1 e quais cartas contam.

## Prioridade 2: emoção
5. **Rounds decisivos demais.** Foram 11 em cerca de 3 séries, e o rótulo "Round que vira o mapa" aparece até em 2-4.
6. **Retorno contraditório.** "Leitura errada" aparece ao lado de round ganho e elogio à call.
7. **Derrota e fim de temporada sem drama.** A eliminação ocupa uma linha.
8. **Rivalidade quase não existe.** Uma provocação, sem histórico nem revanche. **Feito:** placar por rival, revanche e rival novo ao cair em semi ou final.
9. **Acontecimentos genéricos.** O resultado muitas vezes não combina com a escolha.
10. **Frase final não merecida.** Quem para aos 17, sem Major, lê "Do lan house ao Major", porque só o tier do clube conta.

## Prioridade 3: ritmo e acabamento
11. **Janelas empilhadas.** Duas ou três seguidas depois do campeonato; a temporada abre com conversa antes do calendário.
12. **Treino semanal repetido**, com pouca consequência visível.
13. **Ranking baixo todo empatado** (por volta de 24 a 32 pontos): subir de posição não significa nada.
14. **Começo quieto.** Não há notícia do mundo até o primeiro campeonato.
15. **"Números" some ao recarregar**, e a carreira só existe em português, mesmo com o seletor em EN ou ES.
16. **Formulário de criação pisca** antes de a carreira salva carregar.
17. **"Pendurar o mouse"** aparece aos 18 ao lado de ofertas reais.
18. **Transmissão da partida:** contraste baixo no placar e rótulos em inglês ("Decider", "FULL BUY"); seletor de velocidade com 42 px.

## Do motor (lido no código)
19. **Faltam jogadores reais em carreira longa.** Do Tier B para cima só há reais, mas a partir da temporada 13 eles envelhecem: Tier S com média de 35 anos na 16ª, 39 na 20ª e 43 na 24ª. Decisão do dono: somar nomes reais todo ano, deixar o inventado do Tier C subir a partir da 13ª, ou manter. **Decidido:** até a 12 só reais no Tier B para cima; da 13 em diante o inventado do Tier C pode subir.
20. **O topo enfraquece depois da temporada 8**, e o jogador do usuário domina mais. Melhorado pela regra da 13ª temporada; medir de novo em carreira longa.
21. **Dinheiro não compra nada.**
22. **O tier do time ignora o ranking:** um 1º do mundo pode estar no Tier B.
23. **Lesão só pesa no fechamento do ano**; ninguém perde campeonato por ela.
24. **Pouco controle do elenco:** um pedido de saída e uma contratação por temporada, com resultado sorteado sem mostrar a chance.
25. **Sob contrato, o fim de temporada quase não traz escolha.**
26. **Conversas com parceiros repetem logo**, e o final da carreira tem só quatro frases.
27. **A lan house tem sempre parceiros inventados**, sem história.

## Mapas e manchetes (24/12/2026)
- O competitivo da carreira tem sempre 7 mapas (`mapRotation.ts`). 2026 é o real: Cache no lugar da Overpass depois do Major de junho. Dali em diante, sai da seed: um Major por ano sempre troca um mapa, o outro tem 35% de chance.
- A troca é anunciada até 3 meses antes. O treino no mapa que sai se perde; no mapa novo, sem treino, ninguém passa de 54.
- Save de antes: `mapsFrom` liga o rodízio na temporada seguinte.
- Manchete só para Tier S, overall 88+, rival que já te provocou ou o seu time. O resto fica na lista. Resumo do Major por 2 meses.
- As trocas de elenco do mundo acontecem só na virada do ano, então as manchetes saem de janeiro a março.

## Metas pessoais e rivalidades (24/12/2026)
- Meta pessoal: três opções por temporada (segura, puxada, ousada), escolha até a metade do ano. Título, MVP, jogadas, Major e rival pagam na hora; média, Top do mundo e evolução fecham com o ano. Não bater custa 4 de moral.
- Medido no motor (14 temporadas por tier, calls sempre certas): segura costuma vir, puxada cerca de metade nos times fortes, ousada a menor. No Tier S fraco quase nada vem além da segura.
- Rival: calor de 0 a 100, cai 20 por temporada sem confronto. Rivalidade a partir de 40; clássico a partir de 75 e 3 séries. O mesmo rival só provoca de novo depois de 4 campeonatos.
- Rival do mesmo nível entra na chave sorteada em metade das vezes. Chave de circuito mundial, Major e qualificatória não muda.
- Cobblestone no competitivo real ainda é especulação (dezembro de 2026): os 7 mapas ficam como estão.
