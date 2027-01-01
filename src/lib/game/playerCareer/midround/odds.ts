// src/lib/game/playerCareer/midround/odds.ts
// O que faz cada escolha dar certo. A base é a chance real do momento (força, lado, C4, vivos e relógio); a escolha move
// essa chance. Jogada em time sobe com entrosamento, fase e IGL; jogada solo sobe com Mira, Mental, Clutch e a sua forma;
// a segura, com vantagem e relógio a favor; guardar, com arma cara e round quase perdido.
import { createSeededRng } from '../../simulation';
import type { PlayerRole } from '../engine';
import type { ClutchAlternative, ClutchProfile, ClutchSituation, ReadQuality } from '../decisions';
import { AWPER_NO_AWP, CHOICE_BAD, CHOICE_FIT, CHOICE_OK, CHOICE_SWING, DRILL, LEVEL_IMPACT, MAX_GOOD_IMPACT, REPLY_KEEPS, ROLE_IMPACT, SAVE_KEEPS, STUDY_IMPACT, TIMING_MISS } from '../tuning';
import type { MomentFacts } from './facts';
import { replyChance } from './momentum';
import { timingChance, type Timing } from './timing';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Quem está decidindo, no dia do jogo. */
export interface CallProfile {
  overall: number;
  aim: number;
  awp: number;
  clutch: number;
  mental: number;
  consistency: number;
  igl: number;
  /** Primeiro contato e utilitária: pesam para o entry e para o suporte. */
  entry: number;
  support: number;
  /** Forma (−3 a +3) e cansaço (0 a 100). */
  form: number;
  fatigue: number;
  /** Relação média com os parceiros (0 a 100). */
  bond: number;
  /** Fase do time: −1 baixa, 0 normal, +1 alta. */
  phase: number;
  /** Você fala o idioma do time. */
  speaks: boolean;
  /** Nível médio dos parceiros e de quem comanda o time. */
  mates: number;
  leader: number;
  /** Você é o IGL. */
  captain: boolean;
  /** A sua função no round (sem ela, nenhuma jogada pesa mais que a outra). */
  role?: PlayerRole;
  /** Estudou o rival na semana deste campeonato. */
  studied?: boolean;
  /** Ensaiou a própria função na semana deste campeonato. */
  drilled?: boolean;
  /** Tática do coach, que fala na pausa (sem coach, ninguém fala). */
  coach?: number | null;
}

/** Perfil a partir do que qualquer chamador tem: overall, parceiros e relação. O resto fica neutro. */
export const plainProfile = (overall: number, mates: number, bond: number | null, captain = false): CallProfile => ({
  overall, aim: overall, awp: overall, clutch: overall, mental: overall, consistency: overall, igl: overall, entry: overall, support: overall,
  form: 0, fatigue: 0, bond: bond ?? 60, phase: 0, speaks: true, mates, leader: mates, captain
});

/** O tipo da jogada, do jeito que a tela mostra. */
export type PlayType = 'team' | 'read' | 'duel' | 'safe' | 'save';
export const PLAY_LABEL: Record<PlayType, string> = { team: 'Em time', read: 'Solo, na leitura', duel: 'Solo, no duelo', safe: 'Segura', save: 'Guardar' };

export interface Reason { text: string; good: boolean; /** Pesa muito agora. */ strong?: boolean }

export interface OptionView {
  type: PlayType;
  /** O que pesa a favor e contra agora: no máximo um de cada. A tela só conta depois da escolha. */
  reasons: Reason[];
  fit: number;
  /** Jogada do caderno: o domínio do time faz o acerto pesar mais e a hora sair melhor. */
  boost?: { impact: number; timing: number };
}

interface Factor { value: number; good: string; bad?: string }

export const playTypeOf = (alternative: Pick<ClutchAlternative, 'profile' | 'intent'>): PlayType =>
  alternative.intent === 'save' ? 'save' : alternative.profile === 'team' ? 'team' : alternative.profile === 'read' ? 'read' : alternative.profile === 'gamble' ? 'duel' : 'safe';

const PROFILE_OF: Record<PlayType, ClutchProfile> = { team: 'team', read: 'read', duel: 'gamble', safe: 'solid', save: 'solid' };

/** O relógio está a favor do seu time? C4 no chão ajuda o TR; tempo acabando sem plant ajuda o CT. */
export function clockFavour(facts: MomentFacts): number {
  if (facts.kind === 'buy') return 0;
  if (facts.planted) return facts.side === 't' ? 1 : -1;
  return facts.left <= 35 ? (facts.side === 'ct' ? 1 : -1) : facts.side === 'ct' ? 0.25 : -0.1;
}

/** O duelo: você contra o nível deles, com a arma que está na sua mão. De −1 a 1. */
export function duelEdge(me: CallProfile, facts: MomentFacts, theirs: number): number {
  const aim = facts.awp ? me.awp * 0.75 + me.aim * 0.25 : me.aim;
  const gun = facts.kind === 'buy' ? 0 : facts.gunPrice >= 1800 ? 0 : facts.gunPrice >= 1000 ? -0.12 : -0.25;
  return clamp((aim - theirs) / 14 + me.form * 0.09 - me.fatigue / 500 + gun, -1, 1);
}

/** O que a sua função faz de melhor, quando o momento é o dela. */
function roleFactor(type: PlayType, me: Pick<CallProfile, 'role'>, facts: MomentFacts): Factor {
  const inside = facts.kind !== 'buy' && facts.alive;
  const none: Factor = { value: 0, good: '' };
  if (!inside) return none;
  switch (me.role) {
    case 'awper': return facts.awp && (type === 'duel' || type === 'read') ? { value: 0.14, good: 'Com a AWP na mão, o round passa por você' } : none;
    case 'entry': return facts.kind === 'open' && (type === 'duel' || type === 'team') ? { value: 0.14, good: 'Abrir o round é o seu papel' } : none;
    case 'lurker': return (facts.kind === 'mid' || facts.kind === 'clock') && type === 'read' ? { value: 0.14, good: 'Pegar eles de costas é o seu papel' } : none;
    case 'support': return facts.us >= 2 && type === 'team' ? { value: 0.14, good: 'Dar condição para o time é o seu papel' } : none;
    case 'rifler': return facts.gunPrice >= 1800 && type === 'safe' ? { value: 0.1, good: 'De rifle, você segura a posição' } : none;
    default: return none;
  }
}

/** O ensaio da semana: vale só no momento da sua função. */
const rehearsed = (type: PlayType, me: Pick<CallProfile, 'role' | 'drilled'>, facts: MomentFacts): boolean => Boolean(me.drilled) && roleFactor(type, me, facts).value > 0;
const drillFactor = (type: PlayType, me: CallProfile, facts: MomentFacts): Factor => ({ value: rehearsed(type, me, facts) ? 0.08 : 0, good: 'Você ensaiou isto na semana' });
/** A chance de a jogada sair na hora, com o domínio da tática e o ensaio do AWPer. */
export function onTime(type: PlayType, me: CallProfile, facts: MomentFacts, boost = 0): number {
  const chance = timingChance(type, me, facts) + boost;
  return me.role === 'awper' && rehearsed(type, me, facts) ? 1 - Math.max(0, 1 - chance) * DRILL.awpLate : chance;
}

/** Demo estudada na semana: vale na leitura e na jogada em time. */
const studyFactor = (me: CallProfile): Factor => ({ value: me.studied ? (me.role === 'support' ? 0.18 : 0.12) : 0, good: 'Você estudou o jogo deles' });

function factorsFor(type: PlayType, me: CallProfile, facts: MomentFacts, theirs: number, whole = false): Factor[] {
  const lead = facts.us - facts.them;
  const clock = clockFavour(facts);
  const alone = facts.us <= 1 && facts.kind !== 'buy';
  const behind = facts.score.them - facts.score.us;
  // Morto, você só fala: a jogada depende do time, não da sua mão.
  const ghost = facts.kind !== 'buy' && !facts.alive;
  switch (type) {
    case 'team':
      return [
        { value: 0.42 * clamp((me.bond - 55) / 30, -1, 1), good: 'Vocês se entendem bem', bad: 'O entrosamento ainda é fraco' },
        { value: 0.2 * me.phase, good: 'O time está em fase alta', bad: 'O time está em fase baixa' },
        { value: 0.16 * clamp(((me.captain ? me.igl : me.leader) - 80) / 12, -1, 1), good: me.captain ? 'Você comanda bem' : 'O IGL comanda bem', bad: me.captain ? 'Falta comando para coordenar' : 'O IGL ainda erra na coordenação' },
        { value: me.speaks ? 0 : -0.22, good: '', bad: 'Você ainda não fala o idioma do time' },
        { value: alone ? -0.6 : facts.kind === 'buy' ? 0.04 : facts.us >= 4 ? 0.12 : facts.us === 2 ? -0.05 : 0.04, good: 'Tem gente viva para coordenar', bad: alone ? 'Não sobrou ninguém para ajudar' : 'Só um parceiro vivo' },
        { value: 0.14 * clamp((me.mates - theirs) / 10, -1, 1), good: 'Seus parceiros são melhores que eles', bad: 'Eles são mais fortes no coletivo' },
        { value: me.role === 'support' ? 0.2 * clamp((me.support - 80) / 14, -1, 1) : 0, good: 'Sua utilitária está em dia', bad: 'Sua utilitária ainda falha' },
        roleFactor(type, me, facts), drillFactor(type, me, facts), studyFactor(me)
      ];
    case 'read':
      return [
        { value: 0.3 * clamp((me.mental - 78) / 14, -1, 1), good: 'Seu Mental está alto', bad: 'Seu Mental ainda balança' },
        { value: (alone || facts.us <= 2 ? 0.26 : 0.1) * clamp((me.clutch - 78) / 14, -1, 1), good: 'Você é bom de clutch', bad: 'Clutch não é o seu forte' },
        { value: 0.1 * clamp(me.form / 3, -1, 1), good: 'Você está em boa fase', bad: 'Você está em fase ruim' },
        { value: -0.12 * clamp((me.fatigue - 45) / 40, 0, 1), good: '', bad: 'O cansaço atrapalha a leitura' },
        { value: facts.kind !== 'buy' && facts.left >= 30 ? 0.1 : facts.kind === 'buy' ? 0.03 : -0.12, good: 'Ainda dá tempo de ler', bad: 'Não há tempo para esperar' },
        { value: lead < 0 && lead > -3 ? 0.08 : 0, good: 'Atrás, a informação vale mais' },
        roleFactor(type, me, facts), drillFactor(type, me, facts), studyFactor(me)
      ];
    case 'duel':
      return [
        { value: 0.4 * duelEdge(me, facts, theirs), good: facts.awp ? 'Você é melhor que eles de AWP' : 'Sua Mira é melhor que a deles', bad: facts.kind !== 'buy' && facts.gunPrice < 1000 ? 'A sua arma não ganha esse duelo' : facts.awp ? 'De AWP eles levam vantagem' : 'Eles levam vantagem na Mira' },
        { value: 0.14 * clamp(me.form / 3, -1, 1), good: 'Você está em boa fase', bad: 'Você está em fase ruim' },
        { value: -0.14 * clamp((me.fatigue - 45) / 40, 0, 1), good: '', bad: 'Você está cansado' },
        { value: lead >= 2 ? -0.24 : lead === 1 ? -0.1 : lead <= -1 ? 0.14 : 0, good: 'Atrás, esperar não resolve', bad: 'Com vantagem, não precisa arriscar' },
        { value: facts.kind === 'buy' ? (behind >= 4 ? 0.16 : behind <= -3 ? -0.12 : 0) : 0, good: 'O placar pede risco', bad: 'Na frente, o risco é de vocês' },
        { value: clock < -0.5 ? 0.16 : clock > 0.5 ? -0.12 : 0, good: 'O relógio obriga a agir', bad: 'O relógio já trabalha por vocês' },
        { value: me.role === 'entry' && facts.kind === 'open' ? 0.2 * clamp((me.entry - 80) / 14, -1, 1) : 0, good: 'Você ganha o primeiro contato', bad: 'O primeiro contato ainda não é o seu forte' },
        roleFactor(type, me, facts), drillFactor(type, me, facts)
      ];
    case 'safe':
      return [
        { value: 0.15 * clamp(lead, -2, 2), good: 'Vocês têm vantagem de gente', bad: 'Eles têm vantagem de gente' },
        { value: 0.24 * clock, good: facts.planted ? 'A C4 joga por vocês' : 'O tempo joga por vocês', bad: facts.planted ? 'A C4 está contando contra vocês' : 'O tempo está contra vocês' },
        { value: 0.18 * clamp((me.consistency - 78) / 14, -1, 1), good: 'Você é constante', bad: 'Falta constância no seu jogo' },
        { value: facts.kind === 'buy' ? (behind <= -2 ? 0.14 : behind >= 5 ? -0.16 : 0) : 0, good: 'Na frente, o simples resolve', bad: 'Atrás assim, o simples não basta' },
        { value: facts.theirBuy === 'eco' && facts.ourBuy === 'full' ? 0.16 : 0, good: 'Eles estão no eco' },
        { value: ghost ? -0.04 : 0, good: '' },
        roleFactor(type, me, facts), drillFactor(type, me, facts)
      ];
    case 'save': {
      // Antes do round, guardar é dinheiro: vale quando ainda não dá para a arma boa.
      if (facts.kind === 'buy') {
        return [
          { value: facts.money < 2300 ? 0.26 : -0.24, good: 'Ainda não dá para uma arma boa', bad: 'Você já tem dinheiro para uma arma boa' },
          { value: facts.score.theirMoney !== null && facts.score.theirMoney < 2400 ? -0.18 : 0.02, good: '', bad: 'Eles também estão sem dinheiro' }
        ];
      }
      const gun = clamp((facts.gunPrice - 1500) / 2000, -0.5, 1);
      const lost = facts.chance < 0.1 ? 1 : facts.chance < 0.16 ? 0.45 : facts.chance < 0.24 ? -0.35 : -1;
      return [
        { value: 0.55 * lost, good: 'O round está quase perdido', bad: 'O round ainda dá para ganhar' },
        { value: 0.3 * gun, good: whole ? 'As armas de vocês valem o próximo round' : 'Sua arma vale o próximo round', bad: whole ? 'As armas de vocês são baratas' : 'A sua arma é barata' },
        { value: facts.side === 't' && !facts.planted ? -0.12 : 0, good: '', bad: 'TR vivo sem plant não recebe do round' }
      ];
    }
  }
}

const NOISE = 0.16;
/** O que os fatos da cena somam ou tiram de uma opção, no máximo. */
const SCENE_MAX = 0.1;
/** No texto do resultado, o fato da cena passa na frente dos motivos de sempre do mesmo tamanho: é o que mudou neste round. */
const REASON_BOOST = 1.5;
/** A partir daqui o motivo pesa muito. */
const STRONG = 0.2;
/** Diferença de encaixe até a melhor opção: quase empate vale como certa; longe dela é escolha ruim. */
export const TIE = 0.06;
const FAR = { last: 0.2, middle: 0.5 };

/** Quanto cada opção encaixa no momento, e o motivo que a tela mostra. `whole` marca as que guardam a arma do time todo. */
export function weighOptions(situation: ClutchSituation, me: CallProfile, facts: MomentFacts, theirs: number, whole: boolean[] = []): OptionView[] {
  return situation.alternatives.map((alternative, index) => {
    const type = whole[index] ? 'save' : playTypeOf(alternative);
    const factors = factorsFor(type, me, whole[index] ? { ...facts, gunPrice: facts.teamGuns } : facts, theirs, whole[index]);
    const weight = factors.reduce((sum, factor) => sum + factor.value, 0);
    // Um desempate fixo por situação evita que a resposta vire fórmula decorada.
    // Nas situações novas quem desempata são os fatos da cena, do mesmo tamanho, e o resultado conta qual pesou.
    const noise = alternative.factors ? 0 : (createSeededRng(`${situation.id}:${index}:weigh`)() - 0.5) * NOISE;
    const scene = clamp((alternative.factors ?? []).reduce((sum, factor) => sum + factor.value, 0), -SCENE_MAX, SCENE_MAX);
    for (const { value, text } of alternative.factors ?? []) factors.push({ value: value * REASON_BOOST, good: text, bad: text });
    const plus = factors.filter((factor) => factor.value >= 0.05 && factor.good).sort((left, right) => right.value - left.value)[0];
    const minus = factors.filter((factor) => factor.value <= -0.05 && factor.bad).sort((left, right) => left.value - right.value)[0];
    const reasons: Reason[] = [
      ...(plus ? [{ text: plus.good, good: true, strong: plus.value >= STRONG }] : []),
      ...(minus ? [{ text: minus.bad!, good: false, strong: minus.value <= -STRONG }] : [])
    ];
    return { type, reasons, fit: weight + scene + noise + (alternative.offset ?? 0), ...(alternative.boost ? { boost: alternative.boost } : {}) };
  });
}

/** O nível que conta para aquela jogada: metade o seu overall, metade o que ela exige. */
export function levelFor(type: PlayType, me: CallProfile, facts: Pick<MomentFacts, 'awp' | 'kind'>): number {
  const together = 45 + me.bond * 0.5 + me.phase * 3;
  const need = type === 'team' ? (me.role === 'support' ? (together + me.support) / 2 : together)
    : type === 'read' ? (me.mental + me.clutch) / 2
      : type === 'duel' ? (facts.awp ? me.awp : me.role === 'entry' && facts.kind === 'open' ? (me.aim + me.entry) / 2 : me.aim) + me.form
        : type === 'safe' ? me.consistency : me.mental;
  return (me.overall + need) / 2;
}

/** Quanto o acerto vale por nível. O erro não cresce. */
export function levelImpact(level: number): number {
  const { low, mid, high, atLow, atMid, atHigh } = LEVEL_IMPACT;
  const value = level < mid ? atMid - ((mid - level) / (mid - low)) * (atMid - atLow) : atMid + ((level - mid) / (high - mid)) * (atHigh - atMid);
  return clamp(value, atLow * 0.8, atHigh * 1.1);
}

/** Quanto o acerto vale para a sua função naquela jogada. */
export function roleImpact(type: PlayType, me: Pick<CallProfile, 'role' | 'studied' | 'drilled'>, facts: MomentFacts): number {
  if (!me.role || type === 'save') return 1;
  const own = me.role === 'awper' && !facts.awp ? AWPER_NO_AWP : ROLE_IMPACT[me.role][type];
  const study = !me.studied || (type !== 'team' && type !== 'read') ? 1 : me.role === 'support' ? STUDY_IMPACT.support : STUDY_IMPACT.others;
  const drill = me.role !== 'awper' && rehearsed(type, me, facts) ? DRILL.impact : 1;
  return own * study * drill;
}

/** As opções da que mais cabe para a que menos cabe. */
export const ranking = (options: ReadonlyArray<{ fit: number }>): Array<0 | 1 | 2> =>
  options.map((_, index) => index as 0 | 1 | 2).sort((left, right) => options[right].fit - options[left].fit);

export interface CallVerdict {
  type: PlayType;
  profile: ClutchProfile;
  quality: ReadQuality;
  best: 0 | 1 | 2;
  worst: 0 | 1 | 2;
  /** Por que a escolha certa era a certa. */
  reason: string;
  /** Chance do round antes e depois da escolha. */
  before: number;
  after: number;
  /** O rival acertou a call dele e cortou parte do seu ganho. */
  answered: boolean;
  /** A jogada saiu na hora? Null quando não depende disso (dinheiro, timeout, guardar). */
  timing: Timing | null;
}

export interface JudgeInput {
  options: OptionView[];
  choice: 0 | 1 | 2;
  me: CallProfile;
  facts: MomentFacts;
  /** Força deles menos a de vocês. */
  rival: number;
  seed: string;
  /** Escolha de dinheiro: quem muda o round é a compra, não a chance. */
  money: boolean;
  /** Ninguém fica jogando o round: guarda todo mundo, ou você era o último. */
  givesUp: boolean;
  /** A opção é uma jogada (compra e timeout não têm hora certa). */
  timed?: boolean;
  /** Partida com mais escolhas: cada uma pesa menos, e o total do mapa fica igual. */
  weight?: number;
}

/** Julga a escolha e diz para onde ela leva a chance do round. */
export function judgeCall({ options, choice, me, facts, rival, seed, money, givesUp, timed = false, weight = 1 }: JudgeInput): CallVerdict {
  const order = ranking(options);
  const rank = order.indexOf(choice);
  const { type, fit, boost = { impact: 1, timing: 0 } } = options[choice];
  const gap = options[order[0]].fit - fit;
  const quality: ReadQuality = rank === 0 || gap < TIE ? 'good' : gap >= (rank === order.length - 1 ? FAR.last : FAR.middle) ? 'bad' : 'ok';
  const before = facts.chance;
  const replied = createSeededRng(`${seed}:reply`)() < replyChance(rival);
  const timing: Timing | null = !timed || money || type === 'save' ? null : createSeededRng(`${seed}:timing:${choice}`)() < onTime(type, me, facts, boost.timing) ? 'on' : 'off';
  let after = before;
  if (type === 'save' && facts.kind !== 'buy') after = before * (givesUp ? (clockFavour(facts) > 0.5 ? 0.6 : 0.04) : SAVE_KEEPS);
  else if (!money && type !== 'save') {
    const room = 4 * before * (1 - before);
    const base = quality === 'good' ? Math.min(MAX_GOOD_IMPACT, levelImpact(levelFor(type, me, facts)) * roleImpact(type, me, facts) * boost.impact) : quality === 'ok' ? CHOICE_OK : CHOICE_BAD;
    // O encaixe conta por si: a mesma jogada em time rende mais com entrosamento, mesmo sem ser a melhor das três.
    const planned = base + CHOICE_FIT * clamp(fit, -1, 1);
    // Fora da hora, o ganho some e o time ainda paga pelo passo em falso.
    const push = timing === 'off' ? Math.min(planned, 0) - TIMING_MISS : planned;
    after = clamp(before + weight * CHOICE_SWING * (push > 0 && replied ? push * REPLY_KEEPS : push) * room, 0.02, 0.98);
  }
  return {
    type, profile: PROFILE_OF[type], quality, best: order[0], worst: order[order.length - 1],
    reason: options[order[0]].reasons.find((reason) => reason.good)?.text ?? 'Era a jogada que mais cabia no momento', before, after,
    answered: replied && quality === 'good' && after > before, timing
  };
}
