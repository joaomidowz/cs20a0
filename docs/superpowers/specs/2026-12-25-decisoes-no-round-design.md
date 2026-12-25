# Decisões no meio do round, Modo Carreira

Data: 25/12/2026. Vale só para a Carreira. Os outros modos rodam idênticos (teste `roundsFrozen`), e o protocolo do
online continua 13.

## Regras decididas pelo dono do jogo

- O round roda, para num momento que aconteceu de verdade, você escolhe, e ele continua com quem está vivo.
- Até 3 momentos por mapa: dois livres e um guardado para round decisivo. Na prorrogação, mais 1 por bloco.
- Call de time (eco, forçar, timeout, "guarda todo mundo") é só do IGL. Guardar a própria arma é de qualquer função.
- Morto, só o IGL decide, e só com jogada em time.
- Dinheiro e arma de cada um dos 10 jogadores.
- A tela mostra só fatos: a sua Mira (ou AWP), o seu Mental, o entrosamento, o nível deles e o que fugir do normal
  (fase, cansaço, idioma). Nada de seta nem de motivo na opção: quem decide é você. O motivo vem depois, no resultado.
- Todo coach dá a opinião dele, e só depois de uma pausa. Coach melhor acerta mais: 72 de tática acerta perto da metade,
  92 acerta 9 em cada 10.
- Escolha boa pode sair na hora errada e não ajudar. Jogada em time depende do entrosamento e da fase; jogada solo, da
  sua Mira, do seu Mental e do cansaço. Com time desentrosado, a solo vale mais.
- Quanto maior o nível, maior o ganho do acerto. O erro não cresce.
- A pausa é do coach: cada um aguenta de 1 a 6 rounds perdidos em sequência, menos em má fase e mais em boa fase. Se
  você é o IGL, quem pede no seu time é você.
- Cada função tem o seu peso, e o AWPer que decide bem é quem mais muda o round.
- Round decisivo pode trazer 2 ou 3 seguidos, nunca garantido. O rival também acerta a resposta.
- Viradas de 5-12, 1-12, 3-9 e 2-10 existem para os dois lados.
- Virada é ganhar o mapa depois de estar 5 ou mais atrás. De 9 para cima ela é histórica.
- PUG, scrim, posição e tudo o que dá habilidade contam para o overall, uma vez por semana, no mesmo teto do treino.
- Toda origem pode passar de 90 treinando e escolhendo bem: prodígio perto de 65%, talento bruto 45%, estreia tardia 25%,
  sólido 10%. O que derruba: pouco treino, mídia demais no ano e time de tier baixo (`growth.ts`, TEAM_CEILING: 78 na lan
  house, 82 no Tier C, 88 no Tier B, 94 no Tier A, sem limite no Tier S). O limite do time nunca tira overall de ninguém.
- Perto da vida real, sem ser igual: o arcade fica, e time bom com boas escolhas precisa poder ganhar.
- Cada time troca em média 2 dos 5 titulares por ano, e no seu time chega sempre alguém real novo (1 a 3 por ano). A sua
  vaga e a de quem você trouxe não entram na conta. O clube contrata pelo nível de hoje dele, não pelo do catálogo.
- O Tier S e o Tier A só chamam quem está perto dos titulares deles: até 6 abaixo da média (7 no Tier A, mais 3 de desconto
  até os 20 anos). O outro caminho segue aberto: subir com o seu time pelos títulos e pelo ranking.
- Acontecimento ou dilema que promete proposta de time só aparece quando existe um clube que chamaria você (`offerWaiting`).

## Trocas e campeões, vida real e jogo

| | Vida real | Jogo antes | Jogo agora |
|---|---|---|---|
| Titulares trocados por ano, top 16 | 1,5 (elencos de 2016 a 2026 do catálogo) | 0,5 | 1,9 |
| Campeões diferentes por ano nos eventos grandes | 8 em 21 eventos de 2026 | 6,9 | 6,8 |
| Fatia do time que mais ganha | 33% em 2026 | 36% | 39% |
| Major vencido por time fora do top 16 | nenhum confirmado | 0% | 0% |

Jogo: 15 a 18 mundos de 6 temporadas. A regra das trocas é `transferWindow` em `world.ts` e liga por temporada no save
(`windowFrom`; save de antes, a partir da seguinte). A régua do clube é `overallNeeded` em `offers.ts`.

## Onde está cada coisa

| Arquivo (`src/lib/game/playerCareer/midround/`) | O que faz |
|---|---|
| `desk.ts` | A mesa do seu mapa: abre o round, acha o momento, aplica a escolha, fecha |
| `timeline.ts` | O segundo de cada kill, plant e defuse; continua o round do ponto em que parou |
| `wallet.ts` | Carteira, compra, drop, arma guardada, bônus de derrota |
| `facts.ts`, `chance.ts` | O que é verdade no instante e a chance do round |
| `plays.ts` | Quando cada uma das 330 situações aparece e o que cada opção faz |
| `odds.ts`, `profile.ts` | O que pesa em cada opção e quanto a escolha muda a chance |
| `momentum.ts` | Embalo do round decisivo, dos dois lados |
| `pause.ts` | A conta de cada coach para pedir timeout |
| `timing.ts` | Se a jogada saiu na hora: a chance por tipo e o que muda essa chance |
| `coachTalk.ts` | O que o coach indica depois da pausa e quanto ele acerta |
| `known.ts` | Os fatos que a tela mostra antes da escolha |
| `clock.ts`, `story.ts` | Relógio, feed e o texto do resultado |

Todos os números de equilíbrio estão em `tuning.ts`. O motor de rounds (`rounds.ts`) ganhou ganchos opcionais: sem eles,
o caminho é o de sempre.

## O que faz a escolha dar certo

| Tipo | Sobe com | Desce com |
|---|---|---|
| Em time | Entrosamento, fase alta, IGL bom, demo estudada, utilitária (suporte) | Idioma que você não fala, fase baixa, ninguém vivo |
| Solo, na leitura | Mental, Clutch, boa fase, demo estudada | Cansaço, pouco tempo |
| Solo, no duelo | Mira (ou AWP na mão), boa fase, primeiro contato (entry) | Rival melhor, arma barata, cansaço, vantagem de gente |
| Segura | Vantagem de gente, C4 e tempo a favor, Consistência | Estar atrás, relógio contra |
| Guardar | Round quase perdido e arma cara | Round ainda ganhável, arma barata |

Peso do acerto por função (`ROLE_IMPACT`): AWPer com a AWP 1,8 no duelo; entry 1,2 no duelo; lurker 1,25 na leitura;
suporte 1,2 em time (1,5 se estudou o rival); rifler 1,1 no duelo e 1,05 no resto; IGL 1,2 em time.

## Medido (times iguais, 5 a 24 mil mapas por linha)

| Caso | Mapas ganhos |
|---|---|
| Sem escolha | 50,4% a 51,3% |
| 3 certas, overall 80 | 55% a 57%, conforme a função |
| 3 certas, overall 95 | 58% a 60% |
| No chute | 51% a 52% |
| 3 erradas | 46% a 47% |

Viradas sem escolha: 5-12 2,3%, 1-12 0,8%, 3-9 11,4%, 2-10 6,7%.

Guardar a arma com o round em 45% derruba o round para 15% e custa 8 pontos de mapa. Com o round em 6%, o seguinte sobe
de 41% para 44%.

Títulos com a Vitality e overall 91: acertando tudo 45% (antes desta atualização, 46%), no chute 34%, sem escolha 24%,
errando tudo 21%. Com 95, acertando tudo: 57%. Azarão (rival 3 a 6 pontos acima): 28% das séries sem escolha, 41%
acertando.

## As 330 situações

A lista sai de `playWhen` (plays.ts). O teste `playerCareerMidround` exige que todas consigam aparecer num round de verdade.
Nas funções que não são o IGL, a opção que seria call de time vira a versão do jogador.

### AWPer (45)

| Id | Situação | Lado | Quando aparece | Opções |
|---|---|---|---|---|
| awper-1 | Errou o primeiro tiro de AWP | qualquer | na abertura, no meio do round; você de AWP; você ainda sem kill no round | Recuar e reposicionar (segura) / Reabrir o mesmo ângulo (solo, na leitura) / Trocar para pistola e lutar (solo, no duelo) |
| awper-2 | Conseguiu a primeira kill | qualquer | na abertura, no meio do round; a primeira kill foi sua | Avançar e conquistar espaço (solo, no duelo) / Reposicionar e segurar outro ângulo (segura) / Continuar na mesma posição (solo, na leitura) |
| awper-3 | Uma smoke bloqueou sua visão | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Aguardar a smoke acabar (segura) / Rotacionar para outro ângulo (em time) / Atravessar com flash e apoio (solo, na leitura) |
| awper-4 | Seu time está perdendo por 3v5 | qualquer | no meio do round, com o tempo acabando; 3 vivos do seu lado; 5 inimigos vivos | Buscar uma pick agressiva (solo, no duelo) / Jogar defensivamente (segura) / Agrupar com um companheiro (em time) |
| awper-5 | Três inimigos estão entrando no bombsite | CT | na abertura, no meio do round; 3 ou mais inimigos vivos | Buscar uma kill e recuar (solo, na leitura) / Segurar o bombsite (segura) / Abandonar e jogar retake (em time) |
| awper-6 | Uma AWP inimiga domina o meio | qualquer | na abertura, no meio do round; AWP deles viva | Desafiar o duelo com flash (solo, na leitura) / Usar smoke para bloquear (em time) / Buscar outro ângulo (segura) |
| awper-7 | Sua equipe está entrando no bombsite | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Cobrir o entry (em time) / Buscar uma pick antes da entrada (solo, na leitura) / Avançar junto com o grupo (segura) |
| awper-8 | Você está em clutch 1v2 | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; você é o último vivo; 2 inimigos vivos | Isolar duelos individuais (solo, na leitura) / Jogar pelo tempo (segura) / Reposicionar silenciosamente (solo, no duelo) |
| awper-9 | Faltam 20 segundos para entrar | TR | com o tempo acabando; com pelo menos um parceiro vivo; até 25 segundos | Cobrir a execução (em time) / Avançar junto com o entry (segura) / Procurar outra pick (solo, no duelo) |
| awper-10 | Round perdido e AWP muito cara | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; você de AWP; round quase perdido e com round seguinte para usar a arma | Salvar a arma (guardar) / Tentar recuperar o round (solo, no duelo) / Buscar eliminações de saída (solo, na leitura) |
| awper-11 | O adversário empurrou o seu ângulo de AWP | qualquer | na abertura, no meio do round; você de AWP | Recuar e reposicionar mais atrás (segura) / Segurar e confiar no tiro (solo, na leitura) / Trocar para pistola e brigar (solo, no duelo) |
| awper-12 | Você está sem dinheiro para a AWP | qualquer | na compra; você sem dinheiro para a AWP; seu time com menos de US$ 2.400 por jogador | Jogar de rifle barato (segura) / Pedir o drop da AWP ao time (em time) / Ir de Scout e arriscar (solo, no duelo) |
| awper-13 | A AWP deles mira a mesma linha que você | qualquer | na abertura, no meio do round; você de AWP; AWP deles viva; com pelo menos um parceiro vivo | Sair da linha e jogar outro ângulo (segura) / Fazer peek rápido com o tiro pronto (solo, no duelo) / Pedir smoke e cruzar (em time) |
| awper-14 | Duelo de AWP no meio | qualquer | na abertura, no meio do round; você de AWP; AWP deles viva | Fazer peek e voltar na hora (solo, na leitura) / Esperar ele errar primeiro (segura) / Pular e atirar no ar (solo, no duelo) |
| awper-15 | Você pegou a primeira kill de AWP | qualquer | na abertura, no meio do round; você de AWP; a primeira kill foi sua | Trocar de posição na hora (segura) / Ficar e esperar o próximo (solo, na leitura) / Avançar para pegar outra (solo, no duelo) |
| awper-16 | Rush no seu bombsite e você de AWP | CT | na abertura; você de AWP | Atirar no primeiro e recuar (segura) / Trocar para pistola (solo, na leitura) / Segurar o ângulo e confiar (solo, no duelo) |
| awper-17 | Te flasharam com a AWP na mão | qualquer | na abertura, no meio do round; você de AWP; com pelo menos um parceiro vivo | Recuar sem atirar (segura) / Atirar no barulho (solo, no duelo) / Pedir a troca do parceiro (em time) |
| awper-18 | Retake com a AWP | CT | com a C4 no chão; você de AWP; com pelo menos um parceiro vivo | Segurar a linha de longe (segura) / Entrar junto com o time (em time) / Pegar o ângulo do defuse (solo, na leitura) |
| awper-19 | Pós-plant com a AWP no ângulo longo | TR | com a C4 no chão; você de AWP | Esperar o defuse começar (solo, na leitura) / Atirar no primeiro que aparecer (segura) / Trocar de ângulo para surpreender (solo, no duelo) |
| awper-20 | Você tem a AWP e o time está no eco | qualquer | na compra, na abertura, no meio do round; você de AWP; time com pouco dinheiro; seu time com menos de US$ 2.400 por jogador | Guardar a AWP e salvar (guardar) / Jogar agressivo para trocar (solo, no duelo) / Dar a AWP para quem sobreviver (em time) |
| awper-21 | Ninguém aparece no seu ângulo | qualquer | na abertura, no meio do round; você ainda sem kill no round; com pelo menos um parceiro vivo | Mudar de lado para buscar info (solo, na leitura) / Manter a mira com paciência (segura) / Pedir para o time trazer o inimigo (em time) |
| awper-22 | A AWP ficou no chão depois de uma troca | qualquer | no meio do round, com o tempo acabando; a AWP de um parceiro caiu | Pegar a AWP e voltar ao ângulo (segura) / Deixar a AWP e jogar de rifle (solo, na leitura) / Pegar e já fazer peek (solo, no duelo) |
| awper-23 | Smoke do adversário na sua linha | qualquer | na abertura, no meio do round | Atirar através da smoke (solo, no duelo) / Mudar para o ângulo de fora (segura) / Esperar a smoke sair (solo, na leitura) |
| awper-24 | Abertura de round com a AWP no meio | qualquer | na abertura; você de AWP; você ainda sem kill no round; com pelo menos um parceiro vivo | Fazer o peek de abertura (solo, no duelo) / Esperar a info do time (segura) / Pedir flash para o peek (em time) |
| awper-25 | Você errou dois tiros seguidos | qualquer | na abertura, no meio do round; você de AWP; você ainda sem kill no round; com pelo menos um parceiro vivo | Trocar de ângulo e respirar (segura) / Puxar a pistola e brigar (solo, no duelo) / Pedir para o time jogar por você (em time) |
| awper-26 | 1v1 contra um rifler e você de AWP | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; você é o último vivo; 1 inimigo vivo; você de AWP | Segurar o ângulo fechado (segura) / Fazer quick scope no peek (solo, no duelo) / Esperar ele fazer barulho (solo, na leitura) |
| awper-27 | Uma Scout do adversário te pegando | qualquer | na abertura, no meio do round; eles sem compra cheia; com pelo menos um parceiro vivo | Mudar de posição na hora (segura) / Fazer peek duplo para enganar (solo, na leitura) / Pedir flash e pegar o duelo (em time) |
| awper-28 | O time quer que você abra o bombsite | TR | na abertura; com pelo menos um parceiro vivo | Pegar a primeira kill e recuar (segura) / Entrar junto com o entry (em time) / Fazer o peek agressivo (solo, no duelo) |
| awper-29 | A AWP do adversário está no chão | qualquer | no meio do round, com o tempo acabando; o AWPer deles caiu; com pelo menos um parceiro vivo | Segurar a área para eles não pegarem (segura) / Avançar e pegar a arma (solo, no duelo) / Avisar o time e segurar (em time) |
| awper-30 | Você é o último vivo e tem a AWP | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; você é o último vivo; você de AWP | Salvar a AWP (guardar) / Tentar o clutch de longe (solo, na leitura) / Ir para cima com tudo (solo, no duelo) |
| awper-31 | Retake contra um pós-plant de AWP | CT | com a C4 no chão; AWP deles viva; com pelo menos um parceiro vivo | Esperar o time e entrar junto (em time) / Achar o ângulo dela primeiro (solo, na leitura) / Defusar com smoke (solo, no duelo) |
| awper-32 | O adversário fez fake na sua linha | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Manter a mira e não morder (solo, na leitura) / Rotacionar com o time (em time) / Segurar e checar o outro lado (segura) |
| awper-33 | Round de força com Scout | qualquer | na compra; seu time abaixo da compra cheia (US$ 3.600) | Jogar de longe e com calma (segura) / Ir no meio agressivo (solo, no duelo) / Ficar perto do time (em time) |
| awper-34 | Você ouviu a entrada no seu bombsite | CT | na abertura, no meio do round | Atirar no primeiro e trocar (segura) / Esperar o segundo para pegar dois (solo, na leitura) / Correr para outra posição (solo, no duelo) |
| awper-35 | Pistol round e você é o AWPer | qualquer | na compra; round de pistol (1 ou 13) | Jogar de pistola leve (segura) / Comprar colete e pistola (solo, na leitura) / Ir em dupla com o entry (em time) |
| awper-36 | O adversário está dando peek duplo | qualquer | na abertura, no meio do round; 2 ou mais inimigos vivos | Atirar no primeiro e recuar (segura) / Esperar o segundo e pegar (solo, na leitura) / Recuar sem atirar (em time) |
| awper-37 | A AWP deles está te caçando | qualquer | na abertura, no meio do round; AWP deles viva | Mudar de ângulo a cada round (solo, na leitura) / Pedir smoke e evitar (segura) / Ir duelar e resolver (solo, no duelo) |
| awper-38 | Defesa com a AWP no ponto de rotação | CT | na abertura, no meio do round; você de AWP; com pelo menos um parceiro vivo | Segurar a rotação (segura) / Avançar para pegar o flanco (solo, no duelo) / Avisar e ficar de olho (em time) |
| awper-39 | Fim de round e o time pede info | qualquer | com o tempo acabando, com a C4 no chão; com pelo menos um parceiro vivo | Fazer um peek rápido para ver (solo, na leitura) / Ficar e esperar (segura) / Avisar o que ouviu (em time) |
| awper-40 | Você pegou a AWP do adversário | qualquer | na compra; você de AWP; você ficou com a arma do adversário | Usar a AWP no próximo round (segura) / Dar para o parceiro (em time) / Jogar agressivo com ela (solo, no duelo) |
| awper-41 | O inimigo plantou e está na sua linha | CT | com a C4 no chão; com pelo menos um parceiro vivo | Esperar ele se mexer (solo, na leitura) / Atirar no ombro que aparece (solo, no duelo) / Pedir granada para tirar ele (em time) |
| awper-42 | Pós-plant em 2v2 com a AWP | TR | com a C4 no chão; você de AWP; 2 vivos do seu lado; 2 inimigos vivos | Segurar posições cruzadas (em time) / Jogar de longe e esperar (segura) / Ir caçar o primeiro (solo, no duelo) |
| awper-43 | A AWP não está entrando hoje | qualquer | na compra; você de AWP; você com poucas kills no mapa | Trocar para rifle e ajudar (em time) / Insistir na AWP com calma (segura) / Mudar o ângulo de sempre (solo, na leitura) |
| awper-44 | Um adversário passou correndo pela sua linha | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Atirar sem mirar (solo, no duelo) / Esperar ele voltar (solo, na leitura) / Avisar e trocar com o time (em time) |
| awper-45 | O time precisa de uma jogada sua | qualquer | na abertura; com pelo menos um parceiro vivo | Fazer o peek de abertura (solo, no duelo) / Jogar seguro e não morrer (segura) / Ler onde eles estão primeiro (solo, na leitura) |

### Lurker (45)

| Id | Situação | Lado | Quando aparece | Opções |
|---|---|---|---|---|
| lurker-1 | Está sozinho no lado oposto ao time | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Segurar o flanco (segura) / Avançar silenciosamente (solo, na leitura) / Fazer barulho para atrair CTs (solo, no duelo) |
| lurker-2 | Escuta dois CTs rotacionando | TR | na abertura, no meio do round; com pelo menos um parceiro vivo; 2 ou mais inimigos vivos | Seguir e eliminar um deles (solo, na leitura) / Avançar para o espaço vazio (segura) / Avisar e aguardar outra rotação (em time) |
| lurker-3 | Um CT está bloqueando sua passagem | TR | na abertura, no meio do round | Esperar distração (segura) / Usar flash e enfrentar (solo, na leitura) / Abandonar a rota (em time) |
| lurker-4 | Seu time executa A e você está B | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Segurar a rotação pelo meio (segura) / Entrar pelas costas do A (solo, na leitura) / Fingir pressão em B (solo, no duelo) |
| lurker-5 | Encontrou um inimigo de costas | qualquer | na abertura, no meio do round, com o tempo acabando | Eliminar imediatamente (segura) / Esperar outro inimigo aparecer (solo, na leitura) / Ignorar e buscar posição melhor (em time) |
| lurker-6 | Seu time perdeu dois jogadores | qualquer | no meio do round, com o tempo acabando; 3 vivos do seu lado | Agrupar com os sobreviventes (em time) / Continuar lurkando (solo, na leitura) / Avançar para tentar compensar (solo, no duelo) |
| lurker-7 | Bomba plantada do lado oposto | TR | com a C4 no chão; com pelo menos um parceiro vivo | Cortar a rotação (solo, na leitura) / Reagrupar no bombsite (em time) / Ficar escondido para punir retake (solo, no duelo) |
| lurker-8 | Sua posição foi descoberta | TR | na abertura, no meio do round, com o tempo acabando | Reposicionar (segura) / Recuar completamente (em time) / Enfrentar o CT (solo, no duelo) |
| lurker-9 | Você está sozinho em 1v3 | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; você é o último vivo; 3 inimigos vivos | Buscar eliminações isoladas (solo, na leitura) / Rotacionar silenciosamente (segura) / Criar distrações (solo, no duelo) |
| lurker-10 | Inimigos pressionam constantemente o meio | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Esperar e punir avanço (solo, na leitura) / Pedir apoio para dominar o meio (em time) / Explorar outra região (segura) |
| lurker-11 | Você está sozinho do outro lado do mapa | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Esperar a rotação deles (solo, na leitura) / Avançar e pegar alguém (solo, no duelo) / Avisar e voltar para o time (em time) |
| lurker-12 | O inimigo rotacionou pelo seu lado | qualquer | na abertura, no meio do round | Atirar nas costas dele (solo, no duelo) / Deixar passar e seguir (solo, na leitura) / Avisar e segurar (segura) |
| lurker-13 | Você ouviu passos no conector | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Pré-mirar e esperar (segura) / Avançar e surpreender (solo, no duelo) / Avisar e esperar o time (em time) |
| lurker-14 | O time entrou no outro bombsite | TR | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Pegar o flanco da rotação (solo, na leitura) / Correr para ajudar o time (em time) / Segurar o lado onde está (segura) |
| lurker-15 | Você está sem informação há muito tempo | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo; você ainda sem kill no round | Avançar devagar para buscar (solo, na leitura) / Ficar escondido (segura) / Fazer barulho para atrair (solo, no duelo) |
| lurker-16 | O inimigo está voltando para o bombsite | qualquer | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Cortar a volta dele (solo, no duelo) / Esperar ele passar e pegar (solo, na leitura) / Avisar o time da volta (em time) |
| lurker-17 | Chance de pegar dois de costas | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo; 2 ou mais inimigos vivos | Atirar no primeiro e no segundo (solo, no duelo) / Pegar só um e recuar (segura) / Esperar o time chegar (em time) |
| lurker-18 | Lado TR com você no meio | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Segurar o meio para o time (em time) / Avançar para o bombsite pelo meio (solo, no duelo) / Ficar no meio e ouvir (segura) |
| lurker-19 | O adversário te achou no flanco | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Recuar e mudar de posição (segura) / Brigar e pegar ele (solo, no duelo) / Avisar o time e trocar (em time) |
| lurker-20 | Você está atrás das linhas deles | qualquer | na abertura, no meio do round; AWP deles viva; com pelo menos um parceiro vivo | Pegar o AWPer pelas costas (solo, no duelo) / Esperar a melhor hora (solo, na leitura) / Passar a info para o time (em time) |
| lurker-21 | Bomba plantada e você está longe | TR | com a C4 no chão; com pelo menos um parceiro vivo | Correr e chegar no pós-plant (em time) / Ficar e cortar o retake (solo, na leitura) / Segurar a saída deles (segura) |
| lurker-22 | Você ouviu três inimigos rotacionando | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo; 3 ou mais inimigos vivos | Avisar e não brigar (em time) / Atirar no último que passar (solo, na leitura) / Brigar com os três (solo, no duelo) |
| lurker-23 | O adversário plantou e você está no flanco | CT | com a C4 no chão; com pelo menos um parceiro vivo | Esperar o defuse e atacar (solo, na leitura) / Atacar agora (solo, no duelo) / Segurar o flanco (segura) |
| lurker-24 | O time pede para você agir | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Fazer a jogada de flanco (solo, no duelo) / Seguir o time (em time) / Esperar a melhor chance (segura) |
| lurker-25 | Você está escondido num canto bom | qualquer | na abertura, no meio do round, com o tempo acabando, com a C4 no chão | Ficar e esperar (segura) / Sair para buscar a kill (solo, no duelo) / Mudar para outro canto (solo, na leitura) |
| lurker-26 | Um inimigo saiu do esconderijo | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Atirar na hora (solo, no duelo) / Esperar ele virar (solo, na leitura) / Avisar e trocar (em time) |
| lurker-27 | Você está sozinho num bombsite no lado CT | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Segurar até o reforço chegar (segura) / Recuar e esperar o retake (em time) / Atirar no primeiro e esconder (solo, na leitura) |
| lurker-28 | A rotação deles está passando por você | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Cortar a rotação (solo, no duelo) / Deixar passar e atacar o último (solo, na leitura) / Segurar e avisar (em time) |
| lurker-29 | Fim de round e você tem uma info valiosa | qualquer | com o tempo acabando, com a C4 no chão; com pelo menos um parceiro vivo | Passar a info e ficar vivo (em time) / Usar a info para atacar (solo, no duelo) / Guardar a info para o próximo (solo, na leitura) |
| lurker-30 | Você está fora do bombsite depois do plant | TR | com a C4 no chão; com pelo menos um parceiro vivo | Pegar o retake pelas costas (solo, na leitura) / Entrar no bombsite (solo, no duelo) / Segurar a saída (segura) |
| lurker-31 | Duelo de 1v1 no meio do mapa | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Esperar ele errar (solo, na leitura) / Pegar o duelo (solo, no duelo) / Recuar e avisar (segura) |
| lurker-32 | O adversário também mandou um lurker | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Caçar o lurker deles (solo, no duelo) / Ignorar e manter o seu plano (solo, na leitura) / Avisar e segurar (segura) |
| lurker-33 | Você está com a bomba e longe do time | TR | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Plantar sozinho no outro lado (solo, no duelo) / Levar a bomba até o time (em time) / Esconder e esperar o tempo (guardar) |
| lurker-34 | O inimigo passou por você sem ver | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo; 2 ou mais inimigos vivos | Atirar nas costas (solo, no duelo) / Esperar mais um passar (solo, na leitura) / Seguir e avisar (em time) |
| lurker-35 | Você está atrasado na rotação | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; com pelo menos um parceiro vivo | Correr pelo caminho curto (solo, no duelo) / Pegar o caminho seguro (segura) / Ficar e fazer o flanco (solo, na leitura) |
| lurker-36 | Eco round e você é o lurker | qualquer | na compra; nunca no último round do half nem com match point contra; seu time com menos de US$ 2.400 por jogador | Esconder e pegar alguém (solo, na leitura) / Salvar (guardar) / Ir com o time para trocar (em time) |
| lurker-37 | Último round do mapa e você no flanco | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo; match point a favor | Fazer a jogada de flanco (solo, no duelo) / Seguir o plano do time (em time) / Esperar a melhor hora (solo, na leitura) |
| lurker-38 | Adversário de AWP no meio | qualquer | na abertura, no meio do round; AWP deles viva | Contornar e pegar ele pelo lado (solo, na leitura) / Esperar ele sair (segura) / Correr e brigar (solo, no duelo) |
| lurker-39 | Você está sem colete | qualquer | na abertura, no meio do round; você sem colete; com pelo menos um parceiro vivo | Jogar mais escondido (segura) / Atacar de surpresa (solo, no duelo) / Ficar perto do time (em time) |
| lurker-40 | O time perdeu o bombsite | CT | com a C4 no chão; com pelo menos um parceiro vivo | Ajudar no retake pelo flanco (solo, na leitura) / Salvar a arma (guardar) / Atacar sozinho (solo, no duelo) |
| lurker-41 | Você ouviu a bomba sendo plantada longe | TR | com a C4 no chão; com pelo menos um parceiro vivo | Correr para o pós-plant (em time) / Cortar a rotação deles (solo, na leitura) / Segurar a sua área (segura) |
| lurker-42 | Silêncio total no seu lado | qualquer | na abertura; você ainda sem kill no round | Avançar para ver (solo, na leitura) / Esperar no canto (segura) / Fazer barulho para chamar (solo, no duelo) |
| lurker-43 | Você pegou uma kill no flanco | qualquer | na abertura, no meio do round, com o tempo acabando; a última kill foi sua; com pelo menos um parceiro vivo | Recuar e trocar de posição (segura) / Continuar atacando (solo, no duelo) / Avisar e esperar o time (em time) |
| lurker-44 | O retake deles vem pelo seu lado | TR | com a C4 no chão; com pelo menos um parceiro vivo | Atirar nas costas deles (solo, no duelo) / Esperar o melhor momento (solo, na leitura) / Avisar e jogar junto (em time) |
| lurker-45 | Você é o último vivo do time | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; você é o último vivo | Esconder e salvar (guardar) / Jogar o clutch pelo tempo (solo, na leitura) / Atacar de surpresa (solo, no duelo) |

### Entry (45)

| Id | Situação | Lado | Quando aparece | Opções |
|---|---|---|---|---|
| entry-1 | Vai entrar no bombsite | TR | na abertura; com pelo menos um parceiro vivo | Entrar com flash (em time) / Abrir em contato silencioso (solo, na leitura) / Pedir utilitário para limpar posições (segura) |
| entry-2 | Encontrou dois CTs durante a entrada | TR | na abertura, no meio do round; com pelo menos um parceiro vivo; 2 ou mais inimigos vivos | Focar ameaça imediata (solo, na leitura) / Buscar cobertura para receber trade (em time) / Continuar movimentando para criar espaço (solo, no duelo) |
| entry-3 | Recebeu flash inimiga | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Virar e continuar quando possível (solo, na leitura) / Recuar e esperar (segura) / Buscar cobertura e pedir contra-flash (em time) |
| entry-4 | O segundo jogador está distante | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Esperar o companheiro (segura) / Entrar sozinho (solo, no duelo) / Cancelar a execução (em time) |
| entry-5 | Eliminou o primeiro defensor | TR | na abertura, no meio do round; a última kill foi sua; com pelo menos um parceiro vivo | Continuar avançando (solo, na leitura) / Segurar espaço conquistado (segura) / Deixar o segundo jogador ultrapassar (em time) |
| entry-6 | Há uma smoke na entrada | TR | na abertura, no meio do round, com o tempo acabando | Esperar desaparecer (segura) / Atravessar com flash (solo, na leitura) / Trocar a rota (em time) |
| entry-7 | Seu time chamou rush | TR | na abertura; com pelo menos um parceiro vivo | Entrar imediatamente (solo, no duelo) / Abrir espaço para o segundo entry (em time) / Usar flash rápida antes do contato (solo, na leitura) |
| entry-8 | Está com 15 HP antes da execução | TR | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Continuar como primeiro contato (solo, no duelo) / Virar support (segura) / Fazer distração (em time) |
| entry-9 | Está defendendo e recebe pressão | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Buscar kill e recuar (solo, na leitura) / Atrasar com utilitários (em time) / Preparar crossfire (segura) |
| entry-10 | Entrou em um bombsite vazio | TR | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Limpar posições escondidas (solo, na leitura) / Avançar para cortar rotações (segura) / Proteger o plant (em time) |
| entry-11 | Primeira entrada no bombsite | TR | na abertura; com pelo menos um parceiro vivo | Entrar com a flash do parceiro (em time) / Entrar seco e rápido (solo, no duelo) / Esperar a smoke primeiro (segura) |
| entry-12 | Você morreu de primeira no último round | TR | na compra; você foi o primeiro a cair no round passado | Mudar o caminho de entrada (solo, na leitura) / Repetir e confiar (solo, no duelo) / Pedir para outro abrir (em time) |
| entry-13 | Inimigo esperando na esquina | TR | na abertura, no meio do round | Usar flash e pular (em time) / Jogar granada antes (segura) / Fazer o peek largo (solo, no duelo) |
| entry-14 | Entrada com o time logo atrás | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Entrar e abrir espaço (em time) / Esperar a utilitária completa (segura) / Entrar pelo canto inesperado (solo, na leitura) |
| entry-15 | Adversário de escopeta num canto | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Limpar o canto com granada (segura) / Entrar pulando o canto (solo, no duelo) / Pedir para outro limpar (em time) |
| entry-16 | Você está sem flash | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Entrar e confiar na mira (solo, no duelo) / Esperar o parceiro dar flash (em time) / Entrar por outro caminho (solo, na leitura) |
| entry-17 | Entrada contra uma defesa empilhada | TR | na abertura, no meio do round; com pelo menos um parceiro vivo; 4 ou mais inimigos vivos | Recuar e mudar de bombsite (solo, na leitura) / Entrar com tudo (solo, no duelo) / Esperar o time e entrar junto (em time) |
| entry-18 | Duelo com o primeiro defensor | TR | na abertura; você ainda sem kill no round | Atirar no primeiro tiro (solo, no duelo) / Esperar a flash cegar (em time) / Mudar o ângulo (segura) |
| entry-19 | Você abriu o bombsite com uma kill | TR | na abertura, no meio do round; a última kill foi sua; com pelo menos um parceiro vivo | Continuar e limpar o resto (solo, no duelo) / Segurar e esperar o time (em time) / Recuar e passar a info (segura) |
| entry-20 | Pistol round e você vai na frente | TR | na compra, na abertura; round de pistol (1 ou 13) | Entrar com tudo (solo, no duelo) / Esperar o parceiro (em time) / Usar o colete e entrar devagar (segura) |
| entry-21 | Molotov do adversário na entrada | TR | na abertura, no meio do round | Esperar o fogo apagar (segura) / Passar pelo fogo (solo, no duelo) / Entrar por outro caminho (solo, na leitura) |
| entry-22 | O time demorou para seguir você | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Recuar até o time chegar (segura) / Continuar sozinho (solo, no duelo) / Avisar e esperar (em time) |
| entry-23 | Entrada rápida no anti-eco | TR | na abertura; com pelo menos um parceiro vivo; adversário com menos de US$ 2.400 por jogador | Correr e fechar o round (solo, no duelo) / Entrar com cuidado (segura) / Ir junto com o time (em time) |
| entry-24 | Retake e você entra primeiro | CT | com a C4 no chão; com pelo menos um parceiro vivo | Entrar na frente pelo time (em time) / Esperar e entrar junto (segura) / Pegar o ângulo de surpresa (solo, na leitura) |
| entry-25 | Você está com muito pouco dinheiro | qualquer | na compra; nunca no último round do half nem com match point contra; seu time com menos de US$ 2.400 por jogador | Entrar com pistola e flash (em time) / Salvar e jogar no próximo (guardar) / Correr com a pistola (solo, no duelo) |
| entry-26 | O adversário mudou o setup | TR | na compra | Ler o setup novo (solo, na leitura) / Entrar como sempre (solo, no duelo) / Pedir para o time trocar (em time) |
| entry-27 | Você vai abrir um bombsite apertado | TR | na abertura; com pelo menos um parceiro vivo | Usar duas flashes (em time) / Entrar seco (solo, no duelo) / Esperar o barulho deles (solo, na leitura) |
| entry-28 | A flash do seu time pegou você | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Recuar e esperar (segura) / Entrar mesmo assim (solo, no duelo) / Avisar e trocar (em time) |
| entry-29 | Entrada depois de um timeout | TR | na compra, na abertura; logo depois de um timeout do seu time | Seguir a jogada do coach (em time) / Fazer o que você conhece (segura) / Arriscar o caminho novo (solo, na leitura) |
| entry-30 | O primeiro duelo é contra o AWPer | TR | na abertura; AWP deles viva | Usar flash e pular (em time) / Contornar e evitar (solo, na leitura) / Pegar o duelo direto (solo, no duelo) |
| entry-31 | Você entra e vê dois inimigos | TR | na abertura, no meio do round; com pelo menos um parceiro vivo; 2 ou mais inimigos vivos | Atirar no mais perto (segura) / Recuar e avisar (em time) / Atirar no mais perigoso (solo, na leitura) |
| entry-32 | Bombsite com fogo e fumaça | TR | na abertura, no meio do round, com o tempo acabando | Esperar o fogo sair (segura) / Entrar pelo lado limpo (solo, na leitura) / Correr pelo fogo (solo, no duelo) |
| entry-33 | Você é o último atacante vivo | TR | no meio do round, com o tempo acabando; você é o último vivo | Plantar e esconder (segura) / Caçar os defensores (solo, no duelo) / Esperar o melhor momento (solo, na leitura) |
| entry-34 | O adversário te espera no alto | TR | na abertura, no meio do round | Jogar flash para o alto (em time) / Atirar no alto primeiro (solo, no duelo) / Passar por baixo rápido (solo, na leitura) |
| entry-35 | Entrada pelo meio do mapa | TR | na abertura; com pelo menos um parceiro vivo | Pegar o controle com o time (em time) / Entrar sozinho rápido (solo, no duelo) / Esperar a info do meio (segura) |
| entry-36 | Você está agressivo demais hoje | qualquer | na compra | Segurar o ímpeto e esperar o time (em time) / Continuar no ritmo (solo, no duelo) / Mudar para entradas mais seguras (segura) |
| entry-37 | O adversário guardou uma molotov | TR | na abertura, no meio do round | Esperar ele usar primeiro (solo, na leitura) / Entrar antes do fogo (solo, no duelo) / Mudar de bombsite (segura) |
| entry-38 | Você está com a bomba e vai entrar | TR | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Passar a bomba e entrar (em time) / Entrar e plantar rápido (solo, no duelo) / Esperar o time entrar antes (segura) |
| entry-39 | Entrada em dupla com o parceiro | TR | na abertura, no meio do round; com pelo menos um parceiro vivo | Entrar junto e trocar (em time) / Ir primeiro e abrir (solo, no duelo) / Deixar o parceiro ir na frente (segura) |
| entry-40 | Inimigo de costas no bombsite | TR | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Atirar na hora (solo, no duelo) / Esperar ele virar para o outro lado (solo, na leitura) / Avisar e atirar juntos (em time) |
| entry-41 | Você entrou e o time ficou para trás | TR | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Recuar e reagrupar (segura) / Segurar o espaço sozinho (solo, no duelo) / Pedir para o time correr (em time) |
| entry-42 | Adversário num ângulo de passagem | TR | na abertura, no meio do round | Pular para ver (solo, na leitura) / Usar granada primeiro (segura) / Correr pelo ângulo (solo, no duelo) |
| entry-43 | Entrada depois de uma derrota feia | TR | na compra; depois de perder o round anterior | Entrar com confiança (solo, no duelo) / Entrar com mais cuidado (segura) / Pedir para outro abrir (em time) |
| entry-44 | Você está com vida cheia e colete | TR | na abertura; você de colete; com pelo menos um parceiro vivo | Entrar como escudo do time (em time) / Pegar o primeiro duelo (solo, no duelo) / Entrar devagar (segura) |
| entry-45 | Última entrada para fechar o mapa | TR | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo; match point a favor | Entrar com tudo (solo, no duelo) / Entrar com o time todo (em time) / Esperar o erro deles (solo, na leitura) |

### Suporte (45)

| Id | Situação | Lado | Quando aparece | Opções |
|---|---|---|---|---|
| support-1 | Entry prepara entrada | TR | na abertura; com pelo menos um parceiro vivo | Jogar flash (em time) / Jogar smoke (segura) / Acompanhar para trade (solo, na leitura) |
| support-2 | Entry morreu entrando | TR | na abertura, no meio do round, com o tempo acabando; um parceiro acabou de cair; com pelo menos um parceiro vivo | Tentar trade imediato (solo, na leitura) / Usar utilitário para bloquear CT (em time) / Reagrupar o ataque (segura) |
| support-3 | Você tem uma flash restante | TR | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Guardar para pós-plant (segura) / Usar na execução (solo, na leitura) / Guardar para salvar companheiro (em time) |
| support-4 | Bomba plantada | TR | com a C4 no chão; com pelo menos um parceiro vivo | Guardar molotov para defuse (segura) / Segurar crossfire (em time) / Usar utilitário para atrasar retake (solo, na leitura) |
| support-5 | Companheiro está preso | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Flash para ajudar a sair (segura) / Smoke de proteção (em time) / Avançar para dividir atenção (solo, no duelo) |
| support-6 | Time prepara retake | CT | com a C4 no chão; com pelo menos um parceiro vivo | Flash coordenada (em time) / Smoke ou molotov para isolar posições (segura) / Entrar garantindo trade (solo, na leitura) |
| support-7 | Está sozinho no bombsite CT | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Molotov para atrasar (segura) / Smoke e pedir rotação (em time) / Segurar posição segura (solo, na leitura) |
| support-8 | Perderam controle do meio | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Usar utilitários para recuperar (em time) / Ajudar companheiro a disputar (segura) / Reforçar outro bombsite (solo, na leitura) |
| support-9 | AWPer deseja disputar ângulo | qualquer | na abertura, no meio do round; um parceiro de AWP vivo | Flash para ele (em time) / Smoke para facilitar recuo (segura) / Acompanhar para trade (solo, na leitura) |
| support-10 | Inimigos fazem rush | CT | na abertura; com pelo menos um parceiro vivo | Molotov para parar (segura) / Smoke para bloquear (em time) / Flash de contra-ataque (solo, na leitura) |
| support-11 | O entry pediu flash para entrar | TR | na abertura; com pelo menos um parceiro vivo | Jogar a flash na hora (em time) / Esperar a melhor hora (solo, na leitura) / Entrar junto com ele (solo, no duelo) |
| support-12 | Você tem todas as granadas do time | CT | na abertura; com pelo menos um parceiro vivo | Usar tudo na execução (em time) / Guardar uma para o retake (segura) / Usar para atrasar o rush (solo, na leitura) |
| support-13 | Retake e você tem uma smoke | CT | com a C4 no chão; com pelo menos um parceiro vivo | Smokar o ângulo do defuse (em time) / Smokar a linha da AWP (segura) / Guardar para o final (solo, na leitura) |
| support-14 | Seu parceiro morreu na entrada | TR | na abertura, no meio do round; um parceiro acabou de cair; com pelo menos um parceiro vivo | Trocar a kill na hora (em time) / Recuar e segurar (segura) / Pegar outro ângulo (solo, na leitura) |
| support-15 | Pós-plant do adversário e você tem molotov | CT | com a C4 no chão; com pelo menos um parceiro vivo | Jogar molotov no ponto do defuse (segura) / Guardar para o final (solo, na leitura) / Jogar e entrar (solo, no duelo) |
| support-16 | Você é o último vivo e tem utilitária | CT | com a C4 no chão; você é o último vivo | Usar granada e defusar (solo, no duelo) / Salvar a sua arma (guardar) / Usar granada para ler (solo, na leitura) |
| support-17 | O time está sem dinheiro | qualquer | na compra; seu time com menos de US$ 2.400 por jogador | Dar a sua arma para o melhor (em time) / Comprar só utilitária (segura) / Gastar tudo o que você tem (solo, no duelo) |
| support-18 | Entrada com o time e você atrás | TR | na abertura; com pelo menos um parceiro vivo | Seguir e trocar as kills (em time) / Segurar o flanco (segura) / Ir na frente para ajudar (solo, no duelo) |
| support-19 | Adversário de AWP no bombsite | TR | na abertura, no meio do round; AWP deles viva; com pelo menos um parceiro vivo | Jogar flash no AWPer (em time) / Smokar a linha dele (segura) / Ignorar e entrar (solo, no duelo) |
| support-20 | Você recebeu um drop | qualquer | na abertura; você recebeu a arma de um parceiro | Usar e jogar para o time (em time) / Jogar no ponto seguro (segura) / Ir agressivo com a arma (solo, no duelo) |
| support-21 | O IGL precisa de info | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Usar granada para ouvir (solo, na leitura) / Ir ver com cuidado (segura) / Pedir para outro ir (em time) |
| support-22 | Defesa contra um rush | CT | na abertura; com pelo menos um parceiro vivo | Usar molotov para atrasar (segura) / Recuar e pedir rotação (em time) / Brigar na entrada (solo, no duelo) |
| support-23 | Você tem a última flash do round | qualquer | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Usar para o parceiro entrar (em time) / Usar para se salvar (segura) / Guardar para o clutch (solo, na leitura) |
| support-24 | O time quer executar rápido | TR | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Lançar as granadas na ordem (em time) / Pedir mais tempo (segura) / Entrar sem utilitária (solo, no duelo) |
| support-25 | Retake com um parceiro | CT | com a C4 no chão; 2 vivos do seu lado | Entrar junto e trocar (em time) / Ir primeiro com flash (solo, no duelo) / Esperar ele ir e trocar (segura) |
| support-26 | Você é o suporte do AWPer | qualquer | na abertura, no meio do round; um parceiro de AWP vivo | Proteger o flanco dele (em time) / Ficar perto para trocar (segura) / Ir para outro lado (solo, na leitura) |
| support-27 | Inimigo escondido no bombsite | TR | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Limpar com molotov (segura) / Entrar com flash (em time) / Atirar na direção (solo, no duelo) |
| support-28 | Você tem pouca vida e granadas | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Usar todas e recuar (segura) / Dar as granadas para o time (em time) / Entrar e usar (solo, no duelo) |
| support-29 | Defesa de bombsite sem ninguém | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Usar granadas para atrasar (segura) / Recuar e esperar o time (em time) / Segurar sozinho (solo, no duelo) |
| support-30 | O adversário plantou e foi embora | CT | com a C4 no chão; com pelo menos um parceiro vivo | Smokar e defusar (solo, no duelo) / Esperar o time chegar (em time) / Ouvir antes de ir (solo, na leitura) |
| support-31 | Round depois de um timeout | qualquer | na compra, na abertura; logo depois de um timeout do seu time | Executar a utilitária do plano (em time) / Fazer o que funciona (segura) / Ler e adaptar (solo, na leitura) |
| support-32 | Você precisa segurar o meio | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Usar smoke e ficar (segura) / Pedir ajuda (em time) / Avançar e pegar espaço (solo, no duelo) |
| support-33 | Seu entry está sem flash | TR | na abertura; com pelo menos um parceiro vivo; o entry está vivo | Dar a sua flash para ele (em time) / Jogar a flash por ele (segura) / Entrar no lugar dele (solo, no duelo) |
| support-34 | Uma smoke sua e o time precisa plantar | TR | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Smokar o ângulo do plant (em time) / Guardar para o pós-plant (solo, na leitura) / Usar para cruzar (segura) |
| support-35 | Fim de round em 2v2 | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; 2 vivos do seu lado; 2 inimigos vivos | Jogar junto com o parceiro (em time) / Usar granada para separar (solo, na leitura) / Ir sozinho caçar (solo, no duelo) |
| support-36 | O adversário empilhou no seu lado | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Pedir rotação e atrasar (em time) / Usar tudo para segurar (segura) / Recuar e montar o retake (solo, na leitura) |
| support-37 | Você está no pós-plant com o time | TR | com a C4 no chão; com pelo menos um parceiro vivo | Segurar o ângulo cruzado (em time) / Usar molotov no defuse (segura) / Ficar escondido (solo, na leitura) |
| support-38 | O time está perdendo e sem energia | qualquer | na compra; 3 ou mais rounds atrás | Falar e animar o time (em time) / Jogar mais seguro (segura) / Arriscar uma jogada de impacto (solo, no duelo) |
| support-39 | Você tem rifle e o time não | qualquer | na compra, na abertura; só você com arma boa | Jogar no ponto principal (segura) / Dar o rifle para o melhor (em time) / Jogar agressivo (solo, no duelo) |
| support-40 | Adversário num ângulo difícil | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Usar flash para tirar ele (em time) / Usar molotov (segura) / Pegar o duelo (solo, no duelo) |
| support-41 | Você precisa trocar o parceiro | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Ficar colado e trocar (em time) / Pegar outro ângulo (solo, na leitura) / Ir na frente (solo, no duelo) |
| support-42 | Pistol round e você é o suporte | qualquer | na compra; round de pistol (1 ou 13) | Comprar granadas (em time) / Comprar colete (segura) / Comprar uma pistola boa (solo, no duelo) |
| support-43 | O inimigo está tentando defusar | TR | com a C4 no chão | Jogar molotov na bomba (segura) / Atirar pela smoke (solo, no duelo) / Ouvir e atirar na hora (solo, na leitura) |
| support-44 | O time precisa de uma surpresa | qualquer | na compra, na abertura; com pelo menos um parceiro vivo | Usar a utilitária de um jeito novo (solo, na leitura) / Jogar o padrão bem feito (segura) / Entrar sozinho (solo, no duelo) |
| support-45 | Último round para fechar o mapa | TR | na compra, na abertura; match point a favor | Usar tudo na execução (em time) / Jogar o mais seguro (segura) / Ler a defesa deles (solo, na leitura) |

### Rifler (45)

| Id | Situação | Lado | Quando aparece | Opções |
|---|---|---|---|---|
| rifler-1 | Encontrou inimigo a média distância | qualquer | na abertura, no meio do round, com o tempo acabando | Parar e buscar headshot (solo, na leitura) / Atirar em rajadas curtas (solo, no duelo) / Recuar para outro duelo (segura) |
| rifler-2 | Está em 2v2 pós-plant | TR | com a C4 no chão; 2 vivos do seu lado; 2 inimigos vivos | Jogar próximo para trade (em time) / Criar crossfire (segura) / Avançar para surpreender (solo, no duelo) |
| rifler-3 | Entry morreu | TR | na abertura, no meio do round; um parceiro acabou de cair; o entry caiu; com pelo menos um parceiro vivo | Buscar trade (solo, na leitura) / Assumir entry (solo, no duelo) / Recuar e reorganizar (segura) |
| rifler-4 | Escutou passos defendendo | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Segurar ângulo (segura) / Usar utilitário (solo, na leitura) / Pedir apoio e formar crossfire (em time) |
| rifler-5 | Ganhou duelo mas ficou com 10 HP | qualquer | na abertura, no meio do round, com o tempo acabando; a última kill foi sua; com pelo menos um parceiro vivo | Recuar (segura) / Continuar pressionando (solo, no duelo) / Jogar de apoio (em time) |
| rifler-6 | Surgiu oportunidade de flanco | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Flanquear imediatamente (solo, no duelo) / Esperar distração (solo, na leitura) / Continuar protegendo região (segura) |
| rifler-7 | Está em clutch 1v2 | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; você é o último vivo; 2 inimigos vivos | Buscar duelos isolados (solo, na leitura) / Criar espaço com utilitário (em time) / Jogar pelo objetivo e tempo (segura) |
| rifler-8 | Seu time prepara retake | CT | com a C4 no chão; com pelo menos um parceiro vivo | Entrar com companheiros (em time) / Limpar acesso lateral (solo, na leitura) / Usar utilitário para expulsar CT/TR (segura) |
| rifler-9 | Encontrou AWP inimiga | qualquer | na abertura, no meio do round; AWP deles viva; com pelo menos um parceiro vivo | Enfrentar com flash (solo, na leitura) / Buscar outra rota (segura) / Aproximar usando smoke (em time) |
| rifler-10 | Defende bombsite sozinho | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Segurar posição segura (segura) / Atrasar entrada (em time) / Buscar kill e recuar (solo, na leitura) |
| rifler-11 | Duelo de média distância no meio | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Atirar em rajada curta (segura) / Pular e atirar (solo, no duelo) / Esperar o parceiro e trocar (em time) |
| rifler-12 | O adversário tem colete e você não | qualquer | na abertura, no meio do round; você sem colete; com pelo menos um parceiro vivo | Mirar na cabeça e segurar (segura) / Recuar e esperar o time (em time) / Pegar o duelo de surpresa (solo, no duelo) |
| rifler-13 | Dois inimigos aparecem juntos | qualquer | na abertura, no meio do round, com o tempo acabando; 2 ou mais inimigos vivos; com pelo menos um parceiro vivo | Atirar no primeiro e trocar de alvo (solo, no duelo) / Recuar depois da primeira kill (segura) / Pedir troca e segurar (em time) |
| rifler-14 | Você ficou com a M4 no lado TR | TR | na compra, na abertura; você de M4 no lado TR | Jogar de suporte na entrada (em time) / Pegar ângulos longos (segura) / Entrar como se fosse a AK (solo, no duelo) |
| rifler-15 | Retake por um corredor apertado | CT | com a C4 no chão | Usar flash e entrar (em time) / Esperar o primeiro aparecer (segura) / Correr e atirar (solo, no duelo) |
| rifler-16 | Inimigo escondido com escopeta | qualquer | na abertura, no meio do round, com o tempo acabando | Limpar com granada (segura) / Atirar de longe (solo, na leitura) / Correr e trocar tiro (solo, no duelo) |
| rifler-17 | Você acertou dois tiros mas não matou | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Recuar e trocar de posição (segura) / Insistir e finalizar (solo, no duelo) / Avisar o dano e trocar (em time) |
| rifler-18 | Round contra força de compra com SMG | qualquer | na compra, na abertura; adversário abaixo da compra cheia (US$ 3.600) | Jogar de longe (segura) / Avançar no tiro (solo, no duelo) / Esperar e trocar com o time (em time) |
| rifler-19 | O adversário plantou e você está perto | CT | com a C4 no chão; com pelo menos um parceiro vivo | Entrar com granada (segura) / Esperar o time chegar (em time) / Ir direto no defuse (solo, no duelo) |
| rifler-20 | Ângulo aberto com dois inimigos | qualquer | na abertura, no meio do round; 2 ou mais inimigos vivos; com pelo menos um parceiro vivo | Atirar no mais perto (segura) / Ler quem vai aparecer primeiro (solo, na leitura) / Recuar e esperar (em time) |
| rifler-21 | Você está no caminho de entrada deles | CT | na abertura | Segurar com a mira pronta (segura) / Recuar um pouco e esperar (solo, na leitura) / Avançar e surpreender (solo, no duelo) |
| rifler-22 | Fim de round em 2v2 no meio | qualquer | no meio do round, com o tempo acabando; 2 vivos do seu lado; 2 inimigos vivos | Jogar junto com o parceiro (em time) / Ir sozinho por trás (solo, no duelo) / Segurar e esperar o tempo (segura) |
| rifler-23 | A munição acabou no meio do duelo | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Trocar para pistola e atirar (solo, no duelo) / Recuar e recarregar (segura) / Pedir para o parceiro trocar (em time) |
| rifler-24 | Adversário de AWP e você de rifle | qualquer | na abertura, no meio do round; AWP deles viva; com pelo menos um parceiro vivo; você de rifle | Esperar ele errar (solo, na leitura) / Pegar o duelo com flash (em time) / Contornar por outro caminho (segura) |
| rifler-25 | Round contra eco de pistolas | qualquer | na compra, na abertura; com pelo menos um parceiro vivo; adversário com menos de US$ 2.400 por jogador | Jogar de longe e não dar arma (segura) / Avançar e fechar rápido (solo, no duelo) / Segurar com o time (em time) |
| rifler-26 | Você está no flanco do bombsite | qualquer | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Avançar pelas costas (solo, no duelo) / Segurar e esperar o barulho (solo, na leitura) / Avisar e esperar o time (em time) |
| rifler-27 | Um inimigo corre para trocar de lado | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Atirar no movimento (solo, no duelo) / Esperar ele parar (segura) / Avisar a rotação (em time) |
| rifler-28 | Você está no último ângulo da defesa | CT | na abertura, no meio do round, com o tempo acabando | Segurar até o fim (segura) / Recuar para outro ponto (solo, na leitura) / Ir para cima (solo, no duelo) |
| rifler-29 | O adversário errou o plant | CT | no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Atirar enquanto ele planta (solo, no duelo) / Esperar o plant e o próximo (solo, na leitura) / Avisar e cercar (em time) |
| rifler-30 | Você recebeu o drop de um rifle bom | qualquer | na abertura; você recebeu a arma de um parceiro | Jogar no ponto principal (segura) / Ir agressivo para render (solo, no duelo) / Seguir o plano do IGL (em time) |
| rifler-31 | Seu time está com o dinheiro curto | qualquer | na compra; seu time com menos de US$ 2.400 por jogador | Comprar rifle sem colete (solo, no duelo) / Jogar de SMG (segura) / Seguir a compra do time (em time) |
| rifler-32 | O adversário tenta passar pelo meio | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Segurar o meio sozinho (segura) / Chamar reforço e esperar (em time) / Avançar e cortar a passagem (solo, no duelo) |
| rifler-33 | Você ficou cego com uma flash | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Recuar e esperar (segura) / Atirar na direção do som (solo, no duelo) / Pedir para o time trocar (em time) |
| rifler-34 | Duelo contra o melhor rifler deles | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Mudar de ângulo para pegar ele (solo, na leitura) / Pegar o duelo de frente (solo, no duelo) / Esperar o parceiro (em time) |
| rifler-35 | Você está dentro do bombsite depois do plant | TR | com a C4 no chão; com pelo menos um parceiro vivo | Segurar dentro com o time (em time) / Jogar fora do bombsite (solo, na leitura) / Ficar no ângulo seguro (segura) |
| rifler-36 | O time adversário está em silêncio | qualquer | na abertura; com pelo menos um parceiro vivo | Avançar devagar para buscar (solo, na leitura) / Esperar no ângulo (segura) / Jogar granada para provocar (em time) |
| rifler-37 | Você tem uma kill e muita vida | qualquer | na abertura, no meio do round, com o tempo acabando; a última kill foi sua; com pelo menos um parceiro vivo | Avançar para buscar mais (solo, no duelo) / Segurar o espaço ganho (segura) / Passar a info e reagrupar (em time) |
| rifler-38 | Anti-eco no seu lado CT | CT | na compra, na abertura; com pelo menos um parceiro vivo; adversário com menos de US$ 2.400 por jogador | Jogar perto e cuidar do rush (segura) / Pressionar a saída deles (solo, no duelo) / Segurar com o time (em time) |
| rifler-39 | O inimigo está com a bomba no meio | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Ir caçar a bomba (solo, no duelo) / Segurar o meio (segura) / Avisar e rotacionar (em time) |
| rifler-40 | Você está atrás de uma caixa no bombsite | qualquer | no meio do round, com o tempo acabando, com a C4 no chão | Ficar e atirar quando aparecer (segura) / Trocar para outra caixa (solo, na leitura) / Sair e avançar (solo, no duelo) |
| rifler-41 | Você tem uma molotov | CT | na abertura, no meio do round | Usar no plant (segura) / Guardar para o retake (solo, na leitura) / Usar para atrasar o rush (em time) |
| rifler-42 | Um adversário vem pelo seu flanco | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Virar e enfrentar (solo, no duelo) / Recuar e avisar (em time) / Esperar no canto (segura) |
| rifler-43 | Você é o único com rifle no time | qualquer | na compra, na abertura; só você com arma boa | Jogar com calma para não perder (segura) / Ir agressivo para pegar mais (solo, no duelo) / Jogar junto para proteger (em time) |
| rifler-44 | Placar apertado e você está bem no jogo | qualquer | na compra; você com muitas kills no mapa; placar com até 2 de diferença do round 12 em diante | Pedir para jogar no ponto principal (em time) / Manter o seu jogo (segura) / Arriscar mais pelas kills (solo, no duelo) |
| rifler-45 | O último inimigo está escondido | qualquer | no meio do round, com o tempo acabando; 1 inimigo vivo; com pelo menos um parceiro vivo | Procurar com calma (segura) / Usar granada para achar (solo, na leitura) / Correr e terminar (solo, no duelo) |

### IGL (45)

| Id | Situação | Lado | Quando aparece | Opções |
|---|---|---|---|---|
| igl-1 | Perderam três rounds consecutivos | qualquer | na compra; nunca no último round do half nem com match point contra; depois de perder 3 rounds seguidos | Mudar estratégia (solo, na leitura) / Repetir com ajustes (segura) / Fazer round econômico (em time, time de eco) |
| igl-2 | CT concentra jogadores no A | TR | na compra, na abertura; vale também com o IGL morto | Atacar B (segura) / Fazer fake A e terminar B (solo, na leitura) / Dominar meio e dividir defesa (em time) |
| igl-3 | Time conseguiu primeira kill | TR | na abertura, no meio do round; a primeira kill foi do seu time; vale também com o IGL morto | Jogar pela vantagem (segura) / Acelerar execução (solo, no duelo) / Manter default para informação (em time) |
| igl-4 | Time perdeu primeira kill | TR | na abertura, no meio do round; a primeira kill foi deles; vale também com o IGL morto | Buscar compensação (solo, no duelo) / Agrupar e executar (em time) / Fazer distração e atacar outro lado (solo, na leitura) |
| igl-5 | Restam 35 segundos no default | TR | com o tempo acabando; até 40 segundos; vale também com o IGL morto | Executar no bombsite próximo (segura) / Rotacionar imediatamente (em time) / Entrada de contato com utilitários (solo, na leitura) |
| igl-6 | CT está fazendo rush frequentemente | TR | na compra, na abertura; vale também com o IGL morto | Preparar anti-rush (solo, na leitura) / Jogar default recuado (segura) / Executar rapidamente outro lado (em time) |
| igl-7 | Economia do time está ruim | qualquer | na compra; nunca no último round do half nem com match point contra; dinheiro do time em dúvida; seu time com menos de US$ 2.400 por jogador | Eco completo (segura, time de eco) / Force buy (solo, no duelo, time força) / Compra parcial (em time, compra parcial) |
| igl-8 | Adversário repete a mesma defesa | TR | na compra | Criar execução específica (solo, na leitura) / Fazer fake para provocar rotação (solo, no duelo) / Atacar outra região (segura) |
| igl-9 | Seu time está em 3v3 pós-plant | TR | com a C4 no chão; 3 vivos do seu lado; 3 inimigos vivos; vale também com o IGL morto | Organizar crossfire (em time) / Controlar rotações (segura) / Jogar em duplas para trocas (solo, na leitura) |
| igl-10 | Último round do half | TR | na compra; round 12 (último do half) | Executar estratégia preparada (segura) / Fazer rush surpresa (solo, no duelo) / Jogar default controlado (em time) |
| igl-11 | O adversário leu o seu padrão | qualquer | na abertura, no meio do round; vale também com o IGL morto | Trocar a tática no meio do round (solo, na leitura) / Manter o padrão e executar melhor (segura) / Fazer um rush surpresa (solo, no duelo) |
| igl-12 | O time perdeu três rounds seguidos | qualquer | na compra; timeout disponível; depois de perder 3 rounds seguidos | Pedir pausa e acalmar (em time, pede timeout) / Mudar a estratégia inteira (solo, na leitura) / Manter o plano (segura) |
| igl-13 | Você precisa escolher o bombsite | TR | na abertura, no meio do round; vale também com o IGL morto | Ir no bombsite mais fraco deles (solo, na leitura) / Ir no bombsite que o time gosta (segura) / Dividir o time nos dois (solo, no duelo) |
| igl-14 | Economia apertada do time | qualquer | na compra; nunca no último round do half nem com match point contra; dinheiro do time em dúvida; seu time com menos de US$ 2.400 por jogador | Fazer eco total (segura, time de eco) / Forçar compra no round chave (solo, no duelo, time força) / Fazer compra mista e jogar junto (em time, compra parcial) |
| igl-15 | O adversário vive de rush | CT | na compra | Montar defesa empilhada (solo, na leitura) / Jogar o padrão e esperar (segura) / Pressionar a saída deles (solo, no duelo) |
| igl-16 | Seu entry está mal no jogo | TR | na compra; o seu entry com poucas kills | Mudar quem abre o bombsite (em time) / Dar mais apoio para ele (segura) / Manter e confiar nele (solo, no duelo) |
| igl-17 | Fim do mapa e você precisa de uma jogada | qualquer | na compra; fim do mapa (alguém a 2 rounds de fechar) | Puxar a jogada guardada (solo, na leitura) / Jogar o padrão que funciona (segura) / Ir no tudo ou nada (solo, no duelo) |
| igl-18 | O adversário mudou de lado no meio | qualquer | na abertura, no meio do round; vale também com o IGL morto | Rotacionar o time rápido (em time) / Segurar e esperar a volta (solo, na leitura) / Atacar o lado vazio (solo, no duelo) |
| igl-19 | O AWPer deles está em forma | qualquer | na compra; o AWPer deles com muitas kills | Jogar longe da AWP dele (solo, na leitura) / Montar flash para o peek (em time) / Ignorar e jogar o padrão (segura) |
| igl-20 | Você precisa cortar a rotação deles | qualquer | na abertura, no meio do round | Mandar um jogador para o meio (em time) / Segurar a posição original (segura) / Ir você mesmo cortar (solo, no duelo) |
| igl-21 | Time desorganizado no meio do round | qualquer | na abertura, no meio do round; vale também com o IGL morto | Falar devagar e reorganizar (em time) / Puxar uma jogada simples (segura) / Improvisar com a info que tem (solo, na leitura) |
| igl-22 | O adversário empilhou no seu lado | TR | na abertura, no meio do round; vale também com o IGL morto | Mudar para o outro bombsite (solo, na leitura) / Executar com mais utilitária (em time) / Forçar mesmo assim (solo, no duelo) |
| igl-23 | Decisão de salvar no fim do round | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; round quase perdido e com round seguinte para usar a arma; com pelo menos um parceiro vivo; com arma boa para guardar; vale também com o IGL morto | Salvar todo mundo (guardar, o time inteiro guarda) / Tentar o round com tudo (solo, no duelo) / Salvar só quem tem arma boa (guardar, quem tem arma boa guarda) |
| igl-24 | O time está confiante e pede para arriscar | qualquer | na compra; depois de 2 vitórias seguidas | Dar liberdade para o time (em time) / Segurar o ritmo (segura) / Arriscar uma jogada de ataque (solo, no duelo) |
| igl-25 | Primeiro round da prorrogação | qualquer | na compra; primeiro round de cada prorrogação | Executar o padrão seguro (segura) / Usar a jogada surpresa (solo, na leitura) / Fazer um rush rápido para assustar (solo, no duelo) |
| igl-26 | O adversário está com a economia quebrada | qualquer | na compra, na abertura; adversário com menos de US$ 2.400 por jogador | Pressionar com tudo (solo, no duelo) / Jogar o anti-eco seguro (segura) / Esperar e pegar as armas deles (solo, na leitura) |
| igl-27 | Você precisa de info de um bombsite | qualquer | na abertura, no meio do round | Mandar o lurker ouvir (em time) / Usar granada para testar (solo, na leitura) / Ir você mesmo ver (solo, no duelo) |
| igl-28 | O time perdeu o pistol | qualquer | na compra; nunca no último round do half nem com match point contra; dinheiro do time em dúvida; round 2 ou 14, depois de perder o pistol | Fazer eco e salvar (guardar, time de eco) / Forçar compra no segundo (solo, no duelo, time força) / Comprar pistolas e granadas (solo, na leitura, compra parcial) |
| igl-29 | Seu AWPer pediu para mudar de posição | qualquer | na compra | Aceitar e reorganizar o time (em time) / Manter a posição do plano (segura) / Trocar a posição de todo mundo (solo, na leitura) |
| igl-30 | O adversário faz fake no outro lado | CT | na abertura, no meio do round; vale também com o IGL morto | Manter a defesa e não morder (solo, na leitura) / Rotacionar dois jogadores (em time) / Rotacionar todo mundo (solo, no duelo) |
| igl-31 | Round de força de compra | TR | na compra; dinheiro do time em dúvida; seu time abaixo da compra cheia (US$ 3.600) | Jogar junto e perto (em time, time força) / Jogar de longe com rifles baratos (segura, time força) / Rushar um bombsite só (solo, no duelo, time força) |
| igl-32 | Você está vivo e o time morreu | qualquer | com a C4 no chão; você é o último vivo | Salvar a arma (guardar) / Tentar o clutch (solo, no duelo) / Jogar o tempo da bomba (solo, na leitura) |
| igl-33 | O coach pediu uma tática nova | qualquer | na compra | Executar a tática do coach (em time) / Manter a sua leitura (solo, na leitura) / Misturar as duas (segura) |
| igl-34 | O adversário segura o meio | qualquer | na abertura; vale também com o IGL morto | Brigar pelo meio com o time (em time) / Ignorar o meio e ir nos lados (solo, na leitura) / Mandar um para distrair (segura) |
| igl-35 | Round decisivo para o half | qualquer | na compra; round 12 (último do half) | Jogar o mais seguro (segura) / Usar a jogada guardada (solo, na leitura) / Pressionar com tudo (solo, no duelo) |
| igl-36 | Seu time ganhou dois rounds seguidos | qualquer | na compra; depois de ganhar 2 rounds seguidos | Manter o mesmo plano (segura) / Mudar para não ser lido (solo, na leitura) / Aumentar a pressão (solo, no duelo) |
| igl-37 | Você precisa do bombsite rápido | TR | com o tempo acabando; vale também com o IGL morto | Fazer execução rápida com utilitária (em time) / Fazer rush seco (solo, no duelo) / Fazer fake e entrar no outro (solo, na leitura) |
| igl-38 | O adversário tem muito tempo de sobra | CT | na abertura, no meio do round; com 55 segundos ou mais no relógio; vale também com o IGL morto | Jogar o tempo e não arriscar (segura) / Pressionar para forçar o erro (solo, no duelo) / Montar um retake bem feito (em time) |
| igl-39 | Defesa contra uma execução completa | CT | na abertura, no meio do round; vale também com o IGL morto | Recuar e montar o retake (em time) / Segurar o ponto com tudo (segura) / Contra-atacar pelo flanco (solo, no duelo) |
| igl-40 | Seu time está tiltado | qualquer | na compra; timeout disponível; depois de 2 derrotas seguidas | Pedir pausa e falar com calma (em time, pede timeout) / Jogar simples e seguro (segura) / Fazer uma jogada para animar (solo, no duelo) |
| igl-41 | O adversário tem poucos vivos | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; 1 ou 2 inimigos vivos; com vantagem de gente; vale também com o IGL morto | Fechar o round com calma (segura) / Caçar com o time junto (em time) / Ler onde eles vão aparecer (solo, na leitura) |
| igl-42 | Seu lurker está sem info | TR | na abertura, no meio do round; vale também com o IGL morto | Trazer ele para o time (em time) / Mandar ele para outro lado (solo, na leitura) / Manter ele esperando (segura) |
| igl-43 | Mapa novo para o seu time | qualquer | na compra; até o round 6 | Jogar o básico do mapa (segura) / Usar ideias de outros mapas (solo, na leitura) / Arriscar jogadas novas (solo, no duelo) |
| igl-44 | Você errou a call no último round | qualquer | na compra; a sua última escolha foi ruim | Assumir e corrigir (em time) / Repetir com mais confiança (solo, no duelo) / Trocar para o plano B (solo, na leitura) |
| igl-45 | Último round para ganhar o mapa | qualquer | na compra; match point a favor | Executar o que treinaram (em time) / Jogar o padrão seguro (segura) / Surpreender com algo novo (solo, na leitura) |

### Todas as funções (60)

| Id | Situação | Lado | Quando aparece | Opções |
|---|---|---|---|---|
| all-1 | Último vivo em 1v2 com a bomba plantada | CT | com a C4 no chão; você é o último vivo; 2 inimigos vivos | Fingir o defuse e jogar o som (solo, na leitura) / Correr atrás do primeiro (solo, no duelo) / Segurar o ângulo e esperar o tempo (segura) |
| all-2 | Eco round contra full buy | CT | na compra; nunca no último round do half nem com match point contra; eles com dinheiro de compra cheia; seu time com menos de US$ 2.400 por jogador | Empilhar num bombsite só (em time, time de eco) / Guardar dinheiro e salvar a arma (guardar, time de eco) / Arriscar um rush de pistola (solo, no duelo, time de eco) |
| all-3 | O adversário está rushando o seu lado | CT | na abertura; com pelo menos um parceiro vivo | Recuar e pedir rotação (em time) / Segurar o choke com utilitária (segura) / Pegar o duelo de frente (solo, no duelo) |
| all-4 | Compra no round depois do pistol | qualquer | na compra; dinheiro do time em dúvida; round 2 ou 14 | Comprar SMG e jogar perto (segura, compra parcial) / Fazer força total com rifles (solo, no duelo, time força) / Ir de pistola boa e granadas (solo, na leitura, compra parcial) |
| all-5 | Bomba no chão e ninguém perto | TR | no meio do round, com o tempo acabando; um parceiro acabou de cair; com pelo menos um parceiro vivo | Ir buscar com cobertura (em time) / Deixar a bomba e jogar no meio (solo, na leitura) / Correr sozinho para pegar (solo, no duelo) |
| all-6 | Placar apertado no último round do half | qualquer | na compra; placar com até 1 de diferença; round 12 (último do half); placar com até 2 de diferença do round 12 em diante | Repetir a tática que deu certo (segura) / Trocar para o lado que eles esqueceram (solo, na leitura) / Partir para o tudo ou nada (solo, no duelo) |
| all-7 | Seu time perdeu três rounds seguidos | qualquer | na compra; timeout disponível; depois de perder 3 rounds seguidos | Pedir pausa e acalmar o time (em time, pede timeout) / Jogar seguro e trocar kills (segura) / Tentar uma jogada maluca (solo, no duelo) |
| all-8 | Adversário com AWP no meio | qualquer | na abertura, no meio do round; AWP deles viva | Smokar a linha e cruzar (segura) / Esperar ele trocar de posição (solo, na leitura) / Pegar o duelo com flash (solo, no duelo) |
| all-9 | Retake 3v3 com pouco tempo | CT | com a C4 no chão; 3 vivos do seu lado; 3 inimigos vivos; até 25 segundos | Entrar todos juntos com flash (em time) / Esperar o kit e entrar por um lado (segura) / Fingir num lado e entrar no outro (solo, na leitura) |
| all-10 | 1v1 com 10 segundos de bomba | CT | com a C4 no chão; você é o último vivo; 1 inimigo vivo; até 14 segundos | Ir direto no defuse com smoke (solo, no duelo) / Ouvir os passos antes (solo, na leitura) / Desistir do defuse e salvar (guardar) |
| all-11 | Vantagem de 4v2 no pós-plant | TR | com a C4 no chão; 4 vivos do seu lado; 2 inimigos vivos | Segurar posições cruzadas (segura) / Avançar juntos para caçar (em time) / Mandar um isca para achar (solo, na leitura) |
| all-12 | O adversário está salvando armas | qualquer | no meio do round, com o tempo acabando, com a C4 no chão; com 2 ou mais de vantagem; com pelo menos um parceiro vivo | Caçar as armas deles (solo, no duelo) / Jogar o tempo e não arriscar (segura) / Cercar a saída mais provável (solo, na leitura) |
| all-13 | Ninguém tem utilitária no round | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Jogar no tiro por tiro (solo, no duelo) / Esperar o time e trocar (em time) / Ficar no ângulo fechado (segura) |
| all-14 | Contato no meio no começo do round | qualquer | na abertura; você ainda sem kill no round; com pelo menos um parceiro vivo | Pedir reforço e segurar (em time) / Recuar e passar a info (segura) / Atirar primeiro e avançar (solo, no duelo) |
| all-15 | A flash do adversário te cegou | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Recuar atrás da parede (segura) / Atirar na direção do som (solo, no duelo) / Pedir a troca do parceiro (em time) |
| all-16 | Mapa empatado em 12 a 12 | CT | na compra; placar 12 a 12 | Jogar o padrão do time (segura) / Ler o padrão deles e antecipar (solo, na leitura) / Arriscar um stack inesperado (solo, no duelo) |
| all-17 | O inimigo plantou e foi para o lugar de sempre | CT | com a C4 no chão | Jogar molotov no spot conhecido (segura) / Pré-mirar o spot e entrar (solo, na leitura) / Chegar pelo lado de trás (solo, no duelo) |
| all-18 | Seu parceiro morreu de primeira | qualquer | na abertura, no meio do round; a primeira kill foi deles; com pelo menos um parceiro vivo | Trocar a kill na hora (em time) / Recuar e mudar de ângulo (segura) / Fingir que recuou e voltar (solo, na leitura) |
| all-19 | Round decisivo com o dinheiro curto | qualquer | na compra; dinheiro do time em dúvida; seu time com menos de US$ 2.400 por jogador | Comprar arma e ficar sem colete (solo, no duelo, time força) / Fazer compra leve e jogar junto (em time, compra parcial) / Salvar para o próximo (guardar, time de eco) |
| all-20 | A smoke do adversário caiu no seu ângulo | qualquer | na abertura, no meio do round | Atravessar a smoke atirando (solo, no duelo) / Mudar para o ângulo de fora (segura) / Esperar a smoke sumir (solo, na leitura) |
| all-21 | Ninguém deu info do bombsite | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Ir ver com cuidado (segura) / Jogar utilitária para ouvir (solo, na leitura) / Rotacionar com o time (em time) |
| all-22 | Primeiro round da prorrogação | qualquer | na compra; primeiro round de cada prorrogação | Comprar tudo e jogar o padrão (segura) / Surpreender com um rush (solo, no duelo) / Jogar lento e ler o mapa (solo, na leitura) |
| all-23 | Último vivo contra três | qualquer | com a C4 no chão; você é o último vivo; 3 inimigos vivos | Salvar a arma (guardar) / Tentar a kill de costas (solo, no duelo) / Jogar pelo tempo da bomba (solo, na leitura) |
| all-24 | Adversário escondido num canto estranho | qualquer | na abertura, no meio do round, com o tempo acabando | Limpar com granada (segura) / Avançar pré-mirando (solo, na leitura) / Passar correndo para atrair o tiro (solo, no duelo) |
| all-25 | Bomba plantada num lugar ruim de defender | CT | com a C4 no chão; com pelo menos um parceiro vivo | Esperar o time e entrar junto (em time) / Jogar molotov e forçar a saída (segura) / Ir no defuse sozinho (solo, no duelo) |
| all-26 | Seu time está um round na frente | CT | na compra; um round na frente | Jogar seguro e fechar (segura) / Pressionar enquanto eles estão quebrados (solo, no duelo) / Mudar o setup para confundir (solo, na leitura) |
| all-27 | O adversário trocou de lado no meio do round | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Rotacionar rápido com o time (em time) / Segurar e esperar a volta deles (solo, na leitura) / Atacar o lado que ficou vazio (solo, no duelo) |
| all-28 | Você tem a única smoke do time | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Smokar a linha da AWP (segura) / Guardar para o retake (solo, na leitura) / Dar para o parceiro que vai entrar (em time) |
| all-29 | O kit de defuse ficou do outro lado | CT | com a C4 no chão; com pelo menos um parceiro vivo; você sem kit de defuse | Ir buscar com a cobertura do time (em time) / Defusar sem kit e confiar no tempo (solo, no duelo) / Jogar o pós-plant sem defusar (segura) |
| all-30 | O adversário fez fake no outro bombsite | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Ficar no seu lado e confiar (solo, na leitura) / Rotacionar metade do time (em time) / Correr para o fake (solo, no duelo) |
| all-31 | O IGL perdeu a call no meio do round | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo; só para quem não é o IGL | Assumir a call e organizar (em time) / Seguir o plano original (segura) / Improvisar uma jogada (solo, no duelo) |
| all-32 | Duelo de pistola no round 1 | qualquer | na abertura; round de pistol (1 ou 13) | Mirar na cabeça e segurar o ângulo (segura) / Pular o ângulo para pegar desprevenido (solo, no duelo) / Esperar o colega e atirar junto (em time) |
| all-33 | Round anti-eco | qualquer | na compra, na abertura; com pelo menos um parceiro vivo; adversário com menos de US$ 2.400 por jogador | Jogar junto e não dar kill de graça (em time) / Avançar rápido para fechar (solo, no duelo) / Esperar e segurar distância (segura) |
| all-34 | Adversário com a bomba vindo para o seu ângulo | CT | na abertura, no meio do round; com pelo menos um parceiro vivo | Esperar ele aparecer (segura) / Atacar antes do plant (solo, no duelo) / Avisar e trocar com o time (em time) |
| all-35 | Seu time perdeu o pistol | qualquer | na compra; nunca no último round do half nem com match point contra; dinheiro do time em dúvida; round 2 ou 14, depois de perder o pistol | Fazer eco total (guardar, time de eco) / Forçar compra no segundo round (solo, no duelo, time força) / Comprar pistolas e granadas (solo, na leitura, compra parcial) |
| all-36 | Rotação longa com pouco tempo | qualquer | com o tempo acabando, com a C4 no chão; com pelo menos um parceiro vivo; até 25 segundos | Correr pela rota curta (solo, no duelo) / Ir pela rota segura (segura) / Pedir para o time segurar até chegar (em time) |
| all-37 | Barulho de passos no seu flanco | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Virar e checar o flanco (segura) / Manter a mira na frente (solo, na leitura) / Pedir para o parceiro cobrir (em time) |
| all-38 | Vantagem numérica, mas sem tempo | TR | com o tempo acabando; com vantagem de gente; com pelo menos um parceiro vivo | Entrar em grupo com tudo (em time) / Plantar no primeiro canto livre (segura) / Abrir pelo lado mais longo (solo, na leitura) |
| all-39 | Adversário de AWP dentro do bombsite | TR | na abertura, no meio do round; AWP deles viva; com pelo menos um parceiro vivo | Dar flash e entrar (em time) / Contornar pelo outro caminho (solo, na leitura) / Pegar o duelo de rifle (solo, no duelo) |
| all-40 | Você está com pouca vida | qualquer | na abertura, no meio do round, com o tempo acabando; com pelo menos um parceiro vivo | Jogar de suporte para o time (em time) / Ficar escondido passando info (segura) / Pegar um duelo surpresa (solo, no duelo) |
| all-41 | Retake contra quatro | CT | com a C4 no chão; 4 inimigos vivos | Salvar e guardar as armas (guardar, o time inteiro guarda) / Tentar o retake com o time (em time) / Jogar num canto e esperar o erro (solo, na leitura) |
| all-42 | O inimigo plantou e voltou para o meio | CT | com a C4 no chão | Defusar rápido com smoke (solo, no duelo) / Limpar o meio antes (segura) / Fingir o defuse para atrair (solo, na leitura) |
| all-43 | Primeiro round depois de um timeout | qualquer | na compra, na abertura; logo depois de um timeout do seu time | Executar a jogada nova do coach (em time) / Jogar o padrão que funciona (segura) / Ler a reação deles primeiro (solo, na leitura) |
| all-44 | O adversário fez força de compra | qualquer | na compra, na abertura; com pelo menos um parceiro vivo; adversário abaixo da compra cheia (US$ 3.600) | Jogar longe e usar a distância (segura) / Avançar para pegar as armas deles (solo, no duelo) / Segurar o ponto com o time (em time) |
| all-45 | Você ficou isolado do time | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Voltar para perto do time (em time) / Jogar escondido para pegar info (solo, na leitura) / Atacar sozinho de surpresa (solo, no duelo) |
| all-46 | Granada do adversário vindo na sua direção | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Sair do raio e reposicionar (segura) / Aproveitar o momento para avançar (solo, no duelo) / Avisar o time da entrada (em time) |
| all-47 | Último round para fechar o mapa | qualquer | na compra, na abertura; match point a favor | Jogar o mais seguro possível (segura) / Fazer a jogada que treinaram (em time) / Surpreender com algo novo (solo, na leitura) |
| all-48 | Seu parceiro pediu drop | qualquer | na compra; você com sobra e um parceiro sem dinheiro | Dar a sua arma e jogar de pistola (em time) / Recusar e jogar o seu round (segura) / Dar a arma e pedir uma no próximo (solo, na leitura) |
| all-49 | Adversário em posição alta | qualquer | na abertura, no meio do round; com pelo menos um parceiro vivo | Esperar ele descer (segura) / Atirar pelo ângulo aberto (solo, no duelo) / Usar flash para cegar (em time) |
| all-50 | O tempo está acabando sem plantar | TR | com o tempo acabando; até 25 segundos; com pelo menos um parceiro vivo | Plantar em qualquer lugar (solo, no duelo) / Recuar e salvar (guardar) / Forçar a entrada com o time (em time) |
| all-51 | Você ouviu o defuse começar | TR | com a C4 no chão; até 33 segundos | Sair do esconderijo e atirar (solo, no duelo) / Jogar granada no defuse (segura) / Esperar ele parar e pegar (solo, na leitura) |
| all-52 | Clima pesado no rádio | qualquer | na compra; depois de 2 derrotas seguidas | Pedir calma e falar pouco (em time) / Focar no seu jogo (segura) / Puxar o time com energia (solo, na leitura) |
| all-53 | O adversário repetiu a mesma jogada | CT | na compra | Antecipar com utilitária (solo, na leitura) / Mudar o setup para pegar (em time) / Manter a defesa e confiar (segura) |
| all-54 | Bomba plantada e você está de AWP | CT | com a C4 no chão; você de AWP | Segurar o defuse de longe (segura) / Trocar para rifle e entrar (solo, no duelo) / Ficar no ângulo que ninguém olha (solo, na leitura) |
| all-55 | Seu time ganhou o pistol | qualquer | na compra; round 2 ou 14, depois de ganhar o pistol | Comprar para fechar o anti-eco (segura) / Guardar dinheiro para o rifle (solo, na leitura) / Pressionar enquanto eles estão sem nada (solo, no duelo) |
| all-56 | O adversário tem vantagem no retake | TR | com a C4 no chão; com menos gente viva | Salvar a arma e esperar (guardar) / Esconder e esperar o defuse (solo, na leitura) / Atirar no primeiro que aparecer (solo, no duelo) |
| all-57 | Round sem informação nenhuma | CT | na abertura; com pelo menos um parceiro vivo | Jogar granadas para ouvir (solo, na leitura) / Ficar parado e esperar (segura) / Pedir ao time para empilhar (em time) |
| all-58 | Seu time está cinco rounds atrás | qualquer | na compra; 5 ou mais rounds atrás | Mudar tudo e arriscar (solo, no duelo) / Jogar o básico e recuperar (segura) / Ouvir o coach e ajustar (em time) |
| all-59 | Você acabou de pegar duas kills | qualquer | na abertura, no meio do round, com o tempo acabando, com a C4 no chão; você com 2 ou mais kills no round; com pelo menos um parceiro vivo | Recuar e segurar a vantagem (segura) / Continuar caçando (solo, no duelo) / Avisar e reagrupar (em time) |
| all-60 | O adversário tenta um ninja defuse | TR | com a C4 no chão; 1 ou 2 inimigos vivos; até 33 segundos | Checar a bomba antes de sair (segura) / Ficar perto e ouvir (solo, na leitura) / Rotacionar com o time (em time) |
