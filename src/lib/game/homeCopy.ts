// Os textos da página inicial: os grupos de modos e cada modo, na página e na prateleira.
// Um lugar só para os três idiomas não se desencontrarem.
import type { Language } from './types';

export const HOME_MENUS = ['manager', 'career', 'online'] as const;
export type HomeMenu = (typeof HOME_MENUS)[number];
export type HomeChoice = 'premier' | 'faceit' | 'pro' | 'dynasty' | 'player' | 'room' | 'account';
/** Os modos de cada grupo, na ordem da prateleira. */
export const HOME_CHOICES: Record<HomeMenu, readonly HomeChoice[]> = {
  manager: ['premier', 'faceit', 'pro'],
  career: ['dynasty', 'player'],
  online: ['room', 'account']
};

/** O grupo em que cada escolha mora. */
export const menuOf = (choice: HomeChoice): HomeMenu => HOME_MENUS.find((menu) => HOME_CHOICES[menu].includes(choice)) ?? 'manager';

export interface HomeCopy {
  /** O título, com o fim em destaque. */
  headline: string;
  headlineEnd: string;
  lead: string;
  menus: Record<HomeMenu, { title: string }>;
  /** O botão dos dois cartões grandes e o título das caixas menores. */
  play: string;
  others: string;
  /** Os modos das caixas menores, em poucas palavras. */
  hints: Record<'premier' | 'faceit' | 'pro' | 'dynasty' | 'room', string>;
  /** O texto curto do cartão grande de Com conta. */
  accountText: string;
  /** Cada escolha com as mesmas perguntas das vizinhas; `short` é a resposta em uma frase, para o celular. */
  choices: Record<HomeChoice, { title: string; text: string; facts: Array<[string, string]>; short: string; cta: string }>;
  /** Carreira guardada neste aparelho. */
  resume: string;
  resumeShort: string;
  next: string;
  finished: string;
  seeCareer: string;
  /** A carreira de Player só existe em português: quem joga em outro idioma sabe antes de entrar. */
  careerLanguage: string | null;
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
    menus: {
      manager: { title: 'Manager' },
      career: { title: 'Carreira' },
      online: { title: 'Online' }
    },
    play: 'Jogar',
    others: 'Outros modos',
    hints: { premier: 'Números à vista', faceit: 'Números depois', pro: 'Só o nick na carta', dynasty: 'Você é a organização', room: 'Sala com amigos' },
    accountText: 'Abra pacotes, monte o seu time e jogue valendo pontos.',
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
    resumeShort: 'Continuar',
    next: 'Próximo',
    finished: 'Carreira encerrada',
    seeCareer: 'Ver carreira',
    careerLanguage: null,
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
    menus: {
      manager: { title: 'Manager' },
      career: { title: 'Career' },
      online: { title: 'Online' }
    },
    play: 'Play',
    others: 'Other modes',
    hints: { premier: 'Numbers in sight', faceit: 'Numbers later', pro: 'Only the nickname', dynasty: 'You are the organization', room: 'Room with friends' },
    accountText: 'Open packs, build your team and play for points.',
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
    resumeShort: 'Continue',
    next: 'Next',
    finished: 'Career over',
    seeCareer: 'See career',
    careerLanguage: 'In Portuguese only',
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
    menus: {
      manager: { title: 'Manager' },
      career: { title: 'Carrera' },
      online: { title: 'Online' }
    },
    play: 'Jugar',
    others: 'Otros modos',
    hints: { premier: 'Números a la vista', faceit: 'Números después', pro: 'Solo el nick', dynasty: 'Eres la organización', room: 'Sala con amigos' },
    accountText: 'Abre sobres, arma tu equipo y juega por puntos.',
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
    resumeShort: 'Continuar',
    next: 'Próximo',
    finished: 'Carrera terminada',
    seeCareer: 'Ver carrera',
    careerLanguage: 'Solo en portugués',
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
