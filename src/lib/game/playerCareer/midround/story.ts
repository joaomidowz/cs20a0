// src/lib/game/playerCareer/midround/story.ts
// O que a tela conta depois da escolha, em duas partes separadas: se ela foi boa (e por quê) e o que aconteceu no round.
// Só entra o que o round registrou; escolha certa pode perder e escolha ruim pode ganhar, e o texto não mistura as duas.
import { WEAPON_LABELS } from '../../roundPresentation';
import type { ShownWeapon } from '../../shownWeapon';
import type { Language, RoundDetail, TeamSide } from '../../types';
import type { ReadQuality } from '../decisions';
import type { OpenRound } from './clock';
import type { DeskMoment, DeskOutcome } from './desk';
import { pickSay, say, sayMoney } from './lang';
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

/** Sigla no começo (AWP, SMG) continua maiúscula. */
const lower = (text: string) => /^[A-Z]{2}/.test(text) ? text : `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** Por que a escolha foi boa, razoável ou ruim: o motivo dela e, quando não era a melhor, qual era. */
export function verdictLine(quality: ReadQuality, chosen: OptionView, best: { text: string; view: OptionView }, timing: Timing | null = null, language: Language = 'pt-BR'): string {
  const but = pickSay(language, 'mas', 'but', 'pero');
  const late = timing === 'off' && chosen.type !== 'save' ? say(LATE_LINE[chosen.type], language) : null;
  const plus = chosen.reasons.find((reason) => reason.good)?.text;
  const minus = chosen.reasons.find((reason) => !reason.good)?.text;
  if (quality === 'good') return `${plus ?? say('Era a que mais cabia no momento', language)}${late ? `, ${but} ${late}` : ''}.`;
  const why = best.view.reasons.find((reason) => reason.good)?.text;
  const more = plus && why && plus !== why && !minus ? `${plus}, ${pickSay(language, 'mas pesava menos', 'but it weighed less', 'pero pesaba menos')}. ` : minus ? `${minus}. ` : '';
  return `${more}${pickSay(language, 'A melhor era', 'The best one was', 'La mejor era')} ${lower(best.text)}${why ? `: ${lower(why)}` : ''}.${late ? ` ${pickSay(language, 'E', 'And', 'Y')} ${late}.` : ''}`;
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
  language?: Language;
}

/** O que aconteceu, na ordem do round. No máximo quatro frases curtas. */
export function whatHappened(facts: TaleFacts): string[] {
  const { meId, mine, detail, effect, language = 'pt-BR' } = facts;
  const l = (pt: string, en: string, es: string) => pickSay(language, pt, en, es);
  const won = detail.winner === mine;
  const attack = (mine === 'a' ? detail.sideA : detail.sideA === 'ct' ? 't' : 'ct') === 't';
  const after = detail.kills.slice(facts.seen);
  const mineAfter = after.filter((kill) => kill.killerId === meId).length;
  const fell = after.find((kill) => kill.victimId === meId);
  const assisted = after.find((kill) => kill.flashAssistId === meId);
  const planted = detail.bomb?.plantedById === meId;
  const defused = detail.bomb?.defusedById === meId;
  const kills = mineAfter > 1 ? 'kills' : 'kill';
  const lines: string[] = [];

  if (effect?.kind === 'timeout' && facts.brokeRun) lines.push(l('O timeout cortou o embalo deles.', 'The timeout cut their momentum.', 'El timeout les cortó el impulso.'));
  if (planted) lines.push(l('Você plantou a C4.', 'You planted the C4.', 'Plantaste la C4.'));
  if (mineAfter) lines.push(l(`Você fez ${mineAfter} ${kills}${facts.inside ? ' depois da escolha' : ''}.`, `You got ${mineAfter} ${kills}${facts.inside ? ' after the choice' : ''}.`, `Sacaste ${mineAfter} ${kills}${facts.inside ? ' después de la elección' : ''}.`));
  else if (assisted) lines.push(l(`A sua flash abriu a kill de ${assisted.killerName}.`, `Your flash set up the kill by ${assisted.killerName}.`, `Tu flash abrió la kill de ${assisted.killerName}.`));

  const end = detail.ending;
  if (end === 'defuse') {
    const who = detail.bomb?.defusedByName ?? (won ? l('O seu time', 'Your team', 'Tu equipo') : l('O time deles', 'Their team', 'El equipo rival'));
    lines.push(!won ? l(`${who} desarmou a C4 de vocês.`, `${who} defused your C4.`, `${who} desactivó la C4 de ustedes.`)
      : defused ? l('Você desarmou a C4.', 'You defused the C4.', 'Desactivaste la C4.') : l(`${who} desarmou a C4.`, `${who} defused the C4.`, `${who} desactivó la C4.`));
  }
  else if (end === 'bomb') {
    // De CT, a frase conta com quantos vocês chegaram ao fim: a C4 só explode com o seu time em menor número ou guardando.
    const left = 5 - detail.kills.filter((kill) => kill.killerSide !== mine).length;
    const short = detail.bomb?.short;
    const need = short?.kit ? 5 : 10;
    if (short) lines.push(attack ? l(`Eles limparam o bomb, mas só tinham ${short.left} s e o defuse leva ${need}. A C4 explodiu.`, `They cleared the site with only ${short.left}s left and the defuse takes ${need}. The C4 exploded.`, `Limpiaron el bomb, pero les quedaban ${short.left} s y el defuse tarda ${need}. La C4 explotó.`)
      : l(`Vocês limparam o bomb, mas só tinha ${short.left} s e o defuse ${short.kit ? 'com' : 'sem'} kit leva ${need}. A C4 explodiu.`, `You cleared the site with only ${short.left}s left, and a defuse ${short.kit ? 'with' : 'without'} a kit takes ${need}. The C4 exploded.`, `Limpiaron el bomb, pero quedaban ${short.left} s y el defuse ${short.kit ? 'con' : 'sin'} kit tarda ${need}. La C4 explotó.`));
    else lines.push(attack ? l('A C4 de vocês explodiu.', 'Your C4 exploded.', 'La C4 de ustedes explotó.')
      : left > 0 ? l(`A C4 deles explodiu, com ${left} de vocês ${left > 1 ? 'vivos' : 'vivo'}.`, `Their C4 exploded with ${left} of you alive.`, `La C4 de ellos explotó, con ${left} de ustedes ${left > 1 ? 'vivos' : 'vivo'}.`)
        : l('A C4 deles explodiu.', 'Their C4 exploded.', 'La C4 de ellos explotó.'));
  }
  else if (end === 'time') lines.push(attack ? l('O tempo acabou antes do plant.', 'Time ran out before the plant.', 'Se acabó el tiempo antes del plant.') : l('O tempo acabou e eles não plantaram.', "Time ran out and they didn't plant.", 'Se acabó el tiempo y ellos no plantaron.'));
  else if (won) lines.push(l('Vocês eliminaram o time deles.', 'You eliminated their team.', 'Eliminaron al equipo rival.'));
  else if (!attack && detail.bomb) lines.push(fell && after.at(-1) === fell ? l(`Vocês perderam o retake. Você ficou por último e caiu para ${fell.killerName}.`, `You lost the retake. You were the last one and fell to ${fell.killerName}.`, `Perdieron el retake. Quedaste último y caíste ante ${fell.killerName}.`)
    : l('Vocês foram no retake e caíram todos.', 'You went for the retake and everyone fell.', 'Fueron al retake y cayeron todos.'));
  else lines.push(fell && after.at(-1) === fell ? l(`Você ficou por último e caiu para ${fell.killerName}.`, `You were the last one and fell to ${fell.killerName}.`, `Quedaste último y caíste ante ${fell.killerName}.`)
    : l('Eles eliminaram o seu time.', 'They eliminated your team.', 'Ellos eliminaron a tu equipo.'));

  if (facts.intent === 'save' && facts.inside && facts.wasAlive) {
    if (fell) lines.push(l('Você caiu antes de guardar a arma.', 'You fell before you could save the gun.', 'Caíste antes de guardar el arma.'));
    else if (facts.next?.gun) lines.push(l(`A ${facts.next.gun} fica com você no próximo round.`, `You keep the ${facts.next.gun} for the next round.`, `Te quedas con la ${facts.next.gun} en la próxima ronda.`));
  } else if (fell && !(end === 'elimination' && !won && after.at(-1) === fell)) lines.push(l(`Você caiu para ${fell.killerName}.`, `You fell to ${fell.killerName}.`, `Caíste ante ${fell.killerName}.`));

  if ((effect?.kind === 'team' || effect?.kind === 'save-all' || effect?.kind === 'save-guns') && facts.next) {
    const each = sayMoney(facts.next.money, language);
    lines.push(l(`O time vai para o próximo round com ${each} por jogador.`, `The team goes into the next round with ${each} per player.`, `El equipo va a la próxima ronda con ${each} por jugador.`));
  }
  if (facts.flipped === 'won') lines.push(l('Foi a sua escolha que virou este round.', 'Your choice turned this round.', 'Tu elección dio vuelta esta ronda.'));
  else if (facts.flipped === 'lost') lines.push(l('Este round escapou por causa da escolha.', 'This round slipped away because of the choice.', 'Esta ronda se escapó por la elección.'));
  else if (facts.answered && !won) lines.push(l('Eles leram bem a jogada e responderam.', 'They read the play well and answered.', 'Leyeron bien la jugada y respondieron.'));
  return lines.slice(-4);
}
