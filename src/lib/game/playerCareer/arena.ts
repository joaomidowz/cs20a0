// src/lib/game/playerCareer/arena.ts
// O que acontece dentro da arena: o problema no seu PC (5 segundos para reagir), a pausa técnica, o intervalo entre mapas,
// o barulho da torcida e o dia de mídia. A hora de cada um sai da seed e a sua resposta fica no dia da série
// (DayLog.arena): recarregar repete o mesmo momento com a mesma resposta, sem perguntar de novo.
import { createSeededRng } from '../simulation';
import type { LiveSeriesState } from '../online/live-series';
import type { TeamSide } from '../types';
import { BOO_AT, hostCountry, lovedIn } from './crowd';
import { sceneOrgById } from './data';
import type { PlayerCareerState } from './engine';
import type { CareerDesk } from './midround/desk';
import type { MapState } from '../rounds';

type Text = readonly [pt: string, en: string, es: string];

export type MomentKind = 'pc' | 'pause' | 'break';
export type PcProblem = 'mouse' | 'fone' | 'trava' | 'tela' | 'aviso';
export type PcFix = 'trocar' | 'pausa' | 'seguir';
export type PausePick = 'aquecido' | 'round' | 'leve';
export type BreakPick = 'comer' | 'rever' | 'aquecer';
export type NoisePick = 'alto' | 'baixo';
export type MediaTone = 'serio' | 'brincalhao' | 'provocador';
export type MediaPose = 'bracos' | 'camera' | 'time';
export type Reaction = 'good' | 'ok' | 'bad' | 'slow';

/** O que já aconteceu nesta série: a chave é "pc:1:7" (momento, mapa, round); o valor é a escolha ('-' é sem resposta). */
export interface ArenaLog { picks?: Record<string, string>; noise?: NoisePick; sign?: import('./fanDay').SignPick; media?: { tone: MediaTone; pose: MediaPose } }

/** Chance por mapa. No máximo um dos dois no campeonato inteiro, e nenhum se o dia já teve problema de PC. */
export const PC_CHANCE = 0.03;
export const PAUSE_CHANCE = 0.02;
export const PC_SECONDS = 5;
/** Quanto a chance do round anda e por quantos rounds. O teto do motor (MAX_ROUND_PUSH) continua valendo por cima. */
export const PC_LIFT: Record<Reaction, { lift: number; rounds: number }> = {
  good: { lift: 0.015, rounds: 2 }, ok: { lift: -0.02, rounds: 2 }, bad: { lift: -0.04, rounds: 3 }, slow: { lift: -0.05, rounds: 3 }
};
export const PAUSE_LIFT = { good: { lift: 0.025, rounds: 3 }, ok: { lift: 0.01, rounds: 2 } };
export const BREAK: Record<BreakPick, { lift: number; rounds: number; fatigue: number }> = {
  comer: { lift: 0, rounds: 0, fatigue: -3 }, rever: { lift: 0.015, rounds: 8, fatigue: 0 }, aquecer: { lift: 0.035, rounds: 3, fatigue: 1 }
};

/** Cada problema tem um jeito certo de resolver. */
const PC_BEST: Record<PcProblem, PcFix> = { mouse: 'trocar', fone: 'trocar', trava: 'pausa', tela: 'pausa', aviso: 'seguir' };
/** E um que piora tudo; o que sobra só atrapalha um pouco. */
const PC_WORST: Record<PcProblem, PcFix> = { mouse: 'seguir', fone: 'seguir', trava: 'seguir', tela: 'trocar', aviso: 'pausa' };
export const reactionOf = (problem: PcProblem, fix: string): Reaction => (fix === '-' ? 'slow' : fix === PC_BEST[problem] ? 'good' : fix === PC_WORST[problem] ? 'bad' : 'ok');

export interface Moment { kind: MomentKind; key: string; map: number; round: number; problem?: PcProblem; best?: PausePick }

const PROBLEMS: PcProblem[] = ['mouse', 'fone', 'trava', 'tela', 'aviso'];
/** Quando este mapa para, se parar: do round 4 ao 18, longe do pistol e do fim. */
export function planOf(seed: string, map: number): { kind: 'pc' | 'pause'; round: number; problem: PcProblem } | null {
  const rng = createSeededRng(`${seed}:arena:${map}`);
  const roll = rng();
  if (roll >= PC_CHANCE + PAUSE_CHANCE) return null;
  return { kind: roll < PC_CHANCE ? 'pc' : 'pause', round: 4 + Math.floor(rng() * 15), problem: PROBLEMS[Math.floor(rng() * PROBLEMS.length)] };
}

const wins = (map: MapState, side: TeamSide) => map.rounds.map((round, index) => round[side] > (map.rounds[index - 1]?.[side] ?? 0));
/** Na pausa técnica a boa escolha depende do jogo: quem vem ganhando não pode esfriar, quem vem apanhando precisa respirar. */
export function bestInPause(map: MapState, side: TeamSide): PausePick {
  const last = wins(map, side).slice(-3);
  return last.length === 3 && last.every(Boolean) ? 'aquecido' : last.length === 3 && !last.some(Boolean) ? 'leve' : 'round';
}

/**
 * O momento de agora: só entre um round e outro, com você jogando. `spent`: este campeonato já teve problema de PC ou
 * pausa técnica. Devolve também o que já foi respondido (`answered`), que volta sozinho depois de recarregar.
 */
export function momentNow(series: LiveSeriesState, table: { desk: CareerDesk; map: MapState } | null, seed: string, log: ArenaLog | undefined, spent: boolean, geared = false): { moment: Moment; answered: string | null } | null {
  if (series.phase === 'finished' || !table?.desk.meId || table.map.finished || table.map.draft) return null;
  const { desk, map } = table;
  const index = series.current?.index ?? 0;
  const played = map.rounds.length;
  const find = (moment: Moment) => ({ moment, answered: log?.picks?.[moment.key] ?? null });
  if (index > 0 && played === 0) return find({ kind: 'break', key: `break:${index}`, map: index, round: 0 });
  const plan = planOf(seed, index);
  if (!plan || played !== plan.round) return null;
  const key = `${plan.kind}:${index}:${plan.round}`;
  if (spent && !log?.picks?.[key]) return null;
  // Setup novo: mouse e fone são seus e não falham.
  if (geared && plan.kind === 'pc' && (plan.problem === 'mouse' || plan.problem === 'fone') && !log?.picks?.[key]) return null;
  return find(plan.kind === 'pc' ? { kind: 'pc', key, map: index, round: played, problem: plan.problem } : { kind: 'pause', key, map: index, round: played, best: bestInPause(map, desk.mine) });
}

/** Já teve problema de PC ou pausa técnica neste campeonato? */
export const arenaSpent = (days: ReadonlyArray<{ arena?: ArenaLog; occ?: { kind: string } }>): boolean =>
  days.some((day) => day.occ?.kind === 'gear' || day.occ?.kind === 'borrow' || Object.keys(day.arena?.picks ?? {}).some((key) => !key.startsWith('break')));

/** Põe a resposta no jogo. Na pausa técnica o embalo dos dois esfria; o seu só fica se você manteve o time aquecido. */
export function playMoment(table: { desk: CareerDesk; map: MapState }, moment: Moment, pick: string): { reaction: Reaction; fatigue: number; bond: number } {
  const { desk, map } = table;
  if (moment.kind === 'break') {
    const effect = BREAK[pick as BreakPick];
    if (effect?.lift) desk.setMood(map, effect.lift, effect.rounds);
    return { reaction: 'good', fatigue: effect?.fatigue ?? 0, bond: 0 };
  }
  if (moment.kind === 'pause') {
    const good = pick === moment.best;
    if (desk.run && !(desk.run.side === desk.mine && pick === 'aquecido')) desk.run = null;
    if (pick !== '-') desk.setMood(map, PAUSE_LIFT[good ? 'good' : 'ok'].lift, PAUSE_LIFT[good ? 'good' : 'ok'].rounds);
    return { reaction: good ? 'good' : 'ok', fatigue: 0, bond: pick === 'leve' ? 1 : 0 };
  }
  const reaction = reactionOf(moment.problem!, pick);
  desk.setMood(map, PC_LIFT[reaction].lift, PC_LIFT[reaction].rounds);
  return { reaction, fatigue: 0, bond: 0 };
}

// ── O barulho ────────────────────────────────────────────────────────────────────────────────────────────────────
export type Noise = 'casa' | 'vaia' | 'contra' | 'neutra';
/** De que lado está a arena do mata-mata. Null fora de campeonato com torcida. */
export function noiseOf(state: PlayerCareerState, eventIndex: number, phase: string, againstId: string): Noise | null {
  const entry = state.calendar?.[eventIndex];
  if (!entry || (entry.tier !== 'Major' && entry.tier !== 'S') || !['quarterfinal', 'semifinal', 'thirdPlace', 'final'].includes(phase)) return null;
  const host = hostCountry(entry.location);
  if (!host) return null;
  if ((state.reputation ?? 50) <= BOO_AT) return 'vaia';
  if (host === state.country || host === sceneOrgById.get(state.orgId)?.country) return 'casa';
  return host === sceneOrgById.get(againstId)?.country ? 'contra' : lovedIn(state, host) ? 'casa' : 'neutra';
}
/** Fone no máximo corta a torcida, a favor ou contra; abrir o fone traz ela para o jogo. */
export const NOISE: Record<NoisePick, Record<Noise, number>> = {
  alto: { casa: -0.3, vaia: 0.3, contra: 0.3, neutra: 0.1 }, baixo: { casa: 0.3, vaia: -0.3, contra: -0.3, neutra: 0 }
};
export const noiseEdge = (noise: Noise | null | undefined, pick: NoisePick | undefined): number => (noise && pick ? NOISE[pick][noise] : 0);

// ── Dia de mídia ─────────────────────────────────────────────────────────────────────────────────────────────────
/** `fame` em unidades de fãs do nível do seu time; `trait` puxa o hexágono (o mesmo caminho da entrevista). */
export const MEDIA_TONE: Record<MediaTone, { fame: number; morale: number; bond: number }> = {
  serio: { fame: 0.3, morale: 1, bond: 0 }, brincalhao: { fame: 0.7, morale: 0, bond: 1 }, provocador: { fame: 1.2, morale: 0, bond: 0 }
};
export const MEDIA_POSE: Record<MediaPose, { fame: number; morale: number; bond: number }> = {
  bracos: { fame: 0, morale: 1, bond: 0 }, camera: { fame: 0.4, morale: 0, bond: 0 }, time: { fame: 0, morale: 0, bond: 1 }
};

// ── Textos ───────────────────────────────────────────────────────────────────────────────────────────────────────
export const PC_TEXT: Record<PcProblem, { title: Text; text: Text; why: Text }> = {
  mouse: { title: ['O mouse morreu', 'Your mouse died', 'El mouse murió'], text: ['A luz apagou e a mira não anda.', 'The light went out and your aim is stuck.', 'Se apagó la luz y la mira no se mueve.'], why: ['Mouse reserva resolve em segundos.', 'A spare mouse fixes it in seconds.', 'Un mouse de repuesto lo resuelve en segundos.'] },
  fone: { title: ['O fone ficou mudo', 'Your headset went silent', 'El headset quedó mudo'], text: ['Você não ouve passo nem call.', 'No footsteps, no calls.', 'No oyes pasos ni calls.'], why: ['Era o fone: trocar era o mais rápido.', 'It was the headset: swapping was the fastest fix.', 'Era el headset: cambiarlo era lo más rápido.'] },
  trava: { title: ['O jogo está travando', 'The game is stuttering', 'El juego se traba'], text: ['O FPS caiu e cada duelo vira slide.', 'FPS tanked and every duel is a slideshow.', 'Bajaron los FPS y cada duelo va a tirones.'], why: ['É o PC, não o periférico: só o técnico resolve.', 'It is the PC, not your gear: only the tech can fix it.', 'Es la PC, no el periférico: solo el técnico lo arregla.'] },
  tela: { title: ['A tela apagou', 'Your screen went black', 'Se apagó la pantalla'], text: ['O som continua, a imagem não.', 'The sound is on, the picture is not.', 'El sonido sigue, la imagen no.'], why: ['Sem imagem não tem round: pausa na hora.', 'No picture, no round: call the pause right away.', 'Sin imagen no hay ronda: pausa de inmediato.'] },
  aviso: { title: ['Apareceu um aviso na tela', 'A pop-up on your screen', 'Apareció un aviso en la pantalla'], text: ['O jogo segue rodando atrás dele.', 'The game is still running behind it.', 'El juego sigue corriendo detrás.'], why: ['Era só fechar e jogar.', 'You just had to close it and play.', 'Solo había que cerrarlo y jugar.'] }
};
export const PC_FIXES: Array<{ key: PcFix; text: Text }> = [
  { key: 'trocar', text: ['Trocar o periférico', 'Swap the gear', 'Cambiar el periférico'] },
  { key: 'pausa', text: ['Pedir pausa pro juiz', 'Ask the ref for a pause', 'Pedir pausa al juez'] },
  { key: 'seguir', text: ['Seguir jogando', 'Keep playing', 'Seguir jugando'] }
];
export const PC_RESULT: Record<Reaction, Text> = {
  good: ['Reagiu bem. Você nem saiu do jogo.', 'Good reaction. You never left the game.', 'Buena reacción. Ni saliste del juego.'],
  ok: ['Resolveu, mas demorou. Os próximos rounds pesam um pouco.', 'Fixed, but it took a while. The next rounds are a bit harder.', 'Resuelto, pero tardó. Las próximas rondas pesan un poco.'],
  bad: ['Piorou. Os próximos rounds ficam mais difíceis.', 'It got worse. The next rounds are harder.', 'Empeoró. Las próximas rondas son más difíciles.'],
  slow: ['Você travou. Os próximos rounds ficam bem mais difíceis.', 'You froze. The next rounds are much harder.', 'Te quedaste helado. Las próximas rondas son mucho más difíciles.']
};
export const PAUSE_PICKS: Array<{ key: PausePick; text: Text; hint: Text }> = [
  { key: 'aquecido', text: ['Manter o time aquecido', 'Keep the team warm', 'Mantener al equipo caliente'], hint: ['Segura o embalo', 'Holds your momentum', 'Conserva el envión'] },
  { key: 'round', text: ['Combinar o próximo round', 'Plan the next round', 'Planear la próxima ronda'], hint: ['Bom em jogo parelho', 'Good in a close game', 'Bueno en partido parejo'] },
  { key: 'leve', text: ['Aliviar o clima', 'Lighten the mood', 'Aliviar el ambiente'], hint: ['Bom para quem está apanhando', 'Good when you are getting beaten', 'Bueno si los están superando'] }
];
export const BREAK_PICKS: Array<{ key: BreakPick; text: Text; hint: Text }> = [
  { key: 'comer', text: ['Comer e respirar', 'Eat and breathe', 'Comer y respirar'], hint: ['Cansaço −3', 'Fatigue −3', 'Cansancio −3'] },
  { key: 'rever', text: ['Rever o mapa com o coach', 'Review the map with the coach', 'Repasar el mapa con el coach'], hint: ['Ajuda um pouco no primeiro half', 'Helps a little through the first half', 'Ayuda un poco en la primera mitad'] },
  { key: 'aquecer', text: ['Aquecer a mão', 'Warm up your aim', 'Calentar la mano'], hint: ['Ajuda mais nos 3 primeiros rounds, cansaço +1', 'Helps more in the first 3 rounds, fatigue +1', 'Ayuda más en las 3 primeras rondas, cansancio +1'] }
];
export const NOISE_TEXT: Record<Noise, Text> = {
  casa: ['A arena está com vocês.', 'The arena is on your side.', 'La arena está con ustedes.'], vaia: ['A arena vai vaiar você.', 'The arena will boo you.', 'La arena te va a abuchear.'],
  contra: ['Eles jogam em casa, a arena é deles.', 'They are at home, the arena is theirs.', 'Ellos juegan en casa, la arena es suya.'], neutra: ['Arena cheia e dividida.', 'A full, split arena.', 'Arena llena y dividida.']
};
export const NOISE_PICKS: Array<{ key: NoisePick; text: Text }> = [
  { key: 'alto', text: ['Ruído branco alto', 'Loud white noise', 'Ruido blanco fuerte'] }, { key: 'baixo', text: ['Deixar a torcida entrar', 'Let the crowd in', 'Dejar entrar a la afición'] }
];
export const TONES: Array<{ key: MediaTone; text: Text }> = [
  { key: 'serio', text: ['Sério', 'Serious', 'Serio'] }, { key: 'brincalhao', text: ['Brincalhão', 'Playful', 'Bromista'] }, { key: 'provocador', text: ['Provocador', 'Cocky', 'Provocador'] }
];
export const POSES: Array<{ key: MediaPose; text: Text }> = [
  { key: 'bracos', text: ['Braços cruzados', 'Arms crossed', 'Brazos cruzados'] }, { key: 'camera', text: ['Apontando pra câmera', 'Pointing at the camera', 'Señalando a la cámara'] }, { key: 'time', text: ['Abraçado com o time', 'Arm in arm with the team', 'Abrazado al equipo'] }
];
