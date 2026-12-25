// src/lib/game/castTeams.ts
// Os dois times da Transmissão fora da Carreira (Normal, Dinastia e online): quem fica na esquerda, o elenco e a foto de
// cada um. A foto é a licenciada do jogador (a mesma das cartas); sem ela, as iniciais. Nada aqui importa o catálogo.
import { castPlayer, type CastPlayer } from './playerCareer/broadcast';
import type { Player, RoundDetail, SeriesResult, TeamSide } from './types';
import { licensedImageSrc, playerPhotoFor } from './visuals/licensed';

/** `crest` é a chave do escudo: na Carreira o seu time tem um id próprio no motor. */
export interface CastTeam { id: string; crest: string; name: string; players: CastPlayer[] }

export interface SeriesCast {
  mine: TeamSide;
  us: CastTeam;
  them: CastTeam;
  /** Nenhum dos dois é o time de quem está olhando: os textos usam o nome dos times. */
  neutral: boolean;
}

type Roster = readonly Pick<Player, 'id' | 'baseId' | 'nickname'>[];

export function castFaces(roster: Roster): CastPlayer[] {
  return roster.slice(0, 5).map((player) => {
    const photo = playerPhotoFor(player);
    return castPlayer(player, photo ? licensedImageSrc(photo) : null);
  });
}

/** `userTeamId` fica na esquerda; sem ele na série, o time A fica, e a transmissão é neutra. */
export function buildSeriesCast(options: {
  series: Pick<SeriesResult, 'teamA' | 'teamB'>;
  userTeamId: string | null;
  names: { a: string; b: string };
  rosters: { a: Roster; b: Roster };
}): SeriesCast {
  const { series, userTeamId, names, rosters } = options;
  const mine: TeamSide = userTeamId === series.teamB.id ? 'b' : 'a';
  const team = (side: TeamSide): CastTeam => {
    const id = side === 'a' ? series.teamA.id : series.teamB.id;
    return { id, crest: id, name: names[side], players: castFaces(rosters[side]) };
  };
  return { mine, us: team(mine), them: team(mine === 'a' ? 'b' : 'a'), neutral: userTeamId !== series.teamA.id && userTeamId !== series.teamB.id };
}

/** Elenco que não veio (o online manda a sala sem ele em alguns estados): quem já apareceu nas kills, sem foto. */
export function withSeenPlayers(team: CastTeam, side: TeamSide, details: readonly (RoundDetail | null | undefined)[]): CastTeam {
  if (team.players.length >= 5) return team;
  const known = new Map(team.players.map((player) => [player.id, player]));
  for (const detail of details) for (const kill of detail?.kills ?? []) {
    const seen = kill.killerSide === side ? { id: kill.killerId, nickname: kill.killerName } : { id: kill.victimId, nickname: kill.victimName };
    if (known.size < 5 && !known.has(seen.id)) known.set(seen.id, castPlayer(seen, null));
  }
  return known.size === team.players.length ? team : { ...team, players: [...known.values()] };
}

/** Pistols e primeiras kills de cada lado até o round `upTo`: o que a linha debaixo do mapa conta. */
export function castTally(details: readonly (RoundDetail | null | undefined)[], upTo: number, mine: TeamSide) {
  const tally = { rounds: 0, pistols: { us: 0, them: 0 }, opening: { us: 0, them: 0 } };
  for (const detail of details) {
    if (!detail || detail.number > upTo) continue;
    tally.rounds += 1;
    if (detail.tags.includes('pistol')) tally.pistols[detail.winner === mine ? 'us' : 'them'] += 1;
    if (detail.kills[0]) tally.opening[detail.kills[0].killerSide === mine ? 'us' : 'them'] += 1;
  }
  return tally;
}
