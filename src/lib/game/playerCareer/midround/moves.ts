// src/lib/game/playerCareer/midround/moves.ts
// As jogadas das situações novas: o tipo, o que o motor obriga você a fazer, quando cada uma é possível e o texto nas 3
// línguas. `order` é a mesma jogada dita pelo IGL (vale também com ele morto).
import type { ClutchIntent } from '../../types';
import type { MomentFacts } from './facts';
import type { PlayType } from './odds';
import type { Nade, Scene } from './scene';

/** O que a jogada olha: os fatos do instante, a cena e se quem joga é o IGL. */
export interface MoveContext { f: MomentFacts; s: Scene; igl: boolean }
/** Português, inglês e espanhol. */
export type Say = [string, string, string];

export interface Move {
  type: PlayType;
  intent: ClutchIntent;
  when: (context: MoveContext) => boolean;
  say: Say[];
  order?: Say[];
  /** Como se fala de CT, quando a frase comum é de quem ataca: CT defende, não faz exec nem rush. */
  ct?: { say: Say[]; order?: Say[] };
  /** As granadas que servem, na ordem de preferência: a primeira que existe entra no texto. */
  nades?: Nade[];
  /** A granada pode ser de um parceiro. */
  shared?: boolean;
  /** Guarda a arma de todo mundo (só o IGL). */
  saveAll?: boolean;
}

const T = ({ f }: MoveContext) => f.side === 't';
const CT = ({ f }: MoveContext) => f.side === 'ct';
const attack = (c: MoveContext) => T(c) && !c.f.planted;
const defend = (c: MoveContext) => CT(c) && !c.f.planted;
const retaking = (c: MoveContext) => CT(c) && c.f.planted;
const post = (c: MoveContext) => T(c) && c.f.planted;
const has = (list: readonly Nade[], wanted: string) => list.some((nade) => wanted.includes(nade));
/** De CT, sem C4 plantada e com o tempo acabando, ninguém guarda: o relógio já ganha o round. */
const clockIsOurs = ({ f }: MoveContext): boolean => f.side === 'ct' && !f.planted && f.left < 30;
/** Um parceiro vivo tem flash (tirando as suas). */
const mateFlash = ({ f, s }: MoveContext): boolean => f.us >= 2 && s.team.filter((nade) => nade === 'F').length > s.mine.filter((nade) => nade === 'F').length;
const goodGun = ({ f }: MoveContext) => f.gunPrice >= 1800;
const rushed = (c: MoveContext) => attack(c) && c.f.left <= 20;

export const MOVES = {
  exec: {
    type: 'team', intent: 'support', nades: ['S', 'F', 'M'], shared: true, when: (c) => attack(c) && c.f.us >= 3 && c.f.left >= 12 && c.s.team.length >= 2,
    say: [['Esperar {n:o} e executar o {site} com o time', 'Wait for {n:o} and execute {site} with the team', 'Esperar {n:o} y ejecutar {site} con el equipo'], ['Gastar o que sobrou e entrar no {site}', 'Use everything left and hit {site}', 'Gastar lo que queda y entrar a {site}']],
    order: [['Mandar executar o {site} com {n:o}', 'Call the {site} execute with {n:o}', 'Pedir la exec de {site} con {n:o}'], ['Mandar gastar tudo e entrar no {site}', 'Call for every nade and hit {site}', 'Pedir todas las granadas y entrar a {site}']]
  },
  junto: {
    type: 'team', intent: 'support', when: (c) => attack(c) && c.f.us >= 2,
    say: [['Entrar junto no {site} e tradar', 'Go in together on {site} and trade', 'Entrar juntos a {site} y tradear'], ['Colar no parceiro e entrar no {site}', 'Stick with your teammate and enter {site}', 'Pegarte a tu compañero y entrar a {site}']],
    order: [['Mandar todo mundo junto no {site}', 'Send everyone into {site} together', 'Mandar a todos juntos a {site}']]
  },
  divide: {
    type: 'team', intent: 'support', when: (c) => c.f.us >= 3 && c.f.left >= 16 && (attack(c) || retaking(c)),
    say: [['Entrar por dois lados ao mesmo tempo', 'Hit it from two sides at once', 'Entrar por dos lados a la vez']],
    order: [['Mandar um split no {site}', 'Call a split on {site}', 'Pedir un split en {site}']]
  },
  vira: {
    type: 'team', intent: 'support', when: (c) => attack(c) && c.f.us >= 2 && c.f.left >= 28 && c.s.bomb !== 'down',
    say: [['Pedir para virar o time para o {other}', 'Ask the team to go {other} instead', 'Pedir que el equipo vaya a {other}']],
    order: [['Virar o time para o {other}', 'Rotate the team to {other}', 'Llevar el equipo a {other}']]
  },
  reagrupa: {
    type: 'team', intent: 'support', when: (c) => !c.f.planted && c.f.us >= 2 && c.f.left >= 20,
    say: [['Voltar e juntar com o time', 'Fall back and group up', 'Volver y juntarte con el equipo'], ['Recuar e recomeçar junto com o time', 'Back off and reset with the team', 'Retroceder y rearmar con el equipo']],
    order: [['Mandar juntar o time e recomeçar', 'Call a regroup and reset', 'Pedir que todos se junten y rearmar']]
  },
  rota: {
    type: 'team', intent: 'support', when: (c) => defend(c) && c.f.us >= 2 && c.f.left >= 20,
    say: [['Chamar um parceiro para o {site}', 'Call a teammate over to {site}', 'Llamar a un compañero a {site}'], ['Ficar vivo e pedir rotação', 'Stay alive and call for the rotate', 'Seguir vivo y pedir la rotación']],
    order: [['Mandar um rotacionar para o {site}', 'Rotate one to {site}', 'Rotar a uno a {site}']]
  },
  retake: {
    type: 'team', intent: 'support', when: (c) => retaking(c) && c.f.us >= 2 && c.f.left >= 14,
    say: [['Entrar junto e tradar', 'Go in together and trade', 'Entrar juntos y tradear'], ['Esperar o time e fazer o retake junto', 'Wait for the team and retake together', 'Esperar al equipo y hacer el retake juntos']],
    order: [['Mandar o retake com todo mundo junto', 'Call the retake, everyone together', 'Pedir el retake con todos juntos']]
  },
  smokeC4: {
    type: 'team', intent: 'defuse', nades: ['S'], when: (c) => retaking(c) && c.f.us >= 2 && has(c.s.mine, 'S') && c.f.left >= (c.f.defuser ? 9 : 14),
    say: [['Smokar a C4 e clicar com o time cobrindo', 'Smoke the bomb and defuse with cover', 'Smokear la C4 y desarmar con cobertura'], ['Smokar em cima da C4 e não soltar', 'Smoke the bomb and stick the defuse', 'Smokear la C4 y quedarte desarmando']]
  },
  flashparc: {
    type: 'team', intent: 'support', nades: ['F'], when: (c) => c.f.us >= 2 && has(c.s.mine, 'F'),
    say: [['Bangar para o parceiro abrir', 'Flash your teammate in', 'Flashear para que abra tu compañero'], ['Dar a flash e deixar o parceiro ir na frente', 'Throw the flash and let your teammate go first', 'Tirar la flash y dejar que entre tu compañero']]
  },
  cruzado: {
    type: 'team', intent: 'hold', when: (c) => c.f.us >= 2 && (post(c) || defend(c)),
    say: [['Cruzar a mira com o parceiro', 'Set up a crossfire with your teammate', 'Armar un cruce con tu compañero'], ['Um em cada ângulo, você e o parceiro', 'One angle each, you and your teammate', 'Un ángulo cada uno, tú y tu compañero']],
    order: [['Mandar cruzar as miras no {site}', 'Call a crossfire on {site}', 'Pedir un cruce en {site}']]
  },
  isca: {
    type: 'team', intent: 'support', when: (c) => c.f.us >= 2,
    say: [['Chamar atenção para o parceiro pegar', 'Draw attention so your teammate gets the kill', 'Llamar la atención para que mate tu compañero']],
    order: [['Mandar um aparecer e o outro pegar', 'One shows himself, the other gets the kill', 'Uno se muestra y el otro mata']]
  },
  sincro: {
    type: 'team', intent: 'support', when: (c) => c.f.us >= 2 && c.f.left >= 15,
    say: [['Avisar e atacar junto com o time', 'Call it and strike with the team', 'Avisar y atacar junto con el equipo'], ['Passar a info e esperar o time chegar', 'Give the info and wait for the team', 'Pasar la info y esperar al equipo']],
    ct: { say: [['Passar a info e esperar o time chegar', 'Give the info and wait for the team', 'Pasar la info y esperar al equipo'], ['Avisar e pegar junto com o parceiro', 'Call it and take the fight together', 'Avisar y pelear junto con tu compañero']] }
  },
  pegaC4: {
    type: 'team', intent: 'support', when: (c) => attack(c) && c.s.bomb === 'down' && c.f.us >= 2 && c.f.left >= 15,
    say: [['Buscar a C4 com o parceiro cobrindo', 'Get the bomb while a teammate covers', 'Buscar la C4 con cobertura']],
    order: [['Mandar buscar a C4 com cobertura', 'Send someone for the bomb with cover', 'Mandar a buscar la C4 con cobertura']]
  },
  pegaarea: {
    type: 'team', intent: 'support', when: (c) => attack(c) && c.f.us >= 3 && c.f.left >= 40,
    say: [['Tomar espaço {q:em} com o parceiro', 'Take space {q:em} with a teammate', 'Tomar espacio {q:em} con un compañero']],
    order: [['Mandar dois tomarem espaço {q:em}', 'Send two to take space {q:em}', 'Mandar dos a tomar espacio {q:em}']]
  },
  ouvir: {
    type: 'read', intent: 'hold', when: (c) => c.f.left >= 18 && !rushed(c),
    say: [['Parar e ouvir', 'Stop and listen', 'Parar y escuchar'], ['Ficar quieto até alguém se entregar', 'Stay quiet until someone gives it away', 'Quedarte callado hasta que alguien se delate'], ['Esperar um passo antes de se mexer', 'Wait for a footstep before you move', 'Esperar un paso antes de moverte'], ['Segurar a vontade e pegar info primeiro', 'Be patient and get info first', 'Tener paciencia y sacar info primero']],
    order: [['Mandar todo mundo parar e ouvir', 'Tell everyone to stop and listen', 'Pedir que todos paren y escuchen']]
  },
  fakeC4: {
    type: 'read', intent: 'defuse', when: (c) => retaking(c) && c.f.left >= (c.f.defuser ? 11 : 16),
    say: [['Fake defuse: clicar, soltar e esperar', 'Fake defuse: tap it, let go and wait', 'Fake defuse: tocar, soltar y esperar'], ['Clicar na C4 só para eles aparecerem', 'Tap the bomb just to draw them out', 'Tocar la C4 solo para que aparezcan']]
  },
  ninja: {
    type: 'read', intent: 'defuse', when: (c) => retaking(c) && c.f.them === 1 && c.s.quiet >= 6 && c.f.left >= (c.f.defuser ? 10 : 15),
    say: [['Tentar o ninja defuse', 'Go for the ninja defuse', 'Intentar el ninja defuse']]
  },
  flanco: {
    type: 'read', intent: 'kill', when: (c) => c.f.left >= 25,
    say: [['Dar a volta e chegar pelas costas', 'Go around and hit them from behind', 'Dar la vuelta y llegar por la espalda']],
    order: [['Mandar um dar a volta', 'Send one around the back', 'Mandar a uno a dar la vuelta']]
  },
  guardaNade: {
    type: 'read', intent: 'hold', nades: ['F', 'S', 'M'], when: (c) => c.s.mine.length > 0 && c.f.left >= 14,
    say: [['Guardar {n:o} para o fim do round', 'Save {n:o} for the end of the round', 'Guardar {n:o} para el final de la ronda'], ['Ainda não gastar {n:o}', 'Hold on to {n:o} for now', 'No gastar {n:o} todavía']]
  },
  corta: {
    type: 'read', intent: 'kill', when: (c) => T(c) && c.f.us >= 2 && c.f.left >= 20,
    say: [['Cortar a rotação deles', 'Cut off their rotation', 'Cortarles la rotación']],
    order: [['Mandar um cortar a rotação', 'Send one to cut the rotation', 'Mandar a uno a cortar la rotación']]
  },
  muda: {
    type: 'read', intent: 'hold', when: (c) => c.f.left >= 10 && Boolean(c.s.near),
    say: [['Trocar de posição e jogar {q:em}', 'Change spots and play {q:em}', 'Cambiar de posición y jugar {q:em}'], ['Sair daqui e aparecer {q:em}', 'Leave this spot and show up {q:em}', 'Salir de aquí y aparecer {q:em}'], ['Largar {p:o} e ir para {q:o}', 'Give up {p} and go {q}', 'Dejar {p} e ir a {q}']]
  },
  barulho: {
    type: 'read', intent: 'hold', when: (c) => attack(c) && c.f.left >= 25,
    say: [['Fazer barulho no {other} e jogar o {site}', 'Make noise on {other} and play {site}', 'Hacer ruido en {other} y jugar {site}']],
    order: [['Mandar fake no {other} e entrar no {site}', 'Call a fake on {other} and go {site}', 'Pedir un fake en {other} y entrar a {site}']]
  },
  passa: {
    type: 'read', intent: 'kill', when: (c) => c.f.them >= 2,
    say: [['Deixar o primeiro passar e pegar depois', 'Let the first one go by, then strike', 'Dejar pasar al primero y matar después']]
  },
  abre: {
    type: 'duel', intent: 'kill', when: () => true,
    say: [['Pickar {e:em}', 'Peek {e}', 'Pickear {e}'], ['Abrir no tiro agora', 'Take the fight now', 'Buscar el duelo ahora'], ['Pickar seco {e:em}', 'Dry peek {e}', 'Pickear en seco {e}'], ['Dar a cara e resolver na mira', 'Swing out and trust your aim', 'Salir y resolver con la mira']],
    order: [['Mandar abrir no tiro agora', 'Tell them to take the fight now', 'Pedir que busquen el duelo ya']]
  },
  flashabre: {
    type: 'duel', intent: 'kill', nades: ['F'], when: (c) => has(c.s.mine, 'F'),
    say: [['Bangar e pickar na própria flash', 'Flash for yourself and peek', 'Flashearte y pickear'], ['Usar a flash e abrir {e:em}', 'Use the flash and swing {e}', 'Usar la flash y abrir {e:em}']]
  },
  avanca: {
    type: 'duel', intent: 'kill', when: (c) => c.f.left >= 12,
    say: [['Avançar para cima deles', 'Push into them', 'Avanzar encima de ellos'], ['Rushar antes de eles se arrumarem', 'Rush before they set up', 'Rushear antes de que se acomoden'], ['Avançar {e:por} sem esperar ninguém', 'Push through {e} without waiting', 'Avanzar {e:por} sin esperar a nadie'], ['Fechar a distância e pegar de perto', 'Close the gap and fight up close', 'Acortar distancia y pelear de cerca']],
    order: [['Mandar rushar agora', 'Call the rush now', 'Pedir el rush ahora']],
    ct: {
      say: [['Avançar {e:por} e surpreender', 'Push {e} and surprise them', 'Avanzar {e:por} y sorprenderlos'], ['Avançar {e:por} sem esperar ninguém', 'Push through {e} without waiting', 'Avanzar {e:por} sin esperar a nadie'], ['Avançar para buscar info', 'Push up for info', 'Avanzar para buscar info']],
      order: [['Mandar um avançar e buscar info', 'Send one up for info', 'Mandar a uno a avanzar por info']]
    }
  },
  caca: {
    type: 'duel', intent: 'kill', when: (c) => c.f.us > c.f.them,
    say: [['Caçar quem sobrou', 'Hunt down who is left', 'Cazar a los que quedan']],
    order: [['Mandar caçar quem sobrou', 'Send the team hunting', 'Mandar a cazar a los que quedan']]
  },
  segura: {
    type: 'safe', intent: 'hold', when: (c) => !retaking(c) && !rushed(c),
    say: [['Cravar {p:em}', 'Hold the angle {p:em}', 'Holdear {p:em}'], ['Ficar {p:em} e segurar', 'Stay {p:em} and hold', 'Quedarte {p:em} y aguantar'], ['Não se mexer e esperar eles virem', "Don't move and let them come", 'No moverte y dejar que vengan'], ['Cravar a mira e não dar a cara', 'Keep the crosshair ready and stay hidden', 'Dejar la mira lista y no mostrarte']],
    order: [['Mandar cada um segurar o seu ângulo', 'Tell everyone to hold their angle', 'Pedir que cada uno aguante su ángulo']]
  },
  recua: {
    type: 'safe', intent: 'hold', when: (c) => defend(c) || post(c),
    say: [['Recuar e segurar mais atrás', 'Fall back and hold deeper', 'Retroceder y aguantar más atrás']],
    order: [['Mandar recuar e segurar mais atrás', 'Call them back to a deeper hold', 'Pedir que retrocedan y aguanten']]
  },
  relogio: {
    type: 'safe', intent: 'hold', when: (c) => post(c) || (defend(c) && c.f.left <= 35),
    say: [['Jogar no relógio e não dar a cara', 'Play the clock and stay hidden', 'Jugar con el reloj y no mostrarte']],
    order: [['Mandar jogar no relógio', 'Tell them to play the clock', 'Pedir que jueguen con el reloj']]
  },
  planta: {
    type: 'safe', intent: 'plant', when: (c) => attack(c) && c.s.bomb === 'me' && c.s.zone === c.s.site && c.f.left <= 45,
    say: [['Entrar no {site} e plantar no primeiro canto', 'Get into {site} and plant in the first spot', 'Entrar a {site} y plantar en el primer rincón']]
  },
  molo: {
    type: 'safe', intent: 'hold', nades: ['M'], when: (c) => has(c.s.mine, 'M'),
    say: [['Molotovar {e:o} e segurar', 'Molly {e} and hold', 'Molotovear {e} y aguantar']]
  },
  smokefecha: {
    type: 'safe', intent: 'hold', nades: ['S'], when: (c) => has(c.s.mine, 'S'),
    say: [['Smokar {e:o} e fechar a linha', 'Smoke off {e}', 'Smokear {e} y cerrar la línea']]
  },
  defusa: {
    type: 'safe', intent: 'defuse', when: (c) => retaking(c) && c.f.left >= (c.f.defuser ? 8 : 13),
    say: [['Clicar na C4 e não soltar', 'Get on the bomb and stick it', 'Tocar la C4 y no soltar']]
  },
  pegaKit: {
    type: 'safe', intent: 'hold', when: (c) => retaking(c) && !c.f.defuser && c.s.kitDown && c.f.left >= 15,
    say: [['Pegar o kit antes de entrar', 'Grab the kit before going in', 'Agarrar el kit antes de entrar']]
  },
  pegaArma: {
    type: 'safe', intent: 'hold', when: (c) => c.f.left >= 15 && !rushed(c) && (c.f.awpDown || c.f.gunPrice < 1000),
    say: [['Pegar a arma do chão e voltar', 'Pick up the gun and get back', 'Agarrar el arma del suelo y volver']]
  },
  jogaretake: {
    type: 'safe', intent: 'hold', when: (c) => defend(c) && c.f.us >= 3,
    say: [['Largar o {site} e jogar o retake', 'Give up {site} and play the retake', 'Dejar {site} y jugar el retake']],
    order: [['Mandar largar o {site} e jogar o retake', 'Give up {site} and call the retake', 'Pedir que dejen {site} y jugar el retake']]
  },
  salva: {
    type: 'save', intent: 'save', when: (c) => goodGun(c) && c.f.us < c.f.them && !c.f.noTomorrow && !clockIsOurs(c),
    say: [['Guardar a sua arma', 'Save your gun', 'Guardar tu arma']]
  },
  salvaTodos: {
    type: 'save', intent: 'save', saveAll: true, when: (c) => c.igl && c.f.us < c.f.them && c.f.us >= 2 && c.f.teamGuns >= 1800 && !c.f.noTomorrow && !clockIsOurs(c),
    say: [['Mandar todo mundo guardar', 'Call the full save', 'Pedir que todos guarden']], order: [['Mandar todo mundo guardar', 'Call the full save', 'Pedir que todos guarden']]
  },

  // ── Picks e gap ─────────────────────────────────────────────────────────────────────────────────────────────────────
  pick: {
    type: 'duel', intent: 'kill', when: (c) => !c.f.planted,
    say: [['Pickar {e:em}', 'Peek {e}', 'Pickear {e}']]
  },
  crava: {
    type: 'safe', intent: 'hold', when: (c) => !c.f.planted,
    say: [['Só cravar {p:em}', 'Just hold the angle {p:em}', 'Solo holdear {p:em}']]
  },
  aceita: {
    type: 'team', intent: 'kill', when: (c) => mateFlash(c),
    say: [['Pedir a flash e abrir junto', 'Take the flash and swing with it', 'Pedir la flash y abrir juntos'], ['Abrir na flash do parceiro', "Swing off your teammate's flash", 'Abrir con la flash de tu compañero']]
  },
  guardaflash: {
    type: 'read', intent: 'hold', when: (c) => mateFlash(c) && c.f.left >= 25,
    say: [['Pedir para guardar a flash e ouvir', 'Ask to save the flash and listen', 'Pedir que guarde la flash y escuchar']]
  },
  repick: {
    type: 'duel', intent: 'kill', when: (c) => c.s.fresh,
    say: [['Repickar na hora', 'Repeek right away', 'Repickear al toque'], ['Repickar {e:em}', 'Repeek {e}', 'Repickear {e}']]
  },
  arrisca: {
    type: 'duel', intent: 'kill', when: (c) => Boolean(c.s.facing),
    say: [['Arriscar e passar {e:por}', 'Go for it through {e}', 'Arriesgarte y pasar {e:por}'], ['Ir no gap agora', 'Take the gap now', 'Ir por el hueco ahora']]
  },
  naoarrisca: {
    type: 'safe', intent: 'hold', when: () => true,
    say: [['Não arriscar e ficar {p:em}', "Don't risk it, stay {p:em}", 'No arriesgar y quedarte {p:em}'], ['Deixar passar', 'Let it go', 'Dejarlo pasar']]
  }
} satisfies Record<string, Move>;

export type MoveId = keyof typeof MOVES;
/** A jogada de uma linha guardada: `pick@inferno.banana` é um `pick` com lugar. */
export const moveOf = (id: string): Move => MOVES[id.split('@')[0] as MoveId];
