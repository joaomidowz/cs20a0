// src/lib/game/playerCareer/marketView.ts
// O mercado do mundo em dados puros, para a aba Trocas: quem está emprestado (de quem é e até quando), até quando vai o
// contrato de cada titular, quem renovou na virada e quem está sem time. Nada aqui simula: só lê o mundo da temporada.
import { memberCatalogOverall, memberNick, type SceneRosterMember } from './data';
import { orgOf, type PlayerCareerState } from './engine';
import { teamRanking } from './ranking';
import { careerClock } from './worldView';
import { freeAgentsIn, loansIn, memberKey, npcContractIn, worldRosters, yearOfSeason } from './world';

export interface LoanRow { key: string; nick: string; overall: number | null; toId: string; to: string; ownerId: string; owner: string; /** Ano em que o empréstimo acaba. */ until: number; /** Era reserva do time (falso: garoto da base). */ bench: boolean; mine: boolean }
export interface ContractPlayer { key: string; nick: string; overall: number | null; /** Ano em que acaba; null: sem contrato conhecido. */ until: number | null; last: boolean; renewed: boolean; /** Emprestado por este time. */ owner: string | null }
export interface ContractTeam { orgId: string; name: string; rank: number; mine: boolean; /** Quantos acabam neste ano. */ ending: number; players: ContractPlayer[] }
export interface FreeRow { key: string; nick: string; overall: number | null }
export interface MarketView { year: number; loans: LoanRow[]; teams: ContractTeam[]; free: FreeRow[] }

/** Até que posição do ranking os contratos aparecem (o seu time entra sempre), e quantos sem time. */
const TEAMS_SHOWN = 30;
const FREE_SHOWN = 30;
const overallOf = (member: SceneRosterMember | undefined): number | null => (member ? member.overall ?? memberCatalogOverall(member) ?? null : null);
const byOverall = <T extends { overall: number | null; nick: string }>(a: T, b: T) => (b.overall ?? 0) - (a.overall ?? 0) || a.nick.localeCompare(b.nick);

/** Renovou na virada: o contrato acabava no ano passado e ele segue no mesmo time. */
export function renewedIn(seed: string, season: number, member: SceneRosterMember): boolean {
  if (season < 2) return false;
  const [before, now] = [npcContractIn(seed, season - 1, member), npcContractIn(seed, season, member)];
  return Boolean(before && now && before.until === season - 1 && before.orgId === now.orgId && now.until > season - 1);
}

export function marketView(state: PlayerCareerState): MarketView {
  const { seed, seasonNumber: season } = state;
  const ranking = teamRanking(state, careerClock(state));
  const rankOf = new Map(ranking.map((team) => [team.orgId, team.rank] as const));
  const rosters = worldRosters(seed, season);
  const members = new Map([...rosters.values()].flat().map((member) => [memberKey(member), member] as const));
  const loans = loansIn(seed, season);
  const loanOf = new Map(loans.map((loan) => [loan.key, loan] as const));
  const name = (orgId: string) => orgOf(orgId, state).name;
  return {
    year: yearOfSeason(season),
    loans: loans.map((loan): LoanRow => ({
      key: loan.key, nick: loan.nick, overall: overallOf(members.get(loan.key)), toId: loan.toId, to: name(loan.toId), ownerId: loan.parentId, owner: name(loan.parentId),
      until: yearOfSeason(loan.until), bench: Boolean(loan.bench), mine: loan.toId === state.orgId || loan.parentId === state.orgId
    })).sort((a, b) => Number(b.mine) - Number(a.mine) || byOverall(a, b)),
    teams: ranking.filter((team) => team.rank <= TEAMS_SHOWN || team.orgId === state.orgId).map((team): ContractTeam => {
      const players = (rosters.get(team.orgId) ?? []).map((member): ContractPlayer => {
        const contract = npcContractIn(seed, season, member);
        const until = contract?.orgId === team.orgId ? contract.until : null;
        const loan = loanOf.get(memberKey(member));
        return {
          key: memberKey(member), nick: memberNick(member), overall: overallOf(member), until: loan ? yearOfSeason(loan.until) : until === null ? null : yearOfSeason(until),
          last: !loan && until === season, renewed: !loan && renewedIn(seed, season, member), owner: loan ? name(loan.parentId) : null
        };
      }).sort((a, b) => Number(b.last) - Number(a.last) || byOverall(a, b));
      return { orgId: team.orgId, name: team.name, rank: rankOf.get(team.orgId)!, mine: team.orgId === state.orgId, ending: players.filter((player) => player.last).length, players };
    }).sort((a, b) => Number(b.mine) - Number(a.mine) || a.rank - b.rank),
    free: freeAgentsIn(seed, season).map(({ member }): FreeRow => ({ key: memberKey(member), nick: memberNick(member), overall: overallOf(member) })).sort(byOverall).slice(0, FREE_SHOWN)
  };
}
