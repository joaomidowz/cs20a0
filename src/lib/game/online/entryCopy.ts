// Textos da entrada do online: o lado de quem tem conta e o lado de quem só quer uma sala. Três idiomas em um lugar.
import type { Language } from '../types';

export interface EntryCopy {
  title: string;
  withAccount: string; withAccountText: string;
  noAccount: string; noAccountText: string;
  room: string; roomText: string;
  perks: Array<{ name: string; text: string }>;
  signInHint: string;
  queueText: string; draftText: string; soloText: string;
  playingAs: string;
  create: string; createText: string;
  code: string; codeText: string; join: string; needNames: string;
  live: string;
}

const COPY: Record<Language, EntryCopy> = {
  'pt-BR': {
    title: 'Jogar online',
    withAccount: 'Com conta', withAccountText: 'Seu time, suas cartas e seus pontos na temporada ficam salvos.',
    noAccount: 'Sem conta', noAccountText: 'Uma sala para jogar com amigos agora. Quando a partida acaba, nada fica salvo.',
    room: 'Sala com amigos', roomText: 'De 2 a 16 pessoas. Quem entra não precisa de conta.',
    perks: [
      { name: 'Buscar partida', text: 'Até 8 pessoas, cada uma com o próprio time. Vale pontos na temporada.' },
      { name: 'Fila Draft', text: 'Todos escolhem das mesmas cartas sorteadas, um por vez. Também vale pontos.' },
      { name: 'Contra o jogo', text: 'Seu time contra 15 times do jogo. Rende coins, não vale pontos.' },
      { name: 'Pacotes e coleção', text: 'Abra pacotes, monte o seu time e troque cartas.' }
    ],
    signInHint: 'Sem senha: chega um link no seu e-mail.',
    queueText: 'Até 8 pessoas, cada uma com o próprio time. Vale pontos na temporada.',
    draftText: 'Todos escolhem das mesmas cartas, um por vez. Não precisa de time salvo e vale pontos.',
    soloText: 'Seu time contra 15 times do jogo. Rende coins, não vale pontos.',
    playingAs: 'Entrou como',
    create: 'Criar sala', createText: 'Você escolhe as regras e manda o código.',
    code: 'Tenho um código', codeText: 'São 8 letras ou números.', join: 'Entrar', needNames: 'Preencha o seu nome e o da organização para jogar.',
    live: 'Valendo agora'
  },
  en: {
    title: 'Play online',
    withAccount: 'With account', withAccountText: 'Your team, your cards and your season points are saved.',
    noAccount: 'No account', noAccountText: 'A room to play with friends right now. When the match ends, nothing is saved.',
    room: 'Room with friends', roomText: '2 to 16 people. Guests do not need an account.',
    perks: [
      { name: 'Find match', text: 'Up to 8 people, each with their own team. Worth season points.' },
      { name: 'Draft Queue', text: 'Everyone picks from the same rolled cards, one at a time. Also worth points.' },
      { name: 'Against the game', text: 'Your team against 15 teams run by the game. Pays coins, no points.' },
      { name: 'Packs and collection', text: 'Open packs, build your team and trade cards.' }
    ],
    signInHint: 'No password: you get a link by e-mail.',
    queueText: 'Up to 8 people, each with their own team. Worth season points.',
    draftText: 'Everyone picks from the same cards, one at a time. No saved team needed, and it is worth points.',
    soloText: 'Your team against 15 teams run by the game. Pays coins, no points.',
    playingAs: 'Signed in as',
    create: 'Create room', createText: 'You set the rules and share the code.',
    code: 'I have a code', codeText: 'It has 8 letters or numbers.', join: 'Join', needNames: 'Fill in your name and your organization to play.',
    live: 'Ranked right now'
  },
  es: {
    title: 'Jugar online',
    withAccount: 'Con cuenta', withAccountText: 'Tu equipo, tus cartas y tus puntos de la temporada quedan guardados.',
    noAccount: 'Sin cuenta', noAccountText: 'Una sala para jugar con amigos ahora. Cuando termina la partida, no se guarda nada.',
    room: 'Sala con amigos', roomText: 'De 2 a 16 personas. Quien entra no necesita cuenta.',
    perks: [
      { name: 'Buscar partida', text: 'Hasta 8 personas, cada una con su equipo. Vale puntos de la temporada.' },
      { name: 'Cola Draft', text: 'Todos eligen de las mismas cartas sorteadas, uno a la vez. También vale puntos.' },
      { name: 'Contra el juego', text: 'Tu equipo contra 15 equipos del juego. Da coins, no vale puntos.' },
      { name: 'Sobres y colección', text: 'Abre sobres, arma tu equipo e intercambia cartas.' }
    ],
    signInHint: 'Sin contraseña: te llega un enlace por e-mail.',
    queueText: 'Hasta 8 personas, cada una con su equipo. Vale puntos de la temporada.',
    draftText: 'Todos eligen de las mismas cartas, uno a la vez. No necesitas equipo guardado y vale puntos.',
    soloText: 'Tu equipo contra 15 equipos del juego. Da coins, no vale puntos.',
    playingAs: 'Entraste como',
    create: 'Crear sala', createText: 'Tú eliges las reglas y compartes el código.',
    code: 'Tengo un código', codeText: 'Son 8 letras o números.', join: 'Entrar', needNames: 'Escribe tu nombre y el de la organización para jugar.',
    live: 'Valiendo ahora'
  }
};

export const entryCopy = (language: Language): EntryCopy => COPY[language] ?? COPY['pt-BR'];
