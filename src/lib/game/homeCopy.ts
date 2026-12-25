// Os textos da página inicial: as três opções do carrossel e as escolhas que aparecem ao entrar em cada uma.
// Um lugar só para os três idiomas não se desencontrarem.
import type { Language } from './types';

export const HOME_MENUS = ['manager', 'career', 'online'] as const;
export type HomeMenu = (typeof HOME_MENUS)[number];
export type HomeChoice = 'premier' | 'faceit' | 'pro' | 'dynasty' | 'player' | 'room' | 'account';
/** O que aparece ao entrar em cada opção, na ordem da tela. */
export const HOME_CHOICES: Record<HomeMenu, readonly HomeChoice[]> = {
  manager: ['premier', 'faceit', 'pro'],
  career: ['dynasty', 'player'],
  online: ['room', 'account']
};

/** A opção do carrossel em que cada escolha mora. */
export const menuOf = (choice: HomeChoice): HomeMenu => HOME_MENUS.find((menu) => HOME_CHOICES[menu].includes(choice)) ?? 'manager';

export interface HomeCopy {
  /** O título, com o fim em destaque. */
  headline: string;
  headlineEnd: string;
  lead: string;
  /** Rótulos do radar: a partida é de exemplo. */
  sample: string;
  final: string;
  menus: Record<HomeMenu, { kicker: string; title: string; text: string; kinds: string }>;
  enter: string;
  previous: string;
  following: string;
  pickHint: string;
  /** Cada escolha com as mesmas perguntas das vizinhas; `short` é a resposta em uma frase, para o celular. */
  choices: Record<HomeChoice, { title: string; text: string; facts: Array<[string, string]>; short: string; cta: string }>;
  /** Carreira guardada neste aparelho. */
  resume: string;
  next: string;
  finished: string;
  seeCareer: string;
  /** A carreira de Player só existe em português: quem joga em outro idioma sabe antes de entrar. */
  careerLanguage: string | null;
  steps: string[];
  you: string;
  /** Quem já entrou na conta. */
  findMatch: string;
  playingAs: string;
  roomCode: string;
  join: string;
  /** A caixa do jogo e a prateleira. */
  flip: string;
  allModes: string;
  /** A letra miúda do verso: a mesma informação de "Não afiliação" dos créditos. */
  fine: string;
  stats: Record<'firepower' | 'entry' | 'awp' | 'clutch', string>;
  teams: string;
  players: string;
  back: string;
}

const COPY: Record<Language, HomeCopy> = {
  'pt-BR': {
    headline: 'Monte uma line impossível e sobreviva',
    headlineEnd: 'ao Major',
    lead: 'Misture jogadores de elencos históricos e tente vencer SK 2016, Astralis 2018, NaVi 2021 e Vitality 2025.',
    sample: 'Simulação',
    final: 'Fim de mapa',
    menus: {
      manager: { kicker: 'Offline', title: 'Manager', text: 'Sorteie times históricos, pegue um jogador de cada e ganhe o Major.', kinds: 'Normal, Ranked e Pro' },
      career: { kicker: 'Offline', title: 'Carreira', text: 'Jogue vários anos, no comando de uma organização ou como jogador.', kinds: 'Dinastia e Player' },
      online: { kicker: 'Com outras pessoas', title: 'Online', text: 'Chame os amigos para uma sala ou jogue valendo pontos na temporada.', kinds: 'Sem conta e com conta' }
    },
    enter: 'Entrar',
    previous: 'Opção anterior',
    following: 'Próxima opção',
    pickHint: 'escolher',
    choices: {
      premier: { title: 'Normal', text: 'Overall, atributos e raridade na tela o draft inteiro. Bom para a primeira vez.', facts: [['Números', 'À vista'], ['Duração', '1 Major'], ['Conta', 'Não precisa']], short: 'Números à vista. 1 Major.', cta: 'Jogar' },
      faceit: { title: 'Ranked', text: 'Você escolhe no feeling. Os números só aparecem com a line fechada.', facts: [['Números', 'Depois do draft'], ['Duração', '1 Major'], ['Conta', 'Não precisa']], short: 'Números depois do draft. 1 Major.', cta: 'Jogar' },
      pro: { title: 'Pro', text: 'Só o nick na carta, 1 reroll no draft inteiro, e você marca as posições antes de ver os números.', facts: [['Números', 'Depois das posições'], ['Duração', '1 Major'], ['Conta', 'Não precisa']], short: 'Números depois das posições. 1 Major.', cta: 'Jogar' },
      dynasty: { title: 'Dinastia', text: 'Monte a line, comece no Stage 1 e siga com a mesma organização de um Major para o outro.', facts: [['Você é', 'A organização'], ['Duração', 'Vários Majors'], ['Conta', 'Não precisa'], ['Fica salvo', 'Neste aparelho']], short: 'Você é a organização. Salva neste aparelho.', cta: 'Começar dinastia' },
      player: { title: 'Player', text: 'Crie o seu jogador e suba da lan house até ganhar o Major.', facts: [['Você é', 'Um jogador'], ['Duração', 'Várias temporadas'], ['Conta', 'Não precisa'], ['Fica salvo', 'Neste aparelho']], short: 'Você é um jogador. Salva neste aparelho.', cta: 'Criar jogador' },
      room: { title: 'Sem conta', text: 'Crie uma sala, mande o código e joguem o mesmo Major.', facts: [['Contra', 'Seus amigos, de 2 a 16'], ['Conta', 'Não precisa'], ['Fica salvo', 'Nada, é só a partida']], short: 'De 2 a 16 pessoas. Nada fica salvo.', cta: 'Criar sala' },
      account: { title: 'Com conta', text: 'Abra pacotes, monte o seu time e jogue valendo pontos na temporada.', facts: [['Contra', 'Quem está na fila'], ['Conta', 'Entra com e-mail'], ['Fica salvo', 'Na sua conta']], short: 'Conta por e-mail. Tudo salvo nela.', cta: 'Entrar com e-mail' }
    },
    resume: 'Continuar carreira',
    next: 'Próximo',
    finished: 'Carreira encerrada',
    seeCareer: 'Ver carreira',
    careerLanguage: null,
    steps: ['Lan house', 'Tier C', 'Tier B', 'Tier A', 'Tier S', 'Major'],
    you: 'Você',
    findMatch: 'Buscar partida',
    playingAs: 'Entrou como',
    roomCode: 'Código da sala',
    join: 'Entrar',
    flip: 'Virar a caixa',
    allModes: 'Todos os modos',
    fine: 'O cs13a0 é um projeto independente. Não é afiliado, patrocinado nem endossado por jogadores, times ou pela Valve.',
    stats: { firepower: 'Mira', entry: 'Entrada', awp: 'AWP', clutch: 'Clutch' },
    teams: 'times',
    players: 'jogadores',
    back: 'Voltar'
  },
  en: {
    headline: 'Build an impossible lineup and survive',
    headlineEnd: 'the Major',
    lead: 'Mix players from historic rosters and try to beat SK 2016, Astralis 2018, NaVi 2021 and Vitality 2025.',
    sample: 'Simulation',
    final: 'Map over',
    menus: {
      manager: { kicker: 'Offline', title: 'Manager', text: 'Roll historic teams, take one player from each and win the Major.', kinds: 'Normal, Ranked and Pro' },
      career: { kicker: 'Offline', title: 'Career', text: 'Play through several years, running an organization or as a player.', kinds: 'Dynasty and Player' },
      online: { kicker: 'With other people', title: 'Online', text: 'Invite friends to a room or play for season points.', kinds: 'No account and with account' }
    },
    enter: 'Enter',
    previous: 'Previous option',
    following: 'Next option',
    pickHint: 'choose',
    choices: {
      premier: { title: 'Normal', text: 'Overall, attributes and rarity on screen for the whole draft. Good for a first run.', facts: [['Numbers', 'In sight'], ['Length', '1 Major'], ['Account', 'Not needed']], short: 'Numbers in sight. 1 Major.', cta: 'Play' },
      faceit: { title: 'Ranked', text: 'You pick by feel. The numbers only show once the lineup is locked.', facts: [['Numbers', 'After the draft'], ['Length', '1 Major'], ['Account', 'Not needed']], short: 'Numbers after the draft. 1 Major.', cta: 'Play' },
      pro: { title: 'Pro', text: 'Only the nickname on the card, 1 reroll for the whole draft, and you set positions before seeing numbers.', facts: [['Numbers', 'After the positions'], ['Length', '1 Major'], ['Account', 'Not needed']], short: 'Numbers after the positions. 1 Major.', cta: 'Play' },
      dynasty: { title: 'Dynasty', text: 'Build the lineup, start at Stage 1 and keep the same organization from one Major to the next.', facts: [['You are', 'The organization'], ['Length', 'Several Majors'], ['Account', 'Not needed'], ['Saved', 'On this device']], short: 'You are the organization. Saved on this device.', cta: 'Start dynasty' },
      player: { title: 'Player', text: 'Create your player and climb from the LAN house to winning the Major.', facts: [['You are', 'A player'], ['Length', 'Several seasons'], ['Account', 'Not needed'], ['Saved', 'On this device']], short: 'You are a player. Saved on this device.', cta: 'Create player' },
      room: { title: 'No account', text: 'Create a room, share the code and play the same Major together.', facts: [['Against', 'Your friends, 2 to 16'], ['Account', 'Not needed'], ['Saved', 'Nothing, just the match']], short: '2 to 16 people. Nothing is saved.', cta: 'Create room' },
      account: { title: 'With account', text: 'Open packs, build your team and play for season points.', facts: [['Against', 'Whoever is in the queue'], ['Account', 'Sign in by e-mail'], ['Saved', 'In your account']], short: 'E-mail account. Everything saved in it.', cta: 'Sign in by e-mail' }
    },
    resume: 'Continue career',
    next: 'Next',
    finished: 'Career over',
    seeCareer: 'See career',
    careerLanguage: 'In Portuguese only',
    steps: ['LAN house', 'Tier C', 'Tier B', 'Tier A', 'Tier S', 'Major'],
    you: 'You',
    findMatch: 'Find match',
    playingAs: 'Signed in as',
    roomCode: 'Room code',
    join: 'Join',
    flip: 'Flip the box',
    allModes: 'All modes',
    fine: 'cs13a0 is an independent project. It is not affiliated with, sponsored or endorsed by players, teams or Valve.',
    stats: { firepower: 'Firepower', entry: 'Entry', awp: 'AWP', clutch: 'Clutch' },
    teams: 'teams',
    players: 'players',
    back: 'Back'
  },
  es: {
    headline: 'Arma una alineación imposible y sobrevive',
    headlineEnd: 'al Major',
    lead: 'Mezcla jugadores de plantillas históricas e intenta vencer a SK 2016, Astralis 2018, NaVi 2021 y Vitality 2025.',
    sample: 'Simulación',
    final: 'Fin del mapa',
    menus: {
      manager: { kicker: 'Offline', title: 'Manager', text: 'Sortea equipos históricos, elige un jugador de cada uno y gana el Major.', kinds: 'Normal, Ranked y Pro' },
      career: { kicker: 'Offline', title: 'Carrera', text: 'Juega varios años, al mando de una organización o como jugador.', kinds: 'Dinastía y Player' },
      online: { kicker: 'Con otras personas', title: 'Online', text: 'Invita a tus amigos a una sala o juega por puntos de la temporada.', kinds: 'Sin cuenta y con cuenta' }
    },
    enter: 'Entrar',
    previous: 'Opción anterior',
    following: 'Opción siguiente',
    pickHint: 'elegir',
    choices: {
      premier: { title: 'Normal', text: 'Overall, atributos y rareza en pantalla todo el draft. Bueno para la primera vez.', facts: [['Números', 'A la vista'], ['Duración', '1 Major'], ['Cuenta', 'No hace falta']], short: 'Números a la vista. 1 Major.', cta: 'Jugar' },
      faceit: { title: 'Ranked', text: 'Eliges por intuición. Los números aparecen con la alineación cerrada.', facts: [['Números', 'Después del draft'], ['Duración', '1 Major'], ['Cuenta', 'No hace falta']], short: 'Números después del draft. 1 Major.', cta: 'Jugar' },
      pro: { title: 'Pro', text: 'Solo el nick en la carta, 1 reroll en todo el draft, y marcas las posiciones antes de ver los números.', facts: [['Números', 'Después de las posiciones'], ['Duración', '1 Major'], ['Cuenta', 'No hace falta']], short: 'Números después de las posiciones. 1 Major.', cta: 'Jugar' },
      dynasty: { title: 'Dinastía', text: 'Arma la alineación, empieza en el Stage 1 y sigue con la misma organización de un Major al otro.', facts: [['Eres', 'La organización'], ['Duración', 'Varios Majors'], ['Cuenta', 'No hace falta'], ['Se guarda', 'En este dispositivo']], short: 'Eres la organización. Se guarda en este dispositivo.', cta: 'Empezar dinastía' },
      player: { title: 'Player', text: 'Crea tu jugador y sube desde el cibercafé hasta ganar el Major.', facts: [['Eres', 'Un jugador'], ['Duración', 'Varias temporadas'], ['Cuenta', 'No hace falta'], ['Se guarda', 'En este dispositivo']], short: 'Eres un jugador. Se guarda en este dispositivo.', cta: 'Crear jugador' },
      room: { title: 'Sin cuenta', text: 'Crea una sala, comparte el código y jueguen el mismo Major.', facts: [['Contra', 'Tus amigos, de 2 a 16'], ['Cuenta', 'No hace falta'], ['Se guarda', 'Nada, solo la partida']], short: 'De 2 a 16 personas. No se guarda nada.', cta: 'Crear sala' },
      account: { title: 'Con cuenta', text: 'Abre sobres, arma tu equipo y juega por puntos de la temporada.', facts: [['Contra', 'Quien está en la cola'], ['Cuenta', 'Entras con e-mail'], ['Se guarda', 'En tu cuenta']], short: 'Cuenta por e-mail. Todo se guarda en ella.', cta: 'Entrar con e-mail' }
    },
    resume: 'Continuar carrera',
    next: 'Próximo',
    finished: 'Carrera terminada',
    seeCareer: 'Ver carrera',
    careerLanguage: 'Solo en portugués',
    steps: ['Cibercafé', 'Tier C', 'Tier B', 'Tier A', 'Tier S', 'Major'],
    you: 'Tú',
    findMatch: 'Buscar partida',
    playingAs: 'Entraste como',
    roomCode: 'Código de la sala',
    join: 'Entrar',
    flip: 'Girar la caja',
    allModes: 'Todos los modos',
    fine: 'cs13a0 es un proyecto independiente. No está afiliado, patrocinado ni avalado por jugadores, equipos o Valve.',
    stats: { firepower: 'Puntería', entry: 'Entrada', awp: 'AWP', clutch: 'Clutch' },
    teams: 'equipos',
    players: 'jugadores',
    back: 'Volver'
  }
};

export const homeCopy = (language: Language): HomeCopy => COPY[language] ?? COPY['pt-BR'];

/** O que a página inicial mostra da carreira guardada. Lê só o texto do save: importar o motor da carreira aqui
 *  colocaria todos os elencos do mundo no peso da primeira tela. Save estranho ou de outro formato vira null. */
export interface SavedCareer { nick: string; overall: number; orgId: string; orgName: string; next: string | null; active: boolean }
export const CAREER_SAVE_KEY = 'cs13a0-player-career-v1';

export function readSavedCareer(raw: string | null): SavedCareer | null {
  if (!raw) return null;
  try {
    const save = JSON.parse(raw) as { nick?: unknown; overall?: unknown; orgId?: unknown; status?: unknown; drawDone?: unknown; calendar?: Array<{ name?: unknown; status?: unknown }> };
    if (typeof save.nick !== 'string' || !save.nick.trim() || typeof save.overall !== 'number' || typeof save.orgId !== 'string') return null;
    const upcoming = Array.isArray(save.calendar) ? save.calendar.find((entry) => entry?.status !== 'PLAYED' && typeof entry?.name === 'string') : undefined;
    return {
      nick: save.nick,
      overall: Math.round(save.overall),
      orgId: save.orgId,
      orgName: save.orgId.replace(/-\d{4}(-\d+)?$/, '').replace(/-/g, ' '),
      next: typeof upcoming?.name === 'string' ? upcoming.name : null,
      active: save.status === undefined || save.status === 'ACTIVE'
    };
  } catch {
    return null;
  }
}
