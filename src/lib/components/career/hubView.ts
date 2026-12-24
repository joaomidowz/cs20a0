// src/lib/components/career/hubView.ts
// A Central do jogador em dados puros: o que cada um dos 4 indicadores quer dizer para o próximo jogo, a sua força na
// chave, os vizinhos do seu time no ranking, a janela do calendário e as notícias do mundo. Só lê o que o motor já
// calcula; os componentes da pasta só desenham o que sai daqui.
import { TIRED_AT } from '$lib/game/playerCareer/agenda';
import type { TournamentResult } from '$lib/game/playerCareer/engine';
import { flagOf } from '$lib/game/playerCareer/language';
import type { RankedTeam } from '$lib/game/playerCareer/ranking';
import { MAP_NAMES } from '$lib/game/maps';
import type { MapId } from '$lib/game/types';
import type { WorldEventRow, WorldEventsView, WorldMoveGroup } from '$lib/game/playerCareer/worldView';
import { countryName } from '$lib/game/visuals/flags';

export type Tone = 'good' | 'bad' | 'neutral';

/** O país em português (o save guarda o nome em inglês da coleta: "Brazil"). */
export function countryPt(country: string): string {
  const flag = flagOf(country);
  return flag ? countryName(flag, 'pt-BR') : country;
}

/** Cidades e regiões que a coleta grava em inglês e têm nome próprio em português. */
const PLACE_PT: Record<string, string> = {
  Cologne: 'Colônia', Shanghai: 'Xangai', Riyadh: 'Riad', Rotterdam: 'Roterdã', Moscow: 'Moscou', Copenhagen: 'Copenhague', Bucharest: 'Bucareste',
  Marseille: 'Marselha', London: 'Londres', Istanbul: 'Istambul', Budapest: 'Budapeste', Belgrade: 'Belgrado', 'New York': 'Nova York', Beijing: 'Pequim',
  Singapore: 'Singapura', Europe: 'Europa', 'United States': 'EUA', USA: 'EUA', 'United Arab Emirates': 'Emirados Árabes', 'United Kingdom': 'Reino Unido', 'Saudi Arabia': 'Arábia Saudita'
};

/** O local do campeonato em português ("Rotterdam, Netherlands" vira "Roterdã, Países Baixos"). */
export const placePt = (location: string): string =>
  location.split(', ').map((part) => PLACE_PT[part] ?? countryPt(part)).join(', ');

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}`;

export type IndicatorKey = 'forma' | 'mental' | 'cansaco' | 'moral';
export interface Indicator {
  key: IndicatorKey;
  label: string;
  value: string;
  /** O estado numa palavra ou duas. */
  state: string;
  /** O que muda no próximo jogo. */
  meaning: string;
  tone: Tone;
  /** Preenchimento da barra (0 a 100); a forma sai do meio para o lado dela. */
  fill: number;
  centered?: boolean;
}

export interface IndicatorInput {
  form: number;
  /** Mental da sua carta (já com moral, torcida e fase). */
  mental: number;
  /** O que a fase do momento soma no Mental (−3 a +3). */
  mentalPhase: number;
  fatigue: number;
  morale: number;
  /** O que a moral soma no Mental (moraleBump). */
  moraleShift: number;
  knock?: string | null;
}

/** Os 4 números que mudam o próximo jogo, com o efeito que o motor aplica (squad.ts: myPlayerOf, fatiguePenalty). */
export function indicatorsOf(input: IndicatorInput): Indicator[] {
  const { form, mental, mentalPhase, fatigue, morale, moraleShift } = input;
  const overallCut = fatigue >= 80 ? 2 : fatigue >= 60 ? 1 : 0;
  const halfTraining = fatigue >= TIRED_AT;
  return [
    {
      key: 'forma', label: 'Forma', value: signed(form),
      state: form > 0 ? 'Em alta' : form < 0 ? 'Em baixa' : 'Neutra',
      meaning: form === 0 ? 'Não soma nem tira no próximo.' : `${signed(form)} de overall só no próximo${input.knock ? ', pela dor no punho' : ''}.`,
      tone: form > 0 ? 'good' : form < 0 ? 'bad' : 'neutral',
      fill: Math.min(100, (Math.abs(form) / 3) * 100), centered: true
    },
    {
      key: 'mental', label: 'Mental', value: String(mental),
      state: mentalPhase > 0 ? 'Fase boa' : mentalPhase < 0 ? 'Fase ruim' : 'Fase normal',
      meaning: mentalPhase > 0 ? `${signed(mentalPhase)} na carta. Ajuda em final e prorrogação.`
        : mentalPhase < 0 ? `${signed(mentalPhase)} na carta. Pesa em final e prorrogação.`
        : 'Decide final, virada e prorrogação.',
      tone: mentalPhase > 0 ? 'good' : mentalPhase < 0 ? 'bad' : 'neutral',
      fill: mental
    },
    {
      key: 'cansaco', label: 'Cansaço', value: String(fatigue),
      state: fatigue >= 80 ? 'Exausto' : fatigue >= 60 ? 'Cansado' : fatigue >= 30 ? 'Rodando' : 'Descansado',
      meaning: overallCut ? `${signed(-overallCut)} de overall em quadra${halfTraining ? ' e treino pela metade' : ''}.`
        : fatigue >= 30 ? 'Ainda não pesa. Com 60 tira overall.'
        : 'Joga inteiro no próximo.',
      tone: overallCut ? 'bad' : fatigue < 30 ? 'good' : 'neutral',
      fill: fatigue
    },
    {
      key: 'moral', label: 'Moral', value: String(morale),
      state: moraleShift > 0 ? 'Alta' : moraleShift < 0 ? 'Baixa' : 'Normal',
      meaning: moraleShift > 0 ? `${signed(moraleShift)} de Mental em quadra.`
        : moraleShift < 0 ? `${signed(moraleShift)} de Mental em quadra${morale < 50 ? '. Risco de corte' : ''}.`
        : 'Não mexe no seu Mental.',
      tone: moraleShift > 0 ? 'good' : moraleShift < 0 ? 'bad' : 'neutral',
      fill: morale
    }
  ];
}

export interface FieldTeam { orgId: string; name: string; overall: number; isUser: boolean }
export interface FieldStrength {
  rank: number;
  total: number;
  /** "Vocês são a 3ª força de 8." */
  line: string;
  /** O mais forte sem contar vocês. */
  rival: { orgId: string; name: string; overall: number } | null;
  bars: Array<{ height: number; mine: boolean }>;
}

/** Onde o seu time está na chave do próximo campeonato, pela média de overall (a mesma conta do detalhe do evento). */
export function fieldStrength(field: readonly FieldTeam[]): FieldStrength | null {
  const mine = field.findIndex((team) => team.isUser);
  if (mine < 0 || field.length < 2) return null;
  const overalls = field.map((team) => team.overall);
  const top = Math.max(...overalls);
  const low = Math.min(...overalls);
  const rival = field.find((team) => !team.isUser) ?? null;
  const rank = mine + 1;
  return {
    rank,
    total: field.length,
    line: rank === 1 ? `Vocês são os favoritos entre ${field.length} times.` : `Vocês são a ${rank}ª força entre ${field.length} times.`,
    rival: rival ? { orgId: rival.orgId, name: rival.name, overall: rival.overall } : null,
    bars: field.map((team) => ({ height: 35 + Math.round(((team.overall - low) / Math.max(1, top - low)) * 65), mine: team.isUser }))
  };
}

/** Os times logo acima e logo abaixo do seu no ranking (o seu no meio quando dá). */
export function rankNeighbours(ranked: readonly RankedTeam[], orgId: string, size = 5): RankedTeam[] {
  const sorted = [...ranked].sort((a, b) => a.rank - b.rank);
  const mine = sorted.findIndex((team) => team.orgId === orgId);
  if (mine < 0) return sorted.slice(0, size);
  const from = Math.max(0, Math.min(mine - Math.floor(size / 2), sorted.length - size));
  return sorted.slice(from, from + size);
}

/** Um pedaço do calendário em volta do campeonato da vez: até 2 já jogados e o resto pela frente. */
export function calendarWindow(total: number, current: number, size = 7): { from: number; to: number } {
  if (total <= size) return { from: 0, to: total };
  const from = Math.max(0, Math.min(current - 2, total - size));
  return { from, to: from + size };
}

/** O que encurta um campeonato para caber na linha da temporada (o nome inteiro abre embaixo e fica no title). */
const SHORT_EVENT: Array<[RegExp, string]> = [
  [/\s+\d{4}(?=\s|$)/g, ''], [/Intel Extreme Masters/, 'IEM'], [/Thunderpick World Championship/, 'Thunderpick Worlds'], [/CS Asia Championships/, 'CS Asia'],
  [/Perfect World/, 'PW'], [/StarLadder StarSeries/, 'StarSeries'], [/Esports World Cup/, 'EWC'], [/FiReSPORTS Major/, 'Major'], [/^(IEM|PGL|BLAST) (.+) Major$/, '$2 Major'],
  [/Gamers Club/, 'GC'], [/Qualificatória aberta(?: do)?/, 'Qualify'], [/Seletiva aberta(?: do)?/, 'Seletiva'], [/ESL Challenger/, 'ESL Ch.'],
  [/^Circuito amador da lan house · /, ''], [/Copa Sul-Americana de CS/, 'Copa Sul-Americana'], [/América do (Norte|Sul)|Europa|Ásia e Oceania/, ''], [/^(.+?) · qualificatória\s*$/, 'Qualify $1'], [/ · /g, ', ']
];
export const shortEvent = (name: string): string => SHORT_EVENT.reduce((text, [from, to]) => text.replace(from, to).trim(), name).replace(/[,·\s]+$/, '');

export interface ClimbGoal { text: string; titles: number; finals: number; played: number }

/** O que o seu time precisa para subir na virada (engine.ts orgLevelChange) e o que ele já fez na temporada. */
export function climbGoal(level: number, results: readonly TournamentResult[], total: number): ClimbGoal | null {
  if (level < 1 || level > 4) return null;
  const half = Math.ceil(Math.max(total, results.length) / 2);
  const played = results.filter((result) => !result.skipped);
  const rule: Record<number, string> = {
    4: `3 títulos, ou 2 títulos e ${half} finais.`,
    3: `3 títulos e ${half} finais.`,
    2: `4 títulos, ou 3 títulos e ${half} finais. Fechar o ano no top 16 também sobe.`,
    1: '4 títulos ou uma final de Major. Fechar o ano no top 8 também sobe.'
  };
  return {
    text: rule[level],
    titles: played.filter((result) => result.placement === 'Campeão').length,
    finals: played.filter((result) => result.placement === 'Campeão' || result.placement === 'Vice').length,
    played: played.length
  };
}

export interface NewsLine { key: string; tag: string; title: string; detail: string; orgId: string | null; orgName: string; mine: boolean }

/** O mundo em poucas linhas: os últimos campeões, as trocas da temporada e o que vem aí, sem spoiler (worldView.ts). */
export function newsOf(events: WorldEventsView, moves: readonly WorldMoveGroup[], limit = 5, shown: ReadonlySet<string> = new Set()): NewsLine[] {
  const champions = events.done.flatMap((row): NewsLine[] => (row.champion && row.mine !== 'event'
    ? [{
        key: `campeao:${row.key}`, tag: row.monthLabel, title: row.champion.name,
        detail: `Campeão do ${row.name}${row.mvp ? `. MVP ${row.mvp.nick}, ${row.mvp.rating.toFixed(2)}` : ''}`,
        orgId: row.champion.orgId, orgName: row.champion.name, mine: row.champion.mine
      }]
    : [])).filter((line) => !shown.has(line.key));
  const lines = (kind: WorldMoveGroup['kind']) => (moves.find((group) => group.kind === kind)?.lines ?? []).filter((line) => !shown.has(line.key));
  const market = [...lines('troca').slice(0, 2), ...lines('aposentadoria').slice(0, 1), ...lines('estreia').slice(0, 1)]
    .map((line): NewsLine => ({ key: line.key, tag: 'Mercado', title: line.nick, detail: line.detail, orgId: line.orgId, orgName: line.orgName, mine: false }));
  const next = events.upcoming.filter((row) => row.mine !== 'event')
    .map((row): NewsLine => ({ key: `vem:${row.key}`, tag: row.monthLabel, title: row.name, detail: `${row.tierLabel}, ainda vai rolar`, orgId: null, orgName: '', mine: false }));
  // Resultado primeiro; o mercado e o que vem aí completam as linhas.
  const head = champions.slice(0, market.length ? Math.max(2, limit - market.length) : limit);
  return [...head, ...market, ...next].slice(0, limit);
}

export interface HeadlineLine { key: string; title: string; detail: string; orgId: string | null; orgName: string }

/** As manchetes de elenco da temporada: Tier S, craque, rival seu ou o seu time (worldView.ts). Um nick, uma manchete. */
export function headlinesOf(moves: readonly WorldMoveGroup[], limit = 3): HeadlineLine[] {
  const seen = new Set<string>();
  return moves.flatMap((group) => group.lines).filter((line) => line.headline)
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || a.rank - b.rank)
    .filter((line) => !seen.has(line.nick) && Boolean(seen.add(line.nick)))
    .slice(0, limit)
    .map((line) => ({ key: line.key, title: line.headline!, detail: line.note, orgId: line.orgId, orgName: line.orgName }));
}

export interface MajorRecap { key: string; name: string; champion: NonNullable<WorldEventRow['champion']>; runnerUp: string | null; mvp: string | null; mine: string | null; maps: string | null }

/** O resumo do último Major, por até 2 meses: campeão, vice, MVP, a sua campanha e o mapa que entrou e saiu.
 *  `change` lê o rodízio (mapRotation.ts changeAfterMajor): null, os mapas ficaram; undefined, não havia rodízio. */
export function majorRecapOf(events: WorldEventsView, change: (year: number, month: number) => { out: MapId; in: MapId } | null | undefined): MajorRecap | null {
  const row = events.done.find((item) => item.tier === 'Major' && item.champion);
  if (!row?.champion || events.month - row.month > 2) return null;
  const swap = change(events.year, row.month);
  return {
    key: `campeao:${row.key}`, name: `${row.name} ${events.year}`, champion: row.champion, runnerUp: row.runnerUp?.name ?? null,
    mvp: row.mvp ? `${row.mvp.nick}, ${row.mvp.rating.toFixed(2)}` : null,
    mine: row.myPlacement,
    maps: swap === undefined ? null : swap ? `Sai ${MAP_NAMES[swap.out]}, entra ${MAP_NAMES[swap.in]}` : 'Os 7 mapas continuam'
  };
}
