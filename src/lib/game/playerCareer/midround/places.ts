// src/lib/game/playerCareer/midround/places.ts
// As posições dos mapas do rodízio (os 7 de hoje e a Overpass, a Train, a Vertigo e a Cobblestone, que entram na carreira), com o nome que cada língua usa e quem pode estar em cada uma. É daqui que a
// cena do round (scene.ts) tira onde você está. Mapa fora desta lista joga só com as situações antigas.
import type { Language, MapId, MapSide } from '../../types';

export type Zone = 'A' | 'B' | 'M';
export type Site = 'A' | 'B';

export interface Place {
  id: string;
  pt: string;
  /** Gênero em português: "no fundo", "na banana". */
  feminine: boolean;
  plural: boolean;
  en: string;
  /** Preposição em inglês; vazia em "mid". */
  at: string;
  es: string;
  /** t: TR antes do plant · c: CT antes do plant · p: TR no pós-plant · r: CT no retake. */
  who: string;
  zones: Zone[];
}

// nome pt | gênero | inglês | preposição | espanhol | quem | zonas
const ROWS: Partial<Record<MapId, string>> = {
  mirage: `palácio|m|palace|in|palace|tp|A
caverna|f|A ramp|on|rampa de A|tp|A
tripla|f|triple|at|triple|cp|A
NIP|m|jungle|in|jungle|cr|A
base CT|f|CT|in|CT|cr|AB
meio|m|mid||medio|tc|M
janelão|m|window|in|window|c|M
ligação|f|connector|in|connector|tcr|AM
L|m|B short|on|B short|tc|BM
caminho de rato|m|underpass|in|underpass|t|M
tapete do B|m|B apartments|in|B apartments|tp|B
van|f|van|at|van|cp|B
mercado|m|market|in|market|cr|B`,
  inferno: `tapete|m|apartments|in|apartments|tp|A
varanda|f|balcony|on|balcony|tp|A
pit|m|pit|in|pit|cp|A
cemitério|m|graveyard|in|graveyard|cp|A
biblioteca|f|library|in|library|cr|A
meio|m|mid||medio|tcp|AM
meio falso|m|alt mid|in|alt mid|t|M
arco|m|arch|at|arch|cr|AM
banana|f|banana|in|banana|tcp|B
carro da banana|m|car|at|car|tcp|B
caixão|m|coffins|at|coffins|cp|B
escuro do B|m|dark|in|dark|cp|B
fonte|f|fountain|at|fountain|cp|B
base CT|f|CT|in|CT|cr|B`,
  dust2: `fundo|m|A long|on|A long|tcp|A
carro do fundo|m|A car|at|A car|cp|A
rampa do A|f|A ramp|on|rampa de A|cpr|A
elevador|m|elevator|at|elevator|cp|A
base CT|f|CT|in|CT|cr|AB
varanda|f|A short|on|A short|tcpr|AM
meio|m|mid||medio|tc|M
porta do meio|f|mid doors|at|mid doors|c|M
escuro baixo|m|lower tunnels|in|lower tunnels|t|BM
escuro de cima|m|upper tunnels|in|upper tunnels|tp|B
altar|m|B plat|on|B plat|cp|B
carro do B|m|B car|at|B car|cp|B
porta do B|f|B doors|at|B doors|cr|B
buraco do B|m|B window|at|B window|cr|B`,
  nuke: `miolo|m|hut|in|hut|tp|A
porta simples|f|squeaky|at|squeaky|tp|A
telhado TR|m|T roof|on|T roof|t|AM
rádio|m|radio|in|radio|t|BM
cat|m|rafters|on|rafters|cpr|A
pardal|m|heaven|in|heaven|cr|A
rampa|f|ramp|on|rampa|tcpr|B
fora|m|outside||outside|tc|M
vermelho|m|T red|at|T red|tc|M
galpão|m|garage|in|garage|cr|AM
secret|m|secret|in|secret|tp|B
duto|m|vent|in|vent|cpr|AB
double doors|m|double doors|at|double doors|cpr|B
breaking bad|m|decon|in|decon|cpr|B`,
  cache: `galpão|m|A main|in|A main|tp|A
azul|f|squeaky|at|squeaky|tp|A
empilhadeira|f|forklift|at|forklift|cp|A
fundo do A|m|quad|at|quad|cp|A
carro|m|truck|at|truck|cr|A
meio|m|mid||medio|tc|M
garagem|f|garage|in|garage|t|M
rampa|f|highway|on|highway|tcpr|AM
ligação|f|connector|in|connector|cr|AM
duto|m|vents|in|vents|tcr|BM
miolo|m|B main|in|B main|tp|B
3D|m|checkers|in|checkers|tcr|B
céu do B|m|heaven|in|heaven|cr|B
debaixo do céu|m|hell|in|hell|cr|B`,
  ancient: `A main|m|A main|in|A main|tp|A
donut|m|donut|in|donut|tcpr|AM
big box|m|big box|at|big box|cp|A
templo|m|temple|in|temple|cr|A
base CT|f|CT|in|CT|cr|AB
meio|m|mid||medio|tc|M
cubby|m|cubby|in|cubby|tc|M
casa|f|house|in|house|c|M
jaguar|m|jaguar|at|jaguar|tc|M
rampa do B|f|B ramp|on|rampa de B|tcp|B
caverna|f|cave|in|cave|tcpr|BM
pilar|m|pillar|at|pillar|cp|B
long do B|m|B long|on|B long|cpr|B
corredor do B|m|back halls|in|back halls|cr|B`,
  anubis: `A main|m|A main|in|A main|tp|A
canal|m|canal|in|canal|tcp|AM
céu|m|heaven|in|heaven|cpr|A
plat|m|plat|on|plat|cp|A
túnel|m|tunnel|in|tunnel|cr|A
meio|m|mid||medio|tc|M
ponte|f|bridge|on|puente|tcp|AM
porta do meio|f|mid doors|at|mid doors|tcr|M
conector do A|m|A connector|in|A connector|tcr|A
conector do B|m|B connector|in|B connector|cr|B
ruínas|fp|ruins|in|ruins|t|B
B long|m|B long|on|B long|t|B
B main|m|B main|in|B main|tp|B
pilar|m|pillar|at|pillar|cp|B
fundo do B|m|back site|in|back site|cp|B
palácio|m|palace|in|palace|cr|B`,
  overpass: `banheiro|m|toilets|in|toilets|tcp|A
fundo|m|A long|on|A long|tcp|A
banco|m|bank|at|bank|cr|A
van|f|van|at|van|cp|A
base CT|f|CT|in|CT|cr|AB
fonte|f|fountain|at|fountain|t|M
parque|m|playground|in|playground|t|AM
balão|m|balloons|at|balloons|tc|AM
ligação|f|connector|in|connector|tcr|BM
sapão|m|monster|in|monster|tp|B
água|f|water|in|water|tcpr|B
areia|f|sandbags|at|sandbags|cp|B
pilar|m|pillar|at|pillar|cp|B
varanda|f|heaven|in|heaven|cr|B`,
  train: `A main|m|A main|in|A main|tp|A
ivy|f|ivy|in|ivy|tcpr|A
popdog|m|popdog|in|popdog|tcp|A
olof|m|olof|at|olof|cp|A
elétrica|f|e-box|at|e-box|cp|A
debaixo do céu|m|hell|in|hell|cr|A
céu|m|heaven|in|heaven|cr|A
bomb antigo|m|old bomb|at|old bomb|cr|A
ligação|f|connector|in|connector|cr|AB
cozinha|f|kitchen|in|kitchen|t|BM
beco|m|alley|in|alley|t|AM
corredor do B|m|B halls|in|B halls|tcp|BM
B de cima|m|upper B|in|upper B|tcp|B
rampa do B|f|B ramp|on|rampa de B|tp|B
vagão do bomb|m|bomb train|at|bomb train|cp|B
fundo do B|m|back site|in|back site|cpr|B`,
  vertigo: `rampa|f|ramp|on|rampa|tp|A
topo da rampa|m|top ramp|on|top ramp|tcp|A
areia|f|sandbags|at|sandbags|cp|A
elevador|m|elevator|in|elevator|cr|A
céu|m|heaven|in|heaven|cpr|A
short|m|short|on|short|tcr|AM
meio|m|mid||medio|tc|M
fundo do meio|m|bottom mid||bottom mid|t|M
gerador|m|generator|at|generator|t|M
meio CT|m|CT mid|in|CT mid|cr|AM
ligação|f|connector|in|connector|tcr|BM
base CT|f|CT|in|CT|cr|AB
B main|m|B main|in|B main|tp|B
escada do B|f|B stairs|on|B stairs|tcp|B
caixas do B|fp|quad|at|quad|cp|B
fundo do B|m|back site|in|back site|cp|B`,
  cobblestone: `fundo|m|A long|on|A long|tcp|A
estábulo|m|stables|at|stables|cp|A
caminhão|m|truck|at|truck|cp|A
rampa do A|f|A ramp|on|rampa de A|tcpr|A
varanda|f|balcony|on|balcony|cr|A
base CT|f|CT|in|CT|cr|AB
pátio|m|courtyard|in|courtyard|t|AM
corredor|m|side hall|in|side hall|t|M
meio|m|mid||medio|tc|M
ligação|f|connector|in|connector|cr|BM
cripta|f|crypt|in|crypt|t|B
corredor do B|m|B halls|in|B halls|tp|B
B main|m|B main|in|B main|tcp|B
drop|m|drop|at|drop|tcpr|BM
plat|m|plat|on|plat|cp|B
galinheiro|m|chicken|at|chicken|cp|B
fundo do B|m|back of B|at|back of B|cr|B`
};

const parse = (map: string, text: string): Place[] => text.split('\n').map((line) => {
  const [pt, gender, en, at, es, who, zones] = line.split('|');
  return { id: `${map}.${pt}`, pt, feminine: gender[0] === 'f', plural: gender.endsWith('p'), en, at, es, who, zones: [...zones] as Zone[] };
});

export const PLACES = Object.fromEntries(Object.entries(ROWS).map(([map, text]) => [map, parse(map, text!)])) as Partial<Record<MapId, Place[]>>;

export const flagOf = (side: MapSide, planted: boolean): string => (planted ? (side === 't' ? 'p' : 'r') : side === 't' ? 't' : 'c');

/** As posições em que esse lado pode estar agora, na zona pedida. */
export const placesFor = (map: MapId | undefined, side: MapSide, planted: boolean, zone?: Zone): Place[] => {
  const flag = flagOf(side, planted);
  return (map ? PLACES[map] ?? [] : []).filter((place) => place.who.includes(flag) && (!zone || place.zones.includes(zone)));
};

/** O nome na frase. `em`: onde; `de`: origem; `por`: caminho; `o`: com artigo; sem forma: só o nome. */
export function placeText(place: Place, lang: Language, form?: string): string {
  if (lang === 'en') return form === 'em' && place.at ? `${place.at} ${place.en}` : place.en;
  if (lang === 'es') return form === 'em' ? `en ${place.es}` : form === 'de' ? `de ${place.es}` : form === 'por' ? `por ${place.es}` : place.es;
  const { pt, feminine } = place;
  // "Debaixo do céu" (Cache) também não: nunca "no debaixo do céu".
  if (pt === 'debaixo do céu') return form === 'por' ? `por ${pt}` : pt;
  // "Fora" (Nuke) não leva artigo: "lá fora", nunca "no fora".
  if (pt === 'fora' && form) return form === 'de' ? 'lá de fora' : form === 'por' ? 'por fora' : 'lá fora';
  const s = place.plural ? 's' : '';
  if (form === 'em') return `${feminine ? 'na' : 'no'}${s} ${pt}`;
  if (form === 'de') return `${feminine ? 'da' : 'do'}${s} ${pt}`;
  if (form === 'por') return `${feminine ? 'pela' : 'pelo'}${s} ${pt}`;
  if (form === 'o') return `${feminine ? 'a' : 'o'}${s} ${pt}`;
  return pt;
}

// Onde dá para pickar no começo do round: de TR, de CT e de AWP (dos dois lados).
const PEEKS: Partial<Record<MapId, { t: string; ct: string; awp: string }>> = {
  mirage: { t: 'meio|palácio|tapete do B', ct: 'janelão|ligação|palácio', awp: 'meio|tripla' },
  inferno: { t: 'banana|meio|tapete', ct: 'banana|tapete|arco', awp: 'banana|meio|biblioteca' },
  dust2: { t: 'fundo|porta do meio|varanda', ct: 'fundo|porta do meio|escuro de cima', awp: 'fundo|porta do meio' },
  nuke: { t: 'fora|rampa|porta simples', ct: 'fora|rampa|telhado TR', awp: 'fora|rampa' },
  cache: { t: 'meio|galpão|miolo', ct: 'meio|galpão|3D', awp: 'meio|galpão' },
  ancient: { t: 'meio|donut|rampa do B', ct: 'meio|caverna|donut', awp: 'meio|rampa do B' },
  anubis: { t: 'ponte|canal|B long', ct: 'ponte|canal|B main', awp: 'ponte|canal' },
  overpass: { t: 'banheiro|balão|água', ct: 'banheiro|balão|água', awp: 'fundo|banheiro' },
  train: { t: 'A main|ivy|corredor do B', ct: 'ivy|popdog|corredor do B', awp: 'ivy|A main' },
  vertigo: { t: 'meio|topo da rampa|escada do B', ct: 'topo da rampa|meio|short', awp: 'meio|topo da rampa' },
  cobblestone: { t: 'fundo|meio|B main', ct: 'fundo|meio|B main', awp: 'fundo|meio' }
};

export const peeksFor = (map: MapId | null, side: MapSide, awp: boolean): Place[] => {
  const names = (map && PEEKS[map]?.[awp ? 'awp' : side])?.split('|') ?? [];
  return names.flatMap((name) => PLACES[map!]!.filter((place) => place.pt === name));
};
