// src/lib/game/playerCareer/eventNews.ts
// As notícias de dentro do campeonato: quem caiu, quem passou e as zebras, até o minuto que está na tela. Puro: recebe o
// campeonato já cortado no relógio (eventDay.ts), então nada daqui adianta resultado.
import type { Language, MajorTournament, SeriesResult } from '../types';

export type HeadlineKind = 'zebra' | 'fora' | 'passou' | 'terceiro';
export interface Headline { id: string; kind: HeadlineKind; /** O dia do campeonato em que aconteceu. */ day: number; title: string; text: string; team: { id: string; name: string }; other: { id: string; name: string }; mine: boolean; weight: number }
interface Options { firstDay?: number; rankOf: (teamId: string) => number; myId: string; myName: string; language?: Language; /** A semi manda quem perde para a disputa de 3º lugar. */ third?: boolean; /** Major: o Stage 3 tem nome; nos outros a suíça é uma só. */ staged?: boolean }

/** Entre os primeiros do mundo, a queda é notícia; tantos lugares atrás, quem derrubou é zebra. */
const BIG = 10;
const UPSET_GAP = 12;
export const HEADLINES = 6;

const COPY = {
  'pt-BR': {
    in: { stage1: 'no Stage 1', stage2: 'no Stage 2', stage3: 'no Stage 3', swiss: 'na fase suíça', quarterfinal: 'nas quartas', semifinal: 'na semi', thirdPlace: 'na disputa de 3º lugar', final: 'na final' },
    upset: (a: string, b: string) => `Zebra: ${a} elimina a ${b}`, giant: (b: string) => `${b} está fora`, out: (a: string, b: string) => `${a} elimina a ${b}`,
    through: (a: string) => `${a} se classifica`, perfect: (a: string) => `${a} passa sem perder`, semi: (a: string, b: string) => `${a} tira a ${b} da final`, third: (a: string) => `${a} fica em 3º lugar`,
    fell: (b: string, rank: number, where: string, score: string, a: string, through: boolean) => `${rank <= 30 ? `A ${rank}ª do mundo cai` : `A ${b} cai`} ${where}: ${score} para ${a}${through ? ', que se classifica' : ''}.`,
    toThird: (b: string, score: string) => `Foi ${score}. A ${b} ainda joga a disputa de 3º lugar.`, record: (record: string, where: string, b: string) => `Campanha de ${record} ${where}. A última vitória foi contra ${b}.`, bronze: (score: string, b: string) => `${score} contra ${b}, que fecha em 4º.`
  },
  en: {
    in: { stage1: 'in Stage 1', stage2: 'in Stage 2', stage3: 'in Stage 3', swiss: 'in the Swiss stage', quarterfinal: 'in the quarterfinals', semifinal: 'in the semifinal', thirdPlace: 'in the third-place match', final: 'in the final' },
    upset: (a: string, b: string) => `Upset: ${a} knock out ${b}`, giant: (b: string) => `${b} are out`, out: (a: string, b: string) => `${a} knock out ${b}`,
    through: (a: string) => `${a} advance`, perfect: (a: string) => `${a} advance undefeated`, semi: (a: string, b: string) => `${a} deny ${b} the final`, third: (a: string) => `${a} finish third`,
    fell: (b: string, rank: number, where: string, score: string, a: string, through: boolean) => `${rank <= 30 ? `World number ${rank}` : b} go out ${where}: ${score} to ${a}${through ? ', who advance' : ''}.`,
    toThird: (b: string, score: string) => `It ended ${score}. ${b} still play the third-place match.`, record: (record: string, where: string, b: string) => `A ${record} run ${where}. The last win came against ${b}.`, bronze: (score: string, b: string) => `${score} over ${b}, who finish fourth.`
  },
  es: {
    in: { stage1: 'en el Stage 1', stage2: 'en el Stage 2', stage3: 'en el Stage 3', swiss: 'en la fase suiza', quarterfinal: 'en cuartos', semifinal: 'en la semi', thirdPlace: 'en el partido por el 3.er puesto', final: 'en la final' },
    upset: (a: string, b: string) => `Sorpresa: ${a} elimina a ${b}`, giant: (b: string) => `${b} queda fuera`, out: (a: string, b: string) => `${a} elimina a ${b}`,
    through: (a: string) => `${a} se clasifica`, perfect: (a: string) => `${a} pasa invicto`, semi: (a: string, b: string) => `${a} deja a ${b} sin final`, third: (a: string) => `${a} termina tercero`,
    fell: (b: string, rank: number, where: string, score: string, a: string, through: boolean) => `${rank <= 30 ? `El n.º ${rank} del mundo cae` : `${b} cae`} ${where}: ${score} ante ${a}${through ? ', que se clasifica' : ''}.`,
    toThird: (b: string, score: string) => `Fue ${score}. ${b} todavía juega por el 3.er puesto.`, record: (record: string, where: string, b: string) => `Campaña de ${record} ${where}. La última victoria fue ante ${b}.`, bronze: (score: string, b: string) => `${score} ante ${b}, que termina cuarto.`
  }
} as const;

/** Do dia mais novo para o mais antigo e, no mesmo dia, da mais forte para a mais comum. */
export function eventHeadlines(tournament: Pick<MajorTournament, 'rounds'>, options: Options): Headline[] {
  const { rankOf, myId, myName, third = false, staged = false, firstDay = 1 } = options;
  const copy = COPY[options.language === 'en' || options.language === 'es' ? options.language : 'pt-BR'];
  const record = new Map<string, { wins: number; losses: number }>();
  const list: Headline[] = [];
  const named = (team: { id: string; name: string }) => ({ id: team.id, name: team.id === myId ? myName : team.name });
  tournament.rounds.forEach((round, at) => {
    for (const series of round.series) {
      if (!series.winnerId) continue;
      const aWon = series.winnerId === series.teamA.id;
      const [winner, loser] = aWon ? [named(series.teamA), named(series.teamB)] : [named(series.teamB), named(series.teamA)];
      const score = scoreOf(series, aWon);
      const [up, down] = [rankOf(winner.id), rankOf(loser.id)];
      const mine = winner.id === myId || loser.id === myId;
      const add = (kind: HeadlineKind, title: string, text: string, team: Headline['team'], other: Headline['team'], weight: number) =>
        list.push({ id: `${series.id}:${kind}`, kind, day: firstDay + at, title, text, team, other, mine, weight: weight + (mine ? 100 : 0) });
      const swiss = round.phase === 'swiss';
      const where = swiss ? (staged && round.stage ? copy.in[round.stage] : copy.in.swiss) : copy.in[round.phase as Exclude<typeof round.phase, 'swiss'>];
      if (round.phase === 'thirdPlace') { add('terceiro', copy.third(winner.name), copy.bronze(score, loser.name), winner, loser, 60); continue; }
      // A final fecha o campeonato: ela já tem a notícia de campeão.
      if (round.phase === 'final') continue;
      const upset = up - down >= UPSET_GAP && down <= BIG * 2;
      const fell = (through = false) => add(upset ? 'zebra' : 'fora', upset ? copy.upset(winner.name, loser.name) : down <= BIG ? copy.giant(loser.name) : copy.out(winner.name, loser.name),
        copy.fell(loser.name, down, where, score, winner.name, through), upset ? winner : loser, upset ? loser : winner, (upset ? 70 : down <= BIG ? 55 : 20) + Math.max(0, 30 - down));
      if (!swiss) {
        if (round.phase === 'semifinal' && third) add(upset ? 'zebra' : 'passou', copy.semi(winner.name, loser.name), copy.toThird(loser.name, score), winner, loser, 65);
        else fell();
        continue;
      }
      const tally = (id: string) => { const key = `${round.stage ?? ''}:${id}`; const now = record.get(key) ?? { wins: 0, losses: 0 }; record.set(key, now); return now; };
      const [won, lost] = [tally(winner.id), tally(loser.id)];
      won.wins += 1; lost.losses += 1;
      // Um eliminado e o outro classificado no mesmo jogo: é uma notícia só.
      if (lost.losses === 3) fell(won.wins === 3);
      else if (won.wins === 3) add('passou', won.losses ? copy.through(winner.name) : copy.perfect(winner.name), copy.record(`${won.wins}-${won.losses}`, where, loser.name), winner, loser, (won.losses ? 15 : 35) + Math.max(0, 20 - up) / 2);
    }
  });
  return list.sort((a, b) => b.day - a.day || b.weight - a.weight || a.id.localeCompare(b.id));
}

const scoreOf = (series: SeriesResult, aWon: boolean): string => {
  // MD1: o placar do mapa diz mais que 1-0.
  const only = series.bestOf === 1 ? series.maps[0] : null;
  const [a, b] = only ? [only.scoreA, only.scoreB] : [series.scoreA, series.scoreB];
  return aWon ? `${a}-${b}` : `${b}-${a}`;
};
