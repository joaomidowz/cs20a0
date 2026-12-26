// src/lib/game/playerCareer/midround/known.ts
// O que a tela mostra antes da escolha: só fatos (as suas habilidades, o entrosamento, o nível deles, o dinheiro). Nada diz
// qual opção é a melhor: juntar as peças é o jogo.
import type { MomentFacts } from './facts';
import type { Language } from '../../types';
import { say, sayMoney } from './lang';
import type { CallProfile } from './odds';

export interface Known { label: string; value: string }

const level = (value: number) => String(Math.round(value));

export interface KnownMoney { ours: number; theirs: number; /** O que cada um do time terá se perder este round. */ next: number }

/** Pergunta de dinheiro do IGL: só carteira (por jogador). Nas outras: você, o time e eles. */
export function knownFacts(me: CallProfile, facts: MomentFacts, theirs: number, purse: KnownMoney | null, pause: boolean, language: Language = 'pt-BR'): Known[] {
  return factsOf(me, facts, theirs, purse, pause, (value) => sayMoney(Math.round(value / 50) * 50, language)).map(({ label, value }) => ({ label: say(label, language), value: say(value, language) }));
}

function factsOf(me: CallProfile, facts: MomentFacts, theirs: number, purse: KnownMoney | null, pause: boolean, money: (value: number) => string): Known[] {
  if (purse) {
    return [
      { label: 'Seu time', value: money(purse.ours) },
      { label: 'Time deles', value: money(purse.theirs) },
      { label: 'Se perder este', value: money(purse.next) },
      { label: 'Perdidos seguidos', value: String(facts.score.lossStreak) }
    ];
  }
  const inside = facts.kind !== 'buy';
  const ghost = inside && !facts.alive;
  const list: Known[] = ghost
    ? [{ label: 'Seu comando', value: level(me.igl) }]
    : [
      facts.awp ? { label: 'Sua AWP', value: level(me.awp) } : { label: 'Sua Mira', value: level(me.aim) },
      { label: 'Seu Mental', value: level(me.mental) },
      ...(inside && facts.us <= 2 ? [{ label: 'Seu Clutch', value: level(me.clutch) }] : [])
    ];
  if (!inside || facts.us > 1) list.push({ label: 'Entrosamento', value: level(me.bond) });
  list.push({ label: 'Nível deles', value: level(theirs) });
  if (pause) list.push({ label: 'Perdidos seguidos', value: String(facts.score.lossStreak) });
  // O estado do dia só entra quando foge do normal, e o que atrapalha vem antes: cabem 5 numa fileira do celular.
  if (!me.speaks && !(inside && facts.us <= 1)) list.push({ label: 'Idioma do time', value: 'não fala' });
  if (!ghost && me.fatigue >= 45) list.push({ label: 'Cansaço', value: me.fatigue >= 70 ? 'alto' : 'médio' });
  if (me.phase && !(inside && facts.us <= 1)) list.push({ label: 'Fase do time', value: me.phase > 0 ? 'alta' : 'baixa' });
  if (!ghost && Math.abs(me.form) >= 2) list.push({ label: 'Sua fase', value: me.form > 0 ? 'boa' : 'ruim' });
  return list.slice(0, 5);
}
