// src/lib/game/playerCareer/yearReview.ts
// A parte do mundo na tela "Como foi {ano}" (HubYear.svelte): os seus marcos, as notícias mais fortes do ano, quem
// terminou em primeiro e os líderes. Entra na mesma lista de notas do ano; o toque abre a notícia na central.
import { teamNameOf } from './startScene';
import { orgOf, type PlayerCareerState } from './engine';
import { milestoneText, milestoneTitle, milestonesOf } from './milestones';
import { AWARD_LABEL } from './monthAwards';
import { newsOfYear, type NewsKind } from './news';
import { LEADERS, type LeaderKey } from './worldNumbers';

export interface YearNote {
  key: string;
  tone: 'good' | 'bad' | '';
  title: string;
  text: string;
  /** A notícia que o toque abre na central. */
  news?: string;
  /** Veio do resumo do mundo: no celular as suas notas têm prioridade, e destas aparecem as primeiras. */
  world?: boolean;
}

/** Quantas notícias do ano entram, uma de cada tipo. Troca no topo e marco têm nota própria. */
export const REVIEW_HEADLINES = 3;
const HEADLINE_KINDS: NewsKind[] = ['campeao', 'mvp', 'zebra', 'virada', 'sequencia', 'voce'];
const REVIEW_LEADERS: LeaderKey[] = ['rating', 'adr', 'awp', 'clutch'];

export function yearReviewOf(state: PlayerCareerState, season: number): YearNote[] {
  const nameOf = (orgId: string) => teamNameOf(orgId, { seed: state.seed, season, month: 12 }) ?? orgOf(orgId).name;
  const notes: YearNote[] = [];

  const marks = milestonesOf(state).filter((mark) => mark.season === season);
  if (marks.length === 1) notes.push({ key: 'marcos', tone: 'good', title: `Marco: ${milestoneTitle(marks[0])}`, text: milestoneText(marks[0]), news: `marco:${marks[0].kind}:${marks[0].value}`, world: true });
  else if (marks.length) notes.push({ key: 'marcos', tone: 'good', title: 'Marcos do ano', text: `${marks.map(milestoneTitle).join(', ')}.`, world: true });

  const yours = state.worldLog?.find((entry) => entry.season === season)?.mine ?? [];
  if (yours.length) notes.push({
    key: 'premios', tone: 'good', title: yours.length === 1 ? 'Prêmio do mês' : `${yours.length} prêmios do mês`, world: true,
    text: `${[...new Set(yours.map(([key]) => key))].map((key) => { const times = yours.filter(([other]) => other === key).length; return `${AWARD_LABEL[key]}${times > 1 ? ` ${times} vezes` : ''}`; }).join(', ')}.`,
    ...(yours.length === 1 ? { news: `premio:${season}:${yours[0][1]}${yours[0][0] === 'jogador' ? '' : `:${yours[0][0]}`}` } : {})
  });

  const told = new Set<NewsKind>();
  const strongest = newsOfYear(state, season).filter((item) => HEADLINE_KINDS.includes(item.kind)).sort((a, b) => b.weight - a.weight || a.key.localeCompare(b.key))
    .filter((item) => !told.has(item.kind) && Boolean(told.add(item.kind))).slice(0, REVIEW_HEADLINES);
  for (const item of strongest) notes.push({ key: `noticia:${item.key}`, tone: '', title: item.title, text: item.text, news: item.key, world: true });

  // O diário do ano (worldLog.ts). Temporada fechada antes da atualização não tem: estas duas notas não aparecem.
  const year = state.worldLog?.find((entry) => entry.season === season);
  const first = year?.tops.at(-1);
  if (year && first) {
    const changes = year.tops.flatMap((top, index) => (index > 0 && top !== year.tops[index - 1] ? [index + 1] : []));
    notes.push({
      key: 'topo', tone: '', title: `${nameOf(first)} termina em primeiro no ranking`, world: true, ...(changes.length ? { news: `topo:${season}:${changes.at(-1)}` } : {}),
      text: changes.length ? `A liderança trocou de dono ${changes.length === 1 ? 'uma vez' : `${changes.length} vezes`} no ano.` : 'Liderou do primeiro ao último mês.'
    });
  }
  const leaders = REVIEW_LEADERS.flatMap((key) => year?.leaders.filter((leader) => leader.key === key) ?? []);
  if (year && leaders.length) notes.push({
    key: 'lideres', tone: '', title: 'Líderes do mundo', news: `ano:${year.year}`, world: true, text: `${leaders.map(({ key, nick, value }) => `${LEADERS[key].label}: ${nick}, ${LEADERS[key].format(value)}`).join('. ')}.`
  });
  return notes;
}
