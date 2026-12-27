// src/lib/game/playerCareer/fans.ts
// A torcida ganha lugar, rosto e memória: de que país são os seus fãs, a fila de autógrafos, a mesa de análise antes da
// série, o fã que acompanha a carreira inteira e a semana em que a internet pega pesado. Tudo sai da seed ou do que
// aconteceu de verdade. Campo novo e opcional (`fans`): save antigo abre sem, e a torcida dele começa em casa.
import { createSeededRng } from '../simulation';
import { applyEffects, type AgendaChip, type AgendaEffects } from './agenda';
import { fansByCountry, hostCountry } from './crowd';
import { sceneOrgById } from './data';
import { deskUpsets, unitOf } from './fanDay';
import { trophyCase, type PlayerCareerState, type TournamentResult } from './engine';
import { entryKind } from './qualifiers';
import { matesOf, relationshipOf } from './squad';

export type FanMoment = 'estreia' | 'titulo' | 'final' | 'troca' | 'major';
export interface DieHard { name: string; city: string; since: number; log: Array<{ season: number; kind: FanMoment }>; /** O momento que espera a sua resposta. */ open?: FanMoment; orgId?: string }
export interface Storm { season: number; index: number; open: boolean; /** O parceiro com a pior nota da última série. */ mate?: { id: string; nick: string } }
export interface FansState { by: Record<string, number>; hard?: DieHard; storm?: Storm }
export interface FansResult { state: PlayerCareerState; line: string; chips: AgendaChip[] }

const teamCountry = (state: PlayerCareerState): string | undefined => sceneOrgById.get(state.orgId)?.country ?? undefined;

// ── Fãs por país ────────────────────────────────────────────────────────────────────────────────────────────────
export const topCountries = (state: PlayerCareerState, count = 5): Array<{ country: string; fans: number }> =>
  Object.entries(fansByCountry(state)).map(([country, fans]) => ({ country, fans: Math.round(fans) })).filter((row) => row.fans > 0)
    .sort((a, b) => b.fans - a.fans || a.country.localeCompare(b.country)).slice(0, count);

/** De onde vem quem começou a seguir você: metade de onde foi o campeonato, o resto de casa e do país do time. */
function spread(state: PlayerCareerState, gained: number, location: string | undefined): Record<string, number> {
  const by = { ...fansByCountry(state) };
  const host = hostCountry(location);
  const team = teamCountry(state) ?? state.country;
  const add = (country: string, value: number) => { by[country] = (by[country] ?? 0) + value; };
  if (host) add(host, gained * 0.5);
  add(state.country, gained * (host ? 0.25 : 0.5));
  add(team, gained * (host ? 0.25 : 0.5));
  return Object.fromEntries(Object.entries(by).map(([country, value]) => [country, Math.round(value)]));
}

// ── O fã de carteirinha ─────────────────────────────────────────────────────────────────────────────────────────
/** Pessoas inventadas. */
const PEOPLE: Record<string, { names: string[]; cities: string[] }> = {
  Brazil: { names: ['Duda', 'Seu Nivaldo', 'Rafinha', 'Dona Célia', 'Juninho', 'Bia', 'Tião', 'Lara'], cities: ['Natal', 'Londrina', 'Uberlândia', 'Belém', 'Pelotas', 'Campina Grande', 'Santos', 'Goiânia'] },
  Argentina: { names: ['Nacho', 'Sole', 'Tincho'], cities: ['Rosário', 'Mendoza', 'Córdoba'] },
  'United States': { names: ['Cody', 'Megan', 'Tyrell'], cities: ['Tulsa', 'Boise', 'Cleveland'] },
  France: { names: ['Margaux', 'Théo', 'Bastien'], cities: ['Lille', 'Nantes', 'Dijon'] },
  Germany: { names: ['Jonas', 'Lena', 'Uwe'], cities: ['Bremen', 'Leipzig', 'Dortmund'] },
  Denmark: { names: ['Freja', 'Mads', 'Signe'], cities: ['Aarhus', 'Odense', 'Aalborg'] },
  Poland: { names: ['Kuba', 'Ola', 'Marek'], cities: ['Łódź', 'Gdańsk', 'Lublin'] },
  Ukraine: { names: ['Oksana', 'Taras', 'Bohdan'], cities: ['Lviv', 'Poltava', 'Dnipro'] },
  Portugal: { names: ['Inês', 'Tomás', 'Rita'], cities: ['Braga', 'Aveiro', 'Faro'] },
  Spain: { names: ['Lucía', 'Iker', 'Marta'], cities: ['Sevilha', 'Bilbao', 'Saragoça'] }
};
export const FAN_TEXT: Record<FanMoment, (fan: DieHard, nick: string) => string> = {
  estreia: (fan, nick) => `${fan.name}, de ${fan.city}, viu a sua estreia e fez um cartaz com o nome ${nick}.`,
  titulo: (fan) => `${fan.name}, de ${fan.city}, postou uma foto chorando com o seu primeiro título.`,
  final: (fan) => `${fan.name}, de ${fan.city}, ficou até o fim da final perdida e bateu palma.`,
  troca: (fan) => `${fan.name}, de ${fan.city}, já comprou a camisa do time novo.`,
  major: (fan) => `${fan.name}, de ${fan.city}, tatuou a data do seu primeiro Major.`
};
export type FanAnswer = 'camisa' | 'arena' | 'curtir';
export const FAN_ANSWERS: Record<FanAnswer, { text: string; hint: string; effects: AgendaEffects; line: string }> = {
  camisa: { text: 'Mandar uma camisa', hint: 'Moral +2', effects: { morale: 2 }, line: 'A camisa chegou autografada.' },
  arena: { text: 'Convidar para a arena', hint: 'Cabeça +3', effects: { mind: 3 }, line: 'Tem uma cadeira reservada na próxima arena.' },
  curtir: { text: 'Só curtir', hint: 'Fãs +50', effects: { fame: 50 }, line: 'Um toque seu fez a semana valer.' }
};
const MAX_MOVES = 3;
function meet(state: PlayerCareerState): DieHard {
  const rng = createSeededRng(`${state.seed}:fa-de-carteirinha`);
  const from = PEOPLE[state.country] ?? PEOPLE.Brazil;
  return { name: from.names[Math.floor(rng() * from.names.length)], city: from.cities[Math.floor(rng() * from.cities.length)], since: state.year, log: [], orgId: state.orgId };
}
/** O que aconteceu de verdade neste campeonato e ainda não virou lembrança dele. */
function momentOf(before: PlayerCareerState, after: PlayerCareerState, hard: DieHard, index: number, result: TournamentResult): FanMoment | null {
  const seen = (kind: FanMoment) => hard.log.some((line) => line.kind === kind);
  const entry = before.calendar?.[index];
  if (result.placement === 'Campeão' && entry?.format === 'major' && !seen('major')) return 'major';
  if (result.placement === 'Campeão' && !seen('titulo') && trophyCase(after).total === 1) return 'titulo';
  if (result.placement === 'Vice' && !seen('final')) return 'final';
  if (hard.orgId && hard.orgId !== before.orgId && before.orgId !== 'lan-house' && hard.log.filter((line) => line.kind === 'troca').length < MAX_MOVES) return 'troca';
  return hard.log.length ? null : 'estreia';
}
export function answerFan(state: PlayerCareerState, key: FanAnswer): FansResult {
  const { fans } = state;
  if (!fans?.hard?.open) return { state, line: '', chips: [] };
  const chips: AgendaChip[] = [];
  const next = applyEffects(state, FAN_ANSWERS[key].effects, chips);
  return { state: { ...next, fans: { ...fans, hard: { ...fans.hard, open: undefined } } }, line: FAN_ANSWERS[key].line, chips };
}
/** A despedida, no fim da carreira. */
export const farewell = (state: PlayerCareerState): string | null => {
  const hard = state.fans?.hard;
  return hard ? `${hard.name}, de ${hard.city}, acompanhou você desde ${hard.since} e estava lá no último dia.` : null;
};

// ── Quando a internet pega pesado ───────────────────────────────────────────────────────────────────────────────
export const STORM = { fans: 20000, chance: 0.6, rating: 0.95, late: ['Quartas', 'Semis', 'Vice', 'Campeão'] };
export type StormAnswer = 'fechar' | 'equipe' | 'ler' | 'defender';
export const STORM_ANSWERS: Record<StormAnswer, { text: string; hint: string; effects: AgendaEffects; line: string }> = {
  fechar: { text: 'Fechar os comentários', hint: 'Pressão −10, alguns fãs vão embora', effects: { pressure: -10 }, line: 'Silêncio. Dá para treinar em paz.' },
  equipe: { text: 'Deixar com a equipe', hint: 'Pressão −5', effects: { pressure: -5 }, line: 'A equipe filtrou tudo antes de chegar em você.' },
  ler: { text: 'Ler tudo', hint: 'Forma +1, cabeça −8', effects: { form: 1, mind: -8 }, line: 'Você leu até o fim e foi direto para o servidor.' },
  defender: { text: 'Defender em público', hint: 'O elenco se une: elenco +3, pressão +4', effects: { team: 3, pressure: 4 }, line: 'O recado foi seu, e o elenco inteiro viu.' }
};
/** O parceiro com a pior nota da última série, se foi pior que a sua e bem abaixo do normal: é o número da ficha, nada mais. */
function worstMate(state: PlayerCareerState, result: TournamentResult): Storm['mate'] {
  const lines = result.opponents?.at(-1)?.sheet?.u ?? [];
  const me = lines.find((line) => line[6] === 1);
  const low = [...lines].sort((a, b) => a[5] - b[5])[0];
  if (!me || !low || low === me || low[5] >= me[5]) return undefined;
  const mate = matesOf(state).find((item) => item.player.nickname === low[0]);
  return mate ? { id: mate.player.id, nick: mate.player.nickname ?? '' } : undefined;
}
export const stormAnswers = (state: PlayerCareerState): StormAnswer[] =>
  (Object.keys(STORM_ANSWERS) as StormAnswer[]).filter((key) => (key !== 'defender' || Boolean(state.fans?.storm?.mate)) && (key !== 'equipe' || state.orgId !== 'lan-house'));
export function answerStorm(state: PlayerCareerState, key: StormAnswer): FansResult {
  const { fans } = state;
  const storm = fans?.storm;
  if (!fans || !storm?.open || !stormAnswers(state).includes(key)) return { state, line: '', chips: [] };
  const chips: AgendaChip[] = [];
  const effects = key === 'fechar' ? { ...STORM_ANSWERS.fechar.effects, fame: -Math.round((state.fame ?? 0) * 0.01) } : STORM_ANSWERS[key].effects;
  let next = applyEffects(state, effects, chips);
  if (key === 'defender' && storm.mate) next = { ...next, relationships: { ...(next.relationships ?? {}), [storm.mate.id]: Math.min(100, relationshipOf(next, storm.mate.id) + 6) } };
  return { state: { ...next, fans: { ...fans, storm: { ...storm, open: false } } }, line: STORM_ANSWERS[key].line, chips };
}

// ── O campeonato fechou ─────────────────────────────────────────────────────────────────────────────────────────
/** `before`: a carreira como entrou no campeonato. `after`: com os fãs já contados. */
export function settleFans(before: PlayerCareerState, after: PlayerCareerState, index: number, result: TournamentResult): { state: PlayerCareerState; notes: string[] } {
  const entry = before.calendar?.[index];
  if (!entry || after.status !== 'ACTIVE') return { state: after, notes: [] };
  const played = entryKind(entry) === 'event' && !result.benched && !result.skipped;
  const notes: string[] = [];
  let state = after;
  if (played) {
    const upsets = deskUpsets(before.liveEvent?.eventIndex === index ? before.liveEvent.days : undefined, result);
    if (upsets.length) {
      state = { ...state, fame: (state.fame ?? 0) + upsets.length * unitOf(before) };
      notes.push(`A mesa apostou contra e errou: vocês passaram por ${upsets.join(' e ')}. Fãs +${(upsets.length * unitOf(before)).toLocaleString('pt-BR')}.`);
    }
  }
  const gained = (state.fame ?? 0) - (before.fame ?? 0);
  const by = gained > 0 ? spread(before, gained, entry.location) : fansByCountry(before);
  let hard = state.fans?.hard;
  let storm: Storm | undefined;
  if (played) {
    hard = hard ?? meet(before);
    const open = momentOf(before, state, hard, index, result) ?? undefined;
    hard = { ...hard, orgId: before.orgId, open, log: open ? [...hard.log, { season: before.seasonNumber, kind: open }] : hard.log };
    const big = entry.format === 'major' || entry.tier === 'Major' || entry.tier === 'S';
    if (big && (before.fame ?? 0) >= STORM.fans && !STORM.late.includes(result.placement) && createSeededRng(`${before.seed}:comentarios:${before.seasonNumber}:${index}`)() < STORM.chance) {
      const mate = worstMate(before, result);
      if (mate || result.rating < STORM.rating) storm = { season: before.seasonNumber, index, open: true, ...(mate ? { mate } : {}) };
    }
  }
  return { state: { ...state, fans: { by, ...(hard ? { hard } : {}), ...(storm ? { storm } : {}) } }, notes };
}
