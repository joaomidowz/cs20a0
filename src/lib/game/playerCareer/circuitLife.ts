// src/lib/game/playerCareer/circuitLife.ts
// O circuito muda de um ano para o outro nesta carreira: campeonato grande troca de cidade, para de acontecer ou dá lugar a
// um novo. A vaga no calendário é a mesma (mês, tier, formato e índice), então a carga do ano e as chaves do circuito do
// mundo não mudam. Major nunca muda por aqui (majorsOf já sorteia a sede) nem é cancelado. Tudo sai da seed e do ano, e
// cada mudança vira notícia em janeiro (news.ts). Campeonato novo tem sempre nome inventado.
import { createSeededRng } from '../simulation';
import { worldCircuitOf, type EventTemplate } from './calendar';

export interface CircuitChange {
  /** O nome de catálogo da vaga: é por ele que o calendário acha a mudança. */
  slot: string;
  kind: 'cidade' | 'novo';
  year: number;
  month: number;
  before: { name: string; location?: string };
  now: { name: string; location: string };
}
type Dress = Pick<EventTemplate, 'name' | 'location'> & { fresh?: boolean };

/** Quantos campeonatos trocam de cidade por ano (o segundo é sorteado) e a chance de um Tier A dar lugar a um novo. */
const SECOND_MOVE = 0.4;
const NEW_EVENT = 0.4;

/** Cidades que podem receber: nome, país como o jogo escreve e se é da Ásia. */
const CITIES: Array<{ city: string; country: string; asia?: true }> = [
  { city: 'Lisboa', country: 'Portugal' }, { city: 'Madri', country: 'Espanha' }, { city: 'Milão', country: 'Itália' }, { city: 'Viena', country: 'Áustria' }, { city: 'Varsóvia', country: 'Polônia' },
  { city: 'Berlim', country: 'Alemanha' }, { city: 'Manchester', country: 'Reino Unido' }, { city: 'Lyon', country: 'França' }, { city: 'Dallas', country: 'Estados Unidos' }, { city: 'Toronto', country: 'Canadá' },
  { city: 'Curitiba', country: 'Brasil' }, { city: 'Santiago', country: 'Chile' }, { city: 'Melbourne', country: 'Austrália' }, { city: 'Singapura', country: 'Singapura' },
  { city: 'Seul', country: 'Coreia do Sul', asia: true }, { city: 'Tóquio', country: 'Japão', asia: true }, { city: 'Chengdu', country: 'China', asia: true }, { city: 'Bangcoc', country: 'Tailândia', asia: true }
];
/** Campeonatos que nascem na carreira. */
export const NEW_EVENTS = ['Northlight Open', 'Harborline Invitational', 'Coppergate Cup', 'Paralelo Masters', 'Copa Farol', 'Stonemill Series', 'Lantern Bay Open', 'Taça Horizonte'];
/** Nome com a cidade dentro: muda junto com a sede. */
const CITY_NAME = /^(Intel Extreme Masters|PGL) \S+$/;
const ASIA_ONLY = /\bAsia\b/;

const starts = new Map<string, number>();
/** O primeiro ano em que o circuito desta carreira pode mudar (undefined: save antigo, nunca). */
export function registerCircuitLife(seed: string, year?: number): void {
  if (starts.get(seed) === year) return;
  if (year === undefined) starts.delete(seed);
  else starts.set(seed, year);
}
/** Marca do circuito de uma carreira num ano, para os caches ('' = o circuito de todo mundo). */
export const circuitStamp = (seed: string, year: number): string => { const from = starts.get(seed); return from === undefined || year < from ? '' : `${seed}:${from}`; };

interface YearCircuit { dress: Map<string, Dress>; changes: CircuitChange[] }
const EMPTY: YearCircuit = { dress: new Map(), changes: [] };
const years = new Map<string, YearCircuit>();
const placeOf = (entry: { city: string; country: string }) => (entry.city === entry.country ? entry.city : `${entry.city}, ${entry.country}`);

function yearCircuit(seed: string, year: number): YearCircuit {
  const stamp = circuitStamp(seed, year);
  if (!stamp) return EMPTY;
  const key = `${stamp}:${year}`;
  const cached = years.get(key);
  if (cached) return cached;
  const before = yearCircuit(seed, year - 1);
  const dress = new Map(before.dress);
  const changes: CircuitChange[] = [];
  const rng = createSeededRng(`${seed}:circuito:${year}`);
  const wear = (event: EventTemplate): Dress => dress.get(event.name) ?? { name: event.name, location: event.location };
  const last = new Set(worldCircuitOf(year - 1).map((event) => event.name));
  // Só quem já aconteceu no ano anterior, e nunca Major nem retorno histórico.
  const pool = worldCircuitOf(year).filter((event) => event.tier !== 'Major' && !event.note && last.has(event.name));
  const taken = new Set(worldCircuitOf(year).map((event) => wear(event).location?.split(',')[0]));
  const city = (asia: boolean) => { const free = CITIES.filter((entry) => !taken.has(entry.city) && (!asia || entry.asia)); const chosen = free[Math.floor(rng() * free.length)]; if (chosen) taken.add(chosen.city); return chosen; };
  const change = (event: EventTemplate, kind: CircuitChange['kind'], next: Dress & { location: string }) => {
    const { name, location } = wear(event);
    changes.push({ slot: event.name, kind, year, month: event.month, before: { name, ...(location ? { location } : {}) }, now: { name: next.name, location: next.location } });
    dress.set(event.name, next);
  };
  const draw = (list: EventTemplate[]) => list.filter((event) => !changes.some((done) => done.slot === event.name))[Math.floor(rng() * list.filter((event) => !changes.some((done) => done.slot === event.name)).length)];
  if (rng() < NEW_EVENT) {
    const event = draw(pool.filter((one) => one.tier === 'A' && !wear(one).fresh));
    const used = new Set([...dress.values()].map((one) => one.name));
    const names = NEW_EVENTS.filter((name) => !used.has(name));
    const place = names.length && event ? city(false) : undefined;
    if (event && place) change(event, 'novo', { name: names[Math.floor(rng() * names.length)], location: placeOf(place), fresh: true });
  }
  for (let left = rng() < SECOND_MOVE ? 2 : 1; left > 0; left -= 1) {
    const event = draw(pool.filter((one) => { const { location } = wear(one); return location && !/online|híbrido/i.test(location); }));
    const place = event ? city(ASIA_ONLY.test(event.name)) : undefined;
    if (!event || !place) break;
    const { name, fresh } = wear(event);
    change(event, 'cidade', { name: CITY_NAME.test(name) ? name.replace(/ \S+$/, ` ${place.city}`) : name, location: placeOf(place), ...(fresh ? { fresh } : {}) });
  }
  const result = { dress, changes };
  years.set(key, result);
  return result;
}

/** O que mudou na virada para o ano. */
export const circuitChanges = (seed: string, year: number): CircuitChange[] => yearCircuit(seed, year).changes;

/** O campeonato como ele é nesta carreira naquele ano. */
export function eventNow(seed: string, year: number, event: EventTemplate): EventTemplate {
  const worn = yearCircuit(seed, year).dress.get(event.name);
  if (!worn) return event;
  const { organizer, ...rest } = event;
  return { ...rest, ...(organizer && !worn.fresh ? { organizer } : {}), name: worn.name, location: worn.location };
}
/** O circuito mundial do ano nesta carreira, na mesma ordem (e com os mesmos índices) do de todo mundo. */
export const worldCircuitIn = (seed: string, year: number): EventTemplate[] => (circuitStamp(seed, year) ? worldCircuitOf(year).map((event) => eventNow(seed, year, event)) : worldCircuitOf(year));
