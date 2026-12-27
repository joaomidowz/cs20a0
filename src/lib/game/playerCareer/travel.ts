// src/lib/game/playerCareer/travel.ts
// Viagem e fuso: onde cada campeonato é, quantos fusos dali até a base do time, quanto o corpo ainda sente em cada dia e
// o ano em viagens. As suas escolhas moram em tripChoice.ts. Vale igual para o adversário. Nunca tira ninguém do jogo e pesa no
// máximo 1 de força. Campeonato online ou sem cidade não tem viagem. O sorteio de nada muda: é só conta de relógio.
import { regionOf, type Region } from './calendar';
import type { CampaignMajorState } from '../campaign-major';
import { sceneOrgById } from './data';
import type { CalendarEntry, PlayerCareerState, TournamentResult } from './engine';
import { majorEntryStage, majorRanking, type MajorStageKey } from './live';
import { entryKind } from './qualifiers';

export interface City { name: string; country: string; zone: string; lat: number; lon: number }
/** Cidade, país, fuso e onde fica. O primeiro nome é o que aparece; os outros são como a coleta escreve. */
const PLACES = `Colônia,Cologne|Alemanha|Europe/Berlin|50.9|7
Berlim|Alemanha|Europe/Berlin|52.5|13.4
Katowice|Polônia|Europe/Warsaw|50.3|19
Cracóvia,Kraków|Polônia|Europe/Warsaw|50.1|19.9
Varsóvia|Polônia|Europe/Warsaw|52.2|21
Roterdã,Rotterdam|Países Baixos|Europe/Amsterdam|51.9|4.5
Bucareste,Bucharest|Romênia|Europe/Bucharest|44.4|26.1
Barcelona|Espanha|Europe/Madrid|41.4|2.2
Madri,Madrid|Espanha|Europe/Madrid|40.4|-3.7
Paris|França|Europe/Paris|48.9|2.4
Lyon|França|Europe/Paris|45.8|4.8
Marselha,Marseille|França|Europe/Paris|43.3|5.4
Copenhague,Copenhagen|Dinamarca|Europe/Copenhagen|55.7|12.6
Antuérpia|Bélgica|Europe/Brussels|51.2|4.4
Londres,London|Reino Unido|Europe/London|51.5|-0.1
Manchester|Reino Unido|Europe/London|53.5|-2.2
Lisboa|Portugal|Europe/Lisbon|38.7|-9.1
Milão|Itália|Europe/Rome|45.5|9.2
Viena|Áustria|Europe/Vienna|48.2|16.4
Budapeste,Budapest|Hungria|Europe/Budapest|47.5|19
Belgrado,Belgrade|Sérvia|Europe/Belgrade|44.8|20.5
Kyiv|Ucrânia|Europe/Kiev|50.5|30.5
Moscou,Moscow|Rússia|Europe/Moscow|55.8|37.6
Istambul,Istanbul|Turquia|Europe/Istanbul|41|29
Espoo|Finlândia|Europe/Helsinki|60.2|24.7
Malta,St Julian's|Malta|Europe/Malta|35.9|14.5
Atlanta|EUA|America/New_York|33.7|-84.4
Austin|EUA|America/Chicago|30.3|-97.7
Dallas|EUA|America/Chicago|32.8|-96.8
Nova York,New York|EUA|America/New_York|40.7|-74
Oakland|EUA|America/Los_Angeles|37.8|-122.3
Los Angeles,Burbank|EUA|America/Los_Angeles|34.1|-118.2
Las Vegas|EUA|America/Los_Angeles|36.2|-115.1
Columbus|EUA|America/New_York|40|-83
Toronto|Canadá|America/Toronto|43.7|-79.4
Rio de Janeiro|Brasil|America/Sao_Paulo|-22.9|-43.2
São Paulo|Brasil|America/Sao_Paulo|-23.6|-46.6
Curitiba|Brasil|America/Sao_Paulo|-25.4|-49.3
Buenos Aires|Argentina|America/Argentina/Buenos_Aires|-34.6|-58.4
Santiago|Chile|America/Santiago|-33.4|-70.7
Xangai,Shanghai|China|Asia/Shanghai|31.2|121.5
Guangzhou|China|Asia/Shanghai|23.1|113.3
Suzhou|China|Asia/Shanghai|31.3|120.6
Pequim,Beijing|China|Asia/Shanghai|39.9|116.4
Chengdu|China|Asia/Shanghai|30.7|104.1
Chek Lap Kok,Hong Kong|Hong Kong|Asia/Hong_Kong|22.3|113.9
Singapura,Singapore,Sentosa|Singapura|Asia/Singapore|1.3|103.8
Kuala Lumpur|Malásia|Asia/Kuala_Lumpur|3.1|101.7
Seul|Coreia do Sul|Asia/Seoul|37.6|127
Tóquio|Japão|Asia/Tokyo|35.7|139.7
Bangcoc|Tailândia|Asia/Bangkok|13.8|100.5
Riad,Riyadh|Arábia Saudita|Asia/Riyadh|24.7|46.7
Dubai|Emirados Árabes|Asia/Dubai|25.2|55.3
Abu Dhabi|Emirados Árabes|Asia/Dubai|24.5|54.4
Sydney|Austrália|Australia/Sydney|-33.9|151.2
Melbourne|Austrália|Australia/Melbourne|-37.8|145`;
const CITY = new Map<string, City>(PLACES.split('\n').flatMap((line) => {
  const [names, country, zone, lat, lon] = line.split('|');
  const all = names.split(',');
  const city: City = { name: all[0], country, zone, lat: Number(lat), lon: Number(lon) };
  return all.map((name) => [name.toLowerCase(), city] as const);
}));

/** O fuso de quem mora em cada país (como o cadastro escreve). Os que faltam usam o da região. */
const COUNTRY_ZONE: Record<string, string> = {
  Brazil: 'America/Sao_Paulo', Argentina: 'America/Argentina/Buenos_Aires', Uruguay: 'America/Montevideo', Chile: 'America/Santiago', Peru: 'America/Lima', Colombia: 'America/Bogota', Venezuela: 'America/Caracas', Ecuador: 'America/Guayaquil', Bolivia: 'America/La_Paz', Paraguay: 'America/Asuncion',
  'United States': 'America/New_York', Canada: 'America/Toronto', Mexico: 'America/Mexico_City', Guatemala: 'America/Guatemala',
  Portugal: 'Europe/Lisbon', 'United Kingdom': 'Europe/London', Ireland: 'Europe/Dublin', Iceland: 'Atlantic/Reykjavik', Ukraine: 'Europe/Kiev', Romania: 'Europe/Bucharest', Bulgaria: 'Europe/Sofia', Finland: 'Europe/Helsinki', Estonia: 'Europe/Tallinn', Latvia: 'Europe/Riga', Lithuania: 'Europe/Vilnius', Moldova: 'Europe/Chisinau', Greece: 'Europe/Athens',
  Russia: 'Europe/Moscow', Belarus: 'Europe/Minsk', Turkey: 'Europe/Istanbul', Israel: 'Asia/Jerusalem', Lebanon: 'Asia/Beirut', Iraq: 'Asia/Baghdad', Palestine: 'Asia/Hebron', Georgia: 'Asia/Tbilisi', Armenia: 'Asia/Yerevan', Azerbaijan: 'Asia/Baku', 'South Africa': 'Africa/Johannesburg',
  Kazakhstan: 'Asia/Almaty', Uzbekistan: 'Asia/Tashkent', Mongolia: 'Asia/Ulaanbaatar', China: 'Asia/Shanghai', 'Hong Kong': 'Asia/Hong_Kong', India: 'Asia/Kolkata', Indonesia: 'Asia/Jakarta', Vietnam: 'Asia/Ho_Chi_Minh', Thailand: 'Asia/Bangkok', Malaysia: 'Asia/Kuala_Lumpur', Singapore: 'Asia/Singapore', Philippines: 'Asia/Manila', Japan: 'Asia/Tokyo', 'South Korea': 'Asia/Seoul', Korea: 'Asia/Seoul',
  Australia: 'Australia/Sydney', 'New Zealand': 'Pacific/Auckland'
};
/** A base de um time pela região: sem cidade certa no cadastro, vale a mais comum. */
const REGION_BASE: Record<Region, string> = { sa: 'são paulo', na: 'dallas', eu: 'paris', asia: 'xangai', oce: 'sydney' };
const COUNTRY_BASE: Record<string, string> = { Brazil: 'são paulo', Argentina: 'buenos aires', Chile: 'santiago', China: 'xangai', 'Hong Kong': 'hong kong', Ukraine: 'kyiv', Russia: 'moscou', Turkey: 'istambul', Finland: 'espoo', Romania: 'bucareste', 'United Kingdom': 'londres', Portugal: 'lisboa' };

/** A cidade do campeonato; null em online, híbrido, rotativo ou só com a região. */
export function cityOf(location: string | undefined): City | null {
  if (!location || /online|híbrid|rotativ/i.test(location)) return null;
  return CITY.get(location.split(',')[0].trim().toLowerCase()) ?? null;
}
/** Calendário montado antes de estes campeonatos terem o local escrito: a cidade está no nome. */
const NAMED: Array<[RegExp, string]> = [[/^IEM Cologne Major/, 'Colônia'], [/^Intel Extreme Masters Kraków/, 'Cracóvia'], [/^Intel Extreme Masters Rio/, 'Rio de Janeiro'], [/^Intel Extreme Masters Atlanta/, 'Atlanta']];
/** A cidade de um campeonato do calendário ou já jogado. */
export const venueOf = (entry: { name: string; location?: string } | null | undefined): City | null =>
  entry ? cityOf(entry.location ?? NAMED.find(([name]) => name.test(entry.name))?.[1]) : null;
/** De onde o time viaja. */
export function baseOf(orgId: string, region?: Region): City {
  const org = sceneOrgById.get(orgId);
  const where = org?.region ?? region ?? 'eu';
  const own = org?.country && regionOf(org.country) === where ? COUNTRY_BASE[org.country] : undefined;
  return CITY.get(own ?? REGION_BASE[where])!;
}

const offsets = new Map<string, number>();
/** Horas à frente de Greenwich naquele mês (horário de verão incluído). */
export function offsetOf(zone: string, year: number, month: number): number {
  const key = `${zone}:${year}:${month}`;
  const known = offsets.get(key);
  if (known !== undefined) return known;
  const at = Date.UTC(year, month - 1, 15, 12);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(at).map((part) => [part.type, Number(part.value)]));
  const value = (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - at) / 3_600_000;
  offsets.set(key, value);
  return value;
}
/** Fusos de uma cidade à outra: positivo é para leste. Do outro lado do mundo, o caminho mais curto. */
export function zonesBetween(from: City, to: City, year: number, month: number): number {
  const gap = offsetOf(to.zone, year, month) - offsetOf(from.zone, year, month);
  return gap > 12 ? gap - 24 : gap <= -12 ? gap + 24 : gap;
}

export const TRAVEL = {
  /** Dias para o corpo acertar cada fuso: para leste demora mais. */
  east: 1.4, west: 0.87,
  /** Quantos dias antes do primeiro jogo o time chega. */
  arrive: { cedo: 8, normal: 3, casa: 1 } as const,
  /** Força perdida com 9 fusos ou mais, no dia em que se chega. */
  max: 1, full: 9,
  /** Abaixo disto o corpo nem nota, e a partir daqui dá para escolher quando viajar. */
  feel: 3, choose: 4,
  cost: { cedo: 1, livre: 1 },
  link: { casa: { fatigue: 4, homesick: -15 }, direto: { homesick: 5 }, livre: { morale: 4 } }
};
/** Quanto falta (0 a 1) para o corpo se ajustar, `days` dias depois de chegar. */
export function jetLeft(zones: number, days: number): number {
  const size = Math.abs(zones);
  if (size < TRAVEL.feel) return 0;
  const need = zones > 0 ? Math.min(size * TRAVEL.east, (24 - size) * TRAVEL.west) : size * TRAVEL.west;
  return Math.max(0, 1 - days / need);
}
export const jetCost = (zones: number, days: number): number => Math.round(Math.min(TRAVEL.max, Math.abs(zones) / TRAVEL.full) * jetLeft(zones, days) * 10) / 10;

export type TripWhen = keyof typeof TRAVEL.arrive;
export type TripLink = 'casa' | 'direto' | 'livre';
/** O que você escolheu para um campeonato (chave: "temporada:nome"). */
export interface Trip { when?: TripWhen; link?: TripLink }
export const tripKey = (season: number, name: string) => `${season}:${name}`;
export const tripFor = (state: PlayerCareerState, entry: CalendarEntry): Trip => state.trips?.[tripKey(state.seasonNumber, entry.name)] ?? {};

const eventsOf = (state: PlayerCareerState) => (state.calendar ?? []).filter((entry) => entryKind(entry) === 'event');
/** O campeonato que o time jogou logo antes deste. */
export function before(state: PlayerCareerState, entry: CalendarEntry): CalendarEntry | null {
  const events = eventsOf(state);
  return events[events.findIndex((one) => one.index === entry.index) - 1] ?? null;
}
/** De onde o seu time sai para este campeonato: a base, ou a cidade do anterior se vocês emendaram. */
export function leavesFrom(state: PlayerCareerState, entry: CalendarEntry): City {
  const { link } = tripFor(state, entry);
  const last = link && link !== 'casa' ? before(state, entry) : null;
  return venueOf(last) ?? baseOf(state.orgId);
}
export interface Journey { from: City; to: City; zones: number }
export function journeyOf(state: PlayerCareerState, entry: CalendarEntry | undefined): Journey | null {
  const to = venueOf(entry);
  if (!entry || !to || state.orgId === 'lan-house') return null;
  const from = leavesFrom(state, entry);
  return { from, to, zones: zonesBetween(from, to, state.year, entry.month ?? 6) };
}

const STEPS: MajorStageKey[] = ['stage1', 'stage2', 'stage3'];
const STAGE_DAYS = 5;
/** Quantos dias de campeonato já passaram para quem entrou no stage `entry`. */
function daysIn(campaign: CampaignMajorState, stage: MajorStageKey | null, entry: MajorStageKey | null): number {
  const { rounds } = campaign.engine;
  const at = rounds.length - 1;
  if (!stage) return at;
  const first = Math.max(0, rounds.findIndex((round) => round.series.some((series) => series.config.phase === stage)));
  return Math.max(0, (STEPS.indexOf(stage) - STEPS.indexOf(entry ?? stage)) * STAGE_DAYS + at - first);
}
export interface Jet { us?: number; them?: number; /** Quantos fusos o seu time atravessou e em quantos dias passa. */ zones?: number; left?: number }
/** O fuso no dia desta série, dos dois lados. null: ninguém sente nada. */
export function jetToday(state: PlayerCareerState, eventIndex: number, campaign: CampaignMajorState, stage: MajorStageKey | null, against: string): Jet | null {
  const entry = state.calendar?.[eventIndex];
  const trip = journeyOf(state, entry);
  if (!entry || !trip) return null;
  const mine = stage ? majorEntryStage(state, eventIndex) : null;
  const days = TRAVEL.arrive[tripFor(state, entry).when ?? 'normal'] + daysIn(campaign, stage, mine);
  const us = jetCost(trip.zones, days);
  const place = stage ? majorRanking(state, eventIndex).findIndex((org) => org.id === against) : -1;
  const theirs = stage ? (place < 0 || place >= 16 ? 'stage1' : place >= 8 ? 'stage2' : 'stage3') : null;
  const zones = zonesBetween(baseOf(against), trip.to, state.year, entry.month ?? 6);
  const them = jetCost(zones, TRAVEL.arrive.normal + daysIn(campaign, stage, theirs));
  if (!us && !them) return null;
  const need = Math.ceil(days / (1 - jetLeft(trip.zones, days)) - days);
  return { ...(us ? { us, zones: trip.zones, left: Math.max(1, need) } : {}), ...(them ? { them } : {}) };
}

/** A hora em casa (o seu país) quando são `minutes` no campeonato; null quando é a mesma. */
export function homeClock(state: PlayerCareerState, entry: CalendarEntry | undefined, minutes: number): number | null {
  const city = venueOf(entry);
  if (!entry || !city) return null;
  const zone = COUNTRY_ZONE[state.country] ?? CITY.get(REGION_BASE[regionOf(state.country)])!.zone;
  const gap = offsetOf(zone, state.year, entry.month ?? 6) - offsetOf(city.zone, state.year, entry.month ?? 6);
  return gap ? (((minutes + gap * 60) % 1440) + 1440) % 1440 : null;
}

// ── O ano em viagens ────────────────────────────────────────────────────────────────────────────────────────────
const RAD = Math.PI / 180;
export function distanceKm(a: City, b: City): number {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** Horas de voo: velocidade de avião comercial, mais subida e descida. */
export const flightHours = (a: City, b: City): number => (a === b ? 0 : distanceKm(a, b) / 820 + 0.6);
export interface TravelYear { cities: number; countries: number; hours: number; longest: { city: string; hours: number } | null }
/** As viagens do ano, na ordem dos campeonatos. `orgId` é o time de cada resultado. */
export function travelYear(state: PlayerCareerState, season: number, results: ReadonlyArray<Pick<TournamentResult, 'name' | 'orgId' | 'benched' | 'skipped' | 'location'>>, team: string): TravelYear {
  const cities = new Map<string, City>();
  let hours = 0;
  let longest: TravelYear['longest'] = null;
  let here: City | null = null;
  const fly = (from: City, to: City) => {
    const time = flightHours(from, to);
    hours += time;
    return time;
  };
  let base = baseOf(team);
  for (const result of results) {
    const to = venueOf(result);
    if (!to || (result.skipped && !result.benched)) continue;
    const link = state.trips?.[tripKey(season, result.name)]?.link;
    if (here && (!link || link === 'casa')) { fly(here, base); here = null; }
    base = baseOf(result.orgId ?? team);
    const time = fly(here ?? base, to);
    if (time && (!longest || time > longest.hours)) longest = { city: to.name, hours: time };
    cities.set(to.name, to);
    here = to;
  }
  if (here) fly(here, base);
  return { cities: cities.size, countries: new Set([...cities.values()].map((city) => city.country)).size, hours: Math.round(hours), longest: longest && { city: longest.city, hours: Math.round(longest.hours) } };
}
export function travelText(year: TravelYear): string | null {
  if (!year.cities || !year.longest) return null;
  const many = (value: number, one: string, more: string) => `${value} ${value === 1 ? one : more}`;
  return `${many(year.cities, 'cidade', 'cidades')} em ${many(year.countries, 'país', 'países')} e ${year.hours} horas de voo. A viagem mais longa foi para ${year.longest.city}: ${many(year.longest.hours, 'hora', 'horas')} no ar.`;
}
