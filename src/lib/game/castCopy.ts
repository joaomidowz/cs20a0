// src/lib/game/castCopy.ts
// Os textos da Transmissão (LiveCast) e da faixa em cima dela (MatchFrame), nos três idiomas. O pt-BR é o da Carreira,
// palavra por palavra. Com `neutral` (assistindo dois outros times no online) nada diz "vocês": vai o nome do time.
import type { BuyType, Language, MapSide, RoundEnding } from './types';

export interface CastCopy {
  locale: string;
  usd: (value: number) => string;
  ending: Record<RoundEnding, string>;
  buy: Record<BuyType, string>;
  side: Record<MapSide, string>;
  map: string;
  round: string;
  maps: string;
  versus: (us: string, them: string) => string;
  see: (team: string) => string;
  killsDeaths: string;
  inRound: (kills: number) => string;
  outOfRound: string;
  /** Carreira: quem te matou neste round. */
  killedBy: (nick: string) => string;
  money: string;
  moneyInHand: string;
  perPlayer: string;
  roundKills: (round: number) => string;
  aliveIn: (round: number) => string;
  /** Com o relógio do round na tela (Carreira). */
  clock: (left: string, planted: boolean, round: number) => string;
  mapRounds: string;
  seriesMaps: string;
  yourCall: string;
  playing: string;
  notNeeded: string;
  decider: string;
  toPick: string;
  bomb: { exploded: (by?: string) => string; short: (left: number, kit: boolean) => string; saved: (count: number) => string; defused: (by?: string) => string; time: string; planted: (by: string) => string; defusing: (by: string, kit: boolean) => string; kit: (has: boolean) => string };
  series: (score: string) => string;
  /** Do ponto de vista do seu time. */
  yours: {
    side: (side: string) => string;
    streakFor: (rounds: number) => string;
    streakAgainst: (rounds: number) => string;
    passed: string;
    seriesWon: string;
    seriesLost: (them: string) => string;
    /** Virada de 5 ou mais num mapa ganho; de 9 para cima, histórica. */
    comeback: string;
    historicComeback: string;
    comebackFrom: (score: string, from: string) => string;
    mapWon: string;
    mapLost: string;
    roundWon: string;
    roundLost: string;
    pick: string;
    theirPick: string;
    roundOfYours: string;
    roundOfTheirs: string;
  };
  /** Dois times que não são o seu. */
  neutral: {
    side: (team: string, side: string) => string;
    streak: (team: string, rounds: number) => string;
    seriesWon: (team: string) => string;
    mapWon: (team: string) => string;
    roundWon: (ending: string) => string;
    pick: (team: string) => string;
  };
  facts: { pistols: string; opening: string; overtime: (score: string) => string; timeout: (team: string) => string; deciding: (team: string) => string };
  /** Antes do primeiro round. */
  idle: { ready: (start: string) => string; starting: string; unplanned: string; veto: string };
  frame: {
    live: string;
    over: string;
    match: string;
    major: string;
    team: string;
    view: string;
    manual: string;
    auto: string;
    start: string;
    skip: string;
    next: string;
    paused: string;
    others: string;
    back: string;
    /** Host no modo manual: começa a próxima rodada do Major. */
    round: string;
    watching: string;
    queue: string;
    host: string;
    /** O botão que guarda o código da sala e o sair onde não cabem os dois. */
    room: string;
    campaign: string;
  };
}

const by = (word: string, name?: string) => (name ? ` ${word} ${name}` : '');

export const CAST_COPY: Record<Language, CastCopy> = {
  'pt-BR': {
    locale: 'pt-BR',
    usd: (value) => `US$ ${value.toLocaleString('pt-BR')}`,
    ending: { elimination: 'Todos eliminados', bomb: 'A C4 explodiu', defuse: 'C4 desarmada', time: 'O tempo acabou' },
    buy: { pistol: 'Pistol', eco: 'Eco', force: 'Forçada', full: 'Full buy' },
    side: { ct: 'CT', t: 'TR' },
    map: 'Mapa',
    round: 'Round',
    maps: 'Mapas',
    versus: (us, them) => `${us} contra ${them}`,
    see: (team) => `Ver ${team}`,
    killsDeaths: 'matou / morreu',
    inRound: (kills) => `${kills} no round`,
    outOfRound: 'fora do round',
    killedBy: (nick) => `morto por ${nick}`,
    money: 'Dinheiro médio por jogador',
    moneyInHand: 'na mão',
    perPlayer: 'por jogador',
    roundKills: (round) => `Kills do round ${round}`,
    aliveIn: (round) => `vivos no round ${round}`,
    clock: (left, planted, round) => (planted ? `C4 explode em ${left} · round ${round}` : `${left} no relógio · round ${round}`),
    mapRounds: 'Rounds do mapa',
    seriesMaps: 'Mapas da série',
    yourCall: 'sua call',
    playing: 'Jogando agora',
    notNeeded: 'Não precisou',
    decider: 'Decisivo',
    toPick: 'A escolher',
    bomb: {
      exploded: (name) => `C4 plantada${by('por', name)}, explodiu`,
      short: (left, kit) => `C4 explodiu: ${left} s, ${kit ? 'nem com kit' : 'sem kit não dá'}`,
      saved: (count) => `C4 explodiu, ${count === 1 ? '1 CT guardou' : `${count} CTs guardaram`}`,
      defused: (name) => `C4 desarmada${by('por', name)}`,
      time: 'O tempo acabou, os TR não plantaram',
      planted: (name) => `C4 plantada por ${name}`,
      defusing: (name, kit) => `${name} clicou na C4, ${kit ? 'com kit' : 'sem kit'}`,
      kit: (has) => (has ? 'Desarmando com kit, 5 s' : 'Desarmando sem kit, 10 s')
    },
    series: (score) => `Série ${score}`,
    yours: {
      side: (side) => `Vocês de ${side}`,
      streakFor: (rounds) => `${rounds} rounds seguidos a favor`,
      streakAgainst: (rounds) => `${rounds} rounds seguidos contra`,
      passed: 'Vocês passaram',
      seriesWon: 'Vocês ganharam a série',
      seriesLost: (them) => `Deu ${them}`,
      comeback: 'Virada',
      historicComeback: 'Virada histórica',
      comebackFrom: (score, from) => `${score}, depois de estar ${from}`,
      mapWon: 'Mapa de vocês',
      mapLost: 'Mapa deles',
      roundWon: 'Round de vocês',
      roundLost: 'Round deles',
      pick: 'Pick de vocês',
      theirPick: 'Pick deles',
      roundOfYours: 'de vocês',
      roundOfTheirs: 'deles'
    },
    neutral: {
      side: (team, side) => `${team} de ${side}`,
      streak: (team, rounds) => `${rounds} rounds seguidos: ${team}`,
      seriesWon: (team) => `${team} ganhou a série`,
      mapWon: (team) => `${team} ganhou o mapa`,
      roundWon: (ending) => `Ganhou o round. ${ending}`,
      pick: (team) => `Pick: ${team}`
    },
    facts: { pistols: 'Pistols', opening: 'Primeira kill do round', overtime: (score) => `Prorrogação, ${score}`, timeout: (team) => `Pausa tática: ${team}`, deciding: (team) => `${team} está decidindo` },
    idle: { ready: (start) => `Aperte "${start}" para começar`, starting: 'O mapa vai começar', unplanned: 'Escolha o plano da série para começar', veto: 'Escolha dos mapas' },
    frame: {
      live: 'AO VIVO', over: 'FIM DA SÉRIE', match: 'Partida', major: 'Major', team: 'Time', view: 'O que ver', manual: 'Manual', auto: 'Auto',
      start: 'Iniciar série', skip: 'Pular mapa', next: 'Próxima partida', paused: 'Simulação pausada',
      others: 'Outras partidas', back: 'Voltar à minha partida', round: 'Iniciar rodada', watching: 'Assistindo', queue: 'Fila', host: 'o host controla', room: 'Sala', campaign: 'Sua campanha'
    }
  },
  es: {
    locale: 'es',
    usd: (value) => `US$ ${value.toLocaleString('es-MX')}`,
    ending: { elimination: 'Todos eliminados', bomb: 'La C4 explotó', defuse: 'C4 desactivada', time: 'Se acabó el tiempo' },
    buy: { pistol: 'Pistol', eco: 'Eco', force: 'Forzada', full: 'Full buy' },
    side: { ct: 'CT', t: 'TR' },
    map: 'Mapa',
    round: 'Ronda',
    maps: 'Mapas',
    versus: (us, them) => `${us} contra ${them}`,
    see: (team) => `Ver ${team}`,
    killsDeaths: 'mató / murió',
    inRound: (kills) => `${kills} en la ronda`,
    outOfRound: 'fuera de la ronda',
    killedBy: (nick) => `te mató ${nick}`,
    money: 'Dinero medio por jugador',
    moneyInHand: 'en mano',
    perPlayer: 'por jugador',
    roundKills: (round) => `Kills de la ronda ${round}`,
    aliveIn: (round) => `vivos en la ronda ${round}`,
    clock: (left, planted, round) => (planted ? `La C4 explota en ${left} · ronda ${round}` : `${left} en el reloj · ronda ${round}`),
    mapRounds: 'Rondas del mapa',
    seriesMaps: 'Mapas de la serie',
    yourCall: 'tu call',
    playing: 'Jugando ahora',
    notNeeded: 'No hizo falta',
    decider: 'Decisivo',
    toPick: 'Por elegir',
    bomb: {
      exploded: (name) => `C4 plantada${by('por', name)}, explotó`,
      short: (left, kit) => `C4 explotó: ${left} s, ${kit ? 'ni con kit' : 'sin kit no da'}`,
      saved: (count) => `C4 explotó, ${count === 1 ? '1 CT guardó' : `${count} CT guardaron`}`,
      defused: (name) => `C4 desactivada${by('por', name)}`,
      time: 'Se acabó el tiempo, los TR no plantaron',
      planted: (name) => `C4 plantada por ${name}`,
      defusing: (name, kit) => `${name} tocó la C4, ${kit ? 'con kit' : 'sin kit'}`,
      kit: (has) => (has ? 'Desactivando con kit, 5 s' : 'Desactivando sin kit, 10 s')
    },
    series: (score) => `Serie ${score}`,
    yours: {
      side: (side) => `Ustedes de ${side}`,
      streakFor: (rounds) => `${rounds} rondas seguidas a favor`,
      streakAgainst: (rounds) => `${rounds} rondas seguidas en contra`,
      passed: 'Ustedes pasaron',
      seriesWon: 'Ustedes ganaron la serie',
      seriesLost: (them) => `Ganó ${them}`,
      comeback: 'Remontada',
      historicComeback: 'Remontada histórica',
      comebackFrom: (score, from) => `${score}, después de ir ${from}`,
      mapWon: 'Mapa de ustedes',
      mapLost: 'Mapa de ellos',
      roundWon: 'Ronda de ustedes',
      roundLost: 'Ronda de ellos',
      pick: 'Pick de ustedes',
      theirPick: 'Pick de ellos',
      roundOfYours: 'de ustedes',
      roundOfTheirs: 'de ellos'
    },
    neutral: {
      side: (team, side) => `${team} de ${side}`,
      streak: (team, rounds) => `${rounds} rondas seguidas: ${team}`,
      seriesWon: (team) => `${team} ganó la serie`,
      mapWon: (team) => `${team} ganó el mapa`,
      roundWon: (ending) => `Ganó la ronda. ${ending}`,
      pick: (team) => `Pick: ${team}`
    },
    facts: { pistols: 'Pistols', opening: 'Primera kill de la ronda', overtime: (score) => `Prórroga, ${score}`, timeout: (team) => `Pausa táctica: ${team}`, deciding: (team) => `${team} está decidiendo` },
    idle: { ready: (start) => `Pulsa "${start}" para empezar`, starting: 'El mapa va a empezar', unplanned: 'Elige el plan de la serie para empezar', veto: 'Elección de mapas' },
    frame: {
      live: 'EN VIVO', over: 'FIN DE LA SERIE', match: 'Partido', major: 'Major', team: 'Equipo', view: 'Qué ver', manual: 'Manual', auto: 'Auto',
      start: 'Iniciar serie', skip: 'Saltar mapa', next: 'Próximo partido', paused: 'Simulación en pausa',
      others: 'Otros partidos', back: 'Volver a mi partido', round: 'Iniciar ronda', watching: 'Viendo', queue: 'Cola', host: 'el host controla', room: 'Sala', campaign: 'Tu campaña'
    }
  },
  en: {
    locale: 'en',
    usd: (value) => `$${value.toLocaleString('en')}`,
    ending: { elimination: 'Everyone eliminated', bomb: 'The C4 exploded', defuse: 'C4 defused', time: 'Time ran out' },
    buy: { pistol: 'Pistol', eco: 'Eco', force: 'Force buy', full: 'Full buy' },
    side: { ct: 'CT', t: 'T' },
    map: 'Map',
    round: 'Round',
    maps: 'Maps',
    versus: (us, them) => `${us} against ${them}`,
    see: (team) => `See ${team}`,
    killsDeaths: 'kills / deaths',
    inRound: (kills) => `${kills} this round`,
    outOfRound: 'out of the round',
    killedBy: (nick) => `killed by ${nick}`,
    money: 'Average money per player',
    moneyInHand: 'in hand',
    perPlayer: 'per player',
    roundKills: (round) => `Kills of round ${round}`,
    aliveIn: (round) => `alive in round ${round}`,
    clock: (left, planted, round) => (planted ? `C4 explodes in ${left} · round ${round}` : `${left} on the clock · round ${round}`),
    mapRounds: 'Rounds of the map',
    seriesMaps: 'Maps of the series',
    yourCall: 'your call',
    playing: 'Playing now',
    notNeeded: 'Not needed',
    decider: 'Decider',
    toPick: 'To be picked',
    bomb: {
      exploded: (name) => `C4 planted${by('by', name)}, exploded`,
      short: (left, kit) => `C4 exploded: ${left}s left, ${kit ? 'even with a kit' : 'no kit'}`,
      saved: (count) => `C4 exploded, ${count} CT${count === 1 ? '' : 's'} saved`,
      defused: (name) => `C4 defused${by('by', name)}`,
      time: 'Time ran out, the T side did not plant',
      planted: (name) => `C4 planted by ${name}`,
      defusing: (name, kit) => `${name} is on the bomb, ${kit ? 'with a kit' : 'no kit'}`,
      kit: (has) => (has ? 'Defusing with a kit, 5 s' : 'Defusing without a kit, 10 s')
    },
    series: (score) => `Series ${score}`,
    yours: {
      side: (side) => `You on ${side}`,
      streakFor: (rounds) => `${rounds} rounds in a row for you`,
      streakAgainst: (rounds) => `${rounds} rounds in a row for them`,
      passed: 'You go through',
      seriesWon: 'You won the series',
      seriesLost: (them) => `${them} won`,
      comeback: 'Comeback',
      historicComeback: 'Historic comeback',
      comebackFrom: (score, from) => `${score}, after being ${from} down`,
      mapWon: 'Your map',
      mapLost: 'Their map',
      roundWon: 'Your round',
      roundLost: 'Their round',
      pick: 'Your pick',
      theirPick: 'Their pick',
      roundOfYours: 'yours',
      roundOfTheirs: 'theirs'
    },
    neutral: {
      side: (team, side) => `${team} on ${side}`,
      streak: (team, rounds) => `${rounds} rounds in a row: ${team}`,
      seriesWon: (team) => `${team} won the series`,
      mapWon: (team) => `${team} won the map`,
      roundWon: (ending) => `Won the round. ${ending}`,
      pick: (team) => `Pick: ${team}`
    },
    facts: { pistols: 'Pistols', opening: 'First kill of the round', overtime: (score) => `Overtime, ${score}`, timeout: (team) => `Tactical timeout: ${team}`, deciding: (team) => `${team} is deciding` },
    idle: { ready: (start) => `Press "${start}" to begin`, starting: 'The map is about to start', unplanned: 'Choose the series plan to begin', veto: 'Map veto' },
    frame: {
      live: 'LIVE', over: 'SERIES OVER', match: 'Match', major: 'Major', team: 'Team', view: 'What to see', manual: 'Manual', auto: 'Auto',
      start: 'Start series', skip: 'Skip map', next: 'Next match', paused: 'Simulation paused',
      others: 'Other matches', back: 'Back to my match', round: 'Start Major round', watching: 'Watching', queue: 'Queue', host: 'the host controls', room: 'Room', campaign: 'Your campaign'
    }
  }
};
