// src/lib/game/playerCareer/rivals.ts
// Provocação de rival: antes de um campeonato, o IGL ou o entry de um time da sua chave fala de você. A resposta
// mexe na forma, na moral, nos fãs e na reputação, e o confronto vira pessoal: ganhar dele dá moral e fãs, perder
// dói. O nome é de um jogador real da cena (o elenco da temporada no mundo da carreira).
// A rivalidade tem histórico: cada confronto entra no placar, o rival é seguido quando troca de time, e quem te tirou de
// uma semi ou final também vira rival. Quem já é rival provoca mais e lembra do último jogo.
import { createSeededRng } from '../simulation';
import { memberNick, memberRoles } from './data';
import { levelIn, orgOf, playedCount, type PlayerCareerState, type TournamentResult } from './engine';
import { sceneEventField } from './live';
import { orgIn, worldOrgOfNick } from './world';

export interface Rival { nick: string; role: string; orgId: string; orgName: string; eventIndex: number; line: string; response?: 'focus' | 'social' | 'class' }

/** Um rival e o placar entre vocês. `wins` e `losses` são séries entre os times; os duelos, quem teve o maior rating. */
export interface Rivalry {
  nick: string; role: string;
  /** O time em que ele estava na última vez (o de agora sai de rivalOrg). */
  orgName: string;
  wins: number; losses: number; duelsWon: number; duelsLost: number;
  /** 0-100. Sobe com provocação e confronto; esfria a cada temporada sem se cruzarem. */
  heat: number;
  since: number; lastSeason: number;
  last: 'won' | 'lost' | null;
  lastEvent: string | null;
  /** Campeonatos jogados na carreira quando ele provocou pela última vez. */
  talkedAt?: number;
  /** A rivalidade acabou porque um dos dois ficou para trás: quem saiu por cima e o placar daquele dia. Volta se vocês se
   *  encontrarem no mesmo nível. */
  over?: { by: 'me' | 'him'; season: number; score: [number, number] };
}

const MAX_RIVALRIES = 8;
/** Quantas rivalidades encerradas ficam no histórico. */
const MAX_OVER = 10;
/** Quantos degraus de diferença encerram a rivalidade; com até um, ela volta. */
export const LEFT_BEHIND = 2;
const HEAT = { provocation: 25, meeting: 20, knockout: 40, coolPerSeason: 20 };
/** Daqui para cima o confronto vale moral e fãs mesmo sem provocação. */
export const RIVALRY_AT = 40;
/** Clássico pede calor e história: pelo menos 3 séries entre os times. */
export const CLASSIC_AT = 75;
const CLASSIC_SERIES = 3;
/** Quanto a mais um rival conhecido na chave aumenta a chance de provocação, e a chance de ser ele quem fala. */
const REMATCH_CHANCE = 0.15;
const REMATCH_PICK = 0.75;
/** O mesmo rival só fala de novo depois deste tanto de campeonatos. */
export const TALK_REST = 4;

const ROLE_NAME: Record<string, string> = { igl: 'IGL', entry: 'entry', awper: 'AWPer', lurker: 'lurker', support: 'suporte', rifler: 'rifler' };

/** O que o rival fez, contado em terceira pessoa: o jogo não inventa fala de jogador real. */
export const TRASH_TALK = [
  (rival: string, me: string) => `${rival} entra querendo mostrar que ${me} não aguenta pressão.`,
  (rival: string, me: string) => `${rival} escolheu ${me} como alvo antes do campeonato.`,
  (rival: string, me: string) => `${rival} fez pouco do time de ${me} numa entrevista.`,
  (rival: string, me: string) => `${rival} passou a semana estudando as demos de ${me}.`,
  (rival: string, me: string) => `${rival} acha que ${me} tem mais fama do que resultado.`,
  (rival: string, me: string) => `${rival} deixou claro que quer o duelo com ${me}.`,
  (rival: string, me: string) => `${rival} riu quando perguntaram sobre ${me}.`,
  (rival: string, me: string) => `${rival} deixou ${me} de fora quando listou quem preocupa na chave.`
];

/** Quem perdeu a última para você chega querendo o troco; quem ganhou, confiante. A chave é o seu resultado. */
export const REMATCH_TALK: Record<'won' | 'lost', Array<(rival: string, me: string) => string>> = {
  won: [
    (rival, me) => `${rival} não esqueceu a última derrota e quer ${me} de novo.`,
    (rival, me) => `${rival} estudou aquela derrota e chega pronto para ${me}.`,
    (rival, me) => `${rival} pediu o troco contra ${me}.`
  ],
  lost: [
    (rival, me) => `${rival} ganhou a última e espera ganhar de ${me} outra vez.`,
    (rival, me) => `${rival} lembrou a última derrota de ${me} antes do campeonato.`,
    (rival, me) => `${rival} chega tranquilo para enfrentar ${me} de novo.`
  ]
};

const sameNick = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Os rivais da carreira. Save de antes do placar: quem já te provocou entra com 0 a 0. */
export function rivalriesOf(state: PlayerCareerState): Rivalry[] {
  return state.rivalries ?? (state.rivalNicks ?? []).map((nick) => ({
    nick, role: '', orgName: '', wins: 0, losses: 0, duelsWon: 0, duelsLost: 0, heat: HEAT.provocation,
    since: state.year, lastSeason: state.seasonNumber, last: null, lastEvent: null
  }));
}

/** O calor de agora: esfria a cada temporada sem confronto. */
export const heatOf = (state: Pick<PlayerCareerState, 'seasonNumber'>, rivalry: Rivalry): number =>
  Math.max(0, rivalry.heat - HEAT.coolPerSeason * Math.max(0, state.seasonNumber - rivalry.lastSeason));

/** O time em que o rival joga nesta temporada; null se ele parou ou está sem time. */
export function rivalOrg(state: PlayerCareerState, nick: string) {
  const orgId = worldOrgOfNick(state.seed, state.seasonNumber, nick);
  return orgId ? orgIn(state.seed, state.seasonNumber, orgId) ?? null : null;
}

/** Chance de um rival do seu nível cair na sua chave quando o sorteio o deixou de fora (live.ts). */
export const RIVAL_DRAW_CHANCE = 0.5;
/** Os times de quem já te enfrentou, na ordem do nick (não muda com provocação nem com o calor). */
export const rivalOrgsMet = (state: PlayerCareerState) => [...(state.rivalries ?? [])].filter((rivalry) => rivalry.last)
  .sort((a, b) => a.nick.localeCompare(b.nick)).flatMap((rivalry) => rivalOrg(state, rivalry.nick) ?? []);

/** Grava o rival (o mais quente fica quando passa do limite) e mantém `rivalNicks`, que o noticiário lê. */
function withRivalry(state: PlayerCareerState, rivalry: Rivalry): PlayerCareerState {
  const known = rivalriesOf(state).filter((other) => !sameNick(other.nick, rivalry.nick));
  const others = known.filter((other) => !other.over).sort((a, b) => heatOf(state, b) - heatOf(state, a)).slice(0, MAX_RIVALRIES - 1);
  return {
    ...state, rivalries: [...known.filter((other) => other.over).slice(-MAX_OVER), ...others, rivalry],
    rivalNicks: [...(state.rivalNicks ?? []).filter((nick) => !sameNick(nick, rivalry.nick)), rivalry.nick].slice(-MAX_RIVALRIES)
  };
}

const freshRivalry = (state: PlayerCareerState, nick: string, role: string, orgName: string): Rivalry => ({
  nick, role, orgName, wins: 0, losses: 0, duelsWon: 0, duelsLost: 0, heat: 0, since: state.year, lastSeason: state.seasonNumber, last: null, lastEvent: null
});

const heated = (state: PlayerCareerState, { over: _over, ...rivalry }: Rivalry, by: number): Rivalry =>
  ({ ...rivalry, heat: Math.min(100, heatOf(state, rivalry) + by), lastSeason: state.seasonNumber });

/** Você provocou numa entrevista: a rivalidade esquenta com quem já era rival. */
export function heatRivalry(state: PlayerCareerState, nick: string, by: number): PlayerCareerState {
  const known = rivalriesOf(state).find((rivalry) => sameNick(rivalry.nick, nick));
  return known ? withRivalry(state, heated(state, known, by)) : state;
}

/** Chance de provocação antes do campeonato: 18%, mais com fama e em evento grande. */
export function rivalChance(state: PlayerCareerState, eventIndex: number): number {
  const entry = state.calendar?.[eventIndex];
  const big = entry?.format === 'major' || entry?.tier === 'Major' || entry?.tier === 'S';
  const fame = state.fame ?? 0;
  return Math.min(0.4, 0.18 + (big ? 0.1 : 0) + (fame >= 20000 ? 0.08 : fame >= 5000 ? 0.04 : 0));
}

/** Sorteia (ou não) a provocação de um IGL/entry da sua chave. Não acontece com outro acontecimento pendente. */
export function rollRival(state: PlayerCareerState, eventIndex: number): PlayerCareerState {
  if (state.status !== 'ACTIVE' || state.pendingRival || state.pendingHappening || state.orgId === 'lan-house') return state;
  const rng = createSeededRng(`${state.seed}:rival:${state.seasonNumber}:${eventIndex}:${playedCount(state)}`);
  const roll = rng();
  const chance = rivalChance(state, eventIndex);
  const at = playedCount(state);
  const quiet = (nick: string) => rivalriesOf(state).some((rivalry) => sameNick(rivalry.nick, nick) && rivalry.talkedAt !== undefined && at - rivalry.talkedAt < TALK_REST);
  const known = rivalriesOf(state).filter((rivalry) => !rivalry.over && heatOf(state, rivalry) > 0 && !quiet(rivalry.nick));
  if (roll >= chance + (known.length ? REMATCH_CHANCE : 0)) return state;
  const field = sceneEventField(state, eventIndex).filter((team) => !team.isUser);
  // Um rival conhecido na chave fala primeiro; a chance a mais só vale para ele.
  const waiting = known.flatMap((rivalry) => {
    const org = rivalOrg(state, rivalry.nick);
    const team = org && field.find((candidate) => candidate.orgId === org.id);
    return org && team ? [{ rivalry, org, team }] : [];
  }).sort((a, b) => heatOf(state, b.rivalry) - heatOf(state, a.rivalry));
  const rematch = waiting.length && (roll >= chance || rng() < REMATCH_PICK) ? waiting[0] : null;
  if (!rematch && roll >= chance) return state;
  const team = rematch?.team ?? field[Math.floor(rng() * field.length)];
  if (!team) return state;
  const org = rematch?.org ?? orgIn(state.seed, state.seasonNumber, team.orgId);
  if (!org) return state;
  const loud = org.roster.filter((member) => ['igl', 'entry'].includes(memberRoles(member)[0] ?? ''));
  const member = rematch ? org.roster.find((candidate) => sameNick(memberNick(candidate), rematch.rivalry.nick))
    : (loud.length ? loud : org.roster)[Math.floor(rng() * (loud.length ? loud.length : org.roster.length))];
  if (!member || quiet(memberNick(member))) return state;
  const nick = memberNick(member);
  const roleKey = memberRoles(member)[0] ?? 'rifler';
  const role = ROLE_NAME[roleKey] ?? roleKey;
  const past = rivalriesOf(state).find((rivalry) => sameNick(rivalry.nick, nick));
  const line = past?.last
    ? REMATCH_TALK[past.last][Math.floor(rng() * REMATCH_TALK[past.last].length)](nick, state.nick)
    : TRASH_TALK[Math.floor(rng() * TRASH_TALK.length)](nick, state.nick);
  const rivalry = { ...heated(state, past ?? freshRivalry(state, nick, role, team.name), HEAT.provocation), role, orgName: team.name, talkedAt: at };
  return { ...withRivalry(state, rivalry), pendingRival: { nick, role, orgId: team.orgId, orgName: team.name, eventIndex, line } };
}

export const RIVAL_CHOICES: Array<{ key: NonNullable<Rival['response']>; text: string; hint: string }> = [
  { key: 'focus', text: 'Guardar a raiva para o servidor', hint: 'Forma +2, moral +2. Ganhar dele vale o dobro de moral.' },
  { key: 'social', text: 'Responder nas redes', hint: 'Fãs e forma sobem, reputação cai. Perder para ele pesa mais.' },
  { key: 'class', text: 'Ignorar com classe', hint: 'Reputação +4, moral +1.' }
];

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const FAME_UNIT: Record<number, number> = { 5: 20, 4: 60, 3: 150, 2: 400, 1: 1000, 0: 2500 };

/** A sua resposta à provocação (fica guardada até o campeonato acabar). */
export function answerRival(state: PlayerCareerState, response: NonNullable<Rival['response']>): { state: PlayerCareerState; line: string } {
  const rival = state.pendingRival;
  if (!rival) return { state, line: '' };
  const level = orgOf(state.orgId, state).level;
  const base = { ...state, pendingRival: null, rival: { ...rival, response } };
  if (response === 'focus') {
    return { state: { ...base, form: clamp((state.form ?? 0) + 2, -3, 3), morale: clamp((state.morale ?? 60) + 2, 0, 100) }, line: `Você não respondeu. Mas anotou o nome: ${rival.nick}.` };
  }
  if (response === 'social') {
    const fame = 4 * (FAME_UNIT[level] ?? 100);
    return {
      state: { ...base, form: clamp((state.form ?? 0) + 1, -3, 3), morale: clamp((state.morale ?? 60) + 1, 0, 100), fame: (state.fame ?? 0) + fame, reputation: clamp((state.reputation ?? 50) - 4, 0, 100) },
      line: `A resposta viralizou: +${fame.toLocaleString('pt-BR')} fãs. Agora todo mundo quer ver ${state.nick} x ${rival.nick}.`
    };
  }
  return { state: { ...base, reputation: clamp((state.reputation ?? 50) + 4, 0, 100), morale: clamp((state.morale ?? 60) + 1, 0, 100) }, line: 'Resposta curta e educada. A imprensa gostou.' };
}

/** Depois do campeonato: enfrentou o time do rival? Ganhou ou perdeu dele? */
export function settleRival(state: PlayerCareerState, eventIndex: number, result: TournamentResult): { state: PlayerCareerState; line: string | null } {
  const rival = state.rival;
  if (!rival || rival.eventIndex !== eventIndex) return { state, line: null };
  const games = (result.opponents ?? []).filter((game) => game.team === rival.orgName);
  const cleared = { ...state, rival: null };
  if (!games.length) return { state: cleared, line: `${rival.nick} e ${rival.orgName} ficaram pelo caminho. Fica para a próxima.` };
  const won = games.some((game) => game.won);
  const level = orgOf(state.orgId, state).level;
  if (won) {
    const morale = rival.response === 'focus' ? 10 : 6;
    const fame = (rival.response === 'social' ? 6 : 3) * (FAME_UNIT[level] ?? 100);
    return {
      state: { ...cleared, morale: clamp((state.morale ?? 60) + morale, 0, 100), fame: (state.fame ?? 0) + fame, reputation: clamp((state.reputation ?? 50) + 2, 0, 100) },
      line: `Você calou o ${rival.nick}: vitória sobre a ${rival.orgName}. Moral +${morale}, +${fame.toLocaleString('pt-BR')} fãs.`
    };
  }
  const morale = rival.response === 'social' ? 10 : 6;
  return {
    state: { ...cleared, morale: clamp((state.morale ?? 60) - morale, 0, 100), ...(rival.response === 'social' ? { reputation: clamp((state.reputation ?? 50) - 3, 0, 100) } : {}) },
    line: `${rival.nick} riu por último: a ${rival.orgName} ganhou de vocês. Moral −${morale}.`
  };
}

/** O confronto com quem não te provocou desta vez vale menos que o da provocação. */
const MEETING = { wonMorale: 4, lostMorale: 3, fame: 2 };
const KNOCKOUTS = ['semifinal', 'final'];
/** Com este tanto de rivalidade acesa, uma eliminação não cria outra. */
const ENOUGH_RIVALS = 2;

/**
 * Depois do campeonato: cada rival que você enfrentou entra no placar, e quem te tirou de uma semi ou final sem ser rival
 * passa a ser (o melhor do time que te eliminou). `settledNick` é o rival da provocação, que settleRival já premiou.
 */
export function trackRivalries(state: PlayerCareerState, result: TournamentResult, settledNick: string | null = null): { state: PlayerCareerState; line: string | null } {
  if (result.skipped || result.benched || !result.opponents?.length || state.orgId === 'lan-house') return { state, line: null };
  const rounds = new Map((result.lines ?? []).map((line) => [line.nick.toLowerCase(), line]));
  const mine = result.rating;
  const lines: string[] = [];
  const metOrgs = new Set<string>();
  let next = state;
  for (const rivalry of rivalriesOf(state)) {
    const org = rivalOrg(state, rivalry.nick);
    const games = org ? result.opponents.filter((game) => game.team === org.name) : [];
    if (!org || !games.length) continue;
    metOrgs.add(org.name);
    const wins = games.filter((game) => game.won).length;
    const losses = games.length - wins;
    const won = games.at(-1)!.won;
    const his = rounds.get(rivalry.nick.toLowerCase())?.rating;
    const hot = heatOf(state, rivalry) >= RIVALRY_AT && !(settledNick && sameNick(settledNick, rivalry.nick));
    next = withRivalry(next, {
      ...heated(state, rivalry, HEAT.meeting), orgName: org.name, wins: rivalry.wins + wins, losses: rivalry.losses + losses,
      duelsWon: rivalry.duelsWon + (his !== undefined && mine > his ? 1 : 0), duelsLost: rivalry.duelsLost + (his !== undefined && mine < his ? 1 : 0),
      last: won ? 'won' : 'lost', lastEvent: result.name
    });
    if (!hot) continue;
    const fame = MEETING.fame * (FAME_UNIT[orgOf(state.orgId, state).level] ?? 100);
    next = won
      ? { ...next, morale: clamp((next.morale ?? 60) + MEETING.wonMorale, 0, 100), fame: (next.fame ?? 0) + fame }
      : { ...next, morale: clamp((next.morale ?? 60) - MEETING.lostMorale, 0, 100) };
    const score = `${rivalry.wins + wins} a ${rivalry.losses + losses}`;
    lines.push(won ? `Rival batido: ${rivalry.nick}. Moral +${MEETING.wonMorale}, placar ${score}.` : `${rivalry.nick} levou a melhor. Moral −${MEETING.lostMorale}, placar ${score}.`);
  }
  // Caiu numa semi ou final: o melhor do time que te tirou vira rival.
  const out = result.opponents.filter((game) => game.phase !== 'thirdPlace').at(-1)!;
  const lit = rivalriesOf(next).filter((rivalry) => !rivalry.over && heatOf(state, rivalry) >= RIVALRY_AT).length;
  if (lit < ENOUGH_RIVALS && !out.won && KNOCKOUTS.includes(out.phase ?? '') && !metOrgs.has(out.team)) {
    const best = (result.lines ?? []).filter((line) => orgIn(state.seed, state.seasonNumber, line.orgId)?.name === out.team).sort((a, b) => b.rating - a.rating)[0];
    const org = best && orgIn(state.seed, state.seasonNumber, best.orgId);
    const member = org?.roster.find((candidate) => sameNick(memberNick(candidate), best.nick));
    if (best && org && member) {
      const role = memberRoles(member)[0] ?? 'rifler';
      next = withRivalry(next, {
        ...freshRivalry(state, best.nick, ROLE_NAME[role] ?? role, org.name), heat: HEAT.knockout, losses: 1,
        duelsWon: mine > best.rating ? 1 : 0, duelsLost: mine < best.rating ? 1 : 0, last: 'lost', lastEvent: result.name
      });
      lines.push(`Novo rival: ${best.nick} te tirou ${out.phase === 'final' ? 'do título' : 'da final'}.`);
    }
  }
  return { state: next, line: lines.length ? lines.slice(0, 2).join(' ') : null };
}

/**
 * Quem ficou para trás sai da lista. Dois degraus acima dele, você saiu por cima; dois abaixo, foi ele. De volta a no
 * máximo um degrau de diferença, a rivalidade reabre com o mesmo placar.
 */
export function closeRivalries(state: PlayerCareerState): { state: PlayerCareerState; lines: string[] } {
  if (!state.rivalries?.length || state.orgId === 'lan-house') return { state, lines: [] };
  const mine = orgOf(state.orgId, state).level;
  const lines: string[] = [];
  const rivalries = state.rivalries.map((rivalry): Rivalry => {
    const org = rivalOrg(state, rivalry.nick);
    // Sem time, ou jogando com você: a história fica como está.
    if (!org || org.id === state.orgId || !(rivalry.wins + rivalry.losses)) return rivalry;
    const gap = levelIn(state, org) - mine;
    const score = `${rivalry.wins} a ${rivalry.losses}`;
    if (rivalry.over) {
      if (Math.abs(gap) >= LEFT_BEHIND) return rivalry;
      const { over: _over, ...back } = rivalry;
      lines.push(`${rivalry.nick} está de volta no seu caminho. O placar segue ${score}.`);
      return { ...back, heat: Math.max(RIVALRY_AT, heatOf(state, rivalry)), lastSeason: state.seasonNumber };
    }
    if (Math.abs(gap) < LEFT_BEHIND) return rivalry;
    const by = gap > 0 ? 'me' as const : 'him' as const;
    lines.push(by === 'me' ? `${rivalry.nick} ficou para trás. Você saiu por cima: ${score}.` : `${rivalry.nick} subiu e saiu por cima: ${score}.`);
    return { ...rivalry, over: { by, season: state.seasonNumber, score: [rivalry.wins, rivalry.losses] } };
  });
  return lines.length ? { state: { ...state, rivalries }, lines } : { state, lines };
}

export interface OldRival { nick: string; by: 'me' | 'him'; year: number; score: [number, number]; org: { id: string; name: string } | null }
/** As rivalidades encerradas, da mais nova para a mais velha. */
export const oldRivals = (state: PlayerCareerState): OldRival[] => rivalriesOf(state).filter((rivalry) => rivalry.over).map((rivalry) => {
  const org = rivalOrg(state, rivalry.nick);
  return { nick: rivalry.nick, by: rivalry.over!.by, year: state.year - (state.seasonNumber - rivalry.over!.season), score: rivalry.over!.score, org: org ? { id: org.id, name: org.name } : null };
}).sort((a, b) => b.year - a.year);

export interface RivalView {
  nick: string; role: string; stage: 'Provocação' | 'Rivalidade' | 'Clássico'; heat: number;
  /** Vitórias suas primeiro. */
  score: [number, number]; duels: [number, number];
  org: { id: string; name: string } | null;
  /** Onde ele está para você agora: na chave do próximo campeonato, no seu time, parado… */
  note: string;
  next: boolean;
}

/** Os rivais que ainda importam, do mais quente para o mais frio. `field`: os times do próximo campeonato. */
export function rivalViews(state: PlayerCareerState, field: ReadonlySet<string>, limit = 3): RivalView[] {
  return rivalriesOf(state).filter((rivalry) => !rivalry.over).map((rivalry) => ({ rivalry, heat: heatOf(state, rivalry), org: rivalOrg(state, rivalry.nick) }))
    .filter((item) => item.heat > 0).sort((a, b) => b.heat - a.heat || b.rivalry.wins + b.rivalry.losses - a.rivalry.wins - a.rivalry.losses).slice(0, limit)
    .map(({ rivalry, heat, org }) => {
      const mate = org?.id === state.orgId;
      const next = Boolean(org && !mate && field.has(org.id));
      return {
        nick: rivalry.nick, role: rivalry.role, heat, stage: heat >= CLASSIC_AT && rivalry.wins + rivalry.losses >= CLASSIC_SERIES ? 'Clássico' : heat >= RIVALRY_AT ? 'Rivalidade' : 'Provocação',
        score: [rivalry.wins, rivalry.losses], duels: [rivalry.duelsWon, rivalry.duelsLost],
        org: org ? { id: org.id, name: org.name } : null, next,
        note: !org ? 'Está sem time.' : mate ? 'Agora joga com você.' : next ? 'Está na chave do seu próximo campeonato.'
          : rivalry.last && rivalry.lastEvent ? `${rivalry.last === 'won' ? 'Você ganhou a última' : `${rivalry.nick} ganhou a última`}, no ${rivalry.lastEvent}.` : 'Vocês ainda não se enfrentaram.'
      };
    });
}
