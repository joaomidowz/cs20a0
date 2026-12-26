// src/lib/game/playerCareer/stance.ts
// Fora do treino: toda semana, três cartas que não gastam bloco nem cansam, e você faz até duas. Cada uma puxa um dos seis jeitos de ser
// (estudioso, arrogante, influencer, festeiro, parceiro, caseiro), que formam um hexágono: puxar um lado afasta o oposto e
// os outros esfriam devagar. O seu perfil são os dois lados mais fortes ("Influencer arrogante"), e ele muda um pouco o que
// cada campeonato deixa. Nada aqui dá habilidade nem conta como treino, e a tela mostra tudo o que muda.
import { createSeededRng } from '../simulation';
import { applyEffects, type AgendaChip, type AgendaEffects } from './agenda';
import { orgOf, type PlayerCareerState } from './engine';
import { lifeOf, livesAbroad } from './life';
import { entryKind } from './qualifiers';
import { trainingWindowOf } from './squad';

/** Os seis lados na ordem do hexágono, a partir do topo no sentido do relógio: cada um fica de frente para o seu oposto. */
export const TRAITS = ['estudioso', 'arrogante', 'influencer', 'festeiro', 'parceiro', 'caseiro'] as const;
export type Trait = (typeof TRAITS)[number];
export const TRAIT_LABEL: Record<Trait, string> = { estudioso: 'Estudioso', arrogante: 'Arrogante', influencer: 'Influencer', festeiro: 'Festeiro', parceiro: 'Parceiro', caseiro: 'Caseiro' };
export const oppositeOf = (trait: Trait): Trait => TRAITS[(TRAITS.indexOf(trait) + 3) % TRAITS.length];

export interface StanceCard {
  id: string;
  trait: Trait;
  title: string;
  effects: AgendaEffects;
  /** Confiança do coach. */
  coach?: number;
  /** Saudade de casa (negativo alivia). */
  homesick?: number;
  /** O que você ouve depois. */
  line: string;
  /** Só morando fora ou só em casa, com time de verdade, com um número de fãs ou com título na carreira. */
  needs?: { away?: boolean; org?: boolean; fame?: number; title?: boolean };
}

const C = (trait: Trait, id: string, title: string, effects: AgendaEffects, line: string, extra: Pick<StanceCard, 'coach' | 'homesick' | 'needs'> = {}): StanceCard => ({ id: `${trait}-${id}`, trait, title, effects, line, ...extra });
const ORG = { needs: { org: true } };

export const STANCE_CARDS: StanceCard[] = [
  C('estudioso', 'erros', 'Anotar os erros', { mind: 1 }, 'O caderno encheu. O coach pediu para ver.', { coach: 2 }),
  C('estudioso', 'primeiro', 'Chegar antes de todos', { mind: 1 }, 'Servidor ligado e você já aquecido.', { coach: 2 }),
  C('estudioso', 'perguntar', 'Perguntar o que falta', { mind: 1 }, 'A lista foi maior do que você queria, e ele gostou da pergunta.', { coach: 3, ...ORG }),
  C('estudioso', 'celular', 'Desligar o celular à noite', { mind: 1, pressure: -3 }, 'Uma noite inteira sem ler comentário.'),
  C('estudioso', 'final', 'Rever uma final antiga', { mind: 1, morale: 1 }, 'Você pausou no mesmo round por vinte minutos.', { coach: 1 }),
  C('estudioso', 'rotina', 'Rotina de sono', { mind: 1, pressure: -2 }, 'Uma semana inteira dormindo na mesma hora.', { coach: 1 }),
  C('estudioso', 'livro', 'Ler sobre mentalidade', { mind: 1, pressure: -2 }, 'Você sublinhou metade do livro.'),
  C('estudioso', 'posicao', 'Estudar a sua posição', { mind: 1 }, 'Três ideias novas para testar no treino.', { coach: 2 }),

  C('arrogante', 'melhor', 'Dizer que é o melhor', { morale: 2, team: -1 }, 'Você acredita nisso. O elenco ouviu.', ORG),
  C('arrogante', 'atraso', 'Chegar atrasado no treino', { morale: 2 }, 'Ninguém falou nada, e o coach anotou.', { coach: -3, ...ORG }),
  C('arrogante', 'critico', 'Responder as críticas', { fame: 200, morale: 1, pressure: 3 }, 'Você ganhou a discussão e mais gente contra.'),
  C('arrogante', 'calls', 'Discutir a call do IGL', { morale: 2, team: -1 }, 'Você jogou do seu jeito. O IGL ficou quieto.', ORG),
  C('arrogante', 'numero', 'Prometer ser o número 1', { fame: 250, morale: 1, pressure: 4 }, 'Agora todo mundo vai cobrar.'),
  C('arrogante', 'camarote', 'Entrada de estrela', { fame: 200, morale: 1 }, 'Óculos escuros, segurança e foto com todo mundo.', { needs: { fame: 5000 } }),
  C('arrogante', 'taca', 'Lembrar do seu título', { morale: 2, team: -1 }, 'Pela terceira vez na mesma semana.', { needs: { title: true } }),
  C('arrogante', 'autografo', 'Treinar o autógrafo', { morale: 2 }, 'Ficou bonito. Falta alguém pedir.'),
  C('arrogante', 'ranking', 'Reclamar do ranking', { fame: 200, pressure: 2 }, 'A torcida concordou. O site não mudou nada.'),

  C('influencer', 'ace', 'Postar o seu melhor ace', { fame: 300 }, 'O clipe rodou a semana inteira.'),
  C('influencer', 'bastidor', 'Gravar os bastidores', { fame: 300, team: 1 }, 'O elenco entrou na brincadeira.', { coach: -1, ...ORG }),
  C('influencer', 'perguntas', 'Caixa de perguntas', { fame: 250, morale: 1 }, 'Metade das perguntas era sobre a sua mira.'),
  C('influencer', 'setup', 'Mostrar o seu setup', { fame: 250, morale: 1 }, 'Todo mundo quis saber do mouse.'),
  C('influencer', 'meme', 'Meme da semana', { fame: 300, pressure: 1 }, 'Você virou figurinha e postou a figurinha.'),
  C('influencer', 'collab', 'Gravar com outro criador', { fame: 350 }, 'O público dele conheceu você.', { coach: -1 }),
  C('influencer', 'foto', 'Fazer um ensaio de fotos', { fame: 250, morale: 1 }, 'A foto nova já está em todo perfil.'),
  C('influencer', 'trofeu', 'Foto com o troféu', { fame: 400 }, 'A sua foto mais curtida até hoje.', { needs: { title: true } }),

  C('festeiro', 'churrasco', 'Churrasco com os amigos', { morale: 2, pressure: -3 }, 'Ninguém perguntou de campeonato.', { coach: -1 }),
  C('festeiro', 'show', 'Ir a um show', { morale: 2, pressure: -3 }, 'Você perdeu a voz e ganhou a semana.', { coach: -1 }),
  C('festeiro', 'karaoke', 'Karaokê com o elenco', { morale: 1, team: 1 }, 'O AWPer canta melhor do que atira.', { coach: -1, ...ORG }),
  C('festeiro', 'aniversario', 'Aniversário de um amigo', { morale: 2, pressure: -2 }, 'Você foi o último a sair.', { coach: -1 }),
  C('festeiro', 'praia', 'Fim de semana na praia', { morale: 2, pressure: -4 }, 'Voltou queimado de sol e de bom humor.', { coach: -2 }),
  C('festeiro', 'festival', 'Festival com a galera', { morale: 2, pressure: -3 }, 'Dois dias de música e nenhum treino.', { coach: -2 }),
  C('festeiro', 'casa', 'Chamar todos para casa', { morale: 2, pressure: -2 }, 'O vizinho reclamou uma vez só.', { coach: -1 }),
  C('festeiro', 'estadio', 'Ir ao estádio', { morale: 2, pressure: -2 }, 'Gritou mais do que em final de Major.'),

  C('parceiro', 'novato', 'Ajudar o mais novo', { team: 1, mind: 1 }, 'Ele aprendeu a smoke e você ganhou um amigo.', ORG),
  C('parceiro', 'credito', 'Dividir o crédito', { team: 1, morale: 1 }, 'Você citou os quatro parceiros antes de falar de você.'),
  C('parceiro', 'desculpa', 'Assumir uma call errada', { team: 1 }, 'O round foi culpa sua e você disse isso primeiro.', { coach: 1 }),
  C('parceiro', 'almoco', 'Pagar o almoço do elenco', { team: 1, morale: 1 }, 'Todo mundo pediu sobremesa.'),
  C('parceiro', 'ouvir', 'Ouvir quem está mal', { team: 1, mind: 1 }, 'Ele só precisava falar.'),
  C('parceiro', 'arma', 'Dropar sem pedirem', { team: 1 }, 'Pequeno, e o time inteiro reparou.', { coach: 1 }),
  C('parceiro', 'defender', 'Defender o time', { team: 1, pressure: 2 }, 'Você tomou a bronca no lugar deles.'),
  C('parceiro', 'carona', 'Dar carona ao treino', { team: 1, morale: 1 }, 'A melhor call do dia saiu no carro.'),

  C('caseiro', 'ligar', 'Ligar para casa', { morale: 2, mind: 2 }, 'Meia hora no telefone e a semana ficou mais leve.', { homesick: -8 }),
  C('caseiro', 'almoco', 'Almoço em família', { morale: 2, mind: 2 }, 'Mesa cheia e ninguém falou de CS.', { needs: { away: false } }),
  C('caseiro', 'video', 'Vídeo com os avós', { morale: 2, mind: 2 }, 'Eles não entendem o jogo, mas viram todas as partidas.', { homesick: -8 }),
  C('caseiro', 'irmao', 'Jogar com o irmão', { morale: 2, mind: 1 }, 'Ele perdeu todas e pediu revanche.', { homesick: -4 }),
  C('caseiro', 'demo', 'Mostrar o jogo em casa', { morale: 2, mind: 2 }, 'Você explicou o que é um clutch umas cinco vezes.'),
  C('caseiro', 'receita', 'Comida de casa', { morale: 2, mind: 2 }, 'Não ficou igual, mas matou a saudade.', { homesick: -10, needs: { away: true } }),
  C('caseiro', 'visita', 'Receber a família', { morale: 2, mind: 2 }, 'Eles viram onde você mora e foram embora tranquilos.', { homesick: -14, needs: { away: true } }),
  C('caseiro', 'grupo', 'Grupo da família', { morale: 2, mind: 2 }, 'Quarenta mensagens, todas de torcida.'),
  C('caseiro', 'ferias', 'Férias em família', { morale: 2, mind: 1 }, 'Já tem data e destino. Falta só a folga.')
];
export const STANCE_BY_ID = new Map(STANCE_CARDS.map((card) => [card.id, card]));

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));
/** Uma escolha soma 20 no lado dela, tira 10 do oposto e 2 dos outros: a segunda do mesmo lado já põe ele no perfil. */
export const TRAIT_STEP = 20;
export const traitsOf = (state: PlayerCareerState): Record<Trait, number> => Object.fromEntries(TRAITS.map((trait) => [trait, state.traits?.[trait] ?? 0])) as Record<Trait, number>;

/** Puxa um lado do hexágono. A entrevista também usa, com um passo menor e sem esfriar os outros. */
export function pullTrait(state: PlayerCareerState, trait: Trait, step = TRAIT_STEP, cool = 2): PlayerCareerState {
  const now = traitsOf(state);
  const against = oppositeOf(trait);
  return { ...state, traits: Object.fromEntries(TRAITS.map((key) => [key, clamp(now[key] + (key === trait ? step : key === against ? -step / 2 : -cool))])) as Record<Trait, number> };
}

/** A partir daqui o lado aparece no seu perfil; e a partir daqui ele pesa em dobro. */
export const TRAIT_SHOWS = 25;
export const TRAIT_STRONG = 60;
interface TraitEffect { fans?: number; coach?: number; morale?: number; mind?: number; pressure?: number; homesick?: number }
/** O que cada lado do seu perfil faz por campeonato (em dobro quando é forte). `fans`: parte a mais dos fãs que ele deu. */
const PER_EVENT: Record<Trait, TraitEffect> = {
  estudioso: { coach: 1 },
  arrogante: { fans: 0.1, coach: -1 },
  influencer: { fans: 0.15, pressure: 1 },
  festeiro: { morale: 1, coach: -1 },
  parceiro: { pressure: -2 },
  caseiro: { mind: 1, homesick: -2 }
};

export interface StanceProfile { label: string; traits: Trait[]; effect: Required<TraitEffect>; text: string }
const signed = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(value)}`;
/** O seu perfil: os dois lados mais fortes, do maior para o menor ("Influencer arrogante"). */
export function profileOf(state: PlayerCareerState): StanceProfile {
  const values = traitsOf(state);
  const traits = TRAITS.filter((trait) => values[trait] >= TRAIT_SHOWS).sort((a, b) => values[b] - values[a]).slice(0, 2);
  const effect: Required<TraitEffect> = { fans: 0, coach: 0, morale: 0, mind: 0, pressure: 0, homesick: 0 };
  for (const trait of traits) {
    for (const [key, value] of Object.entries(PER_EVENT[trait]) as Array<[keyof TraitEffect, number]>) effect[key] += value * (values[trait] >= TRAIT_STRONG ? 2 : 1);
  }
  const parts = [
    effect.fans ? `${signed(Math.round(effect.fans * 100))}% de fãs novos` : '', effect.coach ? `${signed(effect.coach)} de confiança do coach` : '', effect.morale ? `${signed(effect.morale)} de moral` : '',
    effect.mind ? `${signed(effect.mind)} de fase mental` : '', effect.pressure ? `${signed(effect.pressure)} de pressão` : '', effect.homesick ? `${signed(effect.homesick)} de saudade` : ''
  ].filter(Boolean);
  const label = traits.length ? traits.map((trait, index) => (index ? TRAIT_LABEL[trait].toLowerCase() : TRAIT_LABEL[trait])).join(' ') : 'Sem perfil ainda';
  const text = parts.length ? `Por campeonato: ${parts.join(', ')}.` : traits.length ? 'Um lado compensa o outro: nada muda por campeonato.' : 'As suas escolhas fora do treino formam o seu perfil.';
  return { label, traits, effect, text };
}

const available = (state: PlayerCareerState, card: StanceCard): boolean => {
  const needs = card.needs;
  if (!needs) return true;
  const org = orgOf(state.orgId, state) as { region?: string };
  if (needs.away !== undefined && livesAbroad(state, org.region) !== needs.away) return false;
  if (needs.org && state.orgId === 'lan-house') return false;
  if (needs.fame && (state.fame ?? 0) < needs.fame) return false;
  return !needs.title || state.history.some((log) => log.titles > 0) || Boolean(state.calendar?.some((entry) => entry.result?.placement === 'Campeão'));
};

/** Os três lados desta semana: um de cada par de opostos. Na semana seguinte vêm os outros três, então todo lado aparece a
 *  cada duas semanas. */
function traitsOfWeek(state: PlayerCareerState, window: string): Trait[] {
  const index = Number(window.split(':')[1]);
  const place = (state.calendar ?? []).filter((entry) => entryKind(entry) === 'event' && entry.index < index).length;
  const rng = createSeededRng(`${state.seed}:perfil:${state.seasonNumber}:${Math.floor(place / 2)}`);
  return TRAITS.slice(0, 3).map((trait) => ((rng() < 0.5) === (place % 2 === 0) ? trait : oppositeOf(trait)));
}

/** Quantas escolhas atrás uma carta precisa ter sido feita para voltar à mesa. */
const MEMORY = 12;
/** As três cartas da semana, fixas pela janela. */
export function drawStance(state: PlayerCareerState): StanceCard[] {
  const window = trainingWindowOf(state);
  if (!window) return [];
  if (state.stanceWeek?.window === window) return state.stanceWeek.cards.flatMap((id) => STANCE_BY_ID.get(id) ?? []);
  const recent = new Set((state.stanceLog ?? []).slice(-MEMORY));
  return traitsOfWeek(state, window).flatMap((trait) => {
    const pool = STANCE_CARDS.filter((card) => card.trait === trait && available(state, card));
    const fresh = pool.filter((card) => !recent.has(card.id));
    const list = fresh.length ? fresh : pool;
    const rng = createSeededRng(`${state.seed}:escolha:${window}:${trait}`);
    return list.length ? [list[Math.floor(rng() * list.length)]] : [];
  });
}
/** Quantas das três cartas dá para fazer. */
export const STANCE_PICKS = 2;
/** As cartas já feitas nesta semana. */
export const stancesPicked = (state: PlayerCareerState): string[] => {
  const week = state.stanceWeek;
  return week && week.window === trainingWindowOf(state) ? [week.pick, ...(week.second ? [week.second] : [])] : [];
};

/** O que a carta mostra: tudo o que ela muda, fora o lado do hexágono. */
export function stanceChips(card: StanceCard): AgendaChip[] {
  const { morale, team, fame, mind, pressure } = card.effects;
  const chips: Array<AgendaChip | null> = [
    morale ? { label: 'Moral', value: morale, kind: 'morale' } : null, mind ? { label: 'Fase mental', value: mind, kind: 'morale' } : null, card.coach ? { label: 'Coach', value: card.coach, kind: 'team' } : null,
    team ? { label: 'Elenco', value: team, kind: 'team' } : null, fame ? { label: 'Fãs', value: fame, kind: 'fame' } : null, pressure ? { label: 'Pressão', value: pressure, kind: 'fatigue' } : null,
    card.homesick ? { label: 'Saudade', value: card.homesick, kind: 'fatigue' } : null
  ];
  return chips.filter((chip): chip is AgendaChip => chip !== null);
}

export interface StanceResult { state: PlayerCareerState; line: string; chips: AgendaChip[] }
/** Faz uma das escolhas da semana (até duas, nunca a mesma). Não gasta bloco, não cansa e não conta como treino. */
export function applyStance(state: PlayerCareerState, id: string): StanceResult {
  const window = trainingWindowOf(state);
  const cards = drawStance(state);
  const card = cards.find((entry) => entry.id === id);
  const done = stancesPicked(state);
  if (!window || !card || done.length >= STANCE_PICKS || done.includes(id)) return { state, line: 'As escolhas desta semana já foram feitas. As próximas abrem depois do campeonato.', chips: [] };
  const chips: AgendaChip[] = [];
  let next = applyEffects(state, card.effects, chips);
  const life = lifeOf(next);
  const coachTrust = clamp(life.coachTrust + (card.coach ?? 0));
  if (coachTrust !== life.coachTrust) chips.push({ label: 'Confiança do coach', value: coachTrust - life.coachTrust, kind: 'team' });
  const homesick = clamp(life.homesick + (card.homesick ?? 0));
  if (homesick !== life.homesick) chips.push({ label: 'Saudade', value: homesick - life.homesick, kind: 'fatigue' });
  next = pullTrait({
    ...next, life: { ...life, coachTrust, homesick },
    stanceWeek: { window, pick: done[0] ?? card.id, ...(done.length ? { second: card.id } : {}), cards: cards.map((entry) => entry.id) },
    stanceLog: [...(state.stanceLog ?? []), card.id].slice(-MEMORY)
  }, card.trait);
  const [was, now] = [profileOf(state), profileOf(next)];
  const changed = now.traits.length > 0 && [...was.traits].sort().join() !== [...now.traits].sort().join();
  return { state: next, line: changed ? `${card.line} Seu perfil agora: ${now.label.toLowerCase()}.` : card.line, chips };
}

/** O que o seu perfil faz quando um campeonato termina. */
export function stanceAfterEvent(before: PlayerCareerState, after: PlayerCareerState): PlayerCareerState {
  const { traits, effect } = profileOf(after);
  if (!traits.length) return after;
  const gained = Math.max(0, (after.fame ?? 0) - (before.fame ?? 0));
  const life = lifeOf(after);
  return {
    ...after,
    fame: (after.fame ?? 0) + Math.round(gained * effect.fans),
    morale: clamp((after.morale ?? 60) + effect.morale),
    life: { ...life, coachTrust: clamp(life.coachTrust + effect.coach), mind: clamp(life.mind + effect.mind), pressure: clamp(life.pressure + effect.pressure), homesick: clamp(life.homesick + effect.homesick) }
  };
}
