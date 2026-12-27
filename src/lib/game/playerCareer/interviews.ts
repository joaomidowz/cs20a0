// src/lib/game/playerCareer/interviews.ts
// Entrevistas: o repórter pergunta sobre algo que aconteceu na carreira e você escolhe o tom. No máximo uma antes e uma
// depois do campeonato (as de depois de cada jogo ficam em pressZone.ts). MVP, título e final perdida não perdem a vez. A sua frase vira notícia, e promessa é cobrada: cumpriu, a torcida cresce; falhou, a
// próxima entrevista começa por ela. Só você fala entre aspas: rival, coach e parceiro aparecem com atitude, nunca com fala.
import { createSeededRng } from '../simulation';
import type { Language } from '../types';
import { applyEffects, type AgendaChip, type AgendaEffects } from './agenda';
import { storyFor, tellStory } from './callStory';
import { canonicalOrgId } from './circuit';
import { orgOf, type PlayerCareerState, type TournamentResult } from './engine';
import { formerTeams } from './headToHead';
import { playedEvents } from './milestones';
import { lifeOf } from './life';
import { sceneEventField } from './live';
import { entryKind } from './qualifiers';
import { teamRanking } from './ranking';
import { pressChance } from './pressZone';
import { pullTrait, type Trait } from './stance';
import { FAME_UNIT, heatOf, heatRivalry, rivalOrg, rivalriesOf, RIVALRY_AT } from './rivals';
import { seriesStreaks } from './talks';

export type InterviewTone = 'humilde' | 'confiante' | 'provocador' | 'time' | 'cobra' | 'torcida';
export type InterviewTopic = 'major' | 'rival' | 'ex' | 'titulo' | 'final' | 'zebra' | 'virada' | 'apagao' | 'sequencia' | 'embalo' | 'craque' | 'queda' | 'campanha' | 'estreia' | 'promessa' | 'lance' | 'risco' | 'erro' | 'mvp' | 'balanco';
export type InterviewMoment = 'pre' | 'post';
/** `mid`: depois de um jogo, no meio do campeonato. */
type RecordMoment = InterviewMoment | 'mid';
/** `titulo`: ganhar o campeonato. `time`: ganhar do time citado. `serie`: ganhar pelo menos um jogo no próximo. */
export type PromiseKind = 'titulo' | 'time' | 'serie';
export interface PressPromise { kind: PromiseKind; season: number; event: string; team?: string }
export interface Interview {
  topic: InterviewTopic;
  moment: InterviewMoment;
  eventIndex: number;
  event: string;
  /** O time ou a promessa de que se fala. */
  team?: string;
  rival?: string;
  /** Quantas séries seguidas, o placar da virada, o rating ou a colocação. */
  detail?: string;
  /** O round seu de que se fala. */
  map?: string;
  round?: number;
  /** Qual versão da pergunta e das respostas. */
  pick: number;
}
export interface InterviewRecord { season: number; month: number; event: string; moment: RecordMoment; topic: InterviewTopic | 'zona'; tone: InterviewTone; quote: string; orgId: string }
export interface PressMemory { /** O último campeonato com entrevista antes; com `#post`, depois. */ last: string; promise?: PressPromise | null; broken?: PressPromise | null; /** Quantas vezes cada assunto já foi perguntado. */ asked?: Partial<Record<InterviewTopic, number>>; log: InterviewRecord[] }

/** Com assunto, a chance de o repórter aparecer: MVP sempre, título quase sempre. Depois do campeonato os seus fãs podem
 *  puxar essa chance para cima (pressZone.ts). */
export const INTERVIEW_CHANCE: Record<InterviewTopic, number> = {
  mvp: 1, balanco: 0, major: 0.7, estreia: 0.9, ex: 0.6, rival: 0.35, titulo: 0.95, final: 0.9, zebra: 0.95, virada: 0.95, apagao: 0.95, sequencia: 0.9, embalo: 0.9, craque: 0.9, queda: 0.85, campanha: 0.7, promessa: 1, lance: 0.95, risco: 0.85, erro: 0.85
};
const KEPT = 24;
const STREAK = 3;
const WIN_STREAK = 5;
/** Campanha individual que vira pergunta, e a queda cedo de quem é do top 20. */
const STAR_RATING = 1.2;
const EARLY = ['Fase suíça', 'Stage 2', 'Stage 1'];
const STAGE_TEXT: Record<string, string> = { Semis: 'na semi', Quartas: 'nas quartas' };
/** Assunto que dura vários campeonatos não volta nas duas entrevistas seguintes. */
const RESTING: InterviewTopic[] = ['sequencia', 'embalo', 'craque', 'queda', 'rival', 'ex', 'lance', 'risco', 'erro'];
const TOPIC_REST = 2;
/** Zebra: ganhou de um time do top 20 pelo menos este tanto acima do seu. */
const UPSET_GAP = 15;
const UPSET_RANK = 20;
/** Cobrar o time só pega bem com o coach quando você fez a sua parte. */
export const PLAYED_WELL = 1.05;

export const TONE_LABEL: Record<InterviewTone, string> = { humilde: 'Humilde', confiante: 'Confiante', provocador: 'Provocador', time: 'Defende o time', cobra: 'Cobra o time', torcida: 'Fala com a torcida' };
export const TONE_HINT: Record<InterviewTone, string> = {
  humilde: 'Coach e elenco gostam. Torcida nova, quase nenhuma.',
  confiante: 'A torcida cresce, a pressão também.',
  provocador: 'A torcida cresce mais e a rivalidade esquenta. A reputação cai.',
  time: 'O elenco fecha com você. A cobrança cai nas suas costas.',
  cobra: 'O coach respeita se você jogou bem. O elenco não gosta.',
  torcida: 'Ganha fãs, e a reputação sobe um pouco.'
};
export const PROMISE_HINT = 'É uma promessa: vão cobrar.';

interface Answer { tone: InterviewTone; promise?: PromiseKind; quotes: string[] }
interface Script { questions: string[]; answers: Answer[] }
export const SCRIPTS: Record<InterviewTopic, Script> = {
  mvp: {
    questions: ['MVP do {event}. O que você tem a dizer?', 'O prêmio de melhor do {event} é seu. Para quem vai?'],
    answers: [
      { tone: 'torcida', quotes: ['Esse prêmio é de quem torceu por mim todo dia.', 'Vai para a torcida, que não me largou.'] },
      { tone: 'time', quotes: ['Ninguém é MVP sem quatro craques do lado.', 'Para o time. Eu só apareci no fim da jogada.'] },
      { tone: 'confiante', quotes: ['Trabalhei para ser o melhor aqui. E fui.', 'Para mim mesmo, que acreditei quando ninguém via.'] }
    ]
  },
  balanco: {
    questions: ['Fim de linha no {event}. Que balanço você faz?', 'O {event} acabou para vocês. O que fica?'],
    answers: [
      { tone: 'humilde', quotes: ['Dava para ir mais longe. Vamos estudar o que faltou.', 'Fica a lição. Tem muita coisa para arrumar.'] },
      { tone: 'time', quotes: ['O time cresceu aqui. O resultado vem.', 'Fica a certeza de que esse grupo aguenta pressão.'] },
      { tone: 'torcida', quotes: ['Obrigado a quem ficou até o fim com a gente.', 'A torcida merece mais, e a gente vai buscar.'] }
    ]
  },
  major: {
    questions: ['O {event} está chegando. O que esperar de vocês?', 'Falta pouco para o {event}. Até onde esse time vai?'],
    answers: [
      { tone: 'confiante', promise: 'titulo', quotes: ['A gente vai buscar esse título.', 'Viemos para levantar a taça.'] },
      { tone: 'humilde', quotes: ['Um jogo de cada vez. Tem muito time bom aqui.', 'Ninguém ganha Major de véspera.'] },
      { tone: 'time', quotes: ['Aqui decidem os cinco. Esse time chega pronto.', 'Confio em cada um desse time.'] }
    ]
  },
  rival: {
    questions: ['{rival} está na mesma chave. Tem algo pessoal aí?', 'Vocês podem cruzar com {rival} de novo. Já pensou nesse jogo?', 'Todo mundo quer ver você contra {rival}. Você também?', 'A {team} de {rival} está no caminho. Isso muda o preparo?'],
    answers: [
      { tone: 'provocador', promise: 'time', quotes: ['Se cruzar com a gente, volta para casa mais cedo.', 'Quero esse jogo. E quero ganhar.', 'Pode marcar. A gente ganha esse.', 'Muda o preparo deles. O nosso está pronto para ganhar.'] },
      { tone: 'confiante', quotes: ['Estou no meu melhor momento, venha quem vier.', 'Quem tem que se preocupar é o outro lado.', 'Jogo grande é onde eu gosto de estar.', 'A gente sabe o que fazer contra qualquer um.'] },
      { tone: 'humilde', quotes: ['Respeito todo mundo da chave.', 'É mais um jogo difícil, e a gente treinou para isso.', 'Primeiro a gente precisa chegar lá.', 'Não muda. Cada adversário pede o mesmo cuidado.'] }
    ]
  },
  ex: {
    questions: ['Vocês podem cruzar com {team}, seu ex-time. Muda alguma coisa?', '{team} está na chave. Como é enfrentar a antiga casa?'],
    answers: [
      { tone: 'provocador', promise: 'time', quotes: ['Quero mostrar o que eles perderam.', 'Conheço cada canto deles. Vai ajudar bastante.'] },
      { tone: 'humilde', quotes: ['Guardo carinho por lá. No servidor é outra história.', 'Aprendi muito lá, e agradeço por isso.'] },
      { tone: 'time', quotes: ['A minha casa agora é esta, e é por ela que eu jogo.', 'Hoje eu só penso nesse time aqui.'] }
    ]
  },
  titulo: {
    questions: ['Título do {event} na mão. De quem é essa conquista?', 'Campeões do {event}. O que passa pela cabeça agora?'],
    answers: [
      { tone: 'torcida', quotes: ['É de quem acordou de madrugada para assistir a gente.', 'Só penso na nossa torcida. Essa taça é de vocês.'] },
      { tone: 'time', quotes: ['É dos cinco, e de quem trabalha fora do servidor.', 'Sem esse time eu não estava aqui.'] },
      { tone: 'confiante', quotes: ['Eu sabia que a gente chegava lá. E vem mais.', 'Pode se acostumar com a gente no palco.'] },
      { tone: 'provocador', quotes: ['Falaram muito da gente. Cadê agora?', 'Quem duvidou pode pedir desculpa.'] },
      { tone: 'humilde', quotes: ['Ainda dá para melhorar muita coisa.', 'Hoje deu certo. Amanhã tem treino.'] }
    ]
  },
  final: {
    questions: ['Faltou pouco no {event}. O que pesou na final?', 'Vice no {event}. Dá para tirar algo bom disso?'],
    answers: [
      { tone: 'time', quotes: ['Se quiser um nome para a derrota, põe o meu.', 'Chegamos juntos e perdemos juntos.'] },
      { tone: 'torcida', quotes: ['Desculpa, galera. A gente vai trazer a próxima.', 'Tiro o carinho da torcida, que foi até o fim.'] },
      { tone: 'cobra', quotes: ['Faltou aparecer na hora que valia.', 'Final não se ganha com metade do time.'] },
      { tone: 'humilde', quotes: ['Mérito de quem ganhou. A gente volta.', 'Eles foram melhores hoje.'] }
    ]
  },
  zebra: {
    questions: ['Vocês bateram {team}, muito acima no ranking. Foi surpresa?', 'Pouca gente apostava em vocês contra {team}. E agora?'],
    answers: [
      { tone: 'provocador', quotes: ['Surpresa para quem não assiste os nossos jogos.', 'Ranking não aperta o gatilho.'] },
      { tone: 'time', quotes: ['Esse time treina para jogo assim.', 'Todo mundo fez a sua parte hoje.'] },
      { tone: 'humilde', quotes: ['Foi um dia bom. O próximo começa do zero.', 'Eles continuam sendo um timaço.'] }
    ]
  },
  virada: {
    questions: ['Vocês perdiam por {detail} para {team} e viraram o mapa. O que mudou?', 'Estava {detail} para {team} e o mapa ficou com vocês. Como foi?'],
    answers: [
      { tone: 'time', quotes: ['Ninguém abaixou a cabeça. Esse é o time.', 'A gente parou, conversou e voltou outro.'] },
      { tone: 'confiante', quotes: ['Enquanto tem round, eu acredito.', 'Nunca achei que estava perdido.'] },
      { tone: 'provocador', quotes: ['Eles comemoraram cedo demais.', 'Vi que eles pararam de jogar. Aí ficou fácil.'] }
    ]
  },
  apagao: {
    questions: ['Vocês ganhavam por {detail} de {team} e levaram a virada. O que aconteceu?', 'O mapa contra {team} estava {detail} para vocês. Como escapou?'],
    answers: [
      { tone: 'time', quotes: ['Errei em round que não podia. Essa conta é minha.', 'Pode cobrar de mim. O time jogou bem.'] },
      { tone: 'cobra', quotes: ['A gente parou de fazer o básico.', 'Com essa vantagem não existe desculpa.'] },
      { tone: 'humilde', quotes: ['Parabéns para eles. A gente vai rever a demo.', 'Acontece com todo mundo. Dói, mas ensina.'] }
    ]
  },
  sequencia: {
    questions: ['São {detail} derrotas seguidas. O que está acontecendo?', '{detail} derrotas em sequência. Tem conserto?'],
    answers: [
      { tone: 'confiante', promise: 'serie', quotes: ['No próximo campeonato a gente volta a ganhar.', 'Essa fase acaba já no próximo.'] },
      { tone: 'time', quotes: ['A gente vai sair dessa junto. Pode cobrar de mim.', 'Ninguém aqui largou o outro.'] },
      { tone: 'cobra', quotes: ['Tem coisa para resolver dentro de casa.', 'Alguém precisa falar o que está errado.'] }
    ]
  },
  embalo: {
    questions: ['São {detail} vitórias seguidas. Até onde vai isso?', '{detail} vitórias em sequência. O time encaixou de vez?'],
    answers: [
      { tone: 'confiante', promise: 'serie', quotes: ['Não vai parar aqui. No próximo a gente ganha de novo.', 'Pode contar com mais vitória no próximo.'] },
      { tone: 'time', quotes: ['Cada um faz a sua parte e o jogo fica fácil.', 'O mérito é do grupo todo.'] },
      { tone: 'humilde', quotes: ['Sequência boa acaba rápido se a gente relaxar.', 'Ainda não ganhamos nada com isso.'] }
    ]
  },
  craque: {
    questions: ['Rating {detail} no {event}. É a sua melhor fase?', 'Você fechou o {event} com rating {detail}. O que mudou no seu jogo?'],
    answers: [
      { tone: 'confiante', quotes: ['Estou jogando o que sempre soube jogar.', 'Hoje eu entro achando que ganho todo duelo.'] },
      { tone: 'time', quotes: ['Meu número sobe porque o time abre espaço.', 'Sem as granadas deles eu não apareço.'] },
      { tone: 'provocador', quotes: ['Pergunta para quem me enfrentou.', 'Tem gente que ainda não achou o meu jogo.'] },
      { tone: 'cobra', quotes: ['Queria que todo mundo jogasse nesse nível.', 'Sozinho eu não ganho campeonato.'] }
    ]
  },
  queda: {
    questions: ['O {event} acabou cedo para vocês. O que faltou?', 'Pouca gente esperava ver vocês fora tão cedo no {event}. E agora?'],
    answers: [
      { tone: 'time', quotes: ['A culpa também é minha. Vamos arrumar.', 'Caímos os cinco. Não procura culpado.'] },
      { tone: 'cobra', quotes: ['Chegamos mal preparados. Isso não pode repetir.', 'Tem gente que precisa acordar.'] },
      { tone: 'confiante', promise: 'serie', quotes: ['No próximo campeonato a resposta vem.', 'Foi um tropeço. No próximo a gente ganha.'] },
      { tone: 'humilde', quotes: ['Jogamos mal e perdemos. Simples assim.', 'Os outros times mereceram mais.'] }
    ]
  },
  campanha: {
    questions: ['Vocês pararam {detail} do {event}. Valeu a campanha?', 'Fim de linha {detail} no {event}. Era o que dava?', 'Saindo {detail} do {event}: o time está no caminho certo?', 'O {event} acabou {detail} para vocês. O que levar para o próximo?', 'Mais um campeonato na conta, fora {detail} do {event}. Satisfeito?'],
    answers: [
      { tone: 'humilde', quotes: ['Quem ganhou mereceu. A gente segue trabalhando.', 'Era o que a gente jogou para merecer.', 'Tem muito para arrumar ainda.', 'Levo a lista de erros. É grande.', 'Satisfeito nunca. Mas sei onde errei.'] },
      { tone: 'confiante', promise: 'serie', quotes: ['No próximo a gente ganha e vai mais longe.', 'Dava mais. E no próximo vocês vão ver.', 'Está. No próximo a vitória vem.', 'A vontade de ganhar já no próximo.', 'Não. No próximo a gente responde ganhando.'] },
      { tone: 'time', quotes: ['Valeu pelo grupo. Ninguém se escondeu.', 'O time deu tudo. Se faltou, faltou de mim.', 'Com esses quatro do lado, está sim.', 'A certeza de que esse grupo é unido.', 'Com o time, sim. Comigo, nem tanto.'] },
      { tone: 'cobra', quotes: ['Dava para ir mais longe com mais atenção.', 'Não. A gente entregou round de graça.', 'Só se todo mundo treinar igual.', 'Que assim não dá para ganhar título.', 'Não. Esse time pode mais do que isso.'] }
    ]
  },
  estreia: {
    questions: ['Primeiro campeonato com a camisa de {team}. O que a torcida pode esperar?', 'Você estreia por {team} no {event}. Como está a cabeça?'],
    answers: [
      { tone: 'confiante', promise: 'serie', quotes: ['Pode esperar vitória já na estreia.', 'Vim para ganhar, e começa agora.'] },
      { tone: 'time', quotes: ['Me receberam muito bem. Vou retribuir no servidor.', 'O grupo é forte. Quero ajudar.'] },
      { tone: 'humilde', quotes: ['Ainda estou aprendendo o jeito do time.', 'Quero conquistar o meu espaço primeiro.'] }
    ]
  },
  promessa: {
    questions: ['Antes do {event} você prometeu {detail}. O que diz agora?', 'Você tinha prometido {detail} no {event} e não veio. E aí?'],
    answers: [
      { tone: 'humilde', quotes: ['Falei antes da hora. A cobrança é justa.', 'Prometi e não entreguei. Vou trabalhar.'] },
      { tone: 'time', quotes: ['A promessa foi minha, não do time. Cobrem de mim.', 'O time fez a parte dele. Faltou a minha.'] },
      { tone: 'confiante', quotes: ['Prefiro prometer e tentar do que ficar em cima do muro.', 'Não veio agora. Vai vir.'] }
    ]
  },
  lance: {
    questions: ['O seu {detail} na {map} já é o clipe do {event}. O que você viu ali?', 'Round {round} da {map}, {detail}, e você ganhou. Teve cálculo ou foi no instinto?', 'Quando ficou {detail} na {map} contra {team}, você acreditou?'],
    answers: [
      { tone: 'confiante', quotes: ['Nessa hora o jogo fica lento para mim.', 'Instinto também se treina.', 'Acreditei desde o primeiro que caiu.'] },
      { tone: 'time', quotes: ['O time me deu a info. Eu só terminei.', 'Quem caiu antes deixou eles sem vida.', 'Todo mundo ficou quieto e me deixou ouvir. Isso ganha round.'] },
      { tone: 'humilde', quotes: ['Um round desses sai em dez que não saem.', 'Deu certo. Amanhã pode dar errado.', 'Eu só pensei em jogar um de cada vez.'] }
    ]
  },
  risco: {
    questions: ['No round {round} da {map} você arriscou, e o round valia muito. Foi combinado?', 'Aquele risco na {map} contra {team} podia custar caro. Por que ir?'],
    answers: [
      { tone: 'confiante', quotes: ['Quando abre, eu vou.', 'Quem espera a hora perfeita não joga.'] },
      { tone: 'time', quotes: ['O time confia quando eu peço esse espaço.', 'Se desse errado, eles seguravam por mim.'] },
      { tone: 'provocador', quotes: ['Eles deixaram a porta aberta.', 'Achei que eles iam esperar isso. Não esperaram.'] }
    ]
  },
  erro: {
    questions: ['O round {round} da {map} decidia, e a sua escolha não deu certo. Já reviu?', 'Contra {team}, na {map}, aquele round escapou. Faria diferente?'],
    answers: [
      { tone: 'humilde', quotes: ['Já revi. Escolhi mal, e vou treinar isso.', 'Faria. É um round que eu preciso ganhar.'] },
      { tone: 'time', quotes: ['Esse round é meu. O time fez a parte dele.', 'Pode pôr na minha conta.'] },
      { tone: 'confiante', quotes: ['Na próxima eu vou de novo, e vou acertar.', 'Não. A ideia era boa, faltou executar.'] }
    ]
  }
};

/** Os assuntos dos seus rounds também existem em inglês e espanhol; os outros ainda são só em português. */
export const SCRIPTS_IN: Record<Exclude<Language, 'pt-BR'>, Partial<Record<InterviewTopic, Script>>> = {
  en: {
    lance: {
      questions: ['Your {detail} on {map} is already the clip of {event}. What did you see there?', 'Round {round} on {map}, {detail}, and you won it. Was it calculated or pure instinct?', 'When it came down to {detail} on {map} against {team}, did you believe?'],
      answers: [
        { tone: 'confiante', quotes: ['The game slows down for me in those moments.', 'You can train instinct too.', 'I believed from the first kill.'] },
        { tone: 'time', quotes: ['The team gave me the info. I just finished it.', 'The guys who died first left them low.', 'Everyone went quiet and let me listen. That wins rounds.'] },
        { tone: 'humilde', quotes: ['You win one of those out of ten.', "It worked today. Tomorrow it might not.", 'I just took them one at a time.'] }
      ]
    },
    risco: {
      questions: ['On round {round} of {map} you took a risk with a lot on the line. Was it planned?', 'That risk on {map} against {team} could have cost you. Why go for it?'],
      answers: [
        { tone: 'confiante', quotes: ['When it opens, I go.', 'If you wait for the perfect moment, you never play.'] },
        { tone: 'time', quotes: ['The team trusts me when I ask for that space.', 'If it went wrong, they had my back.'] },
        { tone: 'provocador', quotes: ['They left the door open.', "I thought they'd expect it. They didn't."] }
      ]
    },
    erro: {
      questions: ['Round {round} of {map} was a big one, and your choice did not work out. Have you watched it back?', 'Against {team} on {map}, that round got away. Would you change anything?'],
      answers: [
        { tone: 'humilde', quotes: ["I have. Bad choice, and I'll work on it.", 'I would. I need to win that round.'] },
        { tone: 'time', quotes: ['That round is on me. The team did its part.', 'You can put that one on me.'] },
        { tone: 'confiante', quotes: ["Next time I'll go again, and I'll get it right.", 'No. The idea was good, the execution was not.'] }
      ]
    }
  },
  es: {
    lance: {
      questions: ['Tu {detail} en {map} ya es el clip de {event}. ¿Qué viste ahí?', 'Ronda {round} de {map}, {detail}, y la ganaste. ¿Fue cálculo o puro instinto?', 'Cuando quedó {detail} en {map} contra {team}, ¿creíste?'],
      answers: [
        { tone: 'confiante', quotes: ['En esos momentos el juego se me pone lento.', 'El instinto también se entrena.', 'Creí desde la primera kill.'] },
        { tone: 'time', quotes: ['El equipo me dio la info. Yo solo terminé.', 'Los que cayeron antes los dejaron sin vida.', 'Todos se callaron y me dejaron escuchar. Eso gana rondas.'] },
        { tone: 'humilde', quotes: ['De esas sale una de cada diez.', 'Hoy salió. Mañana quizá no.', 'Solo pensé en ir de a uno.'] }
      ]
    },
    risco: {
      questions: ['En la ronda {round} de {map} arriesgaste, y la ronda valía mucho. ¿Estaba hablado?', 'Ese riesgo en {map} contra {team} podía salir caro. ¿Por qué ir?'],
      answers: [
        { tone: 'confiante', quotes: ['Cuando se abre, voy.', 'El que espera el momento perfecto no juega.'] },
        { tone: 'time', quotes: ['El equipo confía cuando pido ese espacio.', 'Si salía mal, ellos aguantaban por mí.'] },
        { tone: 'provocador', quotes: ['Dejaron la puerta abierta.', 'Pensé que lo iban a esperar. No lo esperaron.'] }
      ]
    },
    erro: {
      questions: ['La ronda {round} de {map} era decisiva, y tu elección no salió. ¿Ya la viste de nuevo?', 'Contra {team}, en {map}, esa ronda se escapó. ¿Harías algo distinto?'],
      answers: [
        { tone: 'humilde', quotes: ['Ya la vi. Elegí mal, y voy a entrenar eso.', 'Sí. Es una ronda que tengo que ganar.'] },
        { tone: 'time', quotes: ['Esa ronda es mía. El equipo hizo su parte.', 'Pónganla en mi cuenta.'] },
        { tone: 'confiante', quotes: ['La próxima voy de nuevo, y la voy a ganar.', 'No. La idea era buena, faltó ejecutar.'] }
      ]
    }
  }
};
const scriptOf = (topic: InterviewTopic, language: Language): Script => (language === 'pt-BR' ? undefined : SCRIPTS_IN[language][topic]) ?? SCRIPTS[topic];

export const pressOf = (state: PlayerCareerState): PressMemory => state.press ?? { last: '', log: [] };
/** Pelo nome (que traz o ano): passar numa qualificatória empurra a posição dos campeonatos no calendário. */
const eventKey = (state: PlayerCareerState, eventIndex: number) => state.calendar?.[eventIndex]?.name ?? '';
const promiseText = (promise: PressPromise) => (promise.kind === 'titulo' ? 'o título' : promise.kind === 'time' ? `ganhar de ${promise.team}` : 'voltar a ganhar');

type Subject = Pick<Interview, 'topic' | 'event' | 'team' | 'rival' | 'detail' | 'map' | 'round'>;
/** De que dá para falar antes do campeonato: o Major, um rival quente ou o ex-time na chave. */
function subjectsBefore(state: PlayerCareerState, eventIndex: number, event: string): Subject[] {
  const field = sceneEventField(state, eventIndex).filter((team) => !team.isUser);
  const found: Subject[] = [];
  if (state.calendar?.[eventIndex]?.format === 'major') found.push({ topic: 'major', event });
  const hot = rivalriesOf(state).filter((rivalry) => heatOf(state, rivalry) >= RIVALRY_AT).sort((a, b) => heatOf(state, b) - heatOf(state, a))
    .flatMap((rivalry) => { const org = rivalOrg(state, rivalry.nick); return org && field.some((team) => team.orgId === org.id) ? [{ nick: rivalry.nick, team: org.name }] : []; })[0];
  if (hot) found.push({ topic: 'rival', event, rival: hot.nick, team: hot.team });
  const former = formerTeams(state);
  const old = field.find((team) => former.has(team.name));
  if (old) found.push({ topic: 'ex', event, team: old.name });
  const last = playedEvents(state).at(-1);
  if (last && canonicalOrgId(last.result.orgId ?? last.orgId) !== canonicalOrgId(state.orgId)) found.push({ topic: 'estreia', event, team: orgOf(state.orgId).name });
  return found;
}

/** Depois: título, final perdida, zebra, virada, fase ruim ou boa, campanha sua, queda cedo e até onde o time foi, do mais forte ao mais fraco. */
function subjectsAfter(state: PlayerCareerState, result: TournamentResult, eventIndex: number): Subject[] {
  const event = result.name;
  const found: Subject[] = [];
  if (result.mvp?.you) found.push({ topic: 'mvp', event });
  if (result.placement === 'Campeão') found.push({ topic: 'titulo', event });
  if (result.placement === 'Vice') found.push({ topic: 'final', event });
  const ranks = new Map(teamRanking(state).map((team) => [team.name, team.rank]));
  const mine = ranks.get(orgOf(state.orgId).name) ?? 999;
  const upset = (result.opponents ?? []).filter((game) => game.won && (ranks.get(game.team) ?? 999) <= UPSET_RANK && mine - ranks.get(game.team)! >= UPSET_GAP)
    .sort((a, b) => ranks.get(a.team)! - ranks.get(b.team)!)[0];
  if (upset) found.push({ topic: 'zebra', event, team: upset.team });
  const me = canonicalOrgId(result.orgId ?? state.orgId);
  // A virada só vira assunto quando decidiu a série: virou e ganhou, ou levou e perdeu.
  const comeback = result.facts?.matches.find((match) => match.back && (match.back.orgId === me ? match.winner === me : match.loser === me));
  if (comeback?.back) {
    const did = comeback.winner === me;
    const score = comeback.back.from.split('-').map(Number).sort((a, b) => b - a).join(' a ');
    found.push({ topic: did ? 'virada' : 'apagao', event, team: orgOf(comeback.winner === me ? comeback.loser : comeback.winner).name, detail: score });
  }
  // O seu round: o clutch, o risco que deu certo ou o erro que custou.
  const story = storyFor(state, 'press', `${state.seasonNumber}:${eventIndex}`);
  if (story) found.push({ topic: story.kind, event, team: story.team, detail: story.alive, map: story.map, round: story.round });
  const { won, lost } = seriesStreaks(state);
  if (lost >= STREAK) found.push({ topic: 'sequencia', event, detail: String(lost) });
  if (won >= WIN_STREAK) found.push({ topic: 'embalo', event, detail: String(won) });
  if (result.rating >= STAR_RATING) found.push({ topic: 'craque', event, detail: result.rating.toFixed(2) });
  if (mine <= UPSET_RANK && EARLY.includes(result.placement)) found.push({ topic: 'queda', event });
  if (STAGE_TEXT[result.placement]) found.push({ topic: 'campanha', event, detail: STAGE_TEXT[result.placement] });
  if (result.placement !== 'Não classificado') found.push({ topic: 'balanco', event });
  return found;
}

const busy = (state: PlayerCareerState) => Boolean(state.pendingHappening || state.pendingTalk || state.pendingDilemma || state.pendingRival);

/** Roda as versões da pergunta: a mesma só volta depois de passar por todas. */
function pickOf(state: PlayerCareerState, topic: InterviewTopic): number {
  const start = Math.floor(createSeededRng(`${state.seed}:interview-pick:${topic}`)() * 12);
  return (start + (pressOf(state).asked?.[topic] ?? 0)) % SCRIPTS[topic].questions.length;
}

/** Sorteia (ou não) a entrevista. Com outra janela esperando ela não aparece, menos a de MVP, título, final perdida e
 *  a de campeonato grande: essa espera a vez e abre em seguida. */
export function rollInterview(state: PlayerCareerState, moment: InterviewMoment, eventIndex: number, result?: TournamentResult): PlayerCareerState {
  const entry = state.calendar?.[eventIndex];
  if (state.status !== 'ACTIVE' || state.orgId === 'lan-house' || !entry || state.pendingInterview || state.pendingMove || (busy(state) && !(moment === 'post' && result && (pressFirst(result) || entry.tier === 'Major' || entry.tier === 'S'))) || (state.benchedEvents ?? 0) > 0) return state;
  if (entryKind(entry) === 'qualifier' || result?.benched || result?.skipped) return state;
  const press = pressOf(state);
  // Falar na chegada não tira a sua vez depois do campeonato.
  const mark = `${eventKey(state, eventIndex)}${moment === 'post' ? '#post' : ''}`;
  if (press.last === mark) return state;
  const rng = createSeededRng(`${state.seed}:interview:${state.seasonNumber}:${eventIndex}:${moment}`);
  const ask = (subject: Subject): PlayerCareerState => ({
    ...(subject.map ? tellStory(state, 'press') : state), pendingInterview: { ...subject, moment, eventIndex, pick: pickOf(state, subject.topic) }, press: { ...press, last: mark, asked: { ...press.asked, [subject.topic]: (press.asked?.[subject.topic] ?? 0) + 1 } }
  });
  // Promessa quebrada: a próxima entrevista é sempre sobre ela.
  if (press.broken) return ask({ topic: 'promessa', event: press.broken.event, detail: promiseText(press.broken) });
  const subjects = moment === 'pre' ? subjectsBefore(state, eventIndex, entry.name) : result ? subjectsAfter(state, result, eventIndex) : [];
  const recent = press.log.slice(-TOPIC_REST).map((record) => record.topic);
  const fresh = subjects.find((subject) => !RESTING.includes(subject.topic) || !recent.includes(subject.topic));
  if (!fresh) return state;
  const lit = moment === 'post' && state.lit === `${state.seasonNumber}:${eventIndex}`;
  const chance = lit ? 1 : moment === 'pre' ? INTERVIEW_CHANCE[fresh.topic] : Math.max(INTERVIEW_CHANCE[fresh.topic], pressChance(state));
  return rng() < chance ? ask(fresh) : state;
}

/** MVP, título e final perdida: o repórter chega antes de qualquer conversa de vestiário. */
export const pressFirst = (result: TournamentResult) => Boolean(result.mvp?.you) || result.placement === 'Campeão' || result.placement === 'Vice';

const fill = (text: string, interview: Interview) => text.replace(/\{(event|team|rival|detail|map|round)\}/g, (_, key: 'event' | 'team' | 'rival' | 'detail' | 'map' | 'round') => String(interview[key] ?? ''));
export interface InterviewView { question: string; answers: Array<{ tone: InterviewTone; label: string; quote: string; hint: string }> }
export function interviewView(interview: Interview, language: Language = 'pt-BR'): InterviewView {
  const script = scriptOf(interview.topic, language);
  const question = fill(script.questions[interview.pick] ?? script.questions[0], interview);
  return {
    question: question[0].toUpperCase() + question.slice(1),
    answers: script.answers.map(({ tone, promise, quotes }) => ({ tone, label: TONE_LABEL[tone], quote: quotes[interview.pick % quotes.length], hint: promise ? `${TONE_HINT[tone]} ${PROMISE_HINT}` : TONE_HINT[tone] }))
  };
}

export interface InterviewOutcome { state: PlayerCareerState; quote: string; line: string; chips: AgendaChip[] }
const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

/** O que cada tom faz. Nada aqui mexe na moral nem na forma: a entrevista muda gente em volta, não a mira. */
function effectsOf(tone: InterviewTone, unit: number, playedWell: boolean): { base: AgendaEffects; coach: number; reputation: number; heat: number } {
  switch (tone) {
    case 'humilde': return { base: { team: 1 }, coach: 2, reputation: 0, heat: 0 };
    case 'confiante': return { base: { fame: 3 * unit, pressure: 5 }, coach: 0, reputation: 0, heat: 0 };
    case 'provocador': return { base: { fame: 4 * unit }, coach: 0, reputation: -3, heat: 20 };
    case 'time': return { base: { team: 3, pressure: 3 }, coach: 0, reputation: 0, heat: 0 };
    case 'torcida': return { base: { fame: 3 * unit }, coach: 0, reputation: 1, heat: 0 };
    case 'cobra': return { base: { team: -3 }, coach: playedWell ? 3 : -1, reputation: 0, heat: 0 };
  }
}
const reaction = (interview: Interview, tone: InterviewTone, playedWell: boolean): string => {
  if (tone === 'humilde') return 'O coach gostou do tom.';
  if (tone === 'confiante') return 'A torcida comprou a ideia. A cobrança vem junto.';
  if (tone === 'provocador') return interview.rival ? `${interview.rival} não gostou da sua resposta.` : interview.team ? `O pessoal de ${interview.team} não gostou da sua resposta.` : 'A frase rodou a internet.';
  if (tone === 'torcida') return 'A torcida abraçou você.';
  if (tone === 'time') return 'O elenco viu você segurar a bronca.';
  return playedWell ? 'O coach concordou. Parte do elenco fechou a cara.' : 'Com o seu rating, o elenco não engoliu a cobrança.';
};

/** Cada tom puxa um lado do seu jeito de ser (stance.ts). */
const TONE_TRAIT: Record<InterviewTone, Trait> = { humilde: 'parceiro', time: 'parceiro', torcida: 'influencer', confiante: 'influencer', provocador: 'arrogante', cobra: 'arrogante' };

/** A sua resposta: efeito, promessa anotada e a frase guardada para virar notícia. */
export function answerInterview(state: PlayerCareerState, tone: InterviewTone, language: Language = 'pt-BR'): InterviewOutcome {
  const interview = state.pendingInterview;
  const answer = interview && scriptOf(interview.topic, language).answers.find((item) => item.tone === tone);
  if (!interview || !answer) return { state: { ...state, pendingInterview: null }, quote: '', line: '', chips: [] };
  const played = (state.calendar ?? []).filter((entry) => entry.result && !entry.result.benched && !entry.result.skipped).at(-1)?.result;
  const playedWell = (played?.rating ?? 0) >= PLAYED_WELL;
  const quote = answer.quotes[interview.pick % answer.quotes.length];
  const effects = effectsOf(tone, FAME_UNIT[orgOf(state.orgId, state).level] ?? 100, playedWell);
  const chips: AgendaChip[] = [];
  let next = applyEffects(state, effects.base, chips);
  if (effects.coach) {
    const life = lifeOf(next);
    const coachTrust = clamp(life.coachTrust + effects.coach);
    if (coachTrust !== life.coachTrust) chips.push({ label: 'Confiança do coach', value: coachTrust - life.coachTrust, kind: 'team' });
    next = { ...next, life: { ...life, coachTrust } };
  }
  if (effects.reputation) {
    const before = next.reputation ?? 50;
    const reputation = clamp(before + effects.reputation);
    if (reputation !== before) chips.push({ label: 'Reputação', value: reputation - before, kind: 'team' });
    next = { ...next, reputation };
  }
  // O que você fala também forma o seu perfil, um passo pequeno por entrevista.
  next = pullTrait(next, TONE_TRAIT[tone], 6, 0);
  if (effects.heat && interview.rival) next = heatRivalry(next, interview.rival, effects.heat);
  const target = interview.moment === 'pre' ? state.calendar?.[interview.eventIndex] : state.calendar?.find((entry) => entry.status === 'UPCOMING' && entryKind(entry) !== 'qualifier');
  const promise: PressPromise | null = answer.promise && target
    ? { kind: answer.promise, season: state.seasonNumber, event: target.name, ...(answer.promise === 'time' && interview.team ? { team: interview.team } : {}) } : null;
  const month = state.calendar?.[interview.eventIndex]?.month ?? 1;
  const record: InterviewRecord = {
    // Antes do campeonato a notícia sai no mês que já passou no relógio: não anuncia nada adiantado.
    season: state.seasonNumber, month: interview.moment === 'pre' ? Math.max(1, month - 1) : month, event: state.calendar?.[interview.eventIndex]?.name ?? interview.event,
    moment: interview.moment, topic: interview.topic, tone, quote, orgId: state.orgId
  };
  const press = pressOf(state);
  return {
    state: { ...next, pendingInterview: null, press: { ...press, promise: promise ?? press.promise ?? null, broken: interview.topic === 'promessa' ? null : press.broken ?? null, log: [...press.log, record].slice(-KEPT) } },
    quote, chips, line: `${reaction(interview, tone, playedWell)}${promise ? ` Ficou registrado: ${promiseText(promise)} no ${promise.event}.` : ''}`
  };
}

/** O que cada assunto vira na notícia, em terceira pessoa. */
const STORY: Record<InterviewTopic | 'zona', string> = {
  zona: 'A sua resposta depois de um jogo do {event}.', mvp: 'A sua resposta com o prêmio de MVP do {event}.', balanco: 'A sua resposta depois do {event}.',
  lance: 'A sua resposta sobre o clutch no {event}.', risco: 'A sua resposta sobre o risco que deu certo no {event}.', erro: 'A sua resposta sobre um round perdido no {event}.',
  major: 'A sua resposta sobre o que esperar do time no {event}.', rival: 'A sua resposta sobre um possível reencontro com um rival no {event}.', ex: 'A sua resposta sobre um possível reencontro com o ex-time no {event}.',
  titulo: 'A sua resposta depois do título do {event}.', final: 'A sua resposta depois da final perdida do {event}.', zebra: 'A sua resposta depois da zebra no {event}.',
  virada: 'A sua resposta depois da virada no {event}.', apagao: 'A sua resposta depois de levar a virada no {event}.', sequencia: 'A sua resposta sobre a fase ruim, no {event}.', embalo: 'A sua resposta sobre a boa fase do time, no {event}.',
  craque: 'A sua resposta sobre a sua campanha no {event}.', queda: 'A sua resposta depois da queda cedo no {event}.', campanha: 'A sua resposta sobre a campanha no {event}.', estreia: 'A sua resposta antes de estrear pelo time novo, no {event}.', promessa: 'A sua resposta sobre a promessa que não veio.'
};
export const pressNews = (state: PlayerCareerState) => (state.press?.log ?? []).map((record) => ({
  ...record, title: `“${record.quote}”`, text: STORY[record.topic].replace('{event}', record.event), tone: TONE_LABEL[record.tone]
}));

/** Fechou a janela sem responder: sem efeito, e não volta neste campeonato. */
export const skipInterview = (state: PlayerCareerState): PlayerCareerState => ({
  ...state, pendingInterview: null, ...(state.pendingInterview?.topic === 'promessa' && state.press ? { press: { ...state.press, broken: null } } : {})
});

/** Fechou o campeonato: a promessa foi cumprida? Quem não cruzou com o time citado não deve nada. */
export function settlePromise(state: PlayerCareerState, eventIndex: number, result: TournamentResult): { state: PlayerCareerState; line: string | null } {
  const promise = state.press?.promise;
  if (!promise || !state.press) return { state, line: null };
  const cleared: PlayerCareerState = { ...state, press: { ...state.press, promise: null } };
  if (promise.season !== state.seasonNumber) return { state: cleared, line: null };
  if (promise.event !== eventKey(state, eventIndex)) return { state, line: null };
  if (result.skipped || result.benched) return { state: cleared, line: null };
  const games = (result.opponents ?? []).filter((game) => promise.kind !== 'time' || game.team === promise.team);
  if (promise.kind === 'time' && !games.length) return { state: cleared, line: null };
  const kept = promise.kind === 'titulo' ? result.placement === 'Campeão' : games.some((game) => game.won);
  if (kept) {
    const fame = 5 * (FAME_UNIT[orgOf(state.orgId, state).level] ?? 100);
    return {
      state: { ...cleared, fame: (state.fame ?? 0) + fame, reputation: clamp((state.reputation ?? 50) + 3), morale: clamp((state.morale ?? 60) + 3) },
      line: `Promessa cumprida: ${promiseText(promise)}. +${fame.toLocaleString('pt-BR')} fãs.`
    };
  }
  const life = lifeOf(state);
  return {
    state: { ...cleared, reputation: clamp((state.reputation ?? 50) - 3), life: { ...life, pressure: clamp(life.pressure + 5) }, press: { ...cleared.press!, broken: promise } },
    line: `Você prometeu ${promiseText(promise)} e não veio. A imprensa vai lembrar.`
  };
}
