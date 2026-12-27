// src/lib/game/playerCareer/playbookData.ts
// As 77 táticas do caderno do time: 11 mapas, 4 de TR e 3 de CT, nas 3 línguas do jogo. Só dados: a regra (domínio,
// treino, estudo, manjada) mora em playbook.ts. Cada texto é "português | inglês | espanhol"; em espanhol as posições
// ficam em inglês, menos medio, rampa e puente. O desenho sai das rotas e das granadas, sobre um esquema do mapa
// fora de escala. A Cobblestone é a que voltou ao CS2 em novembro de 2026, com as posições novas.
import type { Language, MapId } from '../types';
import type { PlayerRole } from './engine';

export type TacticSide = 'tr' | 'ct';
export type Grenade = 'smoke' | 'flash' | 'molotov';
export type Localized = Record<Language, string>;
/** Posição no esquema do mapa: o nome nas 3 línguas e onde fica (0 a 100). */
export interface MapPlace { name: Localized; x: number; y: number }
/** Por onde vai quem joga a tática. Uma posição só: quem segura ali. */
export interface TacticRoute { path: string[]; players: number }
export interface Tactic {
  id: string;
  map: MapId;
  side: TacticSide;
  name: Localized;
  steps: Localized[];
  parts: Record<PlayerRole, Localized>;
  routes: TacticRoute[];
  nades: Array<{ kind: Grenade; at: string }>;
}

/** "português | inglês | espanhol" */
export const text3 = (raw: string): Localized => {
  const [pt = '', en = '', es = ''] = raw.split('|').map((part) => part.trim());
  return { 'pt-BR': pt, en, es };
};

const place = (raw: string, x: number, y: number): MapPlace => ({ name: text3(raw), x, y });
const same = (name: string, x: number, y: number) => place(`${name} | ${name} | ${name}`, x, y);

/** `T`, `CT`, `A` e `B` existem em todo mapa: as bases e os dois bombs. */
export const TACTIC_PLACES: Partial<Record<MapId, Record<string, MapPlace>>> = {
  mirage: {
    T: place('TR | T | TR', 92, 34), CT: place('Base CT | CT | CT', 26, 74), A: same('A', 54, 78), B: same('B', 20, 26),
    palacio: place('Palácio | Palace | Palace', 74, 90), caverna: place('Caverna | A Ramp | Rampa de A', 76, 66), tripla: place('Tripla | Triple | Triple', 50, 66), nip: place('NIP | Jungle | Jungle', 36, 62),
    meio: place('Meio | Mid | Medio', 62, 46), janelao: place('Janelão | Window | Window', 32, 46), ligacao: place('Ligação | Connector | Connector', 48, 54), l: place('L | B Short | B Short', 38, 34),
    rato: place('Caminho de rato | Underpass | Underpass', 56, 32), tapete: place('Tapete do B | B Apartments | B Apartments', 46, 12), van: same('Van', 12, 14), mercado: place('Mercado | Market | Market', 16, 46)
  },
  inferno: {
    T: place('TR | T | TR', 8, 66), CT: place('Base CT | CT | CT', 74, 24), A: same('A', 80, 66), B: same('B', 48, 18),
    tapete: place('Tapete | Apartments | Apartments', 50, 88), varanda: place('Varanda | Balcony | Balcony', 68, 82), pit: same('Pit', 90, 84), cemiterio: place('Cemitério | Graveyard | Graveyard', 92, 62),
    biblioteca: place('Biblioteca | Library | Library', 80, 48), meio: place('Meio | Mid | Medio', 42, 62), meiofalso: place('Meio falso | Alt Mid | Alt Mid', 42, 74), arco: place('Arco | Arch | Arch', 62, 48),
    banana: same('Banana', 34, 42), carro: place('Carro da banana | Car | Car', 38, 32), caixao: place('Caixão | Coffins | Coffins', 56, 6), escuro: place('Escuro do B | Dark | Dark', 34, 12), fonte: place('Fonte | Fountain | Fountain', 60, 20)
  },
  dust2: {
    T: place('TR | T | TR', 38, 92), CT: place('Base CT | CT | CT', 60, 22), A: same('A', 82, 14), B: same('B', 16, 14),
    fundo: place('Fundo | A Long | A Long', 90, 54), carrofundo: place('Carro do fundo | A Car | A Car', 94, 34), rampa: place('Rampa do A | A Ramp | Rampa de A', 80, 28), elevador: place('Elevador | Elevator | Elevator', 72, 10),
    varanda: place('Varanda | A Short | A Short', 66, 42), meio: place('Meio | Mid | Medio', 46, 54), portameio: place('Porta do meio | Mid Doors | Mid Doors', 46, 34), escurobaixo: place('Escuro baixo | Lower Tunnels | Lower Tunnels', 28, 64),
    escurocima: place('Escuro de cima | Upper Tunnels | Upper Tunnels', 16, 46), altar: place('Altar | B Plat | B Plat', 8, 24), carrob: place('Carro do B | B Car | B Car', 24, 28), portab: place('Porta do B | B Doors | B Doors', 34, 20), buraco: place('Buraco do B | B Window | B Window', 32, 8)
  },
  nuke: {
    T: place('TR | T | TR', 8, 52), CT: place('Base CT | CT | CT', 92, 50), A: same('A', 58, 50), B: same('B', 64, 14),
    miolo: place('Miolo | Hut | Hut', 42, 44), metal: place('Porta simples | Squeaky | Squeaky', 44, 58), telhado: place('Telhado TR | T Roof | T Roof', 26, 62), radio: place('Rádio | Radio | Radio', 28, 32),
    cat: place('Cat | Rafters | Rafters', 70, 40), pardal: place('Pardal | Heaven | Heaven', 74, 54), rampa: place('Rampa | Ramp | Rampa', 42, 22), fora: place('Fora | Outside | Outside', 48, 80),
    vermelho: place('Vermelho | T Red | T Red', 30, 86), galpao: place('Galpão | Garage | Garage', 72, 72), segredo: place('Secret | Secret | Secret', 66, 92), duto: place('Duto | Vent | Vent', 58, 32), portabaixo: place('Double Doors | Double Doors | Double Doors', 80, 20), breaking: place('Breaking Bad | Decon | Decon', 54, 20)
  },
  cache: {
    T: place('TR | T | TR', 92, 44), CT: place('Base CT | CT | CT', 8, 46), A: same('A', 28, 22), B: same('B', 28, 80),
    galpao: place('Galpão | A Main | A Main', 56, 10), porta: place('Azul | Squeaky | Squeaky', 54, 26), empilhadeira: place('Empilhadeira | Forklift | Forklift', 38, 12), fundoa: place('Fundo do A | Quad | Quad', 16, 12),
    carro: place('Carro | Truck | Truck', 16, 32), meio: place('Meio | Mid | Medio', 54, 48), garagem: place('Garagem | Garage | Garage', 72, 48), rampa: place('Rampa | Highway | Highway', 38, 38), ligacao: place('Ligação | Connector | Connector', 32, 52),
    duto: place('Duto | Vents | Vents', 46, 64), miolo: place('Miolo | B Main | B Main', 58, 84), tresd: place('3D | Checkers | Checkers', 44, 90), ceu: place('Céu | Heaven | Heaven', 16, 66), baixo: place('Debaixo do céu | Hell | Hell', 12, 80)
  },
  ancient: {
    T: place('TR | T | TR', 48, 94), CT: place('Base CT | CT | CT', 50, 8), A: same('A', 22, 26), B: same('B', 78, 32),
    amain: same('A Main', 16, 58), donut: same('Donut', 36, 40), bigbox: same('Big Box', 10, 18), templo: place('Templo | Temple | Temple', 34, 16), meio: place('Meio | Mid | Medio', 48, 58), cubby: same('Cubby', 54, 44),
    casa: place('Casa | House | House', 62, 66), jaguar: same('Jaguar', 58, 30), rampab: place('Rampa do B | B Ramp | Rampa de B', 86, 62), caverna: place('Caverna | Cave | Cave', 68, 48), pilar: place('Pilar | Pillar | Pillar', 88, 24),
    longb: place('Long do B | B Long | B Long', 90, 42), corredorb: place('Corredor do B | Back Halls | Back Halls', 68, 16)
  },
  anubis: {
    T: place('TR | T | TR', 54, 94), CT: place('Base CT | CT | CT', 58, 8), A: same('A', 82, 34), B: same('B', 22, 34),
    amain: same('A Main', 90, 62), canal: same('Canal', 72, 66), ceu: place('Céu | Heaven | Heaven', 74, 18), plat: same('Plat', 92, 24), tunel: place('Túnel | Tunnel | Tunnel', 64, 26), meio: place('Meio | Mid | Medio', 54, 50),
    ponte: place('Ponte | Bridge | Puente', 52, 64), portasmeio: place('Portas do meio | Mid Doors | Mid Doors', 50, 34), conectora: place('Conector do A | A Connector | A Connector', 66, 48), conectorb: place('Conector do B | B Connector | B Connector', 34, 42),
    ruinas: place('Ruínas | Ruins | Ruins', 34, 74), blong: same('B Long', 8, 50), bmain: same('B Main', 22, 60), pilar: place('Pilar | Pillar | Pillar', 12, 26), fundob: place('Fundo do B | Back Site | Back Site', 24, 16), palacio: place('Palácio | Palace | Palace', 40, 20)
  },
  overpass: {
    T: place('TR | T | TR', 62, 94), CT: place('Base CT | CT | CT', 50, 8), A: same('A', 34, 22), B: same('B', 76, 32),
    banheiro: place('Banheiro | Toilets | Toilets', 28, 52), fundo: place('Fundo | A Long | A Long', 12, 38), banco: place('Banco | Bank | Bank', 36, 8), van: same('Van', 18, 14), fonte: place('Fonte | Fountain | Fountain', 40, 82), parque: place('Parque | Playground | Playground', 22, 72),
    balao: place('Balão | Balloons | Balloons', 44, 60), ligacao: place('Ligação | Connector | Connector', 56, 48), sapao: place('Sapão | Monster | Monster', 90, 58), agua: place('Água | Water | Water', 74, 50), areia: place('Areia | Sandbags | Sandbags', 92, 38), pilar: place('Pilar | Pillar | Pillar', 88, 24), varanda: place('Varanda | Heaven | Heaven', 66, 18)
  },
  train: {
    T: place('TR | T | TR', 8, 20), CT: place('Base CT | CT | CT', 92, 72), A: same('A', 60, 32), B: same('B', 58, 80),
    beco: place('Beco | Alley | Alley', 28, 8), ivy: same('Ivy', 66, 8), amain: same('A Main', 36, 28), popdog: same('Popdog', 38, 46), olof: same('Olof', 48, 16), eletrica: place('Elétrica | E-Box | E-Box', 54, 46),
    baixo: place('Debaixo do céu | Hell | Hell', 74, 22), ceu: place('Céu | Heaven | Heaven', 80, 40), bombantigo: place('Bomb antigo | Old Bomb | Old Bomb', 90, 18), ligacao: place('Ligação | Z Connector | Z Connector', 76, 58),
    cozinha: place('Cozinha | Kitchen | Kitchen', 14, 54), corredorb: place('Corredor do B | B Halls | B Halls', 26, 68), bcima: place('B de cima | Upper B | Upper B', 42, 64), rampab: place('Rampa do B | B Ramp | Rampa de B', 36, 84), vagaob: place('Vagão do bomb | Bomb Train | Bomb Train', 66, 70), fundob: place('Fundo do B | Back Site | Back Site', 80, 84)
  },
  vertigo: {
    T: place('TR | T | TR', 10, 78), CT: place('Base CT | CT | CT', 80, 12), A: same('A', 80, 70), B: same('B', 24, 22),
    rampa: place('Rampa | Ramp | Rampa', 52, 94), toporampa: place('Topo da rampa | Top Ramp | Top Ramp', 74, 86), areia: place('Areia | Sandbags | Sandbags', 92, 95), elevador: place('Elevador | Elevator | Elevator', 72, 46), ceu: place('Céu | Heaven | Heaven', 92, 48), short: same('Short', 62, 66),
    meio: place('Meio | Mid | Medio', 48, 48), fundomeio: place('Fundo do meio | Bottom Mid | Bottom Mid', 32, 66), gerador: place('Gerador | Generator | Generator', 20, 50), meioct: place('Meio CT | CT Mid | CT Mid', 62, 28), ligacao: place('Ligação | Connector | Connector', 46, 26),
    tunel: place('Túnel | Tunnels | Tunnels', 34, 86), bmain: same('B Main', 6, 56), escadab: place('Escada do B | B Stairs | B Stairs', 10, 38), quadrado: place('Caixas do B | Quad | Quad', 42, 6), fundob: place('Fundo do B | Back Site | Back Site', 8, 8)
  },
  cobblestone: {
    T: place('TR | T | TR', 50, 94), CT: place('Base CT | CT | CT', 46, 6), A: same('A', 28, 24), B: same('B', 80, 28),
    patio: place('Pátio | Courtyard | Courtyard', 28, 78), passarela: place('Passarela | Catwalk | Catwalk', 14, 64), fundo: place('Fundo | A Long | A Long', 8, 52), estabulo: place('Estábulo | Stables | Stables', 8, 36), caminhao: place('Caminhão | Truck | Truck', 24, 10),
    corredor: place('Corredor | Side Hall | Side Hall', 48, 74), meio: place('Meio | Mid | Medio', 46, 56), rampaa: place('Rampa do A | A Ramp | Rampa de A', 34, 42), varanda: place('Varanda | Balcony | Balcony', 46, 26), ligacao: place('Ligação | Connector | Connector', 60, 16),
    cripta: place('Cripta | Crypt | Crypt', 70, 80), corredorb: place('Corredor do B | B Halls | B Halls', 84, 66), bmain: same('B Main', 82, 48), drop: same('Drop', 64, 42), plat: same('Plat', 92, 14), galinheiro: place('Galinheiro | Chicken | Chicken', 94, 42), fundob: place('Fundo do B | Back of B | Back of B', 76, 8)
  }
};

const GRENADES: Record<string, Grenade> = { S: 'smoke', F: 'flash', M: 'molotov' };
/** Rotas: "T>banana>B*3, T>meio" (o número é quantos vão). Granadas: "S:caixao F:B". */
function tactic(id: string, name: string, routes: string, nades: string, steps: string[], parts: Record<PlayerRole, string>): Tactic {
  const [map, side] = id.split('-') as [MapId, TacticSide];
  return {
    id, map, side, name: text3(name), steps: steps.map(text3),
    parts: Object.fromEntries(Object.entries(parts).map(([role, raw]) => [role, text3(raw)])) as Record<PlayerRole, Localized>,
    routes: routes.split(',').map((raw) => { const [path, players] = raw.trim().split('*'); return { path: path.split('>'), players: Number(players ?? 1) }; }),
    nades: nades.split(' ').filter(Boolean).map((raw) => { const [kind, at] = raw.split(':'); return { kind: GRENADES[kind], at }; })
  };
}

export const TACTICS: readonly Tactic[] = [
  // Mirage
  tactic('mirage-tr-exec-a', 'Exec A completa | Full A execute | Exec de A completa', 'T>caverna>A*3, T>palacio>A*2', 'S:nip S:CT S:ligacao F:A', [
    'Pegar caverna e palácio sem fazer barulho | Take A ramp and palace quietly | Tomar rampa de A y palace sin hacer ruido',
    'Smoke no NIP, na base CT e na ligação | Smoke jungle, CT and connector | Smoke en jungle, CT y connector',
    'Flash por cima do bomb e os dois lados saem juntos | Flash over the site and both sides go together | Flash por encima del site y los dos lados salen juntos',
    'Plantar para a caverna e cravar a volta | Plant for A ramp and hold the retake | Plantar para rampa de A y holdear el retake'
  ], {
    entry: 'Sair da caverna na flash e limpar a tripla | Swing out of A ramp off the flash and clear triple | Salir de rampa de A con la flash y limpiar triple',
    support: 'Smokar o NIP e a base CT, depois bangar o bomb | Smoke jungle and CT, then flash the site | Smokear jungle y CT, después flashear el site',
    rifler: 'Sair do palácio junto e tradar o entry | Come out of palace on time and trade the entry | Salir de palace a tiempo y tradear al entry',
    awper: 'Cravar a ligação até a smoke cair, depois cobrir a base CT | Hold connector until the smoke lands, then watch CT | Holdear connector hasta que caiga la smoke, después cubrir CT',
    lurker: 'Fazer presença no meio e pegar a rotação pela ligação | Show presence mid and catch the rotation in connector | Hacer presencia en medio y agarrar la rotación en connector',
    igl: 'Contar as smokes e só então soltar a call | Count the smokes, then call the go | Contar las smokes y recién ahí dar la call'
  }),
  tactic('mirage-tr-split-a', 'Split A | A split | Split de A', 'T>meio>ligacao>A*2, T>caverna>A*3', 'S:janelao S:CT F:ligacao F:A', [
    'Smoke no janelão para tomar o meio | Smoke window to take mid | Smoke en window para tomar medio',
    'Dois sobem até a ligação, três esperam na caverna | Two move up to connector, three wait in A ramp | Dos suben a connector, tres esperan en rampa de A',
    'Smoke na base CT e flash dos dois lados | Smoke CT and flash from both sides | Smoke en CT y flash de los dos lados',
    'Sair ao mesmo tempo e apertar o NIP no meio | Go at the same time and squeeze jungle | Salir al mismo tiempo y apretar jungle'
  ], {
    entry: 'Sair primeiro da caverna quando a ligação abrir | First out of A ramp once connector opens | Salir primero de rampa de A cuando abra connector',
    support: 'Smokar o janelão e depois a base CT | Smoke window, then CT | Smokear window y después CT',
    rifler: 'Entrar pela ligação e limpar o NIP | Push through connector and clear jungle | Entrar por connector y limpiar jungle',
    awper: 'Pickar o janelão antes da smoke e cobrir o meio | Peek window before the smoke and cover mid | Pickear window antes de la smoke y cubrir medio',
    lurker: 'Ir com a dupla da ligação e segurar quem vem do mercado | Go with the connector pair and stop anyone from market | Ir con la dupla de connector y frenar al que venga de market',
    igl: 'Acertar o tempo dos dois lados | Sync the timing of both sides | Sincronizar el tiempo de los dos lados'
  }),
  tactic('mirage-tr-b-rapido', 'B rápido | Fast B | B rápido', 'T>tapete>B*4, T>meio', 'S:mercado F:B M:van', [
    'Quatro correm direto para o tapete do B | Four run straight into B apartments | Cuatro corren directo a B apartments',
    'Smoke no mercado antes de sair | Smoke market before going out | Smoke en market antes de salir',
    'Flash por cima, molotov na van e todo mundo no bomb | Flash over, molotov van and everyone on site | Flash por encima, molo en van y todos al site'
  ], {
    entry: 'Pular do tapete na flash e correr para a van | Jump out of apartments off the flash and run at van | Saltar de apartments con la flash y correr a van',
    support: 'Smokar o mercado correndo e bangar para o entry | Smoke market on the run and flash for the entry | Smokear market corriendo y flashear para el entry',
    rifler: 'Sair colado no entry e olhar o mercado | Go out right behind the entry and watch market | Salir pegado al entry y mirar market',
    awper: 'Sair por último e cravar o L | Go out last and hold B short | Salir último y holdear B short',
    lurker: 'Mostrar a cara no meio para prender o janelão | Show yourself mid to pin the window player | Mostrarse en medio para clavar al de window',
    igl: 'Chamar antes do round começar e plantar rápido | Call it before the round starts and get a quick plant | Dar la call antes de la ronda y plantar rápido'
  }),
  tactic('mirage-tr-meio-l', 'Meio e L | Mid to B short | Medio y B short', 'T>meio>l>B*3, T>tapete>B*2', 'S:janelao S:ligacao F:l S:mercado', [
    'Smoke no janelão e na ligação | Smoke window and connector | Smoke en window y connector',
    'Três tomam o meio e viram para o L | Three take mid and turn to B short | Tres toman medio y giran a B short',
    'Dois chegam pelo tapete do B e esperam | Two arrive through B apartments and wait | Dos llegan por B apartments y esperan',
    'Smoke no mercado e o B dividido ao meio | Smoke market and split B in half | Smoke en market y B partido en dos'
  ], {
    entry: 'Abrir o L na flash e entrar no bomb | Clear B short off the flash and get on site | Abrir B short con la flash y entrar al site',
    support: 'Smokar o janelão e guardar outra para o mercado | Smoke window and keep one for market | Smokear window y guardar otra para market',
    rifler: 'Tomar o meio em segundo e tradar no L | Take mid second and trade at B short | Tomar medio segundo y tradear en B short',
    awper: 'Pickar o meio no começo e depois cravar a ligação | Peek mid early, then hold connector | Pickear medio al inicio y después holdear connector',
    lurker: 'Esperar no tapete do B e sair só quando o L brigar | Wait in B apartments and go out once B short is fighting | Esperar en B apartments y salir cuando peleen en B short',
    igl: 'Ler se o meio caiu e decidir entre L e ligação | Read if mid is yours and pick B short or connector | Leer si medio es de ustedes y elegir B short o connector'
  }),
  tactic('mirage-ct-212', '2-1-2 | 2-1-2 | 2-1-2', 'tripla, CT, ligacao, janelao, van', 'S:caverna M:tapete F:meio', [
    'Dois no A, um na ligação, um no janelão e um no B | Two on A, one connector, one window, one on B | Dos en A, uno en connector, uno en window y uno en B',
    'Molotov no tapete do B para segurar o rush | Molotov B apartments to stop the rush | Molo en B apartments para frenar el rush',
    'Quem está na ligação ajuda o lado que apertar | The connector player helps whichever side gets hit | El de connector ayuda al lado que aprieten'
  ], {
    entry: 'Brigar pela tripla e recuar para o NIP | Fight from triple and fall back to jungle | Pelear desde triple y volver a jungle',
    support: 'Cravar o B sozinho e gastar o molotov no tapete | Hold B alone and use the molotov on apartments | Holdear B solo y tirar el molo en apartments',
    rifler: 'Ficar na ligação e rodar na primeira info | Play connector and rotate on the first info | Jugar en connector y rotar con la primera info',
    awper: 'Cravar o meio do janelão e trocar de ângulo depois do tiro | Hold mid from window and change angle after the shot | Holdear medio desde window y cambiar de ángulo después del tiro',
    lurker: 'Cobrir a base CT e chegar pelas costas no retake | Cover CT and come in from behind on the retake | Cubrir CT y llegar por la espalda en el retake',
    igl: 'Segurar a rotação até ver a C4 | Hold the rotation until the bomb is seen | Frenar la rotación hasta ver la C4'
  }),
  tactic('mirage-ct-meio-forte', 'Meio forte | Strong mid | Medio fuerte', 'janelao>meio, ligacao>meio, van, tripla, nip', 'F:meio S:meio M:rato', [
    'Janelão e ligação brigam o meio juntos | Window and connector fight mid together | Window y connector pelean medio juntos',
    'Flash por cima no começo do round | Flash over mid at the start of the round | Flash por encima al inicio de la ronda',
    'O B fica cravado sozinho e pede ajuda cedo | B holds alone and calls for help early | B queda holdeado solo y pide ayuda temprano'
  ], {
    entry: 'Sair da ligação na flash e brigar o meio | Swing out of connector off the flash and fight mid | Salir de connector con la flash y pelear medio',
    support: 'Bangar o meio por cima e fechar o caminho de rato | Flash over mid and shut down underpass | Flashear medio por encima y cerrar underpass',
    rifler: 'Tradar quem brigar o meio | Trade whoever fights mid | Tradear al que pelee medio',
    awper: 'Cravar o meio do janelão depois da flash | Hold mid from window after the flash | Holdear medio desde window después de la flash',
    lurker: 'Cravar o B sozinho e não dar a cara | Hold B alone and stay hidden | Holdear B solo y no mostrarse',
    igl: 'Decidir se o meio continua ou recua depois da briga | Decide to keep mid or fall back after the fight | Decidir si se mantiene medio o se vuelve después de la pelea'
  }),
  tactic('mirage-ct-avanco-palacio', 'Avanço no palácio | Palace push | Avance en palace', 'A>palacio*2, ligacao, janelao, van', 'F:palacio S:caverna', [
    'Smoke na caverna para isolar o palácio | Smoke A ramp to isolate palace | Smoke en rampa de A para aislar palace',
    'Flash para dentro e dois avançam | Flash inside and two push | Flash hacia adentro y avanzan dos',
    'Pegou a info ou a kill, volta para o A | Got the info or the kill, back to A | Con la info o la kill, vuelta a A'
  ], {
    entry: 'Avançar no palácio na flash e brigar primeiro | Push palace off the flash and take the first fight | Avanzar en palace con la flash y pelear primero',
    support: 'Smokar a caverna e bangar o palácio | Smoke A ramp and flash palace | Smokear rampa de A y flashear palace',
    rifler: 'Avançar atrás do entry e tradar | Push behind the entry and trade | Avanzar detrás del entry y tradear',
    awper: 'Cravar o meio e não largar enquanto eles avançam | Hold mid and stay there while they push | Holdear medio y no soltarlo mientras avanzan',
    lurker: 'Cuidar do B sozinho durante o avanço | Watch B alone during the push | Cuidar B solo durante el avance',
    igl: 'Chamar a volta antes de virar troca ruim | Call the fall back before it turns into a bad trade | Dar la call de volver antes de una mala troca'
  }),

  // Inferno
  tactic('inferno-tr-exec-b', 'Exec B | B execute | Exec de B', 'T>banana>B*4, T>meiofalso>tapete', 'S:caixao S:CT F:B M:escuro', [
    'Dominar a banana até 1:10 | Own banana by 1:10 | Dominar banana antes de 1:10',
    'Smoke no caixão e na base CT | Smoke coffins and CT | Smoke en coffins y CT',
    'Flash por cima e entrada de três | Flash over and three go in | Flash por encima y entran tres',
    'Lurker aparece no tapete aos 0:35 | Lurker shows up in apartments at 0:35 | El lurker aparece en apartments a los 0:35'
  ], {
    entry: 'Sair na segunda flash e limpar o escuro | Go off the second flash and clear dark | Salir con la segunda flash y limpiar dark',
    support: 'Smokar o caixão, depois a flash | Smoke coffins, then the flash | Smokear coffins, después la flash',
    rifler: 'Entrar em segundo e tradar | Go in second and trade | Entrar segundo y tradear',
    awper: 'Cravar a base CT de longe | Hold CT from range | Holdear CT de lejos',
    lurker: 'Tapete aos 0:35, para prender a rotação | Apartments at 0:35 to pin the rotation | Apartments a los 0:35 para frenar la rotación',
    igl: 'Decidir se vai ou se vira para o A | Decide to go or turn to A | Decidir si van o giran a A'
  }),
  tactic('inferno-tr-split-a', 'Split A | A split | Split de A', 'T>meio>arco>A*3, T>tapete>varanda>A*2', 'S:biblioteca S:arco F:A M:pit', [
    'Tomar o meio e o tapete sem pressa | Take mid and apartments with patience | Tomar medio y apartments sin apuro',
    'Smoke na biblioteca e no arco | Smoke library and arch | Smoke en library y arch',
    'Molotov no pit e flash por cima do bomb | Molotov pit and flash over the site | Molo en pit y flash por encima del site',
    'Meio e varanda saem juntos | Mid and balcony go together | Medio y balcony salen juntos'
  ], {
    entry: 'Sair da varanda na flash e olhar o pit | Drop from balcony off the flash and check pit | Salir de balcony con la flash y mirar pit',
    support: 'Smokar a biblioteca e molotovar o pit | Smoke library and molly pit | Smokear library y molotovear pit',
    rifler: 'Vir pelo meio e limpar o cemitério | Come from mid and clear graveyard | Venir por medio y limpiar graveyard',
    awper: 'Cravar o arco para ninguém passar | Hold arch so nobody crosses | Holdear arch para que nadie pase',
    lurker: 'Ficar na banana e atrasar a rotação do B | Stay in banana and delay the B rotation | Quedarse en banana y demorar la rotación de B',
    igl: 'Juntar o meio e o tapete no mesmo segundo | Bring mid and apartments in on the same second | Juntar medio y apartments en el mismo segundo'
  }),
  tactic('inferno-tr-banana-volta', 'Banana e volta | Banana and back | Banana y vuelta', 'T>banana>meio>A*4, T>tapete>varanda', 'M:carro F:banana S:arco F:A', [
    'Gastar molotov e flash na banana | Use a molotov and a flash in banana | Gastar molo y flash en banana',
    'Deixar um fazendo barulho e tirar os outros | Leave one making noise and pull the others out | Dejar a uno haciendo ruido y sacar al resto',
    'Smoke no arco e virada para o A | Smoke arch and turn to A | Smoke en arch y giro a A'
  ], {
    entry: 'Brigar a banana e puxar a volta para o A | Fight banana and lead the turn to A | Pelear banana y liderar el giro a A',
    support: 'Molotovar o carro e guardar a smoke do arco | Molly car and keep the arch smoke | Molotovear car y guardar la smoke de arch',
    rifler: 'Voltar com o time e entrar pelo meio | Turn back with the team and enter through mid | Volver con el equipo y entrar por medio',
    awper: 'Largar a banana primeiro e cravar o meio | Leave banana first and hold mid | Dejar banana primero y holdear medio',
    lurker: 'Continuar na banana fazendo barulho | Stay in banana making noise | Seguir en banana haciendo ruido',
    igl: 'Virar só quando o CT mandar gente para o B | Turn only once the CTs send people to B | Girar solo cuando los CT manden gente a B'
  }),
  tactic('inferno-tr-rush-banana', 'Rush na banana | Banana rush | Rush de banana', 'T>banana>B*5', 'F:banana F:B S:CT', [
    'Os cinco correm a banana juntos | All five run banana together | Los cinco corren banana juntos',
    'Flash por cima do carro, sem parar | Flash over car without stopping | Flash por encima de car, sin parar',
    'Smoke na base CT e plant rápido | Smoke CT and get a quick plant | Smoke en CT y plant rápido'
  ], {
    entry: 'Correr na frente e não parar no carro | Run in front and do not stop at car | Correr adelante y no frenar en car',
    support: 'Bangar a banana logo na saída | Flash banana right at the start | Flashear banana apenas salen',
    rifler: 'Correr em segundo e limpar o escuro | Run second and clear dark | Correr segundo y limpiar dark',
    awper: 'Vir atrás e cravar a base CT do bomb | Come in behind and hold CT from the site | Venir atrás y holdear CT desde el site',
    lurker: 'Correr junto e olhar as costas no plant | Run with the team and watch the back during the plant | Correr con el equipo y mirar la espalda en el plant',
    igl: 'Smokar a base CT e mandar plantar | Smoke CT and call the plant | Smokear CT y mandar a plantar'
  }),
  tactic('inferno-ct-banana-dupla', 'Banana dupla | Double banana | Banana doble', 'B>carro*2, arco, biblioteca, pit', 'M:banana F:banana S:banana', [
    'Dois sobem até o carro da banana no começo | Two move up to car early | Dos suben a car al inicio',
    'Molotov e flash para tirar eles da banana | Molotov and flash to push them out of banana | Molo y flash para sacarlos de banana',
    'Smoke para recuar com calma | Smoke to fall back safely | Smoke para volver con calma'
  ], {
    entry: 'Pickar na flash e brigar a banana | Peek off the flash and fight banana | Pickear con la flash y pelear banana',
    support: 'Molotovar a banana e bangar o parceiro | Molly banana and flash for your teammate | Molotovear banana y flashear para el compañero',
    rifler: 'Ficar no arco e rodar para o lado que apertar | Play arch and rotate to the side getting hit | Jugar en arch y rotar al lado que aprieten',
    awper: 'Pegar o primeiro pick e recuar para o B | Take the first pick and fall back to B | Sacar el primer pick y volver a B',
    lurker: 'Segurar o pit e ouvir o tapete | Hold pit and listen to apartments | Holdear pit y escuchar apartments',
    igl: 'Decidir até quando brigar a banana | Decide how long to fight banana | Decidir hasta cuándo pelear banana'
  }),
  tactic('inferno-ct-banana-recuada', 'Banana recuada | Passive banana | Banana pasiva', 'pit, biblioteca, arco, caixao, fonte', 'S:banana M:banana', [
    'Três no A, dois no B sem brigar a banana | Three on A, two on B without fighting banana | Tres en A, dos en B sin pelear banana',
    'Smoke e molotov só para atrasar | Smoke and molotov only to slow them down | Smoke y molo solo para demorar',
    'Se entrarem, os dois recuam e jogam o retake do B | If they enter, both fall back and play the B retake | Si entran, los dos vuelven y juegan el retake de B'
  ], {
    entry: 'Ficar vivo na fonte e abrir o retake | Stay alive at fountain and open the retake | Quedar vivo en fountain y abrir el retake',
    support: 'Smokar a banana tarde e guardar uma para o retake | Smoke banana late and keep one for the retake | Smokear banana tarde y guardar una para el retake',
    rifler: 'Segurar a biblioteca e cruzar com o pit | Hold library and crossfire with pit | Holdear library y cruzar con pit',
    awper: 'Cravar o meio pelo arco | Hold mid from arch | Holdear medio desde arch',
    lurker: 'Jogar no caixão e sair vivo se eles entrarem | Play coffins and get out alive if they enter | Jugar en coffins y salir vivo si entran',
    igl: 'Chamar o retake com todo mundo junto | Call the retake with everyone together | Dar la call del retake con todos juntos'
  }),
  tactic('inferno-ct-avanco-tapete', 'Avanço no tapete | Apartments push | Avance en apartments', 'A>varanda>tapete*2, arco, carro, B', 'F:tapete M:meiofalso', [
    'Dois sobem pela varanda | Two go up through balcony | Dos suben por balcony',
    'Flash para dentro do tapete e avanço | Flash into apartments and push | Flash hacia apartments y avance',
    'Limpou, segura ali ou volta para o pit | Once clear, hold it or go back to pit | Si está limpio, holdear ahí o volver a pit'
  ], {
    entry: 'Avançar na flash e brigar o tapete | Push off the flash and fight apartments | Avanzar con la flash y pelear apartments',
    support: 'Bangar o tapete e molotovar o meio falso | Flash apartments and molly alt mid | Flashear apartments y molotovear alt mid',
    rifler: 'Avançar atrás do entry e tradar | Push behind the entry and trade | Avanzar detrás del entry y tradear',
    awper: 'Cravar o meio pelo arco durante o avanço | Hold mid from arch during the push | Holdear medio desde arch durante el avance',
    lurker: 'Segurar a banana sem dar a cara | Hold banana without showing yourself | Holdear banana sin mostrarse',
    igl: 'Usar a info do tapete para mexer no B | Use the apartments info to adjust B | Usar la info de apartments para ajustar B'
  }),

  // Dust II
  tactic('dust2-tr-exec-fundo', 'Exec do fundo | Long execute | Exec de long', 'T>fundo>rampa>A*4, T>meio', 'S:CT F:carrofundo F:A M:elevador', [
    'Tomar o fundo com duas flashes | Take A long with two flashes | Tomar A long con dos flashes',
    'Smoke na base CT para cruzar | Smoke CT to cross | Smoke en CT para cruzar',
    'Molotov no elevador e subida da rampa | Molotov elevator and go up A ramp | Molo en elevator y subida por rampa de A',
    'Plantar para o fundo | Plant for A long | Plantar para A long'
  ], {
    entry: 'Brigar o carro do fundo e subir a rampa primeiro | Fight A car and go up A ramp first | Pelear A car y subir primero por rampa de A',
    support: 'Smokar a base CT e bangar a subida | Smoke CT and flash the way up | Smokear CT y flashear la subida',
    rifler: 'Cruzar em segundo e limpar o elevador | Cross second and clear elevator | Cruzar segundo y limpiar elevator',
    awper: 'Cravar o fundo e depois a base CT | Hold A long, then CT | Holdear A long y después CT',
    lurker: 'Ficar no meio e segurar quem roda do B | Stay mid and stop whoever rotates from B | Quedarse en medio y frenar al que rote de B',
    igl: 'Esperar a smoke fechar antes de cruzar | Wait for the smoke to bloom before crossing | Esperar que cierre la smoke antes de cruzar'
  }),
  tactic('dust2-tr-split-a', 'Split A | A split | Split de A', 'T>fundo>rampa>A*3, T>meio>varanda>A*2', 'S:CT S:portameio F:A F:varanda', [
    'Três no fundo, dois no meio | Three to A long, two to mid | Tres a A long, dos a medio',
    'Smoke na porta do meio para subir a varanda | Smoke mid doors to go up A short | Smoke en mid doors para subir a A short',
    'Smoke na base CT e flash dos dois lados | Smoke CT and flash from both sides | Smoke en CT y flash de los dos lados',
    'Varanda e fundo entram juntos | A short and A long go in together | A short y A long entran juntos'
  ], {
    entry: 'Sair da varanda na flash e entrar no bomb | Swing off A short with the flash and get on site | Salir de A short con la flash y entrar al site',
    support: 'Smokar a porta do meio e a base CT | Smoke mid doors and CT | Smokear mid doors y CT',
    rifler: 'Subir a rampa pelo fundo e tradar | Go up A ramp from A long and trade | Subir por rampa de A desde A long y tradear',
    awper: 'Pickar a porta do meio no começo e cobrir a varanda | Peek mid doors early and cover A short | Pickear mid doors al inicio y cubrir A short',
    lurker: 'Subir a varanda em silêncio e esperar o fundo | Go up A short quietly and wait for A long | Subir a A short en silencio y esperar a A long',
    igl: 'Segurar a varanda até o fundo estar pronto | Hold A short back until A long is ready | Frenar A short hasta que A long esté listo'
  }),
  tactic('dust2-tr-exec-b', 'Exec B | B execute | Exec de B', 'T>escurocima>B*4, T>meio>escurobaixo', 'S:portab S:buraco F:B M:carrob', [
    'Juntar quatro no escuro de cima | Group four in upper tunnels | Juntar cuatro en upper tunnels',
    'Smoke na porta do B e no buraco do B | Smoke B doors and B window | Smoke en B doors y B window',
    'Molotov no carro do B e flash para sair | Molotov B car and flash to go out | Molo en B car y flash para salir',
    'Plantar para o escuro | Plant for upper tunnels | Plantar para upper tunnels'
  ], {
    entry: 'Sair do escuro na flash e limpar o altar | Swing out of tunnels off the flash and clear B plat | Salir de tunnels con la flash y limpiar B plat',
    support: 'Smokar a porta e o buraco do B | Smoke B doors and B window | Smokear B doors y B window',
    rifler: 'Sair em segundo e limpar o carro do B | Go out second and clear B car | Salir segundo y limpiar B car',
    awper: 'Cravar a porta do B depois do plant | Hold B doors after the plant | Holdear B doors después del plant',
    lurker: 'Fazer barulho no meio e chegar pelo escuro baixo | Make noise mid and arrive through lower tunnels | Hacer ruido en medio y llegar por lower tunnels',
    igl: 'Contar as duas smokes e soltar a call | Count both smokes and call the go | Contar las dos smokes y dar la call'
  }),
  tactic('dust2-tr-meio-b', 'Meio para o B | Mid to B | Medio a B', 'T>meio>portameio>portab>B*3, T>escurocima>B*2', 'S:CT F:portameio S:buraco F:B', [
    'Tomar o meio com flash na porta | Take mid with a flash at mid doors | Tomar medio con flash en mid doors',
    'Smoke na base CT e três passam a porta do meio | Smoke CT and three cross mid doors | Smoke en CT y tres pasan mid doors',
    'Dois seguram o escuro de cima e esperam | Two hold upper tunnels and wait | Dos holdean upper tunnels y esperan',
    'Porta do B e escuro saem juntos | B doors and tunnels go together | B doors y tunnels salen juntos'
  ], {
    entry: 'Passar a porta do meio primeiro e virar para a porta do B | First through mid doors, then turn to B doors | Pasar primero mid doors y girar a B doors',
    support: 'Smokar a base CT para o time cruzar | Smoke CT so the team can cross | Smokear CT para que cruce el equipo',
    rifler: 'Cruzar atrás do entry e olhar a base CT | Cross behind the entry and watch CT | Cruzar detrás del entry y mirar CT',
    awper: 'Abrir a porta do meio com um pick | Open mid doors with a pick | Abrir mid doors con un pick',
    lurker: 'Ficar no escuro de cima e sair no barulho da porta do B | Wait in upper tunnels and go out on the B doors noise | Quedarse en upper tunnels y salir con el ruido de B doors',
    igl: 'Ver se o meio abriu, senão virar para a varanda | Check if mid is open, otherwise turn to A short | Ver si medio abrió, si no girar a A short'
  }),
  tactic('dust2-ct-212', '2-1-2 | 2-1-2 | 2-1-2', 'fundo, rampa, portameio, altar, portab', 'S:portameio F:fundo M:escurocima', [
    'Dois no fundo, um no meio e dois no B | Two on A long, one mid, two on B | Dos en A long, uno en medio y dos en B',
    'Smoke na porta do meio para esconder a rotação | Smoke mid doors to hide the rotation | Smoke en mid doors para tapar la rotación',
    'O do meio ajuda quem pedir primeiro | The mid player helps whoever calls first | El de medio ayuda al primero que pida'
  ], {
    entry: 'Brigar o fundo na flash e recuar para o carro | Fight A long off the flash and fall back to A car | Pelear A long con la flash y volver a A car',
    support: 'Bangar o fundo e guardar a smoke da rampa | Flash A long and keep the A ramp smoke | Flashear A long y guardar la smoke de rampa de A',
    rifler: 'Segurar o B e cruzar com o altar | Hold B and crossfire with B plat | Holdear B y cruzar con B plat',
    awper: 'Cravar a porta do meio | Hold mid doors | Holdear mid doors',
    lurker: 'Jogar no altar sem dar a cara | Play B plat without showing yourself | Jugar en B plat sin mostrarse',
    igl: 'Segurar a rotação do B até ver a C4 | Hold the B rotation until the bomb is seen | Frenar la rotación de B hasta ver la C4'
  }),
  tactic('dust2-ct-escuro-agressivo', 'Escuro agressivo | Aggressive tunnels | Tunnels agresivo', 'B>escurocima*2, portameio, fundo, rampa', 'F:escurocima M:escurocima S:portab', [
    'Dois vão ao escuro de cima logo no começo | Two go to upper tunnels right away | Dos van a upper tunnels apenas empieza',
    'Flash para dentro e briga junto | Flash inside and fight together | Flash hacia adentro y pelear juntos',
    'Uma troca feita, recuar para o bomb | After one trade, fall back to site | Con una troca hecha, volver al site'
  ], {
    entry: 'Avançar no escuro na flash do parceiro | Push tunnels off your teammate\'s flash | Avanzar en tunnels con la flash del compañero',
    support: 'Bangar o escuro e tradar | Flash tunnels and trade | Flashear tunnels y tradear',
    rifler: 'Segurar a rampa do A enquanto o B briga | Hold A ramp while B is fighting | Holdear rampa de A mientras pelean en B',
    awper: 'Cravar a porta do meio e avisar quem passou | Hold mid doors and call anyone who crossed | Holdear mid doors y avisar quién pasó',
    lurker: 'Segurar o fundo sozinho e sem barulho | Hold A long alone and quiet | Holdear A long solo y sin ruido',
    igl: 'Decidir se o escuro fica de vocês ou recua | Decide to keep tunnels or fall back | Decidir si se quedan con tunnels o vuelven'
  }),
  tactic('dust2-ct-awp-meio', 'AWP na porta do meio | AWP at mid doors | AWP en mid doors', 'CT>portameio, fundo, varanda, altar, carrob', 'F:meio S:portameio M:fundo', [
    'AWP crava a porta do meio desde o começo | AWP holds mid doors from the start | La AWP holdea mid doors desde el inicio',
    'Os outros ficam perto para rodar curto | The others stay close for short rotations | Los demás quedan cerca para rotar corto',
    'Depois do tiro, smoke na porta e troca de ângulo | After the shot, smoke the doors and change angle | Después del tiro, smoke en la puerta y cambio de ángulo'
  ], {
    entry: 'Segurar a varanda e brigar quem subir | Hold A short and fight whoever comes up | Holdear A short y pelear al que suba',
    support: 'Bangar o meio para o AWPer repickar | Flash mid so the AWPer can re-peek | Flashear medio para que el AWPer repickee',
    rifler: 'Segurar o carro do B e rodar curto | Hold B car and rotate short | Holdear B car y rotar corto',
    awper: 'Pickar a porta do meio e recuar para a base CT | Peek mid doors and fall back to CT | Pickear mid doors y volver a CT',
    lurker: 'Ficar no fundo e avisar quantos passaram | Play A long and call how many crossed | Quedarse en A long y avisar cuántos pasaron',
    igl: 'Rodar pela info da AWP, sem adiantar | Rotate on the AWP info, never early | Rotar con la info de la AWP, sin adelantarse'
  }),

  // Nuke
  tactic('nuke-tr-muro-fora', 'Muro lá fora | Outside wall | Muro en outside', 'T>vermelho>fora>segredo*4, T>radio', 'S:fora S:galpao S:segredo F:galpao', [
    'Três smokes fecham o muro lá fora | Three smokes build the outside wall | Tres smokes cierran el muro en outside',
    'Quatro cruzam do vermelho para o secret | Four cross from T red to secret | Cuatro cruzan de T red a secret',
    'Descer pelo secret até o B | Go down secret to B | Bajar por secret hasta B',
    'Um fica no rádio para prender a rampa | One stays in radio to pin ramp | Uno queda en radio para clavar rampa'
  ], {
    entry: 'Cruzar primeiro e abrir o secret | Cross first and open secret | Cruzar primero y abrir secret',
    support: 'Fechar o muro sem buraco do lado do galpão | Build the wall with no gap on the garage side | Cerrar el muro sin huecos del lado de garage',
    rifler: 'Cruzar em segundo e olhar o galpão | Cross second and watch garage | Cruzar segundo y mirar garage',
    awper: 'Cravar o galpão do telhado TR | Hold garage from T roof | Holdear garage desde T roof',
    lurker: 'Ficar no rádio e fazer a rampa não rodar | Stay in radio and keep ramp from rotating | Quedarse en radio y que rampa no rote',
    igl: 'Ver se o muro fechou antes de mandar cruzar | Check the wall is closed before calling the cross | Ver que cierre el muro antes de mandar a cruzar'
  }),
  tactic('nuke-tr-exec-a', 'Exec A | A execute | Exec de A', 'T>miolo>A*3, T>metal>A*2', 'S:pardal F:A M:cat F:metal', [
    'Dividir o time entre o miolo e a porta simples | Split the team between hut and squeaky | Dividir el equipo entre hut y squeaky',
    'Smoke no pardal e molotov no cat | Smoke heaven and molotov rafters | Smoke en heaven y molo en rafters',
    'Flash por cima e as duas portas abrem juntas | Flash over and both doors open together | Flash por encima y las dos puertas abren juntas'
  ], {
    entry: 'Sair do miolo na flash e olhar o cat | Swing out of hut off the flash and check rafters | Salir de hut con la flash y mirar rafters',
    support: 'Smokar o pardal e bangar o bomb | Smoke heaven and flash the site | Smokear heaven y flashear el site',
    rifler: 'Sair da porta simples no mesmo tempo e tradar | Come out of squeaky on time and trade | Salir de squeaky a tiempo y tradear',
    awper: 'Cravar o pardal até a smoke cair | Hold heaven until the smoke lands | Holdear heaven hasta que caiga la smoke',
    lurker: 'Ficar perto da rampa e pegar quem sobe | Stay near ramp and catch whoever comes up | Quedarse cerca de rampa y agarrar al que suba',
    igl: 'Abrir as duas portas no mesmo segundo | Open both doors on the same second | Abrir las dos puertas en el mismo segundo'
  }),
  tactic('nuke-tr-rampa-rapida', 'Rampa rápida | Fast ramp | Rampa rápida', 'T>radio>rampa>B*4, T>miolo', 'F:rampa M:rampa S:portabaixo', [
    'Quatro passam o rádio correndo | Four run through radio | Cuatro pasan radio corriendo',
    'Duas flashes na rampa e entrada sem parar | Two flashes into ramp and go in without stopping | Dos flashes en rampa y entrar sin parar',
    'Descer para o B e smoke no double doors | Drop to B and smoke double doors | Bajar a B y smoke en double doors'
  ], {
    entry: 'Entrar na rampa na flash e brigar primeiro | Enter ramp off the flash and take the first fight | Entrar a rampa con la flash y pelear primero',
    support: 'Bangar a rampa duas vezes | Flash ramp twice | Flashear rampa dos veces',
    rifler: 'Entrar colado no entry e descer | Go in right behind the entry and drop down | Entrar pegado al entry y bajar',
    awper: 'Descer por último e cravar o double doors | Go down last and hold double doors | Bajar último y holdear double doors',
    lurker: 'Fazer barulho no miolo para segurar o A | Make noise at hut to hold A | Hacer ruido en hut para clavar A',
    igl: 'Smokar o double doors e chamar o plant | Smoke double doors and call the plant | Smokear double doors y dar la call del plant'
  }),
  tactic('nuke-tr-barulho-a', 'Barulho no A | A noise, ramp down | Ruido en A', 'T>miolo*2, T>radio>rampa>B*3', 'F:A M:miolo F:rampa S:rampa', [
    'Dois fazem barulho no miolo e na porta simples | Two make noise at hut and squeaky | Dos hacen ruido en hut y squeaky',
    'Flash e molotov para parecer a exec do A | Flash and molotov to sell the A execute | Flash y molo para vender la exec de A',
    'Três esperam no rádio e descem pela rampa | Three wait in radio and go down ramp | Tres esperan en radio y bajan por rampa'
  ], {
    entry: 'Esperar no rádio e abrir a rampa | Wait in radio and open ramp | Esperar en radio y abrir rampa',
    support: 'Gastar flash no A e guardar a smoke da rampa | Use a flash on A and keep the ramp smoke | Gastar flash en A y guardar la smoke de rampa',
    rifler: 'Descer a rampa em segundo e limpar o baixo | Go down ramp second and clear B | Bajar rampa segundo y limpiar B',
    awper: 'Mostrar a AWP no A e depois sumir | Show the AWP on A, then disappear | Mostrar la AWP en A y después desaparecer',
    lurker: 'Continuar no miolo e pegar quem largar o A | Stay at hut and catch whoever leaves A | Seguir en hut y agarrar al que deje A',
    igl: 'Descer só quando ouvir a rampa sair | Go down only when you hear ramp leave | Bajar solo al escuchar que rampa sale'
  }),
  tactic('nuke-ct-212', '2-1-2 | 2-1-2 | 2-1-2', 'cat, pardal, rampa, galpao, fora', 'S:rampa M:miolo S:fora', [
    'Dois no A, um na rampa e dois fora | Two on A, one ramp, two outside | Dos en A, uno en rampa y dos en outside',
    'Molotov no miolo para atrasar o A | Molotov hut to delay A | Molo en hut para demorar A',
    'Quem está fora volta primeiro para o A | The outside players come back to A first | Los de outside vuelven primero a A'
  ], {
    entry: 'Brigar lá fora do galpão e recuar | Fight outside from garage and fall back | Pelear outside desde garage y volver',
    support: 'Segurar o A e molotovar o miolo | Hold A and molly hut | Holdear A y molotovear hut',
    rifler: 'Segurar a rampa e pedir ajuda cedo | Hold ramp and call for help early | Holdear rampa y pedir ayuda temprano',
    awper: 'Cravar fora e avisar quem cruzou | Hold outside and call who crossed | Holdear outside y avisar quién cruzó',
    lurker: 'Jogar no pardal e descer só no retake | Play heaven and drop only on the retake | Jugar en heaven y bajar solo en el retake',
    igl: 'Dividir a rotação entre a rampa e o secret | Split the rotation between ramp and secret | Dividir la rotación entre rampa y secret'
  }),
  tactic('nuke-ct-fora-agressivo', 'Fora agressivo | Aggressive outside | Outside agresivo', 'galpao>fora*2, cat, pardal, rampa', 'F:fora S:vermelho M:vermelho', [
    'AWP e um rifle abrem lá fora no começo | The AWP and one rifle open outside early | La AWP y un rifle abren outside al inicio',
    'Flash por cima do vermelho para o pick | Flash over T red for the peek | Flash por encima de T red para el pick',
    'Deu um tiro, volta para o galpão | One shot, then back to garage | Un tiro y de vuelta a garage'
  ], {
    entry: 'Sair na flash e tradar a AWP lá fora | Go off the flash and trade the AWP outside | Salir con la flash y tradear a la AWP en outside',
    support: 'Bangar o vermelho para a AWP | Flash T red for the AWP | Flashear T red para la AWP',
    rifler: 'Segurar o A com menos gente | Hold A with fewer players | Holdear A con menos gente',
    awper: 'Pickar o vermelho na flash e recuar | Peek T red off the flash and fall back | Pickear T red con la flash y volver',
    lurker: 'Segurar a rampa em silêncio | Hold ramp quietly | Holdear rampa en silencio',
    igl: 'Parar de avançar se a AWP cair | Stop pushing if the AWP dies | Dejar de avanzar si cae la AWP'
  }),
  tactic('nuke-ct-a-cheio', 'A cheio | Stacked A | A stackeado', 'cat, pardal, A, galpao, portabaixo', 'M:miolo F:metal S:rampa', [
    'Três no A, um no galpão | Three on A, one in garage | Tres en A, uno en garage',
    'A rampa não briga e fica viva para o retake | Ramp does not fight and stays alive for the retake | Rampa no pelea y queda viva para el retake',
    'Se descerem, o time entra no baixo junto | If they go down, the team enters B together | Si bajan, el equipo entra a B junto'
  ], {
    entry: 'Brigar quem abrir o miolo | Fight whoever opens hut | Pelear al que abra hut',
    support: 'Molotovar o miolo e bangar a porta simples | Molly hut and flash squeaky | Molotovear hut y flashear squeaky',
    rifler: 'Cruzar com o cat dentro do A | Crossfire with rafters inside A | Cruzar con rafters dentro de A',
    awper: 'Ficar no pardal e cravar a porta simples | Hold squeaky from heaven | Holdear squeaky desde heaven',
    lurker: 'Smokar a rampa e ficar vivo no double doors | Smoke ramp and stay alive at double doors | Smokear rampa y quedar vivo en double doors',
    igl: 'Descer pelo duto e pela porta ao mesmo tempo | Go down vent and doors at the same time | Bajar por vent y por la puerta al mismo tiempo'
  }),

  // Cache
  tactic('cache-tr-exec-a', 'Exec A | A execute | Exec de A', 'T>galpao>A*3, T>porta>A*2', 'S:carro S:rampa F:A M:fundoa', [
    'Três no galpão, dois na azul | Three in A main, two at squeaky | Tres en A main, dos en squeaky',
    'Smoke no carro e na rampa | Smoke truck and highway | Smoke en truck y highway',
    'Molotov no fundo do A e flash por cima | Molotov quad and flash over | Molo en quad y flash por encima',
    'A azul abre quando o galpão sair | Squeaky opens when A main goes | Squeaky abre cuando sale A main'
  ], {
    entry: 'Sair do galpão na flash e olhar a empilhadeira | Swing out of A main off the flash and check forklift | Salir de A main con la flash y mirar forklift',
    support: 'Smokar o carro e molotovar o fundo do A | Smoke truck and molly quad | Smokear truck y molotovear quad',
    rifler: 'Abrir a azul no tempo do galpão e tradar | Open squeaky in time with A main and trade | Abrir squeaky al tiempo de A main y tradear',
    awper: 'Cravar o carro de dentro do galpão | Hold truck from inside A main | Holdear truck desde A main',
    lurker: 'Ficar na garagem e segurar o meio | Stay in garage and hold mid | Quedarse en garage y holdear medio',
    igl: 'Dar o tempo da azul | Give the timing for squeaky | Dar el tiempo de squeaky'
  }),
  tactic('cache-tr-split-a', 'Meio e split A | Mid and A split | Medio y split de A', 'T>garagem>meio>rampa>A*3, T>galpao>A*2', 'S:ligacao F:meio F:A S:carro', [
    'Tomar o meio com flash da garagem | Take mid with a flash from garage | Tomar medio con flash desde garage',
    'Smoke na ligação e três vão para a rampa | Smoke connector and three go to highway | Smoke en connector y tres van a highway',
    'Dois esperam no galpão | Two wait in A main | Dos esperan en A main',
    'Rampa e galpão saem juntos | Highway and A main go together | Highway y A main salen juntos'
  ], {
    entry: 'Tomar o meio primeiro e sair da rampa | Take mid first and swing out of highway | Tomar medio primero y salir de highway',
    support: 'Smokar a ligação e bangar o A | Smoke connector and flash A | Smokear connector y flashear A',
    rifler: 'Segurar o galpão e sair na flash | Hold A main and go out off the flash | Holdear A main y salir con la flash',
    awper: 'Abrir o meio com um pick da garagem | Open mid with a pick from garage | Abrir medio con un pick desde garage',
    lurker: 'Cravar a ligação para ninguém rodar do B | Hold connector so nobody rotates from B | Holdear connector para que nadie rote de B',
    igl: 'Juntar a rampa e o galpão no mesmo tempo | Sync highway and A main | Juntar highway y A main al mismo tiempo'
  }),
  tactic('cache-tr-exec-b', 'Exec B | B execute | Exec de B', 'T>miolo>B*4, T>garagem', 'S:ceu F:B M:tresd S:CT', [
    'Juntar quatro no miolo | Group four in B main | Juntar cuatro en B main',
    'Smoke no céu e na base CT | Smoke heaven and CT | Smoke en heaven y CT',
    'Molotov no 3D e flash para sair | Molotov checkers and flash to go out | Molo en checkers y flash para salir',
    'Plantar para o miolo | Plant for B main | Plantar para B main'
  ], {
    entry: 'Sair do miolo na flash e limpar o 3D | Swing out of B main off the flash and clear checkers | Salir de B main con la flash y limpiar checkers',
    support: 'Smokar o céu e depois a base CT | Smoke heaven, then CT | Smokear heaven y después CT',
    rifler: 'Sair em segundo e olhar debaixo do céu | Go out second and check hell | Salir segundo y mirar hell',
    awper: 'Cravar o céu quando a smoke acabar | Hold heaven when the smoke fades | Holdear heaven cuando se vaya la smoke',
    lurker: 'Fazer barulho no meio para prender a ligação | Make noise mid to pin connector | Hacer ruido en medio para clavar connector',
    igl: 'Soltar a call quando as smokes fecharem | Call the go once the smokes bloom | Dar la call cuando cierren las smokes'
  }),
  tactic('cache-tr-split-b', 'Meio e split B | Mid and B split | Medio y split de B', 'T>garagem>meio>duto>B*2, T>miolo>B*3', 'S:rampa F:meio S:ceu F:B', [
    'Smoke na rampa para tomar o meio | Smoke highway to take mid | Smoke en highway para tomar medio',
    'Dois entram no duto, três ficam no miolo | Two get in vents, three stay in B main | Dos entran a vents, tres quedan en B main',
    'Smoke no céu e flash no bomb | Smoke heaven and flash the site | Smoke en heaven y flash en el site',
    'Duto e miolo saem juntos | Vents and B main go together | Vents y B main salen juntos'
  ], {
    entry: 'Sair do miolo quando o duto abrir | Go out of B main when vents opens | Salir de B main cuando abra vents',
    support: 'Smokar a rampa e depois o céu | Smoke highway, then heaven | Smokear highway y después heaven',
    rifler: 'Entrar pelo duto e limpar debaixo do céu | Go through vents and clear hell | Entrar por vents y limpiar hell',
    awper: 'Pegar o meio da garagem e segurar a rampa | Take mid from garage and hold highway | Tomar medio desde garage y holdear highway',
    lurker: 'Ir com o duto e pegar quem vem da ligação | Go with vents and catch whoever comes from connector | Ir con vents y agarrar al que venga de connector',
    igl: 'Ler se o meio caiu e escolher entre B e A | Read if mid is yours and pick B or A | Leer si medio es de ustedes y elegir B o A'
  }),
  tactic('cache-ct-212', '2-1-2 | 2-1-2 | 2-1-2', 'fundoa, carro, ligacao, ceu, tresd', 'M:galpao S:meio M:miolo', [
    'Dois no A, um no meio e dois no B | Two on A, one mid, two on B | Dos en A, uno en medio y dos en B',
    'Molotov no galpão e no miolo para atrasar | Molotov A main and B main to slow them down | Molo en A main y B main para demorar',
    'O do meio roda pela ligação | The mid player rotates through connector | El de medio rota por connector'
  ], {
    entry: 'Brigar a azul e recuar para o carro | Fight squeaky and fall back to truck | Pelear squeaky y volver a truck',
    support: 'Ficar no céu, segurar o B e molotovar o miolo | Hold B from heaven and molly B main | Holdear B desde heaven y molotovear B main',
    rifler: 'Ficar no 3D e cruzar com quem está no céu | Play checkers and crossfire with heaven | Jugar en checkers y cruzar con heaven',
    awper: 'Cravar o meio e mudar de lado depois do tiro | Hold mid and switch side after the shot | Holdear medio y cambiar de lado después del tiro',
    lurker: 'Jogar no fundo do A e deixar eles passarem | Play quad and let them walk past | Jugar en quad y dejarlos pasar',
    igl: 'Mandar o do meio só com info certa | Send the mid player only on solid info | Mandar al de medio solo con info segura'
  }),
  tactic('cache-ct-meio-duplo', 'Meio duplo com AWP | Double mid with AWP | Medio doble con AWP', 'rampa>meio, ligacao>meio, fundoa, ceu, tresd', 'F:meio S:garagem M:garagem', [
    'AWP e um rifle brigam o meio | The AWP and one rifle fight mid | La AWP y un rifle pelean medio',
    'Flash por cima da garagem para o pick | Flash over garage for the peek | Flash por encima de garage para el pick',
    'Com o meio de vocês, os bombs jogam com menos gente | With mid yours, the sites play with fewer players | Con medio de ustedes, los sites juegan con menos gente'
  ], {
    entry: 'Sair da ligação na flash e brigar a garagem | Swing out of connector off the flash and fight garage | Salir de connector con la flash y pelear garage',
    support: 'Bangar a garagem para a AWP | Flash garage for the AWP | Flashear garage para la AWP',
    rifler: 'Segurar o A sozinho e pedir ajuda cedo | Hold A alone and call for help early | Holdear A solo y pedir ayuda temprano',
    awper: 'Pickar o meio da rampa e recuar | Peek mid from highway and fall back | Pickear medio desde highway y volver',
    lurker: 'Segurar o B do 3D | Hold B from checkers | Holdear B desde checkers',
    igl: 'Largar o meio se perder a primeira troca | Give up mid if you lose the first trade | Dejar medio si pierden la primera troca'
  }),
  tactic('cache-ct-avanco-miolo', 'Avanço no miolo | B main push | Avance en B main', 'B>tresd>miolo*2, ligacao, fundoa, carro', 'F:miolo S:miolo', [
    'Dois do B chegam no 3D | Two B players move to checkers | Los dos de B llegan a checkers',
    'Flash para dentro do miolo e avanço | Flash into B main and push | Flash hacia B main y avance',
    'Pegou a info, smoke e volta | Get the info, smoke and fall back | Con la info, smoke y vuelta'
  ], {
    entry: 'Avançar no miolo na flash | Push B main off the flash | Avanzar en B main con la flash',
    support: 'Bangar o miolo e guardar a smoke da volta | Flash B main and keep the smoke to fall back | Flashear B main y guardar la smoke para volver',
    rifler: 'Avançar atrás do entry e tradar | Push behind the entry and trade | Avanzar detrás del entry y tradear',
    awper: 'Cravar o meio pela ligação | Hold mid from connector | Holdear medio desde connector',
    lurker: 'Segurar o A quieto no fundo do A | Hold A quietly from quad | Holdear A en silencio desde quad',
    igl: 'Rodar para o A se o miolo estiver vazio | Rotate to A if B main is empty | Rotar a A si B main está vacío'
  }),

  // Ancient
  tactic('ancient-tr-exec-a', 'Exec A | A execute | Exec de A', 'T>amain>A*3, T>meio>donut>A*2', 'S:CT S:templo F:A M:bigbox', [
    'Três na A Main, dois no donut | Three in A main, two at donut | Tres en A main, dos en donut',
    'Smoke na base CT e no templo | Smoke CT and temple | Smoke en CT y temple',
    'Molotov na big box e flash por cima | Molotov big box and flash over | Molo en big box y flash por encima',
    'Os dois lados entram juntos | Both sides go in together | Los dos lados entran juntos'
  ], {
    entry: 'Sair da A Main na flash e limpar a big box | Swing out of A main off the flash and clear big box | Salir de A main con la flash y limpiar big box',
    support: 'Smokar a base CT e bangar o bomb | Smoke CT and flash the site | Smokear CT y flashear el site',
    rifler: 'Sair em segundo e olhar o templo | Go out second and watch temple | Salir segundo y mirar temple',
    awper: 'Segurar o meio até o donut ser de vocês | Hold mid until donut is yours | Holdear medio hasta que donut sea de ustedes',
    lurker: 'Entrar pelo donut quando a A Main fizer barulho | Go through donut when A main makes noise | Entrar por donut cuando haya ruido en A main',
    igl: 'Juntar o donut e a A Main no mesmo tempo | Sync donut and A main | Juntar donut y A main al mismo tiempo'
  }),
  tactic('ancient-tr-exec-b', 'Exec B | B execute | Exec de B', 'T>rampab>B*3, T>casa>caverna>B*2', 'S:longb S:corredorb F:B M:pilar', [
    'Três na rampa do B, dois na caverna | Three at B ramp, two in cave | Tres en rampa de B, dos en cave',
    'Smoke no long do B e no corredor do B | Smoke B long and back halls | Smoke en B long y back halls',
    'Molotov no pilar e flash por cima | Molotov pillar and flash over | Molo en pillar y flash por encima',
    'Rampa e caverna saem juntas | B ramp and cave go together | Rampa de B y cave salen juntas'
  ], {
    entry: 'Subir a rampa do B na flash e olhar o pilar | Go up B ramp off the flash and check pillar | Subir rampa de B con la flash y mirar pillar',
    support: 'Smokar o long do B e molotovar o pilar | Smoke B long and molly pillar | Smokear B long y molotovear pillar',
    rifler: 'Sair da caverna e tradar o entry | Come out of cave and trade the entry | Salir de cave y tradear al entry',
    awper: 'Cravar o long do B depois da smoke | Hold B long after the smoke | Holdear B long después de la smoke',
    lurker: 'Ficar no meio e pegar a rotação | Stay mid and catch the rotation | Quedarse en medio y agarrar la rotación',
    igl: 'Contar as smokes e abrir os dois lados | Count the smokes and open both sides | Contar las smokes y abrir los dos lados'
  }),
  tactic('ancient-tr-meio-donut', 'Meio e donut | Mid to donut | Medio y donut', 'T>meio>donut>A*4, T>rampab', 'S:cubby F:meio S:templo F:donut', [
    'Smoke no Cubby para tomar o meio | Smoke cubby to take mid | Smoke en cubby para tomar medio',
    'Quatro dominam o meio com flash | Four take mid with a flash | Cuatro dominan medio con flash',
    'Virada para o donut e smoke no templo | Turn to donut and smoke temple | Giro a donut y smoke en temple'
  ], {
    entry: 'Tomar o meio primeiro e abrir o donut | Take mid first and open donut | Tomar medio primero y abrir donut',
    support: 'Smokar o Cubby e bangar o donut | Smoke cubby and flash donut | Smokear cubby y flashear donut',
    rifler: 'Tradar no meio e entrar em segundo no A | Trade mid and go into A second | Tradear en medio y entrar segundo a A',
    awper: 'Abrir o meio com um pick e segurar as costas | Open mid with a pick and hold the back | Abrir medio con un pick y holdear la espalda',
    lurker: 'Fazer presença na rampa do B | Show presence at B ramp | Hacer presencia en rampa de B',
    igl: 'Escolher entre donut e caverna com o meio na mão | With mid yours, pick donut or cave | Con medio de ustedes, elegir donut o cave'
  }),
  tactic('ancient-tr-rush-b', 'Rush na rampa do B | B ramp rush | Rush de rampa de B', 'T>rampab>B*5', 'F:B S:longb M:caverna', [
    'Os cinco correm para a rampa do B | All five run to B ramp | Los cinco corren a rampa de B',
    'Flash por cima sem parar | Flash over without stopping | Flash por encima sin parar',
    'Smoke no long do B e plant rápido | Smoke B long and get a quick plant | Smoke en B long y plant rápido'
  ], {
    entry: 'Subir na frente e não parar na rampa | Go up in front and do not stop on the ramp | Subir adelante y no frenar en la rampa',
    support: 'Bangar por cima antes da subida | Flash over before going up | Flashear por encima antes de subir',
    rifler: 'Subir em segundo e olhar a caverna | Go up second and check cave | Subir segundo y mirar cave',
    awper: 'Subir por último e cravar o long do B | Go up last and hold B long | Subir último y holdear B long',
    lurker: 'Correr junto e fechar a caverna | Run with the team and close cave | Correr con el equipo y cerrar cave',
    igl: 'Smokar o long do B e mandar plantar | Smoke B long and call the plant | Smokear B long y mandar a plantar'
  }),
  tactic('ancient-ct-meio-duplo', 'Meio duplo | Double mid | Medio doble', 'cubby*2, templo, pilar, longb', 'F:meio M:casa S:meio', [
    'Dois brigam o Cubby no começo | Two fight for cubby early | Dos pelean cubby al inicio',
    'Flash por cima do meio e molotov na casa | Flash over mid and molotov house | Flash por encima de medio y molo en house',
    'Com o meio de vocês, um cuida do donut | With mid yours, one watches donut | Con medio de ustedes, uno cuida donut'
  ], {
    entry: 'Chegar primeiro no Cubby na flash | First to cubby off the flash | Llegar primero a cubby con la flash',
    support: 'Bangar o meio e molotovar a casa | Flash mid and molly house | Flashear medio y molotovear house',
    rifler: 'Segurar o B no pilar sem ajuda | Hold B from pillar without help | Holdear B desde pillar sin ayuda',
    awper: 'Cravar o meio atrás do parceiro do Cubby | Hold mid behind the cubby player | Holdear medio detrás del de cubby',
    lurker: 'Segurar o A do templo sem dar a cara | Hold A from temple without showing yourself | Holdear A desde temple sin mostrarse',
    igl: 'Recuar o meio se a primeira briga for ruim | Pull back mid if the first fight goes badly | Volver de medio si sale mal la primera pelea'
  }),
  tactic('ancient-ct-caverna-rampa', 'Caverna e rampa cruzadas | Cave and ramp crossfire | Cave y rampa cruzadas', 'caverna, pilar, longb, templo, jaguar', 'M:rampab S:rampab F:rampab', [
    'Um na caverna e um no pilar, cruzando a rampa do B | One in cave and one at pillar, crossing B ramp | Uno en cave y uno en pillar, cruzando rampa de B',
    'Molotov na rampa para quebrar o tempo deles | Molotov B ramp to break their timing | Molo en rampa de B para romperles el tiempo',
    'Esperar entrarem os dois primeiros para atirar | Wait for the first two to enter before shooting | Esperar que entren los dos primeros para tirar'
  ], {
    entry: 'Pickar a rampa do B na flash e recuar | Peek B ramp off the flash and fall back | Pickear rampa de B con la flash y volver',
    support: 'Molotovar a rampa do B e guardar uma smoke | Molly B ramp and keep a smoke | Molotovear rampa de B y guardar una smoke',
    rifler: 'Jogar no pilar e atirar junto com a caverna | Play pillar and shoot together with cave | Jugar en pillar y tirar junto con cave',
    awper: 'Cravar a rampa do long do B | Hold B ramp from B long | Holdear rampa de B desde B long',
    lurker: 'Esperar na caverna e atirar por último | Wait in cave and shoot last | Esperar en cave y tirar último',
    igl: 'Segurar o A com dois e avisar cedo | Hold A with two and call early | Holdear A con dos y avisar temprano'
  }),
  tactic('ancient-ct-avanco-donut', 'Avanço no donut | Donut push | Avance en donut', 'A>donut>meio*2, templo, caverna, pilar', 'F:donut F:meio S:amain', [
    'Smoke na A Main para o A ficar seguro | Smoke A main to keep A safe | Smoke en A main para cuidar A',
    'Flash no donut e dois avançam | Flash donut and two push | Flash en donut y avanzan dos',
    'Aparecer no meio pelas costas e voltar | Show up mid from behind and come back | Aparecer en medio por la espalda y volver'
  ], {
    entry: 'Avançar no donut na flash | Push donut off the flash | Avanzar en donut con la flash',
    support: 'Smokar a A Main e bangar o donut | Smoke A main and flash donut | Smokear A main y flashear donut',
    rifler: 'Ir atrás do entry e tradar no meio | Follow the entry and trade mid | Ir detrás del entry y tradear en medio',
    awper: 'Cravar a A Main do templo | Hold A main from temple | Holdear A main desde temple',
    lurker: 'Segurar a caverna sozinho | Hold cave alone | Holdear cave solo',
    igl: 'Chamar a volta assim que tiver a info | Call the fall back as soon as you have info | Dar la call de volver apenas tengan la info'
  }),

  // Anubis
  tactic('anubis-tr-exec-a', 'Exec A | A execute | Exec de A', 'T>amain>A*3, T>canal>A*2', 'S:ceu S:tunel F:A M:plat', [
    'Três na A Main, dois no canal | Three in A main, two in canal | Tres en A main, dos en canal',
    'Smoke no céu e no túnel | Smoke heaven and tunnel | Smoke en heaven y tunnel',
    'Molotov no plat e flash por cima | Molotov plat and flash over | Molo en plat y flash por encima',
    'A Main e canal entram juntos | A main and canal go in together | A main y canal entran juntos'
  ], {
    entry: 'Sair da A Main na flash e limpar o plat | Swing out of A main off the flash and clear plat | Salir de A main con la flash y limpiar plat',
    support: 'Smokar o céu e bangar o bomb | Smoke heaven and flash the site | Smokear heaven y flashear el site',
    rifler: 'Subir pelo canal e tradar | Come up from canal and trade | Subir por canal y tradear',
    awper: 'Cravar o túnel quando a smoke acabar | Hold tunnel when the smoke fades | Holdear tunnel cuando se vaya la smoke',
    lurker: 'Ficar perto da ponte e segurar o conector do A | Stay near bridge and hold A connector | Quedarse cerca de puente y holdear A connector',
    igl: 'Juntar o canal e a A Main | Sync canal and A main | Juntar canal y A main'
  }),
  tactic('anubis-tr-exec-b', 'Exec B | B execute | Exec de B', 'T>ruinas>bmain>B*4, T>ponte', 'S:conectorb S:fundob F:B M:pilar', [
    'Quatro passam as ruínas até a B Main | Four go through ruins to B main | Cuatro pasan ruins hasta B main',
    'Smoke no conector do B e no fundo do B | Smoke B connector and back site | Smoke en B connector y back site',
    'Molotov no pilar e flash para sair | Molotov pillar and flash to go out | Molo en pillar y flash para salir',
    'Plantar para a B Main | Plant for B main | Plantar para B main'
  ], {
    entry: 'Sair da B Main na flash e olhar o pilar | Swing out of B main off the flash and check pillar | Salir de B main con la flash y mirar pillar',
    support: 'Smokar o conector do B e depois bangar | Smoke B connector, then flash | Smokear B connector y después flashear',
    rifler: 'Sair em segundo e limpar o fundo do B | Go out second and clear back site | Salir segundo y limpiar back site',
    awper: 'Cravar o palácio depois do plant | Hold palace after the plant | Holdear palace después del plant',
    lurker: 'Fazer barulho na ponte para prender o meio | Make noise at bridge to pin mid | Hacer ruido en puente para clavar medio',
    igl: 'Conferir a smoke do conector antes da call | Check the connector smoke before the call | Revisar la smoke de connector antes de la call'
  }),
  tactic('anubis-tr-ponte-split', 'Ponte e split | Bridge and split | Puente y split', 'T>ponte>meio>conectorb>B*3, T>bmain>B*2', 'S:portasmeio F:ponte S:palacio F:B', [
    'Tomar a ponte com flash | Take bridge with a flash | Tomar puente con flash',
    'Smoke nas portas do meio para segurar o avanço | Smoke mid doors to stop the push | Smoke en mid doors para frenar el avance',
    'Três viram para o conector do B, dois ficam na B Main | Three turn to B connector, two stay in B main | Tres giran a B connector, dos quedan en B main',
    'Os dois lados saem juntos | Both sides go together | Los dos lados salen juntos'
  ], {
    entry: 'Tomar a ponte primeiro e abrir o conector | Take bridge first and open the connector | Tomar puente primero y abrir connector',
    support: 'Bangar a ponte e smokar as portas do meio | Flash bridge and smoke mid doors | Flashear puente y smokear mid doors',
    rifler: 'Tradar na ponte e entrar pelo conector do B | Trade at bridge and enter through B connector | Tradear en puente y entrar por B connector',
    awper: 'Pickar o meio e cravar as portas | Peek mid and hold the doors | Pickear medio y holdear las puertas',
    lurker: 'Esperar na B Main e sair no barulho do conector | Wait in B main and go out on the connector noise | Esperar en B main y salir con el ruido de connector',
    igl: 'Com a ponte na mão, escolher o lado mais vazio | With bridge yours, pick the emptier side | Con puente de ustedes, elegir el lado más vacío'
  }),
  tactic('anubis-tr-barulho-canal', 'Barulho no canal | Canal noise, B turn | Ruido en canal', 'T>canal*2, T>ruinas>bmain>B*3', 'F:A S:tunel F:B S:conectorb', [
    'Dois fazem barulho no canal | Two make noise in canal | Dos hacen ruido en canal',
    'Smoke no túnel para parecer a exec do A | Smoke tunnel to sell the A execute | Smoke en tunnel para vender la exec de A',
    'Três esperam nas ruínas e viram para o B | Three wait in ruins and turn to B | Tres esperan en ruins y giran a B'
  ], {
    entry: 'Esperar nas ruínas e abrir o B | Wait in ruins and open B | Esperar en ruins y abrir B',
    support: 'Gastar no A e guardar a smoke do conector do B | Use utility on A and keep the B connector smoke | Gastar en A y guardar la smoke de B connector',
    rifler: 'Entrar em segundo no B e tradar | Go into B second and trade | Entrar segundo a B y tradear',
    awper: 'Mostrar a AWP no canal e voltar | Show the AWP in canal and come back | Mostrar la AWP en canal y volver',
    lurker: 'Continuar no canal e pegar quem largar o A | Stay in canal and catch whoever leaves A | Seguir en canal y agarrar al que deje A',
    igl: 'Virar quando a rotação passar pelo meio | Turn when the rotation crosses mid | Girar cuando la rotación pase por medio'
  }),
  tactic('anubis-ct-212', '2-1-2 | 2-1-2 | 2-1-2', 'plat, ceu, ponte, pilar, fundob', 'M:amain S:canal M:bmain', [
    'Dois no A, um na ponte e dois no B | Two on A, one at bridge, two on B | Dos en A, uno en puente y dos en B',
    'Molotov na A Main e na B Main para atrasar | Molotov A main and B main to slow them down | Molo en A main y B main para demorar',
    'O da ponte recua e ajuda quem pedir | The bridge player falls back and helps whoever calls | El de puente vuelve y ayuda al que pida'
  ], {
    entry: 'Brigar a A Main do plat | Fight A main from plat | Pelear A main desde plat',
    support: 'Molotovar a B Main e segurar o pilar | Molly B main and hold pillar | Molotovear B main y holdear pillar',
    rifler: 'Ficar na ponte e rodar pelo conector | Play bridge and rotate through the connector | Jugar en puente y rotar por connector',
    awper: 'Ficar no céu e cravar o canal | Hold canal from heaven | Holdear canal desde heaven',
    lurker: 'Jogar no fundo do B e aparecer por último | Play back site and show up last | Jugar en back site y aparecer último',
    igl: 'Segurar a rotação até ouvir a C4 | Hold the rotation until you hear the bomb | Frenar la rotación hasta escuchar la C4'
  }),
  tactic('anubis-ct-ponte-agressiva', 'Ponte agressiva | Aggressive bridge | Puente agresivo', 'meio>ponte*2, plat, ceu, pilar', 'F:ponte M:ponte S:ponte', [
    'Dois chegam na ponte logo no começo | Two get to bridge right away | Dos llegan a puente apenas empieza',
    'Flash por cima e briga junto | Flash over and fight together | Flash por encima y pelear juntos',
    'Smoke na ponte para voltar | Smoke bridge to fall back | Smoke en puente para volver'
  ], {
    entry: 'Brigar a ponte na flash | Fight bridge off the flash | Pelear puente con la flash',
    support: 'Bangar a ponte e smokar a volta | Flash bridge and smoke the way back | Flashear puente y smokear la vuelta',
    rifler: 'Segurar o B sozinho no pilar | Hold B alone from pillar | Holdear B solo desde pillar',
    awper: 'Pickar a ponte depois da flash e recuar | Peek bridge after the flash and fall back | Pickear puente después de la flash y volver',
    lurker: 'Segurar o plat sem dar a cara | Hold plat without showing yourself | Holdear plat sin mostrarse',
    igl: 'Usar a info da ponte para arrumar os bombs | Use the bridge info to set up the sites | Usar la info de puente para acomodar los sites'
  }),
  tactic('anubis-ct-canal-avancado', 'Canal avançado | Canal push | Canal adelantado', 'A>canal*2, conectora, pilar, fundob', 'F:canal S:amain M:bmain', [
    'Smoke na A Main para proteger o avanço | Smoke A main to protect the push | Smoke en A main para proteger el avance',
    'Flash no canal e dois avançam | Flash canal and two push | Flash en canal y avanzan dos',
    'O B fica cravado, sem brigar | B just holds, no fights | B queda holdeado, sin pelear'
  ], {
    entry: 'Avançar no canal na flash | Push canal off the flash | Avanzar en canal con la flash',
    support: 'Smokar a A Main e bangar o canal | Smoke A main and flash canal | Smokear A main y flashear canal',
    rifler: 'Ir atrás do entry e tradar | Follow the entry and trade | Ir detrás del entry y tradear',
    awper: 'Cravar o meio pelo conector do A | Hold mid from A connector | Holdear medio desde A connector',
    lurker: 'Cravar o B do pilar e não pickar | Hold B from pillar and do not peek | Holdear B desde pillar y no pickear',
    igl: 'Voltar o canal antes de eles virarem para o B | Bring canal back before they turn to B | Traer de vuelta a los de canal antes de que giren a B'
  }),

  // Overpass
  tactic('overpass-tr-exec-a', 'Exec A | A execute | Exec de A', 'T>fonte>fundo>A*3, T>parque>banheiro>A*2', 'S:banco S:CT F:A M:van', [
    'Dominar o banheiro antes de ir para o fundo | Take toilets before moving to A long | Tomar toilets antes de ir a A long',
    'Smoke no banco e na base CT | Smoke bank and CT | Smoke en bank y CT',
    'Molotov na van e flash por cima do bomb | Molotov van and flash over the site | Molo en van y flash por encima del site',
    'Fundo e banheiro saem juntos | A long and toilets go together | A long y toilets salen juntos'
  ], {
    entry: 'Sair do banheiro na flash e limpar a van | Swing out of toilets off the flash and clear van | Salir de toilets con la flash y limpiar van',
    support: 'Smokar o banco e molotovar a van | Smoke bank and molly van | Smokear bank y molotovear van',
    rifler: 'Sair do fundo junto e tradar o entry | Come out of A long on time and trade the entry | Salir de A long a tiempo y tradear al entry',
    awper: 'Cravar o banco até a smoke cair | Hold bank until the smoke lands | Holdear bank hasta que caiga la smoke',
    lurker: 'Ficar na ligação e pegar quem roda do B | Stay in connector and catch the rotation from B | Quedarse en connector y agarrar al que rota de B',
    igl: 'Segurar a saída até ter gente no fundo e no banheiro | Hold the go until both A long and toilets are set | Frenar la salida hasta tener gente en A long y toilets'
  }),
  tactic('overpass-tr-b-sapao', 'B pelo sapão | B through monster | B por monster', 'T>sapao>B*3, T>ligacao>agua>B*2', 'S:varanda S:areia F:B M:pilar', [
    'Três no sapão, dois descem para a água | Three in monster, two drop to water | Tres en monster, dos bajan a water',
    'Smoke na varanda para tirar a visão de cima | Smoke heaven to cut the view from above | Smoke en heaven para tapar la vista de arriba',
    'Molotov no pilar e flash por cima | Molotov pillar and flash over | Molo en pillar y flash por encima',
    'Sapão e água entram no mesmo tempo | Monster and water go in at the same time | Monster y water entran al mismo tiempo'
  ], {
    entry: 'Sair do sapão na flash e limpar o pilar | Swing out of monster off the flash and clear pillar | Salir de monster con la flash y limpiar pillar',
    support: 'Smokar a varanda e bangar o bomb | Smoke heaven and flash the site | Smokear heaven y flashear el site',
    rifler: 'Entrar pela água e limpar a areia | Push through water and clear sandbags | Entrar por water y limpiar sandbags',
    awper: 'Cravar a varanda até a smoke cair | Hold heaven until the smoke lands | Holdear heaven hasta que caiga la smoke',
    lurker: 'Subir até a ligação e segurar quem volta do A | Go up to connector and hold whoever comes back from A | Subir a connector y frenar al que vuelve de A',
    igl: 'Mandar plantar para o sapão e cravar a volta | Call the plant for monster and hold the retake | Mandar plantar para monster y holdear el retake'
  }),
  tactic('overpass-tr-banheiro-vira-b', 'Banheiro e vira B | Toilets into B | Toilets y giro a B', 'T>fonte>banheiro>ligacao>B*4, T>sapao', 'F:banheiro S:fundo S:varanda F:B', [
    'Dominar o banheiro com quatro | Take toilets with four | Tomar toilets con cuatro',
    'Smoke no fundo para parecer que é A | Smoke A long to sell the A hit | Smoke en A long para vender el A',
    'Descer pela ligação sem correr | Drop through connector without running | Bajar por connector sin correr',
    'Smoke na varanda e entrar no B com o sapão | Smoke heaven and hit B along with monster | Smoke en heaven y entrar a B junto con monster'
  ], {
    entry: 'Tomar o banheiro na flash e descer primeiro | Take toilets off the flash and drop first | Tomar toilets con la flash y bajar primero',
    support: 'Bangar o banheiro e guardar a smoke da varanda | Flash toilets and save the heaven smoke | Flashear toilets y guardar la smoke de heaven',
    rifler: 'Descer atrás do entry e tradar na água | Drop behind the entry and trade in water | Bajar detrás del entry y tradear en water',
    awper: 'Cravar o fundo enquanto o time desce | Hold A long while the team drops | Holdear A long mientras baja el equipo',
    lurker: 'Esperar quieto no sapão até o time chegar | Wait quietly in monster until the team arrives | Esperar en silencio en monster hasta que llegue el equipo',
    igl: 'Virar só quando o B mandar ajuda para o A | Turn only when B sends help to A | Girar solo cuando B mande ayuda a A'
  }),
  tactic('overpass-tr-rush-b', 'Rush no B | B rush | Rush de B', 'T>sapao>B*5', 'F:B F:pilar S:varanda', [
    'Os cinco correm direto para o sapão | All five run straight to monster | Los cinco corren directo a monster',
    'Duas flashes na saída, sem parar | Two flashes on the way out, no stopping | Dos flashes a la salida, sin parar',
    'Smoke na varanda já entrando | Smoke heaven on the way in | Smoke en heaven ya entrando'
  ], {
    entry: 'Sair correndo do sapão e ir até o pilar | Run out of monster and get to pillar | Salir corriendo de monster y llegar a pillar',
    support: 'Bangar a saída do sapão sem parar de correr | Flash the monster exit without stopping | Flashear la salida de monster sin parar de correr',
    rifler: 'Colar no entry e tradar na hora | Stick to the entry and trade right away | Pegarse al entry y tradear al toque',
    awper: 'Entrar por último e cravar a varanda | Go in last and hold heaven | Entrar último y holdear heaven',
    lurker: 'Entrar junto e olhar a água | Go in with the team and watch water | Entrar con el equipo y mirar water',
    igl: 'Plantar rápido e espalhar o time | Plant fast and spread the team | Plantar rápido y repartir al equipo'
  }),
  tactic('overpass-ct-b-tres', 'Três no B | Three on B | Tres en B', 'pilar, areia, varanda, ligacao, banco', 'M:sapao S:agua F:sapao', [
    'Três no B, um na ligação e um no banco | Three on B, one in connector and one at bank | Tres en B, uno en connector y uno en bank',
    'Molotov no sapão para atrasar | Molotov monster to slow them down | Molo en monster para demorarlos',
    'O A joga vivo e espera a volta | A stays alive and waits for help | A juega vivo y espera la vuelta'
  ], {
    entry: 'Ficar no pilar e brigar com quem sair do sapão | Fight the monster exit from pillar | Pelear la salida de monster desde pillar',
    support: 'Molotovar o sapão e smokar a água | Molly monster and smoke water | Molotovear monster y smokear water',
    rifler: 'Jogar na areia e cruzar com o pilar | Play sandbags and crossfire with pillar | Jugar en sandbags y cruzar con pillar',
    awper: 'Ficar na varanda e cravar o sapão | Hold monster from heaven | Holdear monster desde heaven',
    lurker: 'Ficar no banco e segurar o A sem dar a cara | Hold A from bank without peeking | Holdear A desde bank sin asomarse',
    igl: 'Ficar na ligação e decidir a rotação | Stay in connector and decide the rotation | Quedarse en connector y decidir la rotación'
  }),
  tactic('overpass-ct-avanco-banheiro', 'Avanço no banheiro | Toilets push | Avance en toilets', 'CT>banheiro*2, banco, pilar, varanda', 'F:banheiro S:fundo M:parque', [
    'Smoke no fundo para fechar um lado | Smoke A long to close one side | Smoke en A long para cerrar un lado',
    'Flash no banheiro e dois avançam | Flash toilets and two push | Flash en toilets y avanzan dos',
    'Achou alguém, avisa e volta para o banco | Find someone, call it and go back to bank | Si ven a alguien, avisan y vuelven a bank'
  ], {
    entry: 'Avançar no banheiro na flash | Push toilets off the flash | Avanzar en toilets con la flash',
    support: 'Bangar o banheiro e smokar o fundo | Flash toilets and smoke A long | Flashear toilets y smokear A long',
    rifler: 'Ir atrás do entry e tradar | Follow the entry and trade | Ir detrás del entry y tradear',
    awper: 'Ficar no banco e cravar o fundo | Hold A long from bank | Holdear A long desde bank',
    lurker: 'Segurar o B sozinho e não pickar | Hold B alone and do not peek | Holdear B solo y no pickear',
    igl: 'Mandar voltar antes de eles virarem para o B | Call them back before the turn to B | Mandar volver antes de que giren a B'
  }),
  tactic('overpass-ct-awp-banco', 'AWP no banco | AWP at bank | AWP en bank', 'banco, van, CT, areia, varanda', 'S:banheiro M:fundo F:fundo', [
    'AWP no banco cravando o fundo | AWP at bank holding A long | AWP en bank holdeando A long',
    'Smoke no banheiro para deixar um lado só | Smoke toilets to leave only one side open | Smoke en toilets para dejar un solo lado',
    'Deu um tiro, troca de ângulo | One shot, then change the angle | Un tiro y cambia de ángulo'
  ], {
    entry: 'Jogar na van e tradar a AWP | Play van and trade the AWP | Jugar en van y tradear a la AWP',
    support: 'Smokar o banheiro e bangar o fundo | Smoke toilets and flash A long | Smokear toilets y flashear A long',
    rifler: 'Segurar a areia e atrasar o B | Hold sandbags and slow B down | Holdear sandbags y demorar el B',
    awper: 'Cravar o fundo e trocar de ângulo depois do tiro | Hold A long and change angle after the shot | Holdear A long y cambiar de ángulo después del tiro',
    lurker: 'Segurar a varanda e descer só no retake | Hold heaven and drop only on the retake | Holdear heaven y bajar solo en el retake',
    igl: 'Esperar na base CT e rodar para o lado que apertar | Wait in CT and rotate to the side under pressure | Esperar en CT y rotar al lado apretado'
  }),

  // Train (a versão do CS2)
  tactic('train-tr-exec-a', 'Exec A completa | Full A execute | Exec de A completa', 'T>amain>A*3, T>beco>ivy>A*2', 'S:ligacao S:ceu F:A M:baixo', [
    'Três na saída do A Main, dois sobem até a ivy | Three at A main, two move up to ivy | Tres en A main, dos suben a ivy',
    'Smoke na ligação e no céu | Smoke connector and heaven | Smoke en connector y heaven',
    'Molotov debaixo do céu e flash por cima dos vagões | Molotov hell and flash over the trains | Molo en hell y flash por encima de los trenes',
    'A Main e ivy saem juntos e plantam no vagão | A main and ivy go together and plant at the train | A main e ivy salen juntos y plantan en el tren'
  ], {
    entry: 'Sair do A Main na flash e limpar o olof | Swing out of A main off the flash and clear olof | Salir de A main con la flash y limpiar olof',
    support: 'Smokar a ligação e o céu, depois bangar | Smoke connector and heaven, then flash | Smokear connector y heaven, después flashear',
    rifler: 'Sair colado no entry e limpar a elétrica | Go out behind the entry and clear e-box | Salir pegado al entry y limpiar e-box',
    awper: 'Cravar o céu até a smoke cair | Hold heaven until the smoke lands | Holdear heaven hasta que caiga la smoke',
    lurker: 'Subir pela ivy e pegar quem recuar para o bomb antigo | Go through ivy and catch anyone falling back to old bomb | Subir por ivy y agarrar al que retroceda a old bomb',
    igl: 'Segurar a saída até a ivy estar tomada | Hold the go until ivy is taken | Frenar la salida hasta tener ivy'
  }),
  tactic('train-tr-popdog-split', 'Popdog e A Main | Popdog and A main split | Popdog y A main', 'T>cozinha>popdog>A*2, T>amain>A*3', 'S:ceu S:ivy F:popdog F:A', [
    'Dois descem até o popdog sem barulho | Two move to popdog quietly | Dos van a popdog sin hacer ruido',
    'Smoke na ivy para fechar um lado | Smoke ivy to close one side | Smoke en ivy para cerrar un lado',
    'Smoke no céu e flash dos dois lados | Smoke heaven and flash from both sides | Smoke en heaven y flash de los dos lados',
    'Sair no mesmo tempo e apertar a elétrica | Go at the same time and squeeze e-box | Salir al mismo tiempo y apretar e-box'
  ], {
    entry: 'Sair do popdog na flash e brigar na elétrica | Come out of popdog off the flash and fight e-box | Salir de popdog con la flash y pelear e-box',
    support: 'Smokar a ivy cedo e o céu na saída | Smoke ivy early and heaven on the go | Smokear ivy temprano y heaven a la salida',
    rifler: 'Entrar pelo A Main e olhar debaixo do céu | Push through A main and watch hell | Entrar por A main y mirar hell',
    awper: 'Cravar o olof antes de o time sair | Hold olof before the team goes | Holdear olof antes de que salga el equipo',
    lurker: 'Ficar no corredor do B e segurar a rotação | Stay in B halls and delay the rotation | Quedarse en B halls y demorar la rotación',
    igl: 'Acertar o tempo do popdog com o A Main | Sync popdog with A main | Sincronizar popdog con A main'
  }),
  tactic('train-tr-b-dois-andares', 'B por cima e por baixo | B upper and lower | B por arriba y por abajo', 'T>corredorb>bcima>B*2, T>corredorb>rampab>B*3', 'S:ligacao F:B M:fundob F:rampab', [
    'O time desce para o corredor do B | The team moves down to B halls | El equipo baja a B halls',
    'Dois por cima, três pela rampa | Two upper, three through the ramp | Dos por arriba, tres por la rampa',
    'Smoke na ligação e molotov no fundo do B | Smoke connector and molotov back site | Smoke en connector y molo en back site',
    'Entrar junto e plantar no vagão do bomb | Go in together and plant at the bomb train | Entrar juntos y plantar en el bomb train'
  ], {
    entry: 'Descer a rampa na flash e abrir o vagão do bomb | Go down the ramp off the flash and open the bomb train | Bajar la rampa con la flash y abrir el bomb train',
    support: 'Smokar a ligação e molotovar o fundo do B | Smoke connector and molly back site | Smokear connector y molotovear back site',
    rifler: 'Ir pela rampa e tradar o entry | Take the ramp and trade the entry | Ir por la rampa y tradear al entry',
    awper: 'Ficar no B de cima e cravar o fundo | Stay upper and hold back site | Quedarse en upper B y holdear back site',
    lurker: 'Fazer barulho no A Main antes da entrada | Make noise at A main before the hit | Hacer ruido en A main antes de la entrada',
    igl: 'Mandar cruzar de cima e de baixo depois do plant | Set the crossfire from upper and lower after the plant | Mandar cruzar desde arriba y abajo después del plant'
  }),
  tactic('train-tr-a-vira-b', 'Pressão no A e vira B | A pressure into B | Presión en A y giro a B', 'T>amain>cozinha>corredorb>B*4, T>beco>ivy', 'S:ivy F:A S:ligacao F:B', [
    'Quatro mostram a cara no A Main | Four show up at A main | Cuatro se muestran en A main',
    'Smoke e flash no A para vender a entrada | Smoke and flash A to sell the hit | Smoke y flash en A para vender la entrada',
    'Voltar pela cozinha sem correr | Go back through kitchen without running | Volver por kitchen sin correr',
    'Smoke na ligação e entrar no B | Smoke connector and hit B | Smoke en connector y entrar a B'
  ], {
    entry: 'Abrir uma troca no A Main e voltar vivo | Take one fight at A main and come back alive | Tomar un duelo en A main y volver vivo',
    support: 'Gastar uma flash no A e guardar a smoke da ligação | Use one flash on A and save the connector smoke | Gastar una flash en A y guardar la smoke de connector',
    rifler: 'Ir na frente pelo corredor do B | Lead the way through B halls | Ir adelante por B halls',
    awper: 'Cravar o A Main até o time descer | Hold A main until the team is down | Holdear A main hasta que baje el equipo',
    lurker: 'Ficar na ivy e segurar gente no A | Stay in ivy and keep them on A | Quedarse en ivy y retener gente en A',
    igl: 'Virar só quando o B mandar ajuda | Turn only when B sends help | Girar solo cuando B mande ayuda'
  }),
  tactic('train-ct-tres-a', 'Três no A | Three on A | Tres en A', 'baixo, eletrica, ceu, vagaob, fundob', 'S:amain M:ivy F:amain', [
    'Três no A e dois no B | Three on A and two on B | Tres en A y dos en B',
    'Molotov na ivy e smoke no A Main | Molotov ivy and smoke A main | Molo en ivy y smoke en A main',
    'Quem está no céu roda pela ligação | Whoever is in heaven rotates through connector | El de heaven rota por connector'
  ], {
    entry: 'Ficar na elétrica e brigar com quem sair do popdog | Fight the popdog exit from e-box | Pelear la salida de popdog desde e-box',
    support: 'Molotovar a ivy e bangar o A Main | Molly ivy and flash A main | Molotovear ivy y flashear A main',
    rifler: 'Ficar embaixo e cruzar com o céu | Hold hell and crossfire with heaven | Holdear hell y cruzar con heaven',
    awper: 'Ficar no céu e cravar o A Main | Hold A main from heaven | Holdear A main desde heaven',
    lurker: 'Ficar no vagão do B e não dar a cara | Play the B train without peeking | Quedarse en el tren de B sin asomarse',
    igl: 'Ficar no fundo do B e chamar a rotação | Stay back site B and call the rotation | Quedarse en back site B y llamar la rotación'
  }),
  tactic('train-ct-awp-ivy', 'AWP na ivy | AWP on ivy | AWP en ivy', 'bombantigo, eletrica, ceu, vagaob, bcima', 'F:ivy S:amain M:popdog', [
    'AWP no bomb antigo cravando a ivy | AWP at old bomb holding ivy | AWP en old bomb holdeando ivy',
    'Smoke no A Main para deixar um lado só | Smoke A main to leave only one side open | Smoke en A main para dejar un solo lado',
    'Deu um tiro, recua para a base | One shot, then fall back to CT | Un tiro y retrocede a CT'
  ], {
    entry: 'Jogar na elétrica e tradar a AWP | Play e-box and trade the AWP | Jugar en e-box y tradear a la AWP',
    support: 'Smokar o A Main e bangar a ivy | Smoke A main and flash ivy | Smokear A main y flashear ivy',
    rifler: 'Segurar o céu e olhar o popdog | Hold heaven and watch popdog | Holdear heaven y mirar popdog',
    awper: 'Cravar a ivy e recuar depois do tiro | Hold ivy and fall back after the shot | Holdear ivy y retroceder después del tiro',
    lurker: 'Ficar no B de cima em silêncio | Stay quiet in upper B | Quedarse en silencio en upper B',
    igl: 'Ficar no vagão do B e escutar o corredor | Stay at the B train and listen to B halls | Quedarse en el tren de B y escuchar B halls'
  }),
  tactic('train-ct-avanco-b', 'Avanço no B | B halls push | Avance en B', 'CT>ligacao>B>corredorb*2, vagaob, ceu, baixo', 'F:corredorb S:rampab M:bcima', [
    'Molotov no B de cima para fechar um lado | Molotov upper B to close one side | Molo en upper B para cerrar un lado',
    'Flash no corredor e dois avançam | Flash halls and two push | Flash en halls y avanzan dos',
    'Achou alguém, avisa e volta para o bomb | Find someone, call it and go back to site | Si ven a alguien, avisan y vuelven al site'
  ], {
    entry: 'Avançar no corredor do B na flash | Push B halls off the flash | Avanzar en B halls con la flash',
    support: 'Bangar o corredor e molotovar em cima | Flash halls and molly upper | Flashear halls y molotovear arriba',
    rifler: 'Ir atrás do entry e tradar | Follow the entry and trade | Ir detrás del entry y tradear',
    awper: 'Ficar no céu e segurar o A | Hold A from heaven | Holdear A desde heaven',
    lurker: 'Segurar o vagão do B para a volta | Hold the B train for the fallback | Holdear el tren de B para la vuelta',
    igl: 'Ficar debaixo do céu e mandar voltar na hora certa | Stay in hell and call them back in time | Quedarse en hell y mandar volver a tiempo'
  }),

  // Vertigo
  tactic('vertigo-tr-rampa-a', 'Rampa e A | Ramp into A | Rampa y A', 'T>tunel>rampa>toporampa>A*4, T>meio>short', 'S:ceu S:elevador M:areia F:A', [
    'Dominar a rampa com quatro | Take ramp control with four | Tomar la rampa con cuatro',
    'Molotov na areia para tirar quem segura o topo | Molotov sandbags to move whoever holds the top | Molo en sandbags para sacar al que holdea arriba',
    'Smoke no céu e no elevador | Smoke heaven and elevator | Smoke en heaven y elevator',
    'Flash por cima e entrar no A junto com o short | Flash over and hit A along with short | Flash por encima y entrar a A junto con short'
  ], {
    entry: 'Subir a rampa na flash e limpar a areia | Go up ramp off the flash and clear sandbags | Subir la rampa con la flash y limpiar sandbags',
    support: 'Molotovar a areia e smokar o céu | Molly sandbags and smoke heaven | Molotovear sandbags y smokear heaven',
    rifler: 'Subir colado no entry e tradar | Go up behind the entry and trade | Subir pegado al entry y tradear',
    awper: 'Cravar o topo da rampa até o molotov cair | Hold top ramp until the molotov lands | Holdear top ramp hasta que caiga el molo',
    lurker: 'Ir pelo meio e sair no short na mesma hora | Go through mid and come out short on time | Ir por medio y salir en short al mismo tiempo',
    igl: 'Não apressar: primeiro a rampa, depois o A | No rush: ramp first, then A | Sin apuro: primero la rampa, después A'
  }),
  tactic('vertigo-tr-b-escada', 'B rápido pela escada | Fast B stairs | B rápido por stairs', 'T>bmain>escadab>B*5', 'F:B S:ligacao F:fundob M:quadrado', [
    'Os cinco correm para o B Main | All five run to B main | Los cinco corren a B main',
    'Smoke na ligação antes de subir | Smoke connector before going up | Smoke en connector antes de subir',
    'Duas flashes e subir sem parar | Two flashes and go up without stopping | Dos flashes y subir sin parar'
  ], {
    entry: 'Subir a escada na flash e ir até as caixas | Go up stairs off the flash and get to quad | Subir stairs con la flash y llegar a quad',
    support: 'Smokar a ligação e bangar a subida | Smoke connector and flash the way up | Smokear connector y flashear la subida',
    rifler: 'Colar no entry e limpar o fundo do B | Stick to the entry and clear back site | Pegarse al entry y limpiar back site',
    awper: 'Subir por último e cravar a ligação | Go up last and hold connector | Subir último y holdear connector',
    lurker: 'Entrar junto e olhar as costas no B Main | Go in with the team and watch the flank at B main | Entrar con el equipo y mirar la espalda en B main',
    igl: 'Plantar rápido e espalhar o time | Plant fast and spread the team | Plantar rápido y repartir al equipo'
  }),
  tactic('vertigo-tr-meio-b', 'Meio e escada juntos | Mid and stairs split | Medio y stairs juntos', 'T>fundomeio>meio>ligacao>B*2, T>bmain>escadab>B*3', 'S:meioct F:meio F:B M:fundob', [
    'Dois tomam o meio, três esperam na escada | Two take mid, three wait at stairs | Dos toman medio, tres esperan en stairs',
    'Smoke no meio CT para passar até a ligação | Smoke CT mid to get to connector | Smoke en CT mid para pasar a connector',
    'Molotov no fundo do B e flash dos dois lados | Molotov back site and flash from both sides | Molo en back site y flash de los dos lados',
    'Entrar no mesmo tempo e fechar a rotação | Go at the same time and cut the rotation | Entrar al mismo tiempo y cortar la rotación'
  ], {
    entry: 'Subir a escada quando a ligação abrir | Go up stairs once connector opens | Subir stairs cuando abra connector',
    support: 'Smokar o meio CT e bangar o meio | Smoke CT mid and flash mid | Smokear CT mid y flashear medio',
    rifler: 'Tomar a ligação e olhar a base CT | Take connector and watch CT | Tomar connector y mirar CT',
    awper: 'Pickar o meio do gerador antes da smoke | Peek mid from generator before the smoke | Pickear medio desde generator antes de la smoke',
    lurker: 'Ir com a dupla do meio e segurar a volta deles | Go with the mid pair and stop their rotation | Ir con la dupla de medio y frenar su vuelta',
    igl: 'Contar o tempo do meio e soltar a escada | Time mid and release the stairs group | Medir el tiempo de medio y soltar stairs'
  }),
  tactic('vertigo-tr-rampa-vira-b', 'Rampa cheia e vira B | Full ramp into B | Rampa llena y giro a B', 'T>rampa>tunel>bmain>escadab>B*4, T>rampa', 'M:areia F:toporampa S:ligacao F:B', [
    'Encher a rampa e gastar granada | Fill ramp and use utility | Llenar la rampa y gastar granadas',
    'Deixar um fazendo barulho lá | Leave one making noise there | Dejar uno haciendo ruido ahí',
    'Quatro voltam pelo túnel sem correr | Four go back through tunnels without running | Cuatro vuelven por tunnels sin correr',
    'Smoke na ligação e subir a escada | Smoke connector and go up stairs | Smoke en connector y subir stairs'
  ], {
    entry: 'Ser o primeiro a voltar e abrir a escada | Be the first back and open stairs | Ser el primero en volver y abrir stairs',
    support: 'Molotovar a areia e guardar a smoke da ligação | Molly sandbags and save the connector smoke | Molotovear sandbags y guardar la smoke de connector',
    rifler: 'Voltar atrás do entry e tradar no B | Follow the entry back and trade on B | Volver detrás del entry y tradear en B',
    awper: 'Dar um tiro na rampa e correr com o time | Take one shot at ramp and run with the team | Tirar una vez en la rampa y correr con el equipo',
    lurker: 'Ficar na rampa fazendo barulho | Stay at ramp making noise | Quedarse en la rampa haciendo ruido',
    igl: 'Virar quando a ajuda chegar no A | Turn once help gets to A | Girar cuando llegue la ayuda a A'
  }),
  tactic('vertigo-ct-tres-rampa', 'Três na rampa | Three on ramp | Tres en rampa', 'toporampa, areia, elevador, meioct, B', 'M:rampa S:rampa F:toporampa', [
    'Três olhando a rampa, um no meio e um no B | Three on ramp, one mid and one on B | Tres en rampa, uno en medio y uno en B',
    'Molotov na rampa assim que ouvir passo | Molotov ramp at the first step | Molo en la rampa al primer paso',
    'Smoke para segurar a segunda tentativa | Smoke to stop the second try | Smoke para frenar el segundo intento'
  ], {
    entry: 'Ficar no topo da rampa e pegar o primeiro | Play top ramp and take the first one | Quedarse en top ramp y agarrar al primero',
    support: 'Molotovar a rampa e guardar uma smoke | Molly ramp and keep one smoke | Molotovear la rampa y guardar una smoke',
    rifler: 'Segurar a areia e cruzar com o topo | Hold sandbags and crossfire with top ramp | Holdear sandbags y cruzar con top ramp',
    awper: 'Ficar no elevador e cravar a entrada do A | Hold the A entrance from elevator | Holdear la entrada de A desde elevator',
    lurker: 'Segurar o B sozinho e só atrasar | Hold B alone and just slow them down | Holdear B solo y solo demorar',
    igl: 'Ficar no meio CT e rodar para os dois lados | Stay in CT mid and rotate both ways | Quedarse en CT mid y rotar a los dos lados'
  }),
  tactic('vertigo-ct-avanco-meio', 'Avanço no meio | Mid push | Avance en medio', 'CT>meioct>meio>fundomeio*2, B, toporampa, ceu', 'F:meio S:fundomeio M:gerador', [
    'Flash no meio e dois avançam | Flash mid and two push | Flash en medio y avanzan dos',
    'Molotov no gerador para tirar o ângulo deles | Molotov generator to remove their angle | Molo en generator para sacarles el ángulo',
    'Pegou a info, volta para a ligação | Get the info and go back to connector | Con la info, volver a connector'
  ], {
    entry: 'Avançar no meio na flash | Push mid off the flash | Avanzar en medio con la flash',
    support: 'Bangar o meio e molotovar o gerador | Flash mid and molly generator | Flashear medio y molotovear generator',
    rifler: 'Ir atrás do entry e tradar | Follow the entry and trade | Ir detrás del entry y tradear',
    awper: 'Ficar no céu e cravar o topo da rampa | Hold top ramp from heaven | Holdear top ramp desde heaven',
    lurker: 'Segurar o B e escutar a escada | Hold B and listen to stairs | Holdear B y escuchar stairs',
    igl: 'Ficar no topo da rampa e mandar voltar cedo | Stay top ramp and call them back early | Quedarse en top ramp y mandar volver temprano'
  }),
  tactic('vertigo-ct-dois-b', 'Dois no B | Two on B | Dos en B', 'quadrado, fundob, meioct, toporampa, elevador', 'M:escadab S:escadab F:B', [
    'Dois no B cruzando a escada | Two on B in a crossfire on stairs | Dos en B cruzando stairs',
    'Molotov na escada para atrasar | Molotov stairs to slow them down | Molo en stairs para demorar',
    'O A joga recuado e espera a rotação | A plays back and waits for the rotation | A juega atrás y espera la rotación'
  ], {
    entry: 'Ficar nas caixas e pegar quem sair da escada | Play quad and take whoever leaves stairs | Quedarse en quad y agarrar al que salga de stairs',
    support: 'Molotovar a escada e smokar a segunda subida | Molly stairs and smoke the second try | Molotovear stairs y smokear la segunda subida',
    rifler: 'Segurar o topo da rampa sem brigar demais | Hold top ramp without overfighting | Holdear top ramp sin pelear de más',
    awper: 'Cravar o meio do meio CT | Hold mid from CT mid | Holdear medio desde CT mid',
    lurker: 'Ficar no fundo do B e deixar passar um | Stay back site and let one go by | Quedarse en back site y dejar pasar uno',
    igl: 'Ficar no elevador e chamar a rotação | Stay in elevator and call the rotation | Quedarse en elevator y llamar la rotación'
  }),

  // Cobblestone (o mapa refeito que voltou ao CS2 no fim de 2026)
  tactic('cobblestone-tr-fundo-meio', 'Fundo e meio no A | A long and mid split | A long y medio juntos', 'T>patio>fundo>A*3, T>corredor>meio>rampaa>A*2', 'S:varanda S:CT F:A M:estabulo', [
    'Três vão pelo pátio até o fundo | Three go through courtyard to A long | Tres van por courtyard hasta A long',
    'Dois tomam o meio e esperam na rampa | Two take mid and wait at the ramp | Dos toman medio y esperan en la rampa',
    'Smoke na varanda e na base CT | Smoke balcony and CT | Smoke en balcony y CT',
    'Molotov no estábulo e os dois lados saem juntos | Molotov stables and both sides go together | Molo en stables y los dos lados salen juntos'
  ], {
    entry: 'Sair do fundo na flash e limpar o estábulo | Come out of A long off the flash and clear stables | Salir de A long con la flash y limpiar stables',
    support: 'Smokar a varanda e molotovar o estábulo | Smoke balcony and molly stables | Smokear balcony y molotovear stables',
    rifler: 'Subir pela rampa do A e tradar | Come up A ramp and trade | Subir por rampa de A y tradear',
    awper: 'Cravar o fundo antes de o time passar | Hold A long before the team crosses | Holdear A long antes de que pase el equipo',
    lurker: 'Ficar no meio e pegar quem vem pela ligação | Stay mid and catch anyone from connector | Quedarse en medio y agarrar al que venga de connector',
    igl: 'Acertar o tempo do fundo com a rampa | Sync A long with the ramp | Sincronizar A long con la rampa'
  }),
  tactic('cobblestone-tr-b-main', 'Exec B pelo B Main | B main execute | Exec de B por B main', 'T>cripta>corredorb>bmain>B*4, T>meio>drop', 'S:ligacao S:plat M:galinheiro F:B', [
    'Quatro passam pela cripta até o corredor do B | Four go through crypt to B halls | Cuatro pasan por crypt hasta B halls',
    'Smoke na ligação e na plat | Smoke connector and plat | Smoke en connector y plat',
    'Molotov no galinheiro e flash por cima | Molotov chicken and flash over | Molo en chicken y flash por encima',
    'Entrar pelo B Main com alguém no drop | Go in through B main with someone at drop | Entrar por B main con alguien en drop'
  ], {
    entry: 'Sair do B Main na flash e limpar o galinheiro | Swing out of B main off the flash and clear chicken | Salir de B main con la flash y limpiar chicken',
    support: 'Smokar a ligação e a plat | Smoke connector and plat | Smokear connector y plat',
    rifler: 'Sair colado no entry e olhar o fundo do B | Go out behind the entry and watch back of B | Salir pegado al entry y mirar back of B',
    awper: 'Cravar a plat até a smoke cair | Hold plat until the smoke lands | Holdear plat hasta que caiga la smoke',
    lurker: 'Ficar no drop e cortar a rotação | Stay at drop and cut the rotation | Quedarse en drop y cortar la rotación',
    igl: 'Mandar plantar para o B Main e cravar a volta | Call the plant for B main and hold the retake | Mandar plantar para B main y holdear el retake'
  }),
  tactic('cobblestone-tr-rush-b', 'Rush pela cripta | Crypt rush | Rush por crypt', 'T>cripta>corredorb>bmain>B*5', 'F:bmain F:B S:ligacao', [
    'Os cinco correm direto pela cripta | All five run straight through crypt | Los cinco corren directo por crypt',
    'Duas flashes no B Main, sem parar | Two flashes at B main, no stopping | Dos flashes en B main, sin parar',
    'Smoke na ligação já entrando | Smoke connector on the way in | Smoke en connector ya entrando'
  ], {
    entry: 'Sair correndo do B Main e ir até o fundo do B | Run out of B main and get to back of B | Salir corriendo de B main y llegar a back of B',
    support: 'Bangar o B Main sem parar de correr | Flash B main without stopping | Flashear B main sin parar de correr',
    rifler: 'Colar no entry e tradar na hora | Stick to the entry and trade right away | Pegarse al entry y tradear al toque',
    awper: 'Entrar por último e cravar a ligação | Go in last and hold connector | Entrar último y holdear connector',
    lurker: 'Entrar junto e olhar o drop | Go in with the team and watch drop | Entrar con el equipo y mirar drop',
    igl: 'Plantar rápido e espalhar o time | Plant fast and spread the team | Plantar rápido y repartir al equipo'
  }),
  tactic('cobblestone-tr-cripta-vira-a', 'Barulho na cripta e vira A | Crypt noise into A | Ruido en crypt y giro a A', 'T>corredor>meio>rampaa>A*4, T>cripta', 'F:bmain S:varanda S:fundo F:A', [
    'Um faz barulho na cripta | One makes noise in crypt | Uno hace ruido en crypt',
    'Quatro entram no meio sem correr | Four move into mid without running | Cuatro entran a medio sin correr',
    'Smoke na varanda e no fundo | Smoke balcony and A long | Smoke en balcony y A long',
    'Subir a rampa e entrar no A | Go up the ramp and hit A | Subir la rampa y entrar a A'
  ], {
    entry: 'Subir a rampa do A na flash | Go up A ramp off the flash | Subir rampa de A con la flash',
    support: 'Smokar a varanda e bangar o bomb | Smoke balcony and flash the site | Smokear balcony y flashear el site',
    rifler: 'Subir atrás do entry e limpar o caminhão | Follow the entry up and clear truck | Subir detrás del entry y limpiar truck',
    awper: 'Cravar o meio enquanto o time junta | Hold mid while the team groups up | Holdear medio mientras se junta el equipo',
    lurker: 'Fazer barulho na cripta e segurar gente no B | Make noise in crypt and keep them on B | Hacer ruido en crypt y retener gente en B',
    igl: 'Virar só quando a varanda rodar para o B | Turn only when balcony rotates to B | Girar solo cuando balcony rote a B'
  }),
  tactic('cobblestone-ct-awp-fundo', 'AWP no fundo | AWP on A long | AWP en A long', 'estabulo, caminhao, varanda, plat, fundob', 'S:rampaa F:fundo M:fundo', [
    'AWP no estábulo cravando o fundo | AWP at stables holding A long | AWP en stables holdeando A long',
    'Smoke na rampa do A para deixar um lado só | Smoke A ramp to leave only one side open | Smoke en rampa de A para dejar un solo lado',
    'Deu um tiro, recua para o caminhão | One shot, then fall back to truck | Un tiro y retrocede a truck'
  ], {
    entry: 'Jogar no caminhão e tradar a AWP | Play truck and trade the AWP | Jugar en truck y tradear a la AWP',
    support: 'Smokar a rampa do A e bangar o fundo | Smoke A ramp and flash A long | Smokear rampa de A y flashear A long',
    rifler: 'Segurar a plat e atrasar o B | Hold plat and slow B down | Holdear plat y demorar el B',
    awper: 'Cravar o fundo e recuar depois do tiro | Hold A long and fall back after the shot | Holdear A long y retroceder después del tiro',
    lurker: 'Ficar no fundo do B sem dar a cara | Stay back of B without peeking | Quedarse en back of B sin asomarse',
    igl: 'Ficar na varanda e rodar pela ligação | Stay at balcony and rotate through connector | Quedarse en balcony y rotar por connector'
  }),
  tactic('cobblestone-ct-dois-b', 'Dois no B e três perto do A | Two on B, three near A | Dos en B y tres cerca de A', 'plat, galinheiro, ligacao, varanda, estabulo', 'M:bmain S:bmain F:bmain', [
    'Dois no B cruzando o B Main | Two on B in a crossfire on B main | Dos en B cruzando B main',
    'Molotov no B Main para atrasar | Molotov B main to slow them down | Molo en B main para demorar',
    'A ligação decide para que lado ajuda | Connector decides which side gets help | Connector decide a qué lado ayuda'
  ], {
    entry: 'Ficar no galinheiro e brigar com quem sair | Fight the exit from chicken | Pelear la salida desde chicken',
    support: 'Molotovar o B Main e guardar uma smoke | Molly B main and keep one smoke | Molotovear B main y guardar una smoke',
    rifler: 'Segurar a varanda e olhar a rampa do A | Hold balcony and watch A ramp | Holdear balcony y mirar rampa de A',
    awper: 'Ficar na plat e cravar o B Main | Hold B main from plat | Holdear B main desde plat',
    lurker: 'Segurar o estábulo sozinho | Hold stables alone | Holdear stables solo',
    igl: 'Ficar na ligação e decidir a rotação | Stay in connector and decide the rotation | Quedarse en connector y decidir la rotación'
  }),
  tactic('cobblestone-ct-avanco-meio', 'Avanço no meio | Mid push | Avance en medio', 'CT>varanda>rampaa>meio*2, plat, estabulo, ligacao', 'F:meio S:corredor M:cripta', [
    'Smoke no corredor para fechar um lado | Smoke side hall to close one side | Smoke en side hall para cerrar un lado',
    'Flash no meio e dois avançam | Flash mid and two push | Flash en medio y avanzan dos',
    'Achou alguém, avisa e volta para a varanda | Find someone, call it and go back to balcony | Si ven a alguien, avisan y vuelven a balcony'
  ], {
    entry: 'Avançar no meio na flash | Push mid off the flash | Avanzar en medio con la flash',
    support: 'Bangar o meio e smokar o corredor | Flash mid and smoke side hall | Flashear medio y smokear side hall',
    rifler: 'Ir atrás do entry e tradar | Follow the entry and trade | Ir detrás del entry y tradear',
    awper: 'Ficar no estábulo e cravar o fundo | Hold A long from stables | Holdear A long desde stables',
    lurker: 'Segurar o B sozinho na plat | Hold B alone from plat | Holdear B solo desde plat',
    igl: 'Ficar na ligação e mandar voltar cedo | Stay in connector and call them back early | Quedarse en connector y mandar volver temprano'
  })
];
