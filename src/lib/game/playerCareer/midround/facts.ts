// src/lib/game/playerCareer/midround/facts.ts
// O que é verdade no instante em que o round para: lado, C4, relógio, vivos, armas, dinheiro e placar. As situações só
// aparecem quando os fatos batem com o que elas dizem (plays.ts), e as opções são julgadas por eles (odds.ts).
import type { BuyType, MapSide, Weapon } from '../../types';
import type { RoundContext } from '../decisions';
import type { Scene } from './scene';

/** Quando o round para: antes dele (compra), na abertura, no meio, com o tempo acabando ou com a C4 no chão. */
export type MomentKind = 'buy' | 'open' | 'mid' | 'clock' | 'planted';

export interface MomentFacts {
  kind: MomentKind;
  side: MapSide;
  planted: boolean;
  /** Segundo do round em que ele parou, e quanto falta: do relógio ou, com a C4 no chão, dela. */
  second: number;
  left: number;
  us: number;
  them: number;
  /** Você está vivo? */
  alive: boolean;
  /** Suas kills no round até aqui, e de quem foram a primeira e a última. */
  myKills: number;
  first: 'me' | 'us' | 'them' | null;
  last: 'me' | 'us' | 'them' | null;
  /** O entry do seu time já caiu. */
  entryDown: boolean;
  gun: Weapon | null;
  /** Nome da arma na sua mão, para a tela. */
  gunModel: string;
  gunPrice: number;
  /** Preço médio das armas boas do seu time que ainda estão vivas (0 sem nenhuma). */
  teamGuns: number;
  armor: boolean;
  defuser: boolean;
  money: number;
  /** Você tem a única arma boa do time. */
  soloRifle: boolean;
  /** A sua arma veio de drop, ou do chão. */
  dropped: boolean;
  picked: boolean;
  /** Algum parceiro sem dinheiro para a própria arma. */
  poorMate: boolean;
  awp: boolean;
  mateAwp: boolean;
  theirAwp: boolean;
  /** AWP largada por um parceiro ou por eles. */
  awpDown: boolean;
  theirAwpDown: boolean;
  ourBuy: BuyType | null;
  theirBuy: BuyType | null;
  score: RoundContext;
  /** Não existe round seguinte para guardar: fim de half ou match point contra. */
  noTomorrow: boolean;
  decisive: boolean;
  timeoutLeft: boolean;
  afterTimeout: boolean;
  /** Você foi a primeira morte do round passado. */
  diedFirst: boolean;
  /** Sua média de kills por round no mapa, e a do AWPer deles e do seu entry (null cedo demais). */
  myPace: number | null;
  theirAwpPace: number | null;
  entryPace: number | null;
  /** A sua última escolha neste mapa foi ruim. */
  badCall: boolean;
  /** Dinheiro do time em dúvida: dá para forçar, dá para guardar. */
  doubt: boolean;
  /** Chance do seu time no round agora (0 a 1), pela força e pelo que está na tela. */
  chance: number;
  /** A cena do round (scene.ts): bomb, posição, C4, granadas e vida. Só existe com o round em andamento. */
  scene?: Scene;
}
