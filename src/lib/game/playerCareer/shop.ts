// src/lib/game/playerCareer/shop.ts
// A vitrine: o que aparece de vez em quando para comprar, e o que você já tem. Muda a cada campeonato e fica guardada no
// save, então recarregar não troca as ofertas. O efeito é pequeno e na hora: nada mexe em overall, atributo ou forma. Não
// tem aposta, revenda nem investimento, e não conversa com as coins do site.
import { createSeededRng } from '../simulation';
import { applyEffects, type AgendaChip, type AgendaEffects } from './agenda';
import { orgOf, trophyCase, type PlayerCareerState } from './engine';
import { lifeOf, livesAbroad } from './life';
import { moveMoney, walletOf } from './purse';
import { trainingWindowOf } from './squad';
import { venueOf } from './travel';

export type ThingKind = 'setup' | 'roupa' | 'relogio' | 'carro' | 'casa' | 'viagem' | 'familia' | 'time' | 'pet' | 'colecao' | 'doacao' | 'saude';
export const KIND_LABEL: Record<ThingKind, string> = {
  setup: 'Setup', roupa: 'Roupa', relogio: 'Relógio', carro: 'Garagem', casa: 'Casa', viagem: 'Viagem', familia: 'Família', time: 'Time', pet: 'Pet', colecao: 'Coleção', doacao: 'Doação', saude: 'Saúde'
};
interface Effects extends Pick<AgendaEffects, 'morale' | 'mind' | 'fatigue' | 'team' | 'fame' | 'pressure'> { home?: number; rep?: number }
interface Ctx { state: PlayerCareerState; money: number; titles: number; majors: number; fans: number; year: number; abroad: boolean; team: boolean; homesick: number; has: (id: string) => boolean }
export interface ShopItem {
  id: string; kind: ThingKind; text: string; hint: string; usd: number; fx: Effects;
  /** Só aparece quando faz sentido. */
  when?: (ctx: Ctx) => boolean;
  /** Volta a aparecer depois de tantas temporadas (sem: uma vez na vida, e fica com você). */
  again?: number;
  /** De 0 a 1: item raro aparece menos. */
  odds?: number;
  /** Pode dar errado: a chance e o que fica. */
  dud?: { chance: number; line: string; fx: Effects };
}
const it = (id: string, kind: ThingKind, usd: number, text: string, hint: string, fx: Effects = {}, extra: Partial<ShopItem> = {}): ShopItem => ({ id, kind, usd, text, hint, fx, ...extra });

export const SHOP: ShopItem[] = [
  // Setup
  it('mousepad', 'setup', 60, 'Mousepad gigante', 'Cobre a mesa inteira', { morale: 1 }),
  it('mouse-leve', 'setup', 180, 'Mouse ultraleve', 'Quase não pesa na mão', { morale: 2 }),
  it('teclado', 'setup', 260, 'Teclado feito à mão', 'Você montou tecla por tecla', { mind: 2 }),
  it('cadeira', 'setup', 900, 'Cadeira ergonômica', 'As costas agradecem', { fatigue: -5 }),
  it('monitor', 'setup', 1100, 'Monitor de 540 Hz', 'Do jeito que a arena usa', { morale: 3 }),
  it('pc-casa', 'setup', 4500, 'PC novo em casa', 'Sem queda de FPS no FACEIT', { morale: 3, mind: 1 }),
  it('fone-raro', 'setup', 700, 'Fone de estúdio', 'Dá para ouvir até demais', { mind: 2 }),
  it('mouse-barato', 'setup', 35, 'Mouse "profissional" de anúncio', 'Metade do preço dos outros', { morale: 2 }, { dud: { chance: 0.6, line: 'Era falsificado. O clique parou em dois dias.', fx: { morale: -2 } } }),
  it('estudio', 'setup', 9000, 'Cantinho de stream', 'Luz, câmera e microfone bons', { fame: 1500, morale: 1 }, { when: (c) => c.fans >= 2000 }),
  // Roupa
  it('tenis', 'roupa', 240, 'Tênis de lançamento', 'Todo mundo no aeroporto olhou', { morale: 2 }, { again: 2 }),
  it('moletom', 'roupa', 90, 'Moletom do primeiro time', 'Achado num brechó', { mind: 2 }, { when: (c) => c.year >= 3 }),
  it('jaqueta', 'roupa', 1600, 'Jaqueta de couro', 'Só estilo mesmo', { morale: 2 }),
  it('terno', 'roupa', 2200, 'Terno sob medida', 'Para a noite de premiação', { rep: 2 }, { when: (c) => c.titles >= 1 }),
  it('oculos', 'roupa', 420, 'Óculos escuros', 'Para sair da arena escondido', { pressure: -3 }, { when: (c) => c.fans >= 5000 }),
  it('tenis-raro', 'roupa', 5200, 'Tênis de colecionador', 'Só 200 pares no mundo', { morale: 3 }, { odds: 0.5, dud: { chance: 0.35, line: 'Réplica. O número da caixa nem batia.', fx: { morale: -4 } } }),
  it('marca-propria', 'roupa', 14000, 'Linha de camisetas sua', 'Com o seu nick nas costas', { fame: 4000 }, { when: (c) => c.fans >= 20000, dud: { chance: 0.3, line: 'A estampa saiu torta e virou meme.', fx: { fame: 1500, rep: -2 } } }),
  // Relógio
  it('relogio-aco', 'relogio', 3800, 'Relógio de aço', 'O primeiro que não é presente', { morale: 3 }, { when: (c) => c.titles >= 1 }),
  it('relogio-ouro', 'relogio', 32000, 'Relógio de ouro', 'Marca o ano em que você levantou taça', { morale: 5, rep: 1 }, { when: (c) => c.titles >= 3, odds: 0.6 }),
  it('relogio-major', 'relogio', 85000, 'Relógio gravado do Major', 'Com a data da final na tampa', { morale: 7, mind: 3 }, { when: (c) => c.majors >= 1, odds: 0.7 }),
  // Garagem
  it('bike', 'carro', 1300, 'Bicicleta', 'Do hotel para o treino sem van', { fatigue: -4, morale: 1 }),
  it('moto', 'carro', 11000, 'Moto', 'O coach pediu para ir devagar', { morale: 4 }, { dud: { chance: 0.2, line: 'Quebrou na primeira semana e ficou na oficina.', fx: { morale: -2 } } }),
  it('usado', 'carro', 7000, 'Carro usado', 'O primeiro carro da sua vida', { morale: 4 }, { dud: { chance: 0.3, line: 'O motor fundiu na estrada. Voltou de guincho.', fx: { morale: -3 } } }),
  it('hatch', 'carro', 24000, 'Carro zero', 'Cheiro de novo', { morale: 5 }),
  it('eletrico', 'carro', 58000, 'Carro elétrico', 'Silêncio total', { morale: 5, mind: 2 }),
  it('classico', 'carro', 76000, 'Carro clássico', 'O mesmo do pôster no seu quarto', { morale: 6 }, { odds: 0.5, dud: { chance: 0.25, line: 'Passa mais tempo na oficina que na garagem.', fx: { morale: 1 } } }),
  it('esportivo', 'carro', 185000, 'Esportivo', 'O vizinho já ligou para o síndico', { morale: 8, fame: 3000 }, { odds: 0.5 }),
  it('super', 'carro', 420000, 'Superesportivo', 'Tem fila de espera de um ano', { morale: 10, fame: 8000, pressure: 3 }, { odds: 0.35, when: (c) => c.titles >= 2 }),
  // Casa
  it('cama', 'casa', 2600, 'Colchão novo', 'Dormir virou treino', { fatigue: -8 }),
  it('cozinha', 'casa', 6500, 'Cozinha equipada', 'Adeus, delivery', { fatigue: -4, mind: 2 }),
  it('cinema', 'casa', 12000, 'Sala de cinema', 'O time assistiu às demos nela', { team: 2, morale: 2 }),
  it('sinuca', 'casa', 3200, 'Mesa de sinuca', 'A revanche nunca acaba', { team: 2 }),
  it('fliperama', 'casa', 2400, 'Fliperama antigo', 'Ficha infinita', { morale: 3 }),
  it('piscina', 'casa', 38000, 'Piscina', 'O elenco vem todo domingo', { team: 2, fatigue: -6 }),
  it('sitio', 'casa', 140000, 'Sítio', 'Sem sinal de internet, de propósito', { mind: 8, pressure: -6 }, { odds: 0.6 }),
  it('cobertura', 'casa', 390000, 'Cobertura', 'Dá para ver a cidade inteira', { morale: 9, mind: 3 }, { odds: 0.4 }),
  it('praia', 'casa', 280000, 'Casa na praia', 'Férias garantidas', { morale: 6, mind: 6 }, { odds: 0.45 }),
  // Viagem
  it('fds-praia', 'viagem', 1400, 'Fim de semana na praia', 'Celular no modo avião', { fatigue: -8, mind: 2 }, { again: 1 }),
  it('montanha', 'viagem', 2300, 'Cabana na montanha', 'Lareira e nada para fazer', { fatigue: -6, mind: 4 }, { again: 2 }),
  it('volta-casa', 'viagem', 1900, 'Passagem para casa', 'Dois dias com quem te conhece', { home: -20, morale: 3 }, { again: 1, when: (c) => c.abroad && c.homesick >= 20 }),
  it('safari', 'viagem', 16000, 'Safári', 'Um leão passou do lado do jipe', { mind: 6, morale: 3 }, { odds: 0.6 }),
  it('aurora', 'viagem', 13000, 'Ver a aurora boreal', 'Três noites de frio, uma de céu verde', { mind: 6 }, { odds: 0.6, dud: { chance: 0.3, line: 'Nublado nas três noites.', fx: { mind: 1, fatigue: 3 } } }),
  it('primeira-classe', 'viagem', 5400, 'Primeira classe', 'Pro próximo voo, com cama', { fatigue: -10 }, { again: 1, when: (c) => c.team }),
  // Família
  it('jantar', 'familia', 300, 'Jantar com a família', 'Você pagou a conta pela primeira vez', { morale: 3, home: -5 }, { again: 2 }),
  it('celular-mae', 'familia', 900, 'Celular para a sua mãe', 'Agora ela manda figurinha', { morale: 3, home: -4 }),
  it('camisa-pai', 'familia', 120, 'Camisa do time para o seu pai', 'Ele não tira mais', { morale: 3 }, { when: (c) => c.team }),
  it('carro-pais', 'familia', 27000, 'Carro para os seus pais', 'Com laço em cima', { morale: 7, mind: 3 }),
  it('estudo-irma', 'familia', 15000, 'Faculdade da sua irmã', 'Ela escolheu veterinária', { mind: 6 }),
  it('viagem-pais', 'familia', 11000, 'Viagem dos seus pais', 'A primeira vez deles fora do país', { morale: 5, mind: 2 }),
  // Time
  it('churrasco', 'time', 350, 'Churrasco do time', 'A picanha acabou rápido', { team: 3 }, { again: 1, when: (c) => c.team }),
  it('presente-coach', 'time', 260, 'Garrafa de vinho para o coach', 'Ele disse que era para o título', { rep: 1, team: 1 }, { again: 3, when: (c) => c.team }),
  it('cadeiras-time', 'time', 5200, 'Cadeiras novas para o time', 'As antigas rangiam', { team: 4 }, { when: (c) => c.team }),
  it('chuteira', 'time', 800, 'Futebol toda quinta', 'Quadra paga até o fim do ano', { team: 3, fatigue: 2 }, { again: 2, when: (c) => c.team }),
  it('aneis', 'time', 18000, 'Anéis de campeão', 'Um para cada um do elenco', { team: 6, morale: 3 }, { when: (c) => c.team && c.titles >= 1, odds: 0.7 }),
  it('kart', 'time', 1200, 'Dia de kart', 'O AWPer jura que deixou você ganhar', { team: 3, morale: 1 }, { again: 2, when: (c) => c.team }),
  // Pet
  it('cachorro', 'pet', 400, 'Adotar um cachorro', 'Dorme embaixo da mesa durante o treino', { morale: 4, mind: 4 }, { odds: 0.7 }),
  it('gato', 'pet', 300, 'Adotar um gato', 'Adora deitar no teclado', { morale: 4, mind: 3 }, { odds: 0.7 }),
  it('aquario', 'pet', 1800, 'Aquário', 'Melhor que ler comentário', { mind: 4, pressure: -2 }),
  it('cama-pet', 'pet', 150, 'Brinquedos para o seu pet', 'Duraram uma tarde', { morale: 2 }, { again: 2, when: (c) => c.has('cachorro') || c.has('gato') }),
  // Coleção
  it('poster', 'colecao', 45, 'Pôster do seu primeiro campeonato', 'Com a data no canto', { mind: 1 }),
  it('camisa-antiga', 'colecao', 650, 'Camisa clássica de CS 1.6', 'De antes de você jogar', { morale: 2 }),
  it('faca', 'colecao', 1700, 'Skin de faca', 'Fica no seu inventário, e fica bonita', { morale: 3 }),
  it('luva', 'colecao', 1200, 'Skin de luva', 'Combina com a faca', { morale: 2 }, { when: (c) => c.has('faca') }),
  it('awp-skin', 'colecao', 8500, 'Skin rara de AWP', 'O lobby inteiro pediu para ver', { morale: 4, fame: 800 }, { odds: 0.6 }),
  it('guitarra', 'colecao', 1500, 'Guitarra', 'Você sabe três acordes', { mind: 3 }),
  it('camera', 'colecao', 1900, 'Câmera analógica', 'As fotos do ônibus ficaram ótimas', { mind: 3 }),
  it('quadro', 'colecao', 21000, 'Quadro de um artista novo', 'Ninguém entendeu, você gostou', { mind: 4 }, { odds: 0.5 }),
  it('trofeu-replica', 'colecao', 2800, 'Réplica da sua taça', 'A original fica no clube', { morale: 4 }, { when: (c) => c.titles >= 1 }),
  it('mesa-major', 'colecao', 9500, 'O mouse da final do Major', 'Numa caixa de vidro', { morale: 5, mind: 2 }, { when: (c) => c.majors >= 1 }),
  // Doação
  it('lan-bairro', 'doacao', 7500, 'PCs para a lan house do bairro', 'Onde tudo começou', { rep: 4, mind: 4 }, { odds: 0.8 }),
  it('ong-animais', 'doacao', 1000, 'Ajudar um abrigo de animais', 'Eles mandaram foto', { mind: 3, rep: 1 }, { again: 2 }),
  it('escola', 'doacao', 30000, 'Sala de informática de uma escola', 'Trinta máquinas novas', { rep: 6, mind: 5, fame: 1500 }, { odds: 0.6 }),
  it('camp-base', 'doacao', 12000, 'Campeonato para a molecada', 'Você entregou a taça', { rep: 4, fame: 2500 }, { when: (c) => c.fans >= 5000 }),
  // Saúde
  it('massagem', 'saude', 220, 'Massagem', 'O ombro estava pedindo', { fatigue: -5 }, { again: 1 }),
  it('oculos-grau', 'saude', 380, 'Exame de vista e óculos', 'Luz azul era só parte do problema', { fatigue: -3, mind: 1 }),
  it('yoga', 'saude', 600, 'Aulas de ioga', 'Você quase dormiu na primeira', { mind: 4 }, { again: 2 }),
  it('suplemento', 'saude', 90, 'Vitamina do influenciador', '"Reflexo de atleta em uma semana"', { fatigue: -2 }, { again: 2, dud: { chance: 0.65, line: 'Era suco em pó. Caro.', fx: { morale: -1 } } }),
  it('banheira', 'saude', 6800, 'Banheira de gelo', 'Dois minutos parecem vinte', { fatigue: -9 })
];
const BY_ID = new Map(SHOP.map((item) => [item.id, item]));
export const SHOP_SIZE = 4;
/** O que custa mais do que isto vezes o seu caixa nem aparece. */
const REACH = 1.6;
const CITY = 'lembranca:';
const cityItem = (city: string): ShopItem => it(`${CITY}${city}`, 'colecao', 40, `Lembrança de ${city}`, 'Uma de cada cidade em que você joga', { morale: 1 });
export const shopItem = (id: string): ShopItem | null => BY_ID.get(id) ?? (id.startsWith(CITY) ? cityItem(id.slice(CITY.length)) : null);

/** Uma coisa que você comprou. `bad`: era furada. */
export interface Thing { id: string; season: number; at: string; bad?: boolean }
export interface Shelf { at: string; ids: string[] }

export const thingsOf = (state: PlayerCareerState): Thing[] => walletOf(state).things ?? [];
const windowOf = (state: PlayerCareerState): string => trainingWindowOf(state) ?? `${state.seasonNumber}:fim`;

function contextOf(state: PlayerCareerState): Ctx {
  const trophies = trophyCase(state);
  const things = new Set(thingsOf(state).filter((thing) => !thing.bad).map((thing) => thing.id));
  return {
    state, money: state.money ?? 0, titles: trophies.total, majors: trophies.byTier.Major ?? 0, fans: state.fame ?? 0, year: state.seasonNumber,
    abroad: livesAbroad(state, (orgOf(state.orgId, state) as { region?: string }).region), team: state.orgId !== 'lan-house', homesick: lifeOf(state).homesick, has: (id) => things.has(id)
  };
}
/** Já é seu e não volta a aparecer, ou ainda é cedo para comprar de novo. */
const taken = (state: PlayerCareerState, item: ShopItem): boolean =>
  thingsOf(state).some((thing) => thing.id === item.id && (item.again === undefined || state.seasonNumber - thing.season < item.again));

function nextCity(state: PlayerCareerState): string | null {
  const next = (state.calendar ?? []).find((entry) => entry.status === 'UPCOMING');
  return venueOf(next)?.name ?? null;
}

/** As ofertas de agora: as guardadas nesta janela, ou um sorteio novo pela seed (tipos diferentes, no máximo uma cara demais). */
export function shelfOf(state: PlayerCareerState): Shelf {
  const at = windowOf(state);
  const saved = walletOf(state).shelf;
  if (saved?.at === at) return saved;
  const ctx = contextOf(state);
  const rng = createSeededRng(`${state.seed}:vitrine:${at}`);
  const city = nextCity(state);
  const pool = [...SHOP, ...(city ? [{ ...cityItem(city), odds: 0.6 }] : [])].map((item) => ({ item, score: rng() ** (1 / (item.odds ?? 1)) }))
    .filter(({ item }) => item.usd <= Math.max(100, ctx.money * REACH) && !taken(state, item) && (item.when?.(ctx) ?? true)).sort((a, b) => b.score - a.score);
  const picked: ShopItem[] = [];
  for (const { item } of pool) {
    if (picked.length >= SHOP_SIZE) break;
    if (picked.some((other) => other.kind === item.kind) || (item.usd > ctx.money && picked.some((other) => other.usd > ctx.money))) continue;
    picked.push(item);
  }
  return { at, ids: picked.map((item) => item.id) };
}
/** Abriu a loja: as ofertas ficam guardadas até o próximo campeonato, mesmo que o caixa mude. */
export function openShop(state: PlayerCareerState): PlayerCareerState {
  const shelf = shelfOf(state);
  return walletOf(state).shelf?.at === shelf.at ? state : { ...state, wallet: { ...walletOf(state), shelf } };
}

const LABELS: Array<[keyof Effects, string]> = [['morale', 'Moral'], ['mind', 'Cabeça'], ['fatigue', 'Cansaço'], ['team', 'Elenco'], ['fame', 'Fãs'], ['pressure', 'Pressão'], ['home', 'Saudade'], ['rep', 'Reputação']];
/** O que a coisa promete, em palavras: "Moral +3". */
export const promise = (fx: Effects): string[] => LABELS.flatMap(([key, label]) => (fx[key] ? [`${label} ${fx[key]! > 0 ? '+' : '−'}${Math.abs(fx[key]!).toLocaleString('pt-BR')}`] : []));

export interface ShelfView { item: ShopItem; owned: boolean; bad: boolean; missing: number }
export function shelfViews(state: PlayerCareerState): ShelfView[] {
  const shelf = shelfOf(state);
  return shelf.ids.flatMap((id) => {
    const item = shopItem(id);
    const mine = thingsOf(state).find((thing) => thing.id === id && thing.at === shelf.at);
    return item ? [{ item, owned: Boolean(mine), bad: Boolean(mine?.bad), missing: Math.max(0, item.usd - (state.money ?? 0)) }] : [];
  });
}

export function buyThing(before: PlayerCareerState, id: string): { state: PlayerCareerState; line: string; chips: AgendaChip[] } {
  const state = openShop(before);
  const view = shelfViews(state).find((entry) => entry.item.id === id);
  if (state.status !== 'ACTIVE' || !view || view.owned || view.missing) return { state: before, line: 'Agora não dá.', chips: [] };
  const { item } = view;
  const at = windowOf(state);
  const bad = Boolean(item.dud && createSeededRng(`${state.seed}:furada:${at}:${id}`)() < item.dud.chance);
  const { home, rep, ...fx } = bad ? item.dud!.fx : item.fx;
  const chips: AgendaChip[] = [];
  let next = applyEffects(moveMoney(state, [{ label: item.text, usd: -item.usd }]), fx, chips);
  if (home) {
    const life = lifeOf(next);
    const homesick = Math.max(0, Math.min(100, life.homesick + home));
    if (homesick !== life.homesick) chips.push({ label: 'Saudade', value: homesick - life.homesick, kind: 'fatigue' });
    next = { ...next, life: { ...life, homesick } };
  }
  if (rep) {
    const reputation = Math.max(0, Math.min(100, (next.reputation ?? 50) + rep));
    if (reputation !== (next.reputation ?? 50)) chips.push({ label: 'Reputação', value: reputation - (next.reputation ?? 50), kind: 'fame' });
    next = { ...next, reputation };
  }
  next = { ...next, wallet: { ...walletOf(next), things: [...thingsOf(next), { id, season: state.seasonNumber, at, ...(bad ? { bad } : {}) }] } };
  return { state: next, line: bad ? item.dud!.line : `${item.text}: agora é seu.`, chips };
}

export interface OwnedThing { id: string; text: string; kind: ThingKind; year: number; bad: boolean; times: number }
/** Tudo o que você já comprou, do mais novo ao mais antigo; o que você repete aparece uma vez, com quantas foram. */
export function ownedThings(state: PlayerCareerState): OwnedThing[] {
  const seen = new Map<string, OwnedThing>();
  for (const thing of [...thingsOf(state)].reverse()) {
    const item = shopItem(thing.id);
    if (!item) continue;
    const known = seen.get(thing.id);
    if (known) known.times += 1;
    else seen.set(thing.id, { id: thing.id, text: item.text, kind: item.kind, year: state.year + thing.season - state.seasonNumber, bad: Boolean(thing.bad), times: 1 });
  }
  return [...seen.values()];
}
