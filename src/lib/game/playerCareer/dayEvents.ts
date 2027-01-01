// src/lib/game/playerCareer/dayEvents.ts
// O que acontece no dia de uma série sua: a ocorrência (viagem, PC, alguém doente), o que você faz com ela, a sua ação do
// dia e a força que isso soma ou tira dos dois times. Tudo sai da seed e fica guardado no campeonato em andamento
// (LiveEventSave.days): recarregar não muda nada. Cansaço, moral, relação e fãs só entram quando o campeonato fecha,
// porque a chave é remontada a partir do estado e não pode mudar no meio.
import { calculateHistoricalTeamPower, createSeededRng } from '../simulation';
import type { CampaignMajorState } from '../campaign-major';
import { tuneMatchDay, type LiveSeriesState } from '../online/live-series';
import type { HistoricalTeam, Language, Player, TeamSide } from '../types';
import { memberNick } from './data';
import { orgOf, type PlayerCareerState, type PlayerRole, type TrainedAttribute } from './engine';
import { randomNick } from './extraTeams';
import { friendOf } from './friends';
import { enginePlayer, type MajorStageKey } from './live';
import { deskFor, queueAt, signGain, type DeskView, type SignPick } from './fanDay';
import { FAME_UNIT, heatRivalry, rivalriesOf } from './rivals';
import { trainingWindowOf, applyTrained, matesOf, planOf, realArrival, relationshipOf, teamBench, TRAIN_CAP } from './squad';
import { jetToday, type Jet } from './travel';
import { zoneGains, zoneQuote, type ZoneTalk } from './pressZone';
import { heatAfter, majorScar, onFire, onTitleRun, pushEdges, pushFor, scarEdge, startHeat, type Heat, type Push } from './push';
import { scoutAt } from './finalScout';
import { hitEdge, LATE_STUDY_EDGE, lossStreak, SKID, skidEdge, STUDY_EDGE, studiedTeam, studiesOf, studyHit, studyTeam, type StudyHit } from './teamStudy';
import { mateStillTired } from './bodyState';
import { STAFF, staffMember } from './staff';
import { teamRankOf } from './ranking';
import { orgIn, tidesActive } from './world';
import { MEDIA_POSE, MEDIA_TONE, noiseEdge, noiseOf, type ArenaLog, type MediaPose, type MediaTone, type Noise, type NoisePick } from './arena';
import { eventDayOf } from './eventDay';

export type OccurrenceKind = 'trip' | 'delay' | 'gear' | 'sick' | 'wrist' | 'mood' | 'out' | 'bus' | 'borrow' | 'net' | 'stage' | 'van' | 'late';
export type DayActKind = 'train' | 'study' | 'rest' | 'taunt' | 'talk';
export type TauntResult = 'crowd' | 'hurt' | 'woke';

/** Quem não joga esta série e quem entra. */
export interface DaySub { id: string; nick: string; sub: string; overall: number }
export interface Occurrence { kind: OccurrenceKind; side: 'us' | 'them'; nick?: string; sub?: DaySub; /** Programação atrasada: quantos minutos o seu jogo andou. */ wait?: number }
/** O que vai para a carreira quando o campeonato fechar. */
export interface DayLater { fatigue?: number; morale?: number; bond?: number; fame?: number; mates?: Record<string, number> }
export interface DayLog {
  /** O adversário (id do time). */
  against: string;
  occ?: Occurrence;
  /** A escolha na ocorrência, e se ela deu certo quando dependia de sorte. */
  pick?: string;
  lucky?: boolean;
  /** `hit`: no que deu o estudo do adversário de hoje; `hot`: se a mão esquentou no treino (com os altos e baixos ligados). */
  act?: { kind: DayActKind; result?: TauntResult; who?: string; orgId?: string; skill?: TrainedAttribute; hit?: StudyHit; hot?: boolean };
  /** O cansaço que você já trazia dos jogos deste campeonato quando o dia abriu. */
  load?: number;
  /** O coach já tinha estudado este time antes do dia. */
  studied?: boolean;
  /** No que o estudo deu (teamStudy.ts), e se ele foi feito já com o campeonato rolando. Dia de save antigo: sem. */
  hit?: StudyHit;
  late?: boolean;
  /** Final de Major: quantas vocês perderam em seguida (push.ts SCAR). */
  scar?: number;
  /** Derrotas seguidas para este adversário, quando já são tantas que o estudo vale mais (teamStudy.ts SKID). */
  skid?: number;
  /** Um amigo que já enfrentou o adversário neste campeonato deu a dica. */
  tip?: string;
  /** O analista do seu staff leu o adversário antes do mata-mata do campeonato grande. */
  analyst?: string;
  /** Primeiro jogo do campeonato grande: dá para escolher como foi a noite de véspera. */
  eve?: boolean;
  sleep?: { kind: SleepKind; us: number };
  /** Foi para o jogo: a tela do dia não abre mais para esta série. */
  gone?: boolean;
  /** Suas provocações dentro da partida (taunts.ts): "mapa:round" → no que deu. */
  taunts?: Record<string, TauntResult>;
  later?: DayLater;
  /** Dentro da arena (arena.ts): o que você respondeu na partida, o fone e o dia de mídia. */
  arena?: ArenaLog;
  /** Mata-mata em arena: de que lado está a torcida. */
  noise?: Noise;
  /** Véspera de campeonato grande sem entrevista marcada: tem foto e vídeo. */
  mediaDay?: boolean;
  /** Fila de autógrafos no primeiro dia de arena (fans.ts). */
  queue?: boolean;
  /** A mesa de análise: só dado do jogo, e se ela acertou a série anterior. */
  desk?: DeskView;
  deskLast?: { team: string; right: boolean };
  /** O embalo de hoje: azarão, on fire e time embalado (push.ts). */
  push?: Push;
  /** O olheiro que veio ver esta final (finalScout.ts). */
  scout?: { orgId: string; name: string };
  /** O fuso que cada lado ainda sente hoje (travel.ts). */
  jet?: Jet;
  /** A entrevista sobre o jogo anterior, e se ela já passou (com ou sem resposta). */
  press?: ZoneTalk;
  pressDone?: boolean;
}

type Text = readonly [pt: string, en: string, es: string];
export const sayDay = (text: Text, language: Language): string => text[language === 'en' ? 1 : language === 'es' ? 2 : 0];

/** As habilidades que dá para afiar no dia. */
export const SKILL_TEXT: Record<TrainedAttribute, Text> = {
  firepower: ['Mira', 'Aim', 'Puntería'], clutch: ['Clutch', 'Clutch', 'Clutch'], entry: ['Entrada', 'Entry', 'Entrada'], awp: ['AWP', 'AWP', 'AWP'],
  support: ['Suporte', 'Support', 'Soporte'], igl: ['IGL', 'IGL', 'IGL'], mental: ['Mental', 'Mental', 'Mental'], consistency: ['Consistência', 'Consistency', 'Consistencia']
};

/** Uma saída para a ocorrência. `odds`: chance de dar certo; sem ela, `us` é certo. */
export interface DayChoice { key: string; text: Text; us: number; miss?: number; odds?: number; later?: DayLater }

/** Chance de ocorrência no dia de cada série, e quantas das ocorrências tiram alguém dela. */
export const OCCURRENCE_CHANCE = { big: 0.45, small: 0.25 };
export const OUT_CHANCE = 1 / 20;
const TRIPS: OccurrenceKind[] = ['trip', 'delay', 'bus', 'van'];
const TIRED_MATE_CHANCE = 0.2;
/** Força que uma ocorrência tira do adversário. */
const THEIR_COST: Record<Exclude<OccurrenceKind, 'out'>, number> = { trip: 0.7, delay: 0.5, gear: 0.4, sick: 0.8, wrist: 0.6, mood: 0.5, bus: 0.6, borrow: 0.4, net: 0.4, stage: 0.4, van: 0.4, late: 0.3 };
const TAUNT_EDGE = 0.5;
/** Provocar puxa o hexágono para o arrogante: o passo da entrevista, uma vez por série e até três no campeonato. */
export const TAUNT_TRAIT = { step: 6, max: 3 };
const REST = { fatigue: -6, us: 0.2 };
/** Treinar no dia: a habilidade sobe só para o jogo de hoje, cansa bem menos que o treino da semana, e o que você treinou
 *  no campeonato deixa +1 na habilidade quando ele fecha (até duas, no teto do treino de sempre). `hot`: na maioria das vezes
 *  a mão esquenta e o time inteiro joga melhor; nas outras vale só o `us`. */
export const DAY_TRAIN = { fatigue: 3, us: 0.2, sharp: 6, keep: 2, hot: { chance: 0.7, us: 0.8 } };
/** Campeonato longo cansa: cada série sua soma GAME_LOAD, e daqui para cima o time perde força até você descansar. */
export const GAME_LOAD = 2;
export const LOAD_STEPS = [{ from: 9, us: -0.25 }, { from: 16, us: -0.5 }] as const;
export const TIP_EDGE = 0.3;
/** Fora da conta normal: força do time é a média dos cinco. */
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const DAY_CHOICES: Record<OccurrenceKind, DayChoice[]> = {
  trip: [
    { key: 'dormir', text: ['Dormir até mais tarde', 'Sleep in', 'Dormir hasta más tarde'], us: -0.4, later: { fatigue: 2 } },
    { key: 'treinar', text: ['Treinar mesmo assim', 'Practice anyway', 'Entrenar igual'], us: 0, later: { fatigue: 8 } },
    { key: 'demos', text: ['Só ver demo', 'Just watch demos', 'Solo ver demos'], us: -0.2, later: { fatigue: 5 } }
  ],
  delay: [
    { key: 'direto', text: ['Ir direto pro palco', 'Go straight to the stage', 'Ir directo al escenario'], us: -0.4, later: { fatigue: 3 } },
    { key: 'pedir', text: ['Pedir mais tempo de warmup', 'Ask for more warmup', 'Pedir más warmup'], us: 0, miss: -0.7, odds: 0.6 },
    { key: 'leve', text: ['Manter o clima leve', 'Keep the mood light', 'Mantener el buen ambiente'], us: -0.3, later: { bond: 1, morale: 1 } }
  ],
  gear: [
    { key: 'trocar', text: ['Trocar o PC', 'Swap the PC', 'Cambiar la PC'], us: -0.2 },
    { key: 'assim', text: ['Jogar assim mesmo', 'Play on it anyway', 'Jugar así'], us: 0.1, miss: -0.8, odds: 0.55 },
    { key: 'tecnico', text: ['Esperar o técnico', 'Wait for the tech', 'Esperar al técnico'], us: -0.1, later: { fatigue: 2 } }
  ],
  sick: [
    { key: 'poupar', text: ['Poupar no warmup', 'Go easy in warmup', 'Cuidarlo en el warmup'], us: -0.3, later: { bond: 2 } },
    { key: 'igual', text: ['Warmup normal', 'Normal warmup', 'Warmup normal'], us: 0, miss: -0.8, odds: 0.5 },
    { key: 'cobrir', text: ['Cobrir mais as posições', 'Cover more positions', 'Cubrir más las posiciones'], us: -0.2, later: { fatigue: 3 } }
  ],
  wrist: [
    { key: 'poupar', text: ['Poupar no warmup', 'Go easy in warmup', 'Cuidarlo en el warmup'], us: -0.2, later: { bond: 2 } },
    { key: 'fisio', text: ['Chamar o fisio', 'Call the physio', 'Llamar al fisio'], us: 0, miss: -0.5, odds: 0.6 },
    { key: 'cobrir', text: ['Cobrir mais as posições', 'Cover more positions', 'Cubrir más las posiciones'], us: -0.1, later: { fatigue: 3 } }
  ],
  mood: [
    { key: 'conversar', text: ['Chamar o time pra conversar', 'Call a team talk', 'Reunir al equipo'], us: 0.2, miss: -0.6, odds: 0.6, later: { bond: 2 } },
    { key: 'esfriar', text: ['Deixar esfriar', 'Let it cool down', 'Dejar que se enfríe'], us: -0.3 },
    { key: 'coach', text: ['Passar pro coach', 'Leave it to the coach', 'Dejárselo al coach'], us: -0.1, later: { morale: -1 } }
  ],
  bus: [
    { key: 'dormir', text: ['Dormir no ônibus', 'Sleep on the bus', 'Dormir en el bus'], us: -0.1, miss: -0.5, odds: 0.6 },
    { key: 'cochilo', text: ['Cochilar antes do jogo', 'Nap before the match', 'Siesta antes de jugar'], us: -0.3, later: { fatigue: 2 } },
    { key: 'resenha', text: ['Fazer resenha na viagem', 'Hang out on the ride', 'Pasarla bien en el viaje'], us: -0.4, later: { bond: 2, fatigue: 4 } }
  ],
  borrow: [
    { key: 'config', text: ['Chegar cedo pra arrumar tudo', 'Get there early to set it up', 'Llegar temprano a configurar'], us: -0.1, later: { fatigue: 3 } },
    { key: 'assim', text: ['Jogar do jeito que está', 'Play it as it is', 'Jugar tal como está'], us: 0, miss: -0.6, odds: 0.5 },
    { key: 'trocar', text: ['Pedir outro PC', 'Ask for another PC', 'Pedir otra PC'], us: -0.2 }
  ],
  net: [
    { key: 'celular', text: ['Rotear do celular', 'Use a phone hotspot', 'Compartir desde el celular'], us: 0, miss: -0.7, odds: 0.55 },
    { key: 'remarcar', text: ['Pedir pra atrasar o jogo', 'Ask to delay the match', 'Pedir que retrasen el partido'], us: -0.2 },
    { key: 'casa', text: ['Jogar da casa de um amigo', "Play from a friend's place", 'Jugar en casa de un amigo'], us: -0.1, later: { fatigue: 3 } }
  ],
  stage: [
    { key: 'curtir', text: ['Entrar na onda da torcida', 'Feed off the crowd', 'Contagiarse de la afición'], us: 0.3, miss: -0.4, odds: 0.55, later: { morale: 1 } },
    { key: 'fone', text: ['Fone alto e foco', 'Headset up and focus', 'Audífonos fuertes y foco'], us: 0.1 },
    { key: 'calls', text: ['Combinar calls curtas', 'Agree on short calls', 'Acordar calls cortas'], us: 0.1, later: { bond: 1 } }
  ],
  van: [
    { key: 'direto', text: ['Ir direto pro palco', 'Go straight to the stage', 'Ir directo al escenario'], us: -0.3 },
    { key: 'pedir', text: ['Avisar e pedir mais warmup', 'Call ahead and ask for more warmup', 'Avisar y pedir más warmup'], us: 0, miss: -0.5, odds: 0.65 },
    { key: 'leve', text: ['Manter o clima leve', 'Keep the mood light', 'Mantener el buen ambiente'], us: -0.2, later: { bond: 1 } }
  ],
  late: [
    { key: 'aquecer', text: ['Aquecer de novo', 'Warm up again', 'Calentar de nuevo'], us: 0.1, later: { fatigue: 3 } },
    { key: 'comer', text: ['Comer e relaxar', 'Eat and relax', 'Comer y relajarse'], us: -0.1, later: { fatigue: -2 } },
    { key: 'demos', text: ['Rever demo deles', 'Rewatch their demos', 'Ver demos de ellos'], us: 0.2, miss: -0.3, odds: 0.55 }
  ],
  out: [
    { key: 'passar', text: ['Passar as jogadas pro reserva', 'Teach the sub the plays', 'Enseñarle las jugadas al suplente'], us: 0.3, later: { fatigue: 4 } },
    { key: 'simples', text: ['Jogar simples', 'Keep it simple', 'Jugar simple'], us: 0.1 },
    { key: 'moral', text: ['Dar moral pro reserva', 'Back the sub up', 'Darle confianza al suplente'], us: 0, later: { bond: 2, morale: 1 } }
  ]
};

/** Título e fato da ocorrência. Jogador de verdade: só coisa leve, contada como fato. */
export function occurrenceText(occ: Occurrence, rival: string, language: Language): { title: string; text: string } {
  const nick = occ.nick ?? '';
  const say = (title: Text, text: Text) => ({ title: sayDay(title, language), text: sayDay(text, language) });
  if (occ.kind === 'out' && occ.sub) return say(
    ['Desfalque', 'Player out', 'Baja'],
    [`${occ.sub.nick} passou mal e não joga esta série. ${occ.sub.sub} entra no lugar.`, `${occ.sub.nick} is unwell and misses this series. ${occ.sub.sub} steps in.`, `${occ.sub.nick} está indispuesto y no juega esta serie. Entra ${occ.sub.sub}.`]
  );
  if (occ.side === 'us') switch (occ.kind) {
    case 'trip': return say(['Viagem cansativa', 'Rough trip', 'Viaje pesado'], ['O time chegou de madrugada e dormiu pouco.', 'The team landed late at night and barely slept.', 'El equipo llegó de madrugada y durmió poco.']);
    case 'delay': return say(['Voo atrasado', 'Delayed flight', 'Vuelo retrasado'], ['Vocês chegaram em cima da hora e sobrou pouco warmup.', 'You arrived just in time, with little warmup left.', 'Llegaron con lo justo y queda poco warmup.']);
    case 'gear': return say(['PC com problema', 'PC trouble', 'PC con problemas'], [`O PC de ${nick} está travando no warmup.`, `${nick}'s PC is stuttering in warmup.`, `La PC de ${nick} se traba en el warmup.`]);
    case 'sick': return say(['Gripe no time', 'Flu in the team', 'Gripe en el equipo'], [`${nick} acordou com gripe, mas joga.`, `${nick} woke up with the flu but will play.`, `${nick} amaneció con gripe, pero juega.`]);
    case 'wrist': return say(['Dor no pulso', 'Sore wrist', 'Dolor de muñeca'], [`${nick} está com dor no pulso, mas joga.`, `${nick} has a sore wrist but will play.`, `${nick} tiene dolor en la muñeca, pero juega.`]);
    case 'bus': return say(['Noite no ônibus', 'Night on the bus', 'Noche en el bus'], ['A viagem foi de madrugada e vocês chegam direto pro jogo.', 'You travelled overnight and go straight to the match.', 'Viajaron de madrugada y van directo al partido.']);
    case 'van': return say(['Van presa no trânsito', 'Van stuck in traffic', 'Van atrapada en el tráfico'], ['Vocês saíram do hotel na hora, mas chegaram com pouco warmup.', 'You left the hotel on time but arrived with little warmup left.', 'Salieron del hotel a tiempo, pero llegaron con poco warmup.']);
    case 'late': return say(['Jogo atrasado', 'Match delayed', 'Partido retrasado'], ['A programação atrasou e vocês esperam no camarim.', 'The schedule is running late and you wait backstage.', 'La programación se retrasó y ustedes esperan en el camarín.']);
    case 'borrow': return say(['PC emprestado', 'Borrowed PC', 'PC prestada'], [`${nick} vai jogar num PC da organização, fora da config de sempre.`, `${nick} will play on an organizer PC, away from the usual setup.`, `${nick} jugará en una PC de la organización, sin su configuración.`]);
    case 'net': return say(['Internet caindo', 'Internet dropping', 'Internet inestable'], [`A internet de ${nick} caiu duas vezes no warmup.`, `${nick}'s internet dropped twice in warmup.`, `El internet de ${nick} se cayó dos veces en el warmup.`]);
    case 'stage': return say(['Torcida em cima', 'Crowd right there', 'La afición encima'], ['O palco é pequeno e a torcida fica colada em vocês.', 'The stage is small and the crowd is right behind you.', 'El escenario es pequeño y la afición está pegada a ustedes.']);
    default: return say(['Clima ruim', 'Bad mood', 'Mal ambiente'], ['O último treino acabou em discussão.', 'The last practice ended in an argument.', 'El último entrenamiento terminó en discusión.']);
  }
  switch (occ.kind) {
    case 'trip': return say(['Eles chegaram cansados', 'They arrived tired', 'Llegaron cansados'], [`A viagem de ${rival} foi longa e o time dormiu pouco.`, `${rival} had a long trip and little sleep.`, `El viaje de ${rival} fue largo y durmieron poco.`]);
    case 'delay': return say(['Voo deles atrasou', 'Their flight was late', 'Se retrasó su vuelo'], [`${rival} chegou em cima da hora e quase não fez warmup.`, `${rival} arrived just in time and barely warmed up.`, `${rival} llegó con lo justo y casi no hizo warmup.`]);
    case 'gear': return say(['PC deles com problema', 'Their PC has issues', 'Su PC tiene problemas'], [`${rival} perdeu o warmup trocando um PC.`, `${rival} lost warmup time swapping a PC.`, `${rival} perdió el warmup cambiando una PC.`]);
    case 'wrist': return say(['Dor no pulso do lado de lá', 'Sore wrist on their side', 'Dolor de muñeca del otro lado'], [`${nick} joga com dor no pulso.`, `${nick} plays with a sore wrist.`, `${nick} juega con dolor en la muñeca.`]);
    case 'bus': return say(['Eles vieram de ônibus', 'They came by bus', 'Vinieron en bus'], [`${rival} viajou de madrugada e chegou direto pro jogo.`, `${rival} travelled overnight and came straight to the match.`, `${rival} viajó de madrugada y llegó directo al partido.`]);
    case 'van': return say(['Van deles presa no trânsito', 'Their van is stuck in traffic', 'Su van quedó en el tráfico'], [`${rival} chegou com pouco tempo de warmup.`, `${rival} arrived with little time to warm up.`, `${rival} llegó con poco tiempo de warmup.`]);
    case 'late': return say(['O atraso esfriou eles', 'The delay cooled them off', 'El retraso los enfrió'], [`A programação atrasou e ${rival} ficou esperando depois do warmup.`, `The schedule ran late and ${rival} sat waiting after warmup.`, `La programación se retrasó y ${rival} quedó esperando después del warmup.`]);
    case 'borrow': return say(['PC emprestado do lado de lá', 'Borrowed PC on their side', 'PC prestada del otro lado'], [`${nick} joga num PC da organização.`, `${nick} plays on an organizer PC.`, `${nick} juega en una PC de la organización.`]);
    case 'net': return say(['Internet deles caindo', 'Their internet is dropping', 'Se les cae el internet'], [`${nick} perdeu conexão no warmup.`, `${nick} lost connection in warmup.`, `${nick} perdió la conexión en el warmup.`]);
    case 'mood': case 'sick': default: return say(['Gripe do lado de lá', 'Flu on their side', 'Gripe del otro lado'], [`${nick} joga gripado.`, `${nick} plays with the flu.`, `${nick} juega con gripe.`]);
  }
}

export const dayKey = (stage: MajorStageKey | null, seriesId: string): string => `${stage ?? '-'}:${seriesId}`;
export const bigEvent = (state: PlayerCareerState, eventIndex: number): boolean => {
  const entry = state.calendar?.[eventIndex];
  return entry?.format === 'major' || entry?.tier === 'Major' || entry?.tier === 'S';
};

const sideOf = (campaign: CampaignMajorState, series: LiveSeriesState): TeamSide | null =>
  series.config.teamA.id === campaign.userTeamId ? 'a' : series.config.teamB.id === campaign.userTeamId ? 'b' : null;

/** A sua série que ainda não começou nenhum mapa (null: não há, ou já está rolando). */
export function waitingSeries(campaign: CampaignMajorState): { series: LiveSeriesState; mine: TeamSide; against: { id: string; name: string } } | null {
  const series = campaign.engine.rounds.at(-1)?.series.find((item) => sideOf(campaign, item));
  if (!series || series.phase === 'finished' || series.current || series.maps.length) return null;
  const mine = sideOf(campaign, series)!;
  const rival = mine === 'a' ? series.config.teamB : series.config.teamA;
  return { series, mine, against: { id: rival.id, name: rival.name } };
}

/** O reserva que entra: o do banco do time, ou alguém sem time perto do nível de quem saiu. */
function subFor(state: PlayerCareerState, orgId: string, out: Player, seed: string): DaySub | null {
  const nick = out.nickname ?? '';
  const target = Number(out.overall ?? 70) - 5;
  const reserve = orgId === state.orgId ? planOf(state).reserve : null;
  const bench = teamBench(state, orgId).find((line) => !line.me && line.overall !== null);
  const found = reserve ? { nick: reserve.nick, overall: reserve.overall } : bench ? { nick: bench.nick, overall: bench.overall! } : realArrival(state, (out.role ?? 'rifler') as PlayerRole, target);
  if (!found && orgId !== state.orgId) return null;
  const sub = found ?? { nick: randomNick(`${seed}:reserva`), overall: target };
  return { id: out.id, nick, sub: sub.nick, overall: Math.min(Number(out.overall ?? 70), sub.overall) };
}

/** As derrotas seguidas para este time, com as deste campeonato. Se vocês já se cruzaram num stage anterior do Major, o resultado
 *  de lá ainda não está no histórico: não conta, para a tela nunca dizer uma sequência que já acabou. */
function skidOf(state: PlayerCareerState, eventIndex: number, campaign: CampaignMajorState, against: { id: string; name: string }): Pick<DayLog, 'skid'> {
  const met = campaign.engine.rounds.flatMap((round) => round.series).filter((series) => series.phase === 'finished' && series.winnerId && sideOf(campaign, series) && [series.config.teamA.id, series.config.teamB.id].includes(against.id));
  if (met.some((series) => series.winnerId === campaign.userTeamId)) return {};
  const seen = state.liveEvent?.eventIndex === eventIndex ? Object.values(state.liveEvent.days ?? {}).filter((day) => day.gone && day.against === against.id).length : 0;
  if (seen > met.length) return {};
  const skid = lossStreak(state, against.name) + met.length;
  return skid >= SKID.from ? { skid } : {};
}

/** O estudo que já estava feito para o adversário de hoje, com o que ele rendeu. */
function studyOfDay(state: PlayerCareerState, eventIndex: number, orgId: string): Pick<DayLog, 'studied' | 'hit' | 'late'> {
  const study = studiedTeam(state, eventIndex, orgId);
  if (!study) return {};
  const hit = studyHit(state, eventIndex, orgId);
  return { studied: true, ...(hit ? { hit, ...(study.late ? { late: true } : {}) } : {}) };
}
/** As finais de Major perdidas em seguida, quando hoje é outra. */
function scarOf(state: PlayerCareerState, eventIndex: number, series: LiveSeriesState): Pick<DayLog, 'scar'> {
  if (series.config.phase !== 'final' || state.calendar?.[eventIndex]?.format !== 'major' || !tidesActive(state.seed, state.seasonNumber)) return {};
  const scar = majorScar(state);
  return scar ? { scar } : {};
}

/** Sorteia o dia da série: a mesma carreira e a mesma série dão sempre o mesmo dia. */
export function openDay(state: PlayerCareerState, eventIndex: number, campaign: CampaignMajorState, stage: MajorStageKey | null, start: Heat = heatOf(state, eventIndex)): DayLog | null {
  const waiting = waitingSeries(campaign);
  if (!waiting) return null;
  const { series, mine, against } = waiting;
  const seed = `${state.seed}:dia:${state.seasonNumber}:${eventIndex}:${dayKey(stage, series.config.id)}`;
  const rng = createSeededRng(seed);
  const log: DayLog = { against: against.id };
  Object.assign(log, studyOfDay(state, eventIndex, against.id), scarOf(state, eventIndex, series));
  Object.assign(log, skidOf(state, eventIndex, campaign, against));
  const tip = tipFrom(state, campaign, against);
  if (tip) log.tip = tip;
  if (bigEvent(state, eventIndex) && !alreadyThere(state, eventIndex, campaign, stage)) {
    log.eve = true;
    const event = state.calendar?.[eventIndex]?.name;
    if (!state.press?.log?.some((line) => line.moment === 'pre' && line.season === state.seasonNumber && line.event === event)) log.mediaDay = true;
  }
  const noise = noiseOf(state, eventIndex, series.config.phase, against.id);
  if (bigEvent(state, eventIndex)) {
    if (queueAt(state, eventIndex, series.config.phase, log.mediaDay)) log.queue = true;
    const done = campaign.engine.rounds.flatMap((round) => round.series).filter((item) => item.phase === 'finished' && item.winnerId);
    const tally = (id: string): [number, number] => { const mineOnly = done.filter((item) => item.config.teamA.id === id || item.config.teamB.id === id); const won = mineOnly.filter((item) => item.winnerId === id).length; return [won, mineOnly.length - won]; };
    const desk = deskFor(state, eventIndex, against, [...tally(campaign.userTeamId), ...tally(against.id)], { us: series.config.rosters?.[mine]?.players ?? [], them: series.config.rosters?.[mine === 'a' ? 'b' : 'a']?.players ?? [] });
    if (desk) log.desk = desk;
    const last = done.filter((item) => sideOf(campaign, item)).at(-1);
    const said = last && state.liveEvent?.eventIndex === eventIndex ? state.liveEvent.days?.[dayKey(stage, last.config.id)]?.desk : undefined;
    if (last && said?.fav) log.deskLast = { team: said.team, right: (said.fav === 'us') === (last.winnerId === campaign.userTeamId) };
  }
  if (noise) log.noise = noise;
  const push = pushOf(state, campaign, start, series, mine, against.id);
  if (Object.keys(push).length) log.push = push;
  const jet = jetToday(state, eventIndex, campaign, stage, against.id);
  if (jet) log.jet = jet;
  if (!bigEvent(state, eventIndex) && series.config.phase === 'final') {
    const scout = scoutAt(state, `${eventIndex}:${series.config.id}`);
    if (scout) log.scout = scout;
  }
  if (rng() < (bigEvent(state, eventIndex) ? OCCURRENCE_CHANCE.big : OCCURRENCE_CHANCE.small)) {
    const occ = drawOccurrence(state, eventIndex, series, mine, against.id, rng, seed, { us: !alreadyThere(state, eventIndex, campaign, stage), them: !alreadyThere(state, eventIndex, campaign, stage) && (!stage || stage === 'stage1') });
    // Com manager, metade dos problemas de viagem nem acontece.
    const solved = occ?.side === 'us' && TRIPS.includes(occ.kind) && staffMember(state, 'manager') && createSeededRng(`${seed}:manager`)() < STAFF.trips;
    if (occ && !solved) log.occ = occ;
  }
  // O parceiro cansado que ninguém ajudou estoura uma vez ou outra no clima do dia.
  if (!log.occ && mateStillTired(state.body, trainingWindowOf(state)) && createSeededRng(`${seed}:parceiro`)() < TIRED_MATE_CHANCE) log.occ = { kind: 'mood', side: 'us' };
  // O jogo de antes passou da hora no mesmo palco: não é sorteio, sai de quanto ele durou (eventDay.ts).
  if (!log.occ && campaign.run.tournament && (eventDayOf(campaign.run.tournament, series.config.id, `${state.seed}:${state.seasonNumber}:${eventIndex}:${stage ?? ''}`)?.late ?? 0) >= LATE_COUNTS) log.occ = { kind: 'late', side: 'us' };
  const analyst = bigEvent(state, eventIndex) && series.config.phase === 'quarterfinal' ? staffMember(state, 'analista') : null;
  if (analyst) log.analyst = analyst.name;
  return log;
}

/** Você já jogou neste campeonato (nesta chave ou num stage antes): o time já está na cidade, ninguém pega voo de novo. */
function alreadyThere(state: PlayerCareerState, eventIndex: number, campaign: CampaignMajorState, stage: MajorStageKey | null): boolean {
  if (campaign.engine.rounds.slice(0, -1).some((round) => round.series.some((series) => sideOf(campaign, series)))) return true;
  const live = state.liveEvent?.eventIndex === eventIndex ? state.liveEvent : null;
  return Boolean(live && ((live.carry?.wins ?? 0) + (live.carry?.losses ?? 0) > 0 || Object.keys(live.days ?? {}).some((key) => !key.startsWith(`${stage ?? '-'}:`))));
}

/** Dia salvo antes da correção do voo: viagem sorteada no meio do campeonato sai, se você ainda não escolheu nada nela. */
export function dropLateTrip(state: PlayerCareerState, eventIndex: number, campaign: CampaignMajorState, stage: MajorStageKey | null, log: DayLog): DayLog {
  if (!log.occ || !['trip', 'delay', 'bus'].includes(log.occ.kind) || log.pick || log.gone || !alreadyThere(state, eventIndex, campaign, stage)) return log;
  const { occ: _, ...rest } = log;
  return rest;
}

function drawOccurrence(state: PlayerCareerState, eventIndex: number, series: LiveSeriesState, mine: TeamSide, againstId: string, rng: () => number, seed: string, arriving: { us: boolean; them: boolean }): Occurrence | null {
  const side = rng() < 0.55 ? 'us' as const : 'them' as const;
  const lineup = series.config.rosters?.[side === 'us' ? mine : mine === 'a' ? 'b' : 'a']?.players ?? [];
  // O seu player nunca sai por sorteio, nem fica doente: a carreira é sua.
  const others = lineup.filter((player) => !player.id.endsWith(':me'));
  const chosen = others[Math.floor(rng() * others.length)];
  const outRoll = rng();
  const kindRoll = rng();
  if (!chosen) return null;
  if (outRoll < OUT_CHANCE) {
    const sub = subFor(state, side === 'us' ? state.orgId : againstId, chosen, seed);
    if (sub) return { kind: 'out', side, sub };
  }
  const kinds = kindsFor(state, eventIndex, side, arriving[side]);
  const kind = kinds[Math.floor(kindRoll * kinds.length)];
  return { kind, side, ...(['gear', 'sick', 'wrist', 'borrow', 'net'].includes(kind) ? { nick: chosen.nickname ?? '' } : {}), ...(kind === 'late' ? { wait: 40 + 10 * Math.floor(createSeededRng(`${seed}:espera`)() * 6) } : {}) };
}

/**
 * O que pode acontecer: em campeonato online ninguém viaja; no presencial pequeno tem ônibus, PC da organização e palco
 * apertado. Voo e viagem só na chegada (`arriving`); depois do primeiro jogo o que atrasa é a programação, e raramente a van.
 */
export function kindsFor(state: PlayerCareerState, eventIndex: number, side: 'us' | 'them', arriving = true): OccurrenceKind[] {
  const place = state.calendar?.[eventIndex]?.location ?? '';
  const body: OccurrenceKind[] = side === 'us' ? ['gear', 'sick', 'wrist', 'mood'] : ['gear', 'sick', 'wrist'];
  const big = bigEvent(state, eventIndex);
  if (!big && /online/i.test(place) && !/lan/i.test(place)) return ['net', ...body];
  const local: OccurrenceKind[] = big ? body : side === 'us' ? ['borrow', 'stage', ...body.slice(1)] : ['borrow', ...body.slice(1)];
  if (!arriving) return [...local, ...local, 'late', 'late', 'van'];
  return big ? ['trip', 'delay', ...local] : ['bus', 'delay', ...local];
}

/** O embalo com que o campeonato começou: o guardado no save, ou o de agora. */
export const heatOf = (state: PlayerCareerState, eventIndex: number): Heat => (state.liveEvent?.eventIndex === eventIndex ? state.liveEvent.heat : undefined) ?? startHeat(state);
function pushOf(state: PlayerCareerState, campaign: CampaignMajorState, start: Heat, series: LiveSeriesState, mine: TeamSide, against: string): Push {
  const ids = (side: TeamSide) => (series.config.rosters?.[side]?.players ?? []).map((player) => player.id);
  return pushFor(campaign, heatAfter(state, campaign, start), start, { mine: (mine === 'a' ? series.config.teamA : series.config.teamB).id, against, us: ids(mine), them: ids(mine === 'a' ? 'b' : 'a'), rank: () => teamRankOf(state, state.orgId), run: () => onTitleRun(state, against) });
}

/** Um amigo de outro time que já jogou contra o seu adversário neste campeonato. */
function tipFrom(state: PlayerCareerState, campaign: CampaignMajorState, against: { id: string }): string | null {
  const faced = new Set(campaign.engine.rounds.slice(0, -1).flatMap((round) => round.series).flatMap((series) => {
    const [a, b] = [series.config.teamA.id, series.config.teamB.id];
    return a === against.id ? [b] : b === against.id ? [a] : [];
  }));
  for (const orgId of faced) {
    const friend = orgIn(state.seed, state.seasonNumber, orgId)?.roster.map(memberNick).find((nick) => friendOf(state, nick));
    if (friend) return friend;
  }
  return null;
}

/** O cansaço que os dias já jogados deixaram: jogo soma, descanso tira, e nunca fica abaixo de zero. */
export const loadOf = (days: Record<string, DayLog>): number =>
  Object.values(days).reduce((sum, log) => Math.max(0, sum + GAME_LOAD + (log.later?.fatigue ?? 0)), 0);
/** O cansaço de hoje, já com o que você fez no dia, e em que degrau ele está (0 inteiro, 1 cansado, 2 moído). */
export function loadToday(log: DayLog): { load: number; step: 0 | 1 | 2; us: number } {
  const load = Math.max(0, (log.load ?? 0) + (log.later?.fatigue ?? 0));
  const step = load >= LOAD_STEPS[1].from ? 2 : load >= LOAD_STEPS[0].from ? 1 : 0;
  return { load, step, us: step ? LOAD_STEPS[step - 1].us : 0 };
}

/** Daqui para cima o fuso abre a tela do dia em qualquer campeonato: quem perde força precisa saber por quê. */
const JET_SHOWS = 0.4;
/** A tela do dia para antes desta série? Major e Tier S sempre; nos outros, semi e final sempre, e antes disso só com
 *  ocorrência, estudo que valeu ou fuso que pesa de verdade. */
export const dayStops = (state: PlayerCareerState, eventIndex: number, log: DayLog, phase = ''): boolean =>
  !log.gone && (bigEvent(state, eventIndex) || phase === 'semifinal' || phase === 'thirdPlace' || phase === 'final' || Boolean(log.occ) || Boolean(log.studied) || (log.jet?.us ?? 0) >= JET_SHOWS);

const addLater = (a: DayLater | undefined, b: DayLater | undefined): DayLater | undefined => {
  if (!b) return a;
  const sum = (x?: number, y?: number) => (x || y ? (x ?? 0) + (y ?? 0) : undefined);
  const mates = { ...a?.mates };
  for (const [id, value] of Object.entries(b.mates ?? {})) mates[id] = (mates[id] ?? 0) + value;
  return JSON.parse(JSON.stringify({ fatigue: sum(a?.fatigue, b.fatigue), morale: sum(a?.morale, b.morale), bond: sum(a?.bond, b.bond), fame: sum(a?.fame, b.fame), ...(Object.keys(mates).length ? { mates } : {}) }));
};
export const withLater = (log: DayLog, later: DayLater): DayLog => ({ ...log, later: addLater(log.later, later) });

export const choicesOf = (log: DayLog): DayChoice[] => (log.occ?.side === 'us' ? DAY_CHOICES[log.occ.kind] : []);
export const choiceOf = (log: DayLog): DayChoice | null => choicesOf(log).find((choice) => choice.key === log.pick) ?? null;

/** Você escolheu como lidar com a ocorrência (uma vez). */
export function pickDay(state: PlayerCareerState, key: string, log: DayLog, pick: string): DayLog {
  const choice = choicesOf(log).find((item) => item.key === pick);
  if (!choice || log.pick) return log;
  const lucky = choice.odds === undefined ? undefined : createSeededRng(`${state.seed}:dia-escolha:${state.seasonNumber}:${key}:${pick}`)() < choice.odds;
  return withLater({ ...log, pick, ...(lucky === undefined ? {} : { lucky }) }, choice.later ?? {});
}

// ── A noite de véspera ──────────────────────────────────────────────────────────────────────────────────────────
export type SleepKind = 'cedo' | 'normal' | 'servidor';
export const SLEEPS: SleepKind[] = ['cedo', 'normal', 'servidor'];
/** Jogo antes das 15h é cedo: aí a noite pesa. Mais tarde, qualquer rotina serve. */
export const EARLY_BEFORE = 15 * 60;
export function sleepEffect(kind: SleepKind, start: number): { us: number; later: DayLater } {
  const early = start < EARLY_BEFORE;
  if (kind === 'cedo') return { us: early ? 0.2 : 0, later: { fatigue: -2 } };
  if (kind === 'servidor') return { us: early ? -0.3 : 0, later: { fatigue: 2, morale: 1, bond: 1 } };
  return { us: 0, later: {} };
}
export function pickSleep(log: DayLog, kind: SleepKind, start: number): DayLog {
  if (!log.eve || log.sleep) return log;
  const { us, later } = sleepEffect(kind, start);
  return withLater({ ...log, sleep: { kind, us } }, later);
}

/** Daqui para cima o atraso do jogo de antes vira assunto do dia. */
const LATE_COUNTS = 15;
export function pickNoise(log: DayLog, noise: NoisePick): DayLog { return log.noise && !log.arena?.noise ? { ...log, arena: { ...log.arena, noise } } : log; }
/** A foto e o vídeo da véspera. Os fãs entram na medida do nível do seu time. */
export function pickMedia(state: PlayerCareerState, log: DayLog, tone: MediaTone, pose: MediaPose): DayLog {
  if (!log.mediaDay || log.arena?.media) return log;
  const [a, b] = [MEDIA_TONE[tone], MEDIA_POSE[pose]];
  return withLater({ ...log, arena: { ...log.arena, media: { tone, pose } } }, { morale: a.morale + b.morale, bond: a.bond + b.bond, fame: Math.round((FAME_UNIT[orgOf(state.orgId, state).level] ?? 100) * (a.fame + b.fame)) });
}

/** A sessão de autógrafos: fãs, cansaço e elenco conforme a escolha. */
export function pickSign(state: PlayerCareerState, log: DayLog, pick: SignPick): DayLog {
  if (!log.queue || log.arena?.sign) return log;
  const { fame, fatigue, bond } = signGain(state, pick);
  return withLater({ ...log, arena: { ...log.arena, sign: pick } }, { fame, fatigue, bond });
}

/** Quanto a provocação contra este time pesa: mais contra rival, menos contra amigo. */
export function tauntWeight(state: PlayerCareerState, orgId: string): { weight: number; rival: string | null; friend: string | null } {
  const nicks = orgIn(state.seed, state.seasonNumber, orgId)?.roster.map(memberNick) ?? [];
  const rival = nicks.find((nick) => rivalriesOf(state).some((entry) => !entry.over && entry.nick.toLowerCase() === nick.toLowerCase())) ?? null;
  const friend = nicks.find((nick) => friendOf(state, nick)) ?? null;
  return { weight: rival ? 1.5 : friend ? 0.5 : 1, rival, friend };
}

export interface DayTarget { orgId?: string; name?: string; mateId?: string; skill?: TrainedAttribute }
/** A sua ação do dia (uma só). Estudar outro time da chave guarda o estudo para quando ele vier. */
export function actDay(state: PlayerCareerState, eventIndex: number, key: string, log: DayLog, kind: DayActKind, target?: DayTarget): { state: PlayerCareerState; log: DayLog } {
  if (log.act) return { state, log };
  if (kind === 'rest') return { state, log: withLater({ ...log, act: { kind } }, { fatigue: REST.fatigue }) };
  if (kind === 'train') return target?.skill ? { state, log: withLater({ ...log, act: { kind, skill: target.skill, ...(tidesActive(state.seed, state.seasonNumber) ? { hot: createSeededRng(`${state.seed}:mao-quente:${state.seasonNumber}:${eventIndex}:${key}`)() < DAY_TRAIN.hot.chance } : {}) } }, { fatigue: DAY_TRAIN.fatigue }) } : { state, log };
  if (kind === 'talk') {
    const mate = matesOf(state).find((item) => item.player.id === target?.mateId);
    if (!mate) return { state, log };
    return { state, log: withLater({ ...log, act: { kind, who: mate.player.nickname ?? '' } }, { morale: 1, mates: { [mate.player.id]: 5 } }) };
  }
  if (kind === 'study') {
    if (!target?.orgId || !target.name) return { state, log };
    const hit = target.orgId === log.against ? studyHit(state, eventIndex, target.orgId) : null;
    if (target.orgId === log.against) return log.studied ? { state, log } : { state, log: { ...log, act: { kind, orgId: target.orgId, ...(hit ? { hit } : {}) } } };
    const next = studyTeam(state, eventIndex, { orgId: target.orgId, name: target.name }, true);
    return next === state ? { state, log } : { state: next, log: { ...log, act: { kind, orgId: target.orgId } } };
  }
  const { rival } = tauntWeight(state, log.against);
  const roll = createSeededRng(`${state.seed}:dia-provoca:${state.seasonNumber}:${key}`)();
  const result: TauntResult = roll < 0.5 ? 'crowd' : roll < 0.75 ? 'hurt' : 'woke';
  const unit = FAME_UNIT[orgOf(state.orgId, state).level] ?? 100;
  return {
    state: rival ? heatRivalry(state, rival, 10) : state,
    log: withLater({ ...log, act: { kind, result, ...(rival ? { who: rival } : {}) } }, { morale: 1, fame: Math.round(unit * (result === 'woke' ? 0.5 : 1)) })
  };
}

/** O teto do que um dia bem preparado soma, com os altos e baixos ligados. */
const DAY_CAP = 4;
const studiedNow = (log: DayLog): boolean => log.act?.kind === 'study' && log.act.orgId === log.against;
/** O estudo de hoje serviu para alguma coisa? */
export const readToday = (log: DayLog): boolean => { const hit = log.studied ? log.hit : log.act?.hit; return (Boolean(log.studied) || studiedNow(log)) && hit !== 'miss' && hit !== 'changed'; };

/** A força que o dia soma (ou tira) de cada lado, sem contar o reserva. */
export function dayEdges(state: PlayerCareerState, log: DayLog): { us: number; them: number } {
  let us = 0;
  let them = 0;
  const choice = choiceOf(log);
  // Sem escolher, vale a pior saída certa: ninguém resolveu o problema.
  if (choice) us += log.lucky === false ? choice.miss ?? choice.us : choice.us;
  else if (log.occ?.side === 'us') us += Math.min(0, ...choicesOf(log).map((item) => item.us));
  if (log.occ?.side === 'them' && log.occ.kind !== 'out') them -= THEIR_COST[log.occ.kind];
  const tides = tidesActive(state.seed, state.seasonNumber);
  const read = readToday(log);
  const skid = read ? skidEdge(log.skid ?? 0) : 0;
  if (log.studied) us += (log.hit ? hitEdge(log.hit, log.late) : STUDY_EDGE) + (log.late ? skid / 2 : skid);
  else if (studiedNow(log)) us += (log.act?.hit ? hitEdge(log.act.hit, true) : LATE_STUDY_EDGE) + skid / 2;
  if (log.scar) us += scarEdge(log.scar);
  if (log.tip) us += TIP_EDGE;
  if (log.analyst) us += STAFF.edge;
  if (log.sleep) us += log.sleep.us;
  us += noiseEdge(log.noise, log.arena?.noise);
  if (log.act?.kind === 'rest') us += REST.us;
  if (log.act?.kind === 'train') us += log.act.hot ? DAY_TRAIN.hot.us : DAY_TRAIN.us;
  us += loadToday(log).us - (log.jet?.us ?? 0);
  them -= log.jet?.them ?? 0;
  const push = pushEdges(log.push, log.against, read);
  us += push.us;
  them += push.them;
  if (log.act?.kind === 'taunt') {
    const { weight } = tauntWeight(state, log.against);
    if (log.act.result === 'hurt') them -= TAUNT_EDGE * weight;
    if (log.act.result === 'woke') them += TAUNT_EDGE * weight;
  }
  return { us: clamp(us, -1.5, tides ? DAY_CAP : 2.5), them: clamp(them, -1.5, 1) };
}

const combat = (players: Player[]) => calculateHistoricalTeamPower({ id: 'dia', name: '', year: null, players: players.map((player) => player.id), teamPowerPreview: Math.round(players.reduce((sum, player) => sum + Number(player.overall ?? 60), 0) / Math.max(1, players.length)) } as unknown as HistoricalTeam, players).power;

/** A escalação de cada série como o campeonato montou: treino e reserva sempre partem dela, nunca do que já foi mexido. */
const untouched = new WeakMap<object, Map<string, LiveSeriesState['config']['rosters']>>();
function lineupsOf(campaign: CampaignMajorState, series: LiveSeriesState): LiveSeriesState['config']['rosters'] {
  const known = untouched.get(campaign.engine) ?? new Map<string, LiveSeriesState['config']['rosters']>();
  untouched.set(campaign.engine, known);
  if (!known.has(series.config.id)) known.set(series.config.id, series.config.rosters && { ...series.config.rosters });
  return known.get(series.config.id);
}

/**
 * Põe o dia na série que vai começar. Parte sempre da força do time no campeonato, então aplicar de novo (ao recarregar)
 * dá o mesmo resultado. Falso quando a série já começou.
 */
export function applyDay(state: PlayerCareerState, campaign: CampaignMajorState, log: DayLog): boolean {
  const waiting = waitingSeries(campaign);
  if (!waiting || waiting.against.id !== log.against) return false;
  const { series, mine } = waiting;
  const edges = dayEdges(state, log);
  const original = lineupsOf(campaign, series);
  const rosters: { a?: { players: Player[] }; b?: { players: Player[] } } = {};
  const teamAt = (side: TeamSide) => {
    const team = side === 'a' ? series.config.teamA : series.config.teamB;
    const base = campaign.engine.byId.get(team.id)?.team.power ?? team.power;
    let delta = side === mine ? edges.us : edges.them;
    const sub = log.occ?.sub && (log.occ.side === 'us') === (side === mine) ? log.occ.sub : null;
    const roster = original?.[side];
    const at = sub && roster ? roster.players.findIndex((player) => player.id === sub.id) : -1;
    if (sub && roster && at >= 0) {
      const out = roster.players[at];
      const reserve = { ...enginePlayer(`${out.id}:reserva`, sub.sub, sub.overall, (out.role ?? 'rifler') as PlayerRole, createSeededRng(`${state.seed}:reserva:${sub.sub}`)), selectedSlotRole: (out as Player & { selectedSlotRole?: string }).selectedSlotRole } as Player;
      const players = roster.players.map((player, index) => (index === at ? reserve : player));
      delta += Math.min(0, combat(players) - combat(roster.players));
      rosters[side] = { ...roster, players };
    }
    const skill = side === mine && log.act?.kind === 'train' ? log.act.skill : undefined;
    const lineup = rosters[side] ?? roster;
    if (skill && lineup) {
      const players = lineup.players.map((player) => (player.id.endsWith(':me') ? applyTrained(player, { [skill]: DAY_TRAIN.sharp }) : player));
      delta += Math.max(0, combat(players) - combat(lineup.players));
      rosters[side] = { ...lineup, players };
    }
    return { ...team, power: base + delta };
  };
  return tuneMatchDay(series, { a: teamAt('a'), b: teamAt('b') }, rosters);
}

/** Para quem simula: nenhuma tela para, mas o estudo da semana, o embalo e o dia já aberto valem na série certa. */
export function dayTuner(state: PlayerCareerState, eventIndex: number, stage: MajorStageKey | null, days: Record<string, DayLog> | undefined = state.liveEvent?.eventIndex === eventIndex ? state.liveEvent.days : undefined, start: Heat = heatOf(state, eventIndex), act?: (log: DayLog, key: string) => DayLog): (campaign: CampaignMajorState) => void {
  let done = '';
  return (campaign) => {
    const waiting = waitingSeries(campaign);
    if (!waiting || waiting.series.config.id === done) return;
    done = waiting.series.config.id;
    const { series, mine, against } = waiting;
    const jet = jetToday(state, eventIndex, campaign, stage, against.id);
    const key = dayKey(stage, done);
    const quiet: DayLog = { against: against.id, ...(jet ? { jet } : {}), ...studyOfDay(state, eventIndex, against.id), ...scarOf(state, eventIndex, series), ...skidOf(state, eventIndex, campaign, against), push: pushOf(state, campaign, start, series, mine, against.id) };
    applyDay(state, campaign, days?.[key] ?? (act ? act(quiet, key) : quiet));
  };
}

/** O campeonato fechou: o que os dias deixaram entra na carreira de uma vez. */
export function settleDays(state: PlayerCareerState, days: Record<string, DayLog> | undefined, eventIndex = -1): { state: PlayerCareerState; note: string | null; cocky: number } {
  const unit = Math.round((FAME_UNIT[orgOf(state.orgId, state).level] ?? 100) / 2);
  const talks = Object.values(days ?? {}).flatMap((log) => (log.press?.answer ? [log.press] : []));
  const said = zoneGains(state, talks);
  const total = Object.values(days ?? {}).reduce<DayLater | undefined>((sum, log) => {
    const taunts = Object.keys(log.taunts ?? {}).length;
    // Jogar on fire também traz fã.
    const lit = onFire(log.push) ? unit : 0;
    return addLater(addLater(sum, log.later), taunts || lit ? { morale: taunts, fame: taunts * unit + lit } : undefined);
  }, talks.length ? { fame: said.fame, bond: said.bond } : undefined);
  if (!total) return { state, note: null, cocky: 0 };
  // Treinar é dado certo: a mesma habilidade várias vezes conta uma só.
  const trained = { ...(state.trained ?? {}) };
  const sharper = [...new Set(Object.values(days ?? {}).flatMap((log) => (log.act?.skill ? [log.act.skill] : [])))]
    .filter((skill) => (trained[skill] ?? 0) < TRAIN_CAP).slice(0, DAY_TRAIN.keep);
  for (const skill of sharper) trained[skill] = (trained[skill] ?? 0) + 1;
  const cocky = Math.min(TAUNT_TRAIT.max, Object.values(days ?? {}).filter((log) => log.act?.kind === 'taunt' || log.arena?.media?.tone === 'provocador' || Object.keys(log.taunts ?? {}).length).length) * TAUNT_TRAIT.step;
  const relationships = { ...(state.relationships ?? {}) };
  for (const mate of matesOf(state)) {
    const by = (total.bond ?? 0) + (total.mates?.[mate.player.id] ?? 0);
    if (by) relationships[mate.player.id] = clamp(relationshipOf(state, mate.player.id) + by, 0, 100);
  }
  const signed = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(value).toLocaleString('pt-BR')}`;
  const parts = [total.fatigue ? `cansaço ${signed(total.fatigue)}` : '', total.morale ? `moral ${signed(total.morale)}` : '', total.bond ? `elenco ${signed(total.bond)}` : '', total.fame ? `fãs ${signed(total.fame)}` : '', said.rep ? `reputação ${signed(said.rep)}` : '', ...sharper.map((skill) => `${skill === 'igl' || skill === 'awp' ? SKILL_TEXT[skill][0] : SKILL_TEXT[skill][0].toLowerCase()} +1`), cocky ? `lado arrogante +${cocky}` : ''].filter(Boolean);
  // A última resposta do campeonato vira notícia.
  const event = state.calendar?.[eventIndex];
  const quote = talks.length ? zoneQuote(state, talks.at(-1)!) : null;
  const press = quote && event ? { press: { ...(state.press ?? { last: '' }), log: [...(state.press?.log ?? []), { season: state.seasonNumber, month: event.month ?? 1, event: event.name, moment: 'mid' as const, topic: 'zona' as const, tone: talks.at(-1)!.answer!, quote, orgId: state.orgId }].slice(-24) } } : {};
  return {
    state: {
      ...state, ...press, ...(said.rep ? { reputation: clamp((state.reputation ?? 50) + said.rep, 0, 100) } : {}), relationships, ...(sharper.length ? { trained } : {}), ...(Object.values(days ?? {}).some((log) => onFire(log.push)) ? { lit: `${state.seasonNumber}:${eventIndex}` } : {}),
      fatigue: clamp((state.fatigue ?? 0) + (total.fatigue ?? 0), 0, 100),
      morale: clamp((state.morale ?? 60) + (total.morale ?? 0), 0, 100),
      fame: Math.max(0, (state.fame ?? 0) + (total.fame ?? 0))
    },
    note: parts.length ? `Dias do campeonato: ${parts.join(', ')}.` : null,
    cocky
  };
}
