// src/lib/game/playerCareer/tuning.ts
// TABELA DE AJUSTE do embalo das calls e do arco da Carreira (plano 07). Todos os números que mudam o equilíbrio desses
// dois sistemas ficam aqui, num lugar só, para ajustar depois de jogar em produção. Este arquivo não importa nada: o
// motor de rounds (rounds.ts) e o arco (form.ts) leem daqui e reexportam com os mesmos nomes.
//
// Estado: valores de partida do protótipo do plano 07 (passaram nos critérios C1 a C8 lá, sobre 67fa6bf). A calibração
// com o jogo final (Task 10 do plano) ainda não rodou. Primeira troca medida: studySeason de 6 para 8 (a temporada
// depois do auge dava 38% a 40% de títulos, o alvo é 25% a 35%).
// Recalibrado em 2026-11-12 (medidor novo: leitura certa que perde não dá mais virada ao rival; erro tira o dobro), com
// 24 seeds × 5 temporadas no arco e 20 × 2 no azarão. Antes → depois: auge 91 best 53 → 57 (C1 ✓), auge 95 best 61 → 66
// (C2 ✓), pós-auge 34 → 36 (C3, 1 ponto acima: ruído aceito pelo plano), seca 19 → 16 (C4 ✓), voltas 0 → 7 (C5: passou a
// valer), auge seguido máx 2/3 → 3/3 (C6 ✓), random 34 → 39 contra best 57 (C7 ✓), azarão best 47 → 49 e com 2+ calls
// ganhas 58 → 57 (C8 ✓).
// Recalibrado em 2026-12-25 (escolha no meio do round e embalo do round decisivo). O embalo novo (RUN_EDGE) faz a virada
// dos dois lados, então o medidor e o fôlego ficaram pequenos. Medido em times iguais de 80, 5 a 24 mil mapas por linha:
//   sem escolha 50,4% a 51,3% · 3 certas 55% a 57% conforme a função (58% a 60% com overall 95) · no chute 51% a 52% ·
//   3 erradas 46% a 47%. Cada escolha certa sobe a chance do round: AWPer 6,3 pontos, suporte 5,4 (6,9 se estudou o
//   rival), rifler 5,0, entry 4,9, lurker 4,8, IGL 3,3 (ele ainda tem eco e timeout).
//   títulos com a Vitality, overall 91: acertando tudo 45% (antes 46%), no chute 34%, sem escolha 24%,
//   errando tudo 21%; overall 95: 57%. Azarão, em séries: 28% sem escolha, 41% acertando. Já com a pausa de cada coach
//   viradas sem escolha: 5-12 2,3% · 1-12 0,8% · 3-9 11,4% · 2-10 6,7%
//   guardar a arma: com o round em 6% o seguinte sobe de 41% para 44%; com o round em 45% custa 8 pontos de mapa
// Com a hora da jogada (TIMING), no mesmo dia: 17% das escolhas saem na hora errada (entrosamento 30: 23%; 90: 12%).
//   Rifler em times iguais: sem escolha 51%, no chute 52%, 3 certas 57% (59% com overall 95), 3 erradas 49%.
//   Entrosamento 90: só jogada em time 54%, só solo 50%. Entrosamento 30: em time 47%, solo 54%.
//   Vitality, 118 campeonatos por linha: overall 91 acertando tudo 41%, no chute 34%, sem escolha 29%; overall 95, 64%.
//   Azarão, em séries: 28% sem escolha, 41% acertando.
// Para medir uma troca sem mexer no jogo:
//   CAREER_ARC=1 npx vitest run tests/playerCareerArcCalibration.test.ts -t "temporadas seguidas"
//   CAREER_UNDERDOG=1 npx vitest run tests/playerCareerArcCalibration.test.ts -t "rival 3 a 6"
// (o arco aceita números de teste por CAREER_ARC_TUNING='{"seasonFloor":0.4}'; o embalo só trocando o valor aqui).
//
// ┌──────────────────────────────┬────────┬──────────────────────────────────────────────────────────────────────────┐
// │ Número                       │ Valor  │ O que faz                                                                │
// ├──────────────────────────────┼────────┼──────────────────────────────────────────────────────────────────────────┤
// │ EMBALO DAS CALLS (rounds.ts, vale só para a call da Carreira): um medidor só, do ponto de vista de quem chama      │
// │ CLUTCH_CARRY_STEP            │ 0.002  │ escolha certa que ganhou o round, do favorito ou no jogo parelho         │
// │ CLUTCH_CARRY_UNDERDOG_STEP   │ 0.03   │ a mesma, do azarão cheio (rival bem mais forte); no meio, proporcional   │
// │ CLUTCH_CARRY_MISS_STEP       │ 0.004  │ escolha errada que perdeu o round: tira o dobro do acerto                │
// │ MAX_CLUTCH_CARRY             │ 0.006  │ teto do medidor do favorito ou no jogo parelho (chance de round)         │
// │ MIN_CLUTCH_CARRY             │ -0.02  │ piso do medidor: errar tudo custa até 2% por round                       │
// │ UNDERDOG_CARRY_CAP_BONUS     │ 0.1    │ azarão cheio: o teto sobe até 10,6% (é ele que vira a série, C8)         │
// │ STAR_CARRY_STEP_BONUS        │ 0      │ craque (fator 1): desligado; ligado, o 95 da elite dominava (C2, C6)     │
// │ STAR_CARRY_CAP_BONUS         │ 0      │ craque (fator 1): desligado; o embalo do azarão já carrega o time menor  │
// │ CLUTCH_CARRY_SERIES_SHARE    │ 0.5    │ fração do medidor do mapa que passa para o mapa seguinte da série        │
// │ Leitura certa que perdeu no detalhe e leitura errada que deu sorte não mexem no medidor: o rival não ganha virada  │
// │ de graça quando você decidiu certo.                                                                              │
// ├──────────────────────────────┼────────┼──────────────────────────────────────────────────────────────────────────┤
// │ FÔLEGO DE QUEM ESTÁ ATRÁS (live.ts, só o seu time e só ao vivo)                                                   │
// │ COMEBACK_LIFT_MAP            │ .004/.008 │ 3+ rounds atrás no mapa empurra 0,4%; 6+ atrás, 0,8%                     │
// │ COMEBACK_LIFT_SERIES         │ 0.01   │ atrás no placar de mapas soma 1%                                         │
// │ MAX_COMEBACK_LIFT            │ 0.018  │ teto do fôlego: dá pra buscar, a virada não vem de presente              │
// ├──────────────────────────────┼────────┼──────────────────────────────────────────────────────────────────────────┤
// │ ARCO DA CARREIRA (ARC_TUNING, form.ts: fase do time por bloco e estudo dos rivais)                                │
// │ phasePower                   │ 1.5    │ força que a fase alta soma (e a baixa tira) do seu time no campeonato    │
// │ stay                         │ 0.5    │ chance de a fase alta (ou baixa) continuar no bloco seguinte             │
// │ tilt                         │ 0.1    │ quanto um bloco dominante puxa para a alta (sem final, para a baixa)     │
// │ studyMax                     │ 4      │ teto do estudo dos rivais, em pontos de força contra o seu time          │
// │ studyBlock                   │ 4      │ peso do domínio do bloco anterior (acima de blockFloor) no estudo        │
// │ blockFloor                   │ 0.5    │ domínio do bloco a partir do qual o estudo começa a contar               │
// │ studySeason                  │ 10     │ peso do domínio dos últimos 12 campeonatos (acima de seasonFloor)        │
// │ seasonFloor                  │ 0.4    │ domínio do ano a partir do qual o estudo começa a contar                 │
// └──────────────────────────────┴────────┴──────────────────────────────────────────────────────────────────────────┘
// Domínio = (títulos + 0,4 × finais perdidas) / campeonatos jogados. As cartas da semana cortam o estudo do bloco:
// Mudar o playbook 60% e Estudar as demos deles 35% (agenda.ts, efeito `study`).
// Fora desta tabela: a progressão do overall do seu jogador tem os números no topo de growth.ts (faixas do rating no
// fechamento RATING_MINUS_2_BELOW 0,75 · RATING_MINUS_1_BELOW 0,90 · RATING_PLUS_1/2/3_ABOVE 1,00/1,10/1,20; +1 de jovem
// YOUTH_BONUS até YOUTH_BONUS_MAX_AGE 21 com rating acima de YOUTH_BONUS_RATING 1,10; VETERAN_HOLD_RATING 1,09 depois
// dos 34; CEILING_BONUS_CAP 4; semanas de treino por +1 em sessionsPerOverall;
// até onde cada nível de time leva, TEAM_CEILING; mídia que atrasa o treino, MEDIA_FREE_BLOCKS e MEDIA_EXTRA_WEEKS).

// ── Embalo das calls ────────────────────────────────────────────────────────────────────────────────────────────────
/** Acerto na call (favorito ou confronto parelho): o medidor sobe este passo. */
export const CLUTCH_CARRY_STEP = 0.002;
/** Acerto do azarão: quanto mais forte o adversário, mais a call certa vale (até este passo). É o que deixa o azarão
 *  que lê bem virar a série (C8 do plano 07) sem dar ao rival a virada de graça. */
export const CLUTCH_CARRY_UNDERDOG_STEP = 0.03;
/** Erro na call (leitura errada que perdeu o round): o medidor desce o dobro do acerto. Confiança cai mais rápido do que sobe. */
export const CLUTCH_CARRY_MISS_STEP = 0.004;
/** Teto do medidor das calls do favorito (ou no jogo parelho): acertar tudo vale no máximo +0,6% por round. Com 5% o 95 da
 *  elite passava de 68% de títulos no auge (C2) sem a virada de graça do rival que antes o segurava. */
export const MAX_CLUTCH_CARRY = 0.006;
/** Piso do medidor das calls: errar tudo custa até −2% por round. */
export const MIN_CLUTCH_CARRY = -0.02;
/** Azarão cheio acertando: o teto do medidor sobe este tanto (proporcional ao quanto ele é azarão). */
export const UNDERDOG_CARRY_CAP_BONUS = 0.1;
/** Craque acertando (fator craque 1): cada acerto soma este tanto a mais, proporcional. Desligado (0): medido, o 95 da elite
 *  passava de 68% de títulos no auge e dominava 5 anos seguidos (C2 e C6); o craque de time menor já é azarão e leva o
 *  embalo do azarão. Fica na tabela para ligar de novo se a medição pedir. */
export const STAR_CARRY_STEP_BONUS = 0;
/** Craque acertando (fator craque 1): quanto o teto do medidor sobe. Desligado (0), pelo mesmo motivo. */
export const STAR_CARRY_CAP_BONUS = 0;
/** Quanto do medidor atravessa o intervalo: quem leu certo chega aquecido no mapa seguinte da série. */
export const CLUTCH_CARRY_SERIES_SHARE = 0.5;

// ── Fôlego de quem está atrás ───────────────────────────────────────────────────────────────────────────────────────
/** Fôlego no mapa: 3+ rounds atrás empurra o round em 0,4%; 6+ atrás, 0,8%. */
export const COMEBACK_LIFT_MAP = { 3: 0.004, 6: 0.008 } as const;
/** Fôlego na série: atrás no placar de mapas soma 1%. */
export const COMEBACK_LIFT_SERIES = 0.01;
/** Teto do fôlego: o bastante para sentir que dá pra buscar, nunca a virada de presente. */
export const MAX_COMEBACK_LIFT = 0.018;

// ── Embalo do round decisivo (midround/momentum.ts, os dois lados) ──────────────────────────────────────────────────
/** Quanto o primeiro round depois de um round decisivo ganho sobe; os seguintes levam a fração de RUN_FADE. */
export const RUN_EDGE = 0.14;
export const RUN_FADE = [1, 0.75, 0.5] as const;
/** Chance de o outro lado responder e o embalo nem começar: 33% no parelho, de 15% a 55% conforme a força. */
export const RUN_REPLY = { base: 0.33, perPoint: 0.03, min: 0.15, max: 0.55 } as const;
/** Fôlego, embalo e call passada somados: teto por round. */
export const MAX_ROUND_PUSH = 0.2;

// ── A escolha no meio do round (midround/odds.ts) ───────────────────────────────────────────────────────────────────
/** Quanto a escolha certa move a chance no round mais aberto (50%) com nível 80; perto de 0% ou 100% move menos. */
export const CHOICE_SWING = 0.075;
/** A escolha razoável custa quase nada; a errada custa sempre o mesmo, com qualquer nível. */
export const CHOICE_OK = -0.1;
export const CHOICE_BAD = -1.1;
/** Quanto o encaixe da jogada (entrosamento, Mira, Mental, vantagem) soma por si, qualquer que seja a nota dela. */
export const CHOICE_FIT = 0.1;
/** Impacto do acerto por nível: 0,7 vez com 65, 1 vez com 80, 2,2 vezes com 95. Com 1,35 o craque que acertava tudo
 *  ganhava 35% dos títulos na Vitality; com 2,2 ganha 41% (sem escolha, 23%). */
export const LEVEL_IMPACT = { low: 65, mid: 80, high: 95, atLow: 0.7, atMid: 1, atHigh: 2.2 } as const;
/** Peso da função no acerto, por tipo de jogada: cada uma brilha no que faz de melhor, e o AWPer com a AWP na mão é quem
 *  mais muda o round quando decide bem. Vale só para a escolha certa. */
export const ROLE_IMPACT = {
  awper: { duel: 1.8, read: 1.65, team: 1.2, safe: 1.4 },
  entry: { duel: 1.2, team: 1.1, read: 0.9, safe: 0.85 },
  lurker: { read: 1.25, duel: 1.05, safe: 1, team: 0.8 },
  support: { team: 1.2, safe: 1.1, read: 1, duel: 0.75 },
  rifler: { duel: 1.1, team: 1.05, safe: 1.05, read: 1 },
  igl: { team: 1.2, read: 1.1, safe: 1, duel: 0.8 }
} as const;
/** O AWPer sem a AWP (eco, força): ainda decide bem, mas menos. */
export const AWPER_NO_AWP = 1.3;
/** Nível, função e estudo multiplicados param aqui: no round de 50%, o acerto leva a no máximo uns 74%. */
export const MAX_GOOD_IMPACT = 3.2;
/** Quem estudou o rival na semana acerta mais fundo na leitura e na jogada em time; o suporte é quem mais aproveita. */
export const STUDY_IMPACT = { support: 1.25, others: 1.12 } as const;
/** Quem não é IGL ensaia a própria função na semana (playbook.ts drillPart): o acerto no momento dela vai mais fundo no
 *  campeonato seguinte. O AWPer bom já bate no MAX_GOOD_IMPACT, então o ganho dele é outro: com a AWP na mão, a jogada sai
 *  fora da hora uma vez a cada quatro das que sairia. */
export const DRILL = { impact: 1.12, awpLate: 0.25 } as const;
/** O timing (midround/timing.ts): chance de a jogada sair na hora, no jogador médio. Em time vai de 45% a 95% conforme o
 *  entrosamento e a fase; no solo, conforme a sua mão. */
export const TIMING = { team: 0.74, solo: 0.8, safe: 0.88, min: 0.35, max: 0.96 } as const;
/** Fora da hora, a escolha certa perde o ganho e ainda custa isto; a errada custa isto a mais. */
export const TIMING_MISS = 0.4;
/** O coach na pausa (midround/coachTalk.ts): com 72 de tática acerta 54%, com 80, 68%, com 92, 90%. A indicação vale para
 *  a próxima escolha, até 3 rounds depois da pausa. */
export const COACH_TIP = { base: 0.5, from: 70, perPoint: 0.018, min: 0.42, max: 0.92, rounds: 3 } as const;
/** A escolha certa ainda ajuda o round seguinte; a errada atrapalha. */
export const FOLLOW_GOOD = 0.012;
export const FOLLOW_BAD = 0.012;
/** Quando o rival acerta a call dele, sobra esta parte do seu ganho. */
export const REPLY_KEEPS = 0.4;
/** Escolhas por mapa: 3, uma guardada para round decisivo; na prorrogação, mais 1 por bloco. */
export const MOMENTS_PER_MAP = 3;
/** Final e jogo que classifica ou elimina: até 5, cada uma pesando 3/5, para o total do mapa ficar igual. */
export const MOMENTS_BIG_MATCH = 5;
/** Metade das escolhas dentro do round sai do gerador (midround/generator.ts); a outra metade, das 330. */
export const NEW_SITUATIONS = 0.5;
/** Em quantas das escolhas o round para no começo para você dizer onde pickar (de AWP, mais). */
export const PICK_STOPS = { awp: 0.4, others: 0.05 };
/** Táticas (midround/tactics.ts). Em quantos rounds de compra o time chama uma jogada do caderno; em quantos desses o round
 *  para na sua parte; quanto a preferida do half é repetida; quando o IGL escolhe a jogada (começo de half e pausa, ou round
 *  decisivo); e a partir de quantos rounds atrás o intervalo tem conversa. */
export const TACTICS_ROUND = { called: 0.4, stop: 0.85, prefer: 0.5, iglOpen: 0.5, iglDecisive: 0.3, behind: 3 } as const;
/** Quantas vezes o rival precisa ver a mesma jogada sua, no mesmo mapa, para já esperar por ela. */
export const HABIT_SEEN = 3;
/** Guardar a sua arma com parceiros vivos: quanto da chance do round sobra para eles. */
export const SAVE_KEEPS = 0.3;

// ── Major ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/** O peso do Major (pedido do dono: mais de 3 na carreira é difícil, 5 é absurdo, 6 ou mais é GOAT). Pontos que cada
 *  parceiro conta a menos na força do time, só em Major: `favorite` quando o seu time é o mais forte da chave e `title`
 *  por Major que você já ganhou, até `max`. Sem Major ganho e sem favoritismo é zero: o azarão não perde nada. */
export const MAJOR_WEIGHT = { favorite: 1, title: 1.5, max: 8 };

// ── Arco da carreira ────────────────────────────────────────────────────────────────────────────────────────────────
/** Os números do arco, num lugar só: a calibração (calibration.ts) mede variações deles sem mexer no jogo. */
export interface ArcTuning {
  /** Força que a fase alta soma (e a baixa tira) do seu time em cada campeonato. */
  phasePower: number;
  /** Chance de a fase alta (ou a baixa) continuar no bloco seguinte, sem contar o resultado. */
  stay: number;
  /** Probabilidade que um bloco dominante leva para a fase alta (e um bloco sem final, para a baixa). */
  tilt: number;
  /** Teto do estudo dos rivais, em pontos de força contra o seu time. */
  studyMax: number;
  /** Quanto o domínio do bloco anterior acima do piso vira estudo. */
  studyBlock: number;
  /** Domínio do bloco anterior a partir do qual o estudo começa a contar. */
  blockFloor: number;
  /** Quanto o domínio dos últimos campeonatos (o ano dominante) acima do piso vira estudo. */
  studySeason: number;
  /** Domínio do ano a partir do qual o estudo começa a contar. */
  seasonFloor: number;
}

/** Valores do plano 07 recalibrados em 2026-11-12 com o medidor novo das calls (sem a virada de graça do rival, o favorito
 *  dominava mais): studyMax 3 → 4 e studySeason 8 → 10. Medição C1 a C8 no fim do plano. */
export const ARC_TUNING: ArcTuning = {
  phasePower: 1.5,
  stay: 0.5,
  tilt: 0.1,
  studyMax: 4,
  studyBlock: 4,
  blockFloor: 0.5,
  studySeason: 10,
  seasonFloor: 0.4
};

/** O melhor ano que já existiu e o que o segura (decisão do dono, 2027-01-01: o teto é o auge real mais 5 a 12 pontos, para dar
 *  para ser maior que eles). Astralis 2018: 10 títulos em 17 campeonatos (59%). Vitality 2025: 9 em 16 (56%). Até 5 pontos acima
 *  do auge (`free`) ninguém atrapalha; o título que passa disso enfrenta rivais com `first` de força a mais, e cada título acima
 *  soma `step`, até `max`. Não é trava: o ano de 100% existe, na casa de um em um milhão. `events`: ano curto conta como se
 *  tivesse pelo menos estes campeonatos. */
export const PEAK_YEAR = { share: 10 / 17, free: 0.05, first: 0.3, step: 2.2, max: 9, events: 8 };

/** A zebra de quem tem média de 85 a 88 (pedido do dono, 2027-01-01). Na vida real, de 2021 a 2026, uns 17 times diferentes
 *  ganharam os 88 campeonatos grandes (6 a 7 por ano, o melhor com 38%), e no jogo saíam 9 em 70 (4,9 por ano, 43%): cada time
 *  da faixa ganhava só 1,6% dos Tier S que jogava. `chance`: de chegar iluminado a um campeonato do tier; `power`: a força que
 *  isso soma. A chance é inteira de `from` a `to` e some em `low` e `high`. Major quase sempre fica com o topo (fora do top 10, só a
 *  Gambit de 2017), e o Tier A é o mais aberto (16 campeões em 24 campeonatos em 2024). */
export const ZEBRA = { low: 82.5, from: 84.5, to: 88.5, high: 90.5, power: 6, chance: { Major: 0.1, S: 0.25, A: 0.3 } };

/** Quantos coaches pedem a pausa depois de cada número de rounds perdidos em sequência (pesos somam 100). */
export const PAUSE_HABIT = [
  { after: 1, weight: 10 }, { after: 2, weight: 26 }, { after: 3, weight: 26 }, { after: 4, weight: 12 }, { after: 5, weight: 15 }, { after: 6, weight: 11 }
] as const;
/** Chance de o coach pedir um round antes do costume num half, e a mesma de esperar um a mais. */
export const PAUSE_SHIFT = 0.2;
