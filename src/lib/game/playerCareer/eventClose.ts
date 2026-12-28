// src/lib/game/playerCareer/eventClose.ts
// O que um campeonato fechado muda na carreira, numa conta só: o caixa, a moral, os fãs, o rival, a meta e a vida fora do
// servidor. Quem fecha o campeonato e a tela que mostra "o que você leva" usam esta mesma função.
import { PHENOM, underHype } from './phenom';
import { entryKind, applyQualifierResult } from './qualifiers';
import { settleFans } from './fans';
import { settleFamily } from './money';
import { settleAgent } from './agents';
import { payday } from './purse';
import { orgOf, placeOf, prizeShare, recordEventResult, trophyCase, type PlayerCareerState, type TournamentResult } from './engine';
import { settleBody } from './health';
import { tickLife } from './tick';
import { settlePromise } from './interviews';
import { checkPersonalGoal } from './personalGoals';
import { closeRivalries, rivalriesOf, settleRival, trackRivalries } from './rivals';
import { settleDays } from './dayEvents';
import { settleScout } from './finalScout';
import { trackFriends } from './friends';
import { settleGiants } from './giants';
import { settleStudies } from './teamStudy';
import { celebrateResult } from './squad';
import { pullTrait, stanceAfterEvent } from './stance';

export interface SettledEvent { state: PlayerCareerState; rivalLine: string | null; goalLine: string | null; notes: string[]; qualifier: boolean }

export function settleEvent(career: PlayerCareerState, index: number, result: TournamentResult): SettledEvent {
  // Passou na qualificatória: o campeonato grande entra logo depois dela no calendário.
  const recordedOnly = applyQualifierResult(recordEventResult(career, index, result), index);
  const entry = career.calendar?.[index];
  const qualifier = Boolean(entry && entryKind(entry) === 'qualifier');
  // No banco: nada de moral de título, fãs ou cansaço do jogo para você; só a frustração e o descanso.
  const celebrated = result.benched
    // Descanso mandado pelo staff não é castigo: a moral volta em settleBody.
    ? { ...recordedOnly, morale: Math.max(0, (recordedOnly.morale ?? 60) - 3), fatigue: Math.max(0, (recordedOnly.fatigue ?? 0) - 10) }
    : celebrateResult(recordedOnly, qualifier ? (result.placement === 'Classificado' ? 'Semis' : 'Quartas') : result.placement, orgOf(career.orgId, career).level, {
        mvp: Boolean(result.mvp?.you), aces: result.plays?.aces, quads: result.plays?.quads, clutches: result.plays?.clutches
      });
  // O rival do campeonato: enfrentou? ganhou ou perdeu dele?
  const settled = settleRival(celebrated, index, result);
  // O placar com cada rival, e a meta pessoal que se prova em quadra.
  const tracked = trackRivalries(settled.state, result, celebrated.rival?.eventIndex === index ? celebrated.rival.nick : null);
  const aimed = checkPersonalGoal(tracked.state);
  // A promessa feita à imprensa: cumpriu ou não?
  const promised = settlePromise(aimed.state, index, result);
  // A vida fora do servidor anda com o campeonato: Mental, pressão, saudade e adaptação (morando fora).
  // O seu perfil (stance.ts) muda um pouco o que o campeonato deixa: fãs, coach, moral, pressão.
  const shaped = qualifier || result.benched || result.skipped ? promised.state : stanceAfterEvent(career, promised.state);
  const lifeTick = tickLife(shaped, result.benched ? null : result);
  // Os dias do campeonato (viagem, descanso, provocação), o estudo que não serviu, os amigos e quem ficou para trás.
  const log = career.liveEvent?.eventIndex === index ? career.liveEvent.days : undefined;
  const days = settleDays(lifeTick.state, log, index);
  const proud = days.cocky ? pullTrait(days.state, 'arrogante', days.cocky, 0) : days.state;
  const scouted = settleScout(proud, log, result);
  const studied = settleStudies(scouted.state, index, result);
  const friends = trackFriends(studied.state, result);
  // O Fenômeno nos anos de cobrança: imprensa e foto cansam a mais.
  const chased = underHype(career) && !qualifier && !result.skipped && !result.benched
    ? { ...friends.state, fatigue: Math.min(100, (friends.state.fatigue ?? 0) + PHENOM.fatigue) } : friends.state;
  // O corpo sente o cansaço com que você entrou; o staff ajuda, avisa e pode mandar descansar.
  const family = settleFamily(chased, index, result);
  // O empresário: o patrocínio, o apoio ou a mancada dele.
  const agent = qualifier ? { state: family.state, note: null } : settleAgent(family.state, index, result);
  const body = settleBody(career, agent.state, index, result, qualifier);
  // De onde vieram os fãs, o fã de carteirinha, a mesa que errou e a semana de comentários pesados.
  const crowd = settleFans(career, body.state, index, result);
  // Derrubou um gigante como azarão: a torcida e o vestiário sentem.
  const giants = qualifier || result.benched ? { state: crowd.state, note: null } : settleGiants(crowd.state, result);
  const closed = closeRivalries(giants.state);
  return { state: closed.state, rivalLine: [settled.line, tracked.line].filter(Boolean).join(' ') || null, goalLine: aimed.line, notes: [...(promised.line ? [promised.line] : []), ...lifeTick.notes, ...(days.note ? [days.note] : []), ...(family.note ? [family.note] : []), ...(agent.note ? [agent.note] : []), ...crowd.notes, ...(giants.note ? [giants.note] : []), ...(scouted.note ? [scouted.note] : []), ...studied.lines, ...friends.lines, ...(chased === friends.state ? [] : [`Imprensa e fotos com o Fenômeno: cansaço +${PHENOM.fatigue}.`]), ...body.notes, ...closed.lines], qualifier };
}

export interface EventGain { key: 'premio' | 'adesivo' | 'bonus' | 'patrocinio' | 'titulos' | 'vaga' | 'mvp' | 'rival' | 'fas' | 'nota'; label: string; value: string; tone: 'good' | 'gold' | 'bad' | 'plain' }

const usd = (value: number) => (value >= 1_000_000 ? `US$ ${(value / 1_000_000).toFixed(1).replace('.', ',')} mi` : value >= 10_000 ? `US$ ${Math.round(value / 1000)} mil` : `US$ ${value.toLocaleString('pt-BR')}`);
const rating = (value: number) => value.toFixed(2).replace('.', ',');

/** O que você leva deste campeonato, comparando a carreira antes e depois de fechar. */
export function eventGains(career: PlayerCareerState, index: number, result: TournamentResult): EventGain[] {
  const { state: after, qualifier } = settleEvent(career, index, result);
  const gains: EventGain[] = [];
  const add = (key: EventGain['key'], label: string, value: string, tone: EventGain['tone'] = 'plain') => gains.push({ key, label, value, tone });
  if (qualifier) add('vaga', 'Vaga no campeonato', result.placement === 'Classificado' ? 'Conquistada' : 'Não veio', result.placement === 'Classificado' ? 'good' : 'bad');
  else {
    const entry = career.calendar?.[index];
    const pay = payday(career, entry, result, result.skipped ? 0 : prizeShare(entry, placeOf(result), career.orgId));
    add('premio', pay.club ? 'Seu prêmio, já sem os 20% do clube' : 'Prêmio no seu bolso', usd(pay.prize), pay.prize ? 'good' : 'plain');
    if (pay.sticker) add('adesivo', 'Sua parte dos adesivos', usd(pay.sticker), 'good');
    if (pay.bonus) add('bonus', 'Bônus por título', usd(pay.bonus), 'good');
    if (pay.sponsor) add('patrocinio', 'Patrocínio', usd(pay.sponsor), 'good');
    const titles = [trophyCase(career).total, trophyCase(after).total];
    add('titulos', 'Títulos na carreira', titles[1] > titles[0] ? `${titles[0]} → ${titles[1]}` : String(titles[1]), titles[1] > titles[0] ? 'good' : 'plain');
  }
  if (!result.benched) add('nota', 'Seu rating no campeonato', rating(result.rating), result.rating >= 1.1 ? 'good' : result.rating < 0.9 ? 'bad' : 'plain');
  if (result.mvp && !qualifier) {
    const mvps = result.mvp.you ? trophyCase(after).mvps : 0;
    add('mvp', result.mvp.you ? 'MVP do campeonato' : `MVP (${result.mvp.team})`, result.mvp.you ? (mvps > 1 ? `Você, ${mvps}º da carreira` : 'Você, o primeiro') : result.mvp.nick, result.mvp.you ? 'gold' : 'plain');
  }
  const before = new Map(rivalriesOf(career).map((rivalry) => [rivalry.nick.toLowerCase(), rivalry]));
  const met = rivalriesOf(after).find((rivalry) => {
    const old = before.get(rivalry.nick.toLowerCase());
    return rivalry.wins + rivalry.losses > (old ? old.wins + old.losses : 0);
  });
  if (met) {
    const old = before.get(met.nick.toLowerCase());
    add('rival', old ? `Contra ${met.nick}, seu rival` : `${met.nick}, novo rival`, old ? `${old.wins} a ${old.losses} → ${met.wins} a ${met.losses}` : `${met.wins} a ${met.losses}`, met.last === 'won' ? 'good' : 'bad');
  }
  const fans = (after.fame ?? 0) - (career.fame ?? 0);
  if (fans) add('fas', 'Fãs', `${fans > 0 ? '+' : '−'}${Math.abs(fans).toLocaleString('pt-BR')}`, fans > 0 ? 'good' : 'bad');
  return gains;
}
