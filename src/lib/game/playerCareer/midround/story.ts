// src/lib/game/playerCareer/midround/story.ts
// O que a tela conta depois da escolha, em duas partes separadas: se ela foi boa (e por quê) e o que aconteceu no round.
// Só entra o que o round registrou; escolha certa pode perder e escolha ruim pode ganhar, e o texto não mistura as duas.
import { WEAPON_LABELS } from '../../roundPresentation';
import type { ShownWeapon } from '../../shownWeapon';
import type { RoundDetail, TeamSide } from '../../types';
import type { ReadQuality } from '../decisions';
import type { OpenRound } from './clock';
import type { DeskMoment, DeskOutcome } from './desk';
import type { OptionView } from './odds';
import { LATE_LINE, type Timing } from './timing';

/** O round parado, do jeito que a transmissão mostra (null quando a escolha é antes do round). */
export function openRoundOf(moment: Pick<DeskMoment, 'cut' | 'economy' | 'kills' | 'plantedByName' | 'sideA' | 'roundNumber'>): OpenRound | null {
  const { cut, economy } = moment;
  if (!cut || !economy) return null;
  return {
    number: moment.roundNumber, sideA: moment.sideA, economy, kills: moment.kills, second: cut.second,
    ...(cut.planted && cut.plantSecond !== null ? { bomb: { plantedByName: moment.plantedByName ?? '', plantSecond: cut.plantSecond } } : {})
  };
}

export const gunName = (model: string): string => WEAPON_LABELS[model as ShownWeapon] ?? model;

export const CHOICE_LABEL: Record<ReadQuality, string> = { good: 'Boa escolha', ok: 'Escolha razoável', bad: 'Escolha ruim' };

const lower = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** Por que a escolha foi boa, razoável ou ruim: o motivo dela e, quando não era a melhor, qual era. */
export function verdictLine(quality: ReadQuality, chosen: OptionView, best: { text: string; view: OptionView }, timing: Timing | null = null): string {
  const late = timing === 'off' && chosen.type !== 'save' ? LATE_LINE[chosen.type] : null;
  const plus = chosen.reasons.find((reason) => reason.good)?.text;
  const minus = chosen.reasons.find((reason) => !reason.good)?.text;
  if (quality === 'good') return `${plus ?? 'Era a que mais cabia no momento'}${late ? `, mas ${late}` : ''}.`;
  const why = best.view.reasons.find((reason) => reason.good)?.text;
  const more = plus && why && plus !== why && !minus ? `${plus}, mas pesava menos. ` : minus ? `${minus}. ` : '';
  return `${more}A melhor era ${lower(best.text)}${why ? `: ${lower(why)}` : ''}.${late ? ` E ${late}.` : ''}`;
}

export interface TaleFacts {
  meId: string;
  mine: TeamSide;
  detail: RoundDetail;
  /** Quantas kills já tinham saído na hora da escolha. */
  seen: number;
  intent: 'kill' | 'save' | 'plant' | 'defuse' | 'support' | 'hold';
  effect: DeskOutcome['effect'];
  flipped: DeskOutcome['flipped'];
  answered: boolean;
  /** O timeout pedido parou o embalo deles. */
  brokeRun: boolean;
  /** A escolha parou o round no meio (as de antes do round mudam a compra ou o plano). */
  inside: boolean;
  /** Você estava em pé na hora da escolha. */
  wasAlive: boolean;
  /** O seu time no round seguinte: dinheiro por jogador e a arma que ficou com você (null no fim de half ou de mapa). */
  next: { money: number; gun: string | null } | null;
}

/** O que aconteceu, na ordem do round. No máximo quatro frases curtas. */
export function whatHappened(facts: TaleFacts): string[] {
  const { meId, mine, detail, effect } = facts;
  const won = detail.winner === mine;
  const attack = (mine === 'a' ? detail.sideA : detail.sideA === 'ct' ? 't' : 'ct') === 't';
  const after = detail.kills.slice(facts.seen);
  const mineAfter = after.filter((kill) => kill.killerId === meId).length;
  const fell = after.find((kill) => kill.victimId === meId);
  const assisted = after.find((kill) => kill.flashAssistId === meId);
  const planted = detail.bomb?.plantedById === meId;
  const defused = detail.bomb?.defusedById === meId;
  const lines: string[] = [];

  if (effect?.kind === 'timeout' && facts.brokeRun) lines.push('O timeout cortou o embalo deles.');
  if (planted) lines.push('Você plantou a C4.');
  if (mineAfter) lines.push(`Você fez ${mineAfter} ${mineAfter > 1 ? 'kills' : 'kill'}${facts.inside ? ' depois da escolha' : ''}.`);
  else if (assisted) lines.push(`A sua flash abriu a kill de ${assisted.killerName}.`);

  const end = detail.ending;
  if (end === 'defuse') lines.push(won ? (defused ? 'Você desarmou a C4.' : `${detail.bomb?.defusedByName ?? 'O seu time'} desarmou a C4.`) : `${detail.bomb?.defusedByName ?? 'O time deles'} desarmou a C4 de vocês.`);
  else if (end === 'bomb') {
    // De CT, a frase conta com quantos vocês chegaram ao fim: a C4 só explode com o seu time em menor número ou guardando.
    const left = 5 - detail.kills.filter((kill) => kill.killerSide !== mine).length;
    lines.push(attack ? 'A C4 de vocês explodiu.' : left > 0 ? `A C4 deles explodiu, com ${left} de vocês ${left > 1 ? 'vivos' : 'vivo'}.` : 'A C4 deles explodiu.');
  }
  else if (end === 'time') lines.push(attack ? 'O tempo acabou antes do plant.' : 'O tempo acabou e eles não plantaram.');
  else if (won) lines.push('Vocês eliminaram o time deles.');
  else if (!attack && detail.bomb) lines.push(fell && after.at(-1) === fell ? `Vocês perderam o retake. Você ficou por último e caiu para ${fell.killerName}.` : 'Vocês foram no retake e caíram todos.');
  else lines.push(fell && after.at(-1) === fell ? `Você ficou por último e caiu para ${fell.killerName}.` : 'Eles eliminaram o seu time.');

  if (facts.intent === 'save' && facts.inside && facts.wasAlive) {
    if (fell) lines.push('Você caiu antes de guardar a arma.');
    else if (facts.next?.gun) lines.push(`A ${facts.next.gun} fica com você no próximo round.`);
  } else if (fell && !(end === 'elimination' && !won && after.at(-1) === fell)) lines.push(`Você caiu para ${fell.killerName}.`);

  if ((effect?.kind === 'team' || effect?.kind === 'save-all' || effect?.kind === 'save-guns') && facts.next) lines.push(`O time vai para o próximo round com US$ ${facts.next.money.toLocaleString('pt-BR')} por jogador.`);
  if (facts.flipped === 'won') lines.push('Foi a sua escolha que virou este round.');
  else if (facts.flipped === 'lost') lines.push('Este round escapou por causa da escolha.');
  else if (facts.answered && !won) lines.push('Eles leram bem a jogada e responderam.');
  return lines.slice(-4);
}
