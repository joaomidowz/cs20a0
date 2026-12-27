// src/lib/game/playerCareer/pressZone.ts
// A entrevista logo depois do jogo, na vitória e na derrota. Quase sempre tem, e com mais fãs a chance sobe; time ou player
// do Brasil chama ainda mais câmera. A pergunta sai do que aconteceu na série. A resposta fica no dia (LiveEventSave.days)
// e só entra na carreira quando o campeonato fecha: recarregar não muda nada. Só você fala entre aspas.
import { createSeededRng } from '../simulation';
import type { CampaignMajorState } from '../campaign-major';
import { aggregatePlayerLines } from '../majorAwards';
import type { Language, SeriesResult } from '../types';
import { sceneOrgById } from './data';
import { orgOf, type PlayerCareerState } from './engine';
import { FAME_UNIT } from './rivals';
import { matesOf } from './squad';
import { teamRanking } from './ranking';

type Text = readonly [pt: string, en: string, es: string];
export type ZoneTone = 'humilde' | 'confiante' | 'provocador' | 'time' | 'torcida';
export type ZoneTopic = 'zebra' | 'susto' | 'virada' | 'apagao' | 'craque' | 'apagado' | 'atropelo' | 'surra' | 'apertado' | 'detalhe' | 'galera' | 'galeraDerrota' | 'vitoria' | 'derrota' | 'stage';
export interface ZoneTalk { topic: ZoneTopic; pick: number; won: boolean; team?: string; score?: string; rating?: string; answer?: ZoneTone }

/** Quase sempre tem repórter: a chance pelos fãs, o extra do Brasil, o corte nos campeonatos menores e o quanto você é
 *  mais famoso (ou menos) que os seus parceiros: o microfone vai primeiro na estrela do time. */
export const ZONE = { chance: [[100000, 0.92], [20000, 0.85], [5000, 0.78], [0, 0.65]] as const, home: 0.08, small: 0.6, star5: [0.1, 0.05, 0, -0.1, -0.2], max: 0.97, upset: 12, star: 1.3, off: 0.8, crowd: 5000 };
const BR = 'Brazil';
/** Você ou o seu time é do Brasil: a torcida acompanha todo jogo. */
export const brazilian = (state: PlayerCareerState): boolean => state.country === BR || sceneOrgById.get(state.orgId)?.country === BR;
/** Os parceiros não têm fãs contados: a fama deles sai do nível. */
const MATE_FANS = [[92, 150000], [89, 70000], [86, 25000], [82, 8000], [76, 2500], [0, 500]] as const;
/** O seu lugar na fama dentro do time: 0 é a estrela, 4 é o menos conhecido. */
export const fameSeat = (state: PlayerCareerState): number =>
  Math.min(4, matesOf(state).filter((mate) => MATE_FANS.find(([overall]) => Number(mate.player.overall ?? 70) >= overall)![1] > (state.fame ?? 0)).length);
export function pressChance(state: PlayerCareerState, big = true): number {
  const base = ZONE.chance.find(([fans]) => (state.fame ?? 0) >= fans)![1] + (brazilian(state) ? ZONE.home : 0) + ZONE.star5[fameSeat(state)];
  return Math.min(ZONE.max, base * (big ? 1 : ZONE.small));
}

interface Script { ask: Text[]; say: Partial<Record<ZoneTone, Text[]>> }
export const ZONE_SCRIPTS: Record<ZoneTopic, Script> = {
  vitoria: {
    ask: [['Vitória por {score} contra {team}. O que fez a diferença?', 'A {score} win over {team}. What made the difference?', 'Victoria por {score} contra {team}. ¿Qué marcó la diferencia?'], ['Mais uma na conta, agora contra {team}. Como o time sai daqui?', 'Another one in the bag, this time against {team}. How does the team feel?', 'Una más, ahora contra {team}. ¿Cómo sale el equipo?'], ['{team} ficou para trás. O que vem agora na cabeça?', '{team} are behind you. What is on your mind now?', '{team} quedó atrás. ¿Qué viene a la cabeza ahora?']],
    say: {
      time: [['Todo mundo fez a sua parte. Foi vitória dos cinco.', 'Everyone did their job. All five of us won this.', 'Todos hicieron su parte. Ganamos los cinco.'], ['O time está fechado. Isso aparece no servidor.', 'This team is tight. You can see it in the server.', 'El equipo está unido. Se nota en el servidor.'], ['Descansar com o time e pensar no próximo.', 'Rest with the team and think about the next one.', 'Descansar con el equipo y pensar en el próximo.']],
      torcida: [['Valeu, galera. A gente escuta vocês daqui.', 'Thank you all. We hear you from here.', 'Gracias a todos. Los escuchamos desde acá.'], ['Essa é para quem parou o dia para assistir.', 'This one is for everybody who stopped their day to watch.', 'Esta es para quienes pararon el día para vernos.'], ['Agradecer a quem está assistindo. Vocês fazem diferença.', 'Thank everyone watching. You make a difference.', 'Agradecer a los que nos miran. Ustedes hacen la diferencia.']],
      confiante: [['Quem vier agora vai ter trabalho.', 'Whoever comes next will have a hard time.', 'El que venga ahora la va a tener difícil.'], ['A gente ainda nem mostrou tudo.', 'We have not shown everything yet.', 'Todavía no mostramos todo.'], ['O próximo. Quero jogar logo.', 'The next match. I want to play already.', 'El próximo. Quiero jugar ya.']]
    }
  },
  derrota: {
    ask: [['Derrota por {score} para {team}. O que faltou?', 'A {score} loss to {team}. What was missing?', 'Derrota por {score} ante {team}. ¿Qué faltó?'], ['{team} levou essa. O que dá para tirar do jogo?', '{team} took this one. What do you take from it?', '{team} se llevó esta. ¿Qué rescatas del partido?'], ['Como fica a cabeça depois de perder para {team}?', 'How do you feel after losing to {team}?', '¿Cómo queda la cabeza tras perder ante {team}?']],
    say: {
      humilde: [['Eles jogaram melhor. Hoje tem demo para assistir.', 'They played better. We have demos to watch tonight.', 'Jugaron mejor. Hoy toca ver demos.'], ['Erramos coisa simples. Dá para arrumar.', 'We missed simple things. We can fix that.', 'Fallamos cosas simples. Se puede arreglar.'], ['Dói, mas ensina. Amanhã a gente corrige.', 'It hurts, but it teaches. We fix it tomorrow.', 'Duele, pero enseña. Mañana corregimos.']],
      time: [['Pode colocar essa na minha conta. O time lutou.', 'Put this one on me. The team fought.', 'Pónganla a mi cuenta. El equipo peleó.'], ['A gente perde junto e levanta junto.', 'We lose together and we get up together.', 'Perdemos juntos y nos levantamos juntos.'], ['Tranquila. Confio em quem está do meu lado.', 'Calm. I trust the people next to me.', 'Tranquila. Confío en los que tengo al lado.']],
      torcida: [['Desculpa, galera. A gente vai responder no servidor.', 'Sorry, everyone. We will answer in the server.', 'Perdón, gente. Vamos a responder en el servidor.'], ['Sei que dói aí também. Não larga da gente.', 'I know it hurts for you too. Stick with us.', 'Sé que ahí también duele. No nos suelten.'], ['Triste por vocês, que ficaram até o fim.', 'Sad for you, who stayed until the end.', 'Triste por ustedes, que se quedaron hasta el final.']]
    }
  },
  zebra: {
    ask: [['Pouca gente apostava em vocês contra {team}. E agora?', 'Few people had you beating {team}. What now?', 'Pocos creían en ustedes contra {team}. ¿Y ahora?'], ['Vocês derrubaram {team}, bem acima no ranking. Foi surpresa?', 'You took down {team}, far above you in the ranking. A surprise?', 'Tumbaron a {team}, muy arriba en el ranking. ¿Fue sorpresa?']],
    say: {
      provocador: [['Surpresa só para quem não assiste a gente.', 'Only a surprise if you do not watch us.', 'Sorpresa solo para quien no nos mira.'], ['Ranking não dá tiro.', 'Rankings do not shoot.', 'El ranking no dispara.']],
      time: [['A gente treinou exatamente para esse jogo.', 'We practiced for exactly this match.', 'Entrenamos justo para este partido.'], ['Aqui todo mundo acreditou desde o pistol.', 'Everyone here believed from the pistol round on.', 'Acá todos creyeron desde la pistola.']],
      torcida: [['Quem acreditou na gente merece essa festa.', 'Those who believed in us deserve this party.', 'Quien creyó en nosotros merece esta fiesta.'], ['Pode gritar aí, que hoje é dia.', 'Go on and shout, today is the day.', 'Griten nomás, que hoy es el día.']]
    }
  },
  susto: {
    ask: [['{team} está bem abaixo no ranking. Faltou respeito ao jogo?', '{team} sit far below you in the ranking. Did you underestimate them?', '{team} está muy abajo en el ranking. ¿Faltó respeto al partido?'], ['Vocês eram favoritos contra {team}. O que deu errado?', 'You were favorites against {team}. What went wrong?', 'Eran favoritos contra {team}. ¿Qué salió mal?']],
    say: {
      humilde: [['Respeito teve. Faltou jogar bem.', 'We respected them. We just did not play well.', 'Respeto hubo. Faltó jugar bien.'], ['Favorito não ganha antes da hora. Mérito deles.', 'Favorites do not win in advance. Credit to them.', 'El favorito no gana antes de tiempo. Mérito de ellos.']],
      time: [['Ninguém aqui vai apontar o dedo. A gente resolve dentro.', 'Nobody here is pointing fingers. We sort it out inside.', 'Nadie acá va a señalar. Lo resolvemos adentro.'], ['Eu puxo a responsabilidade. O time é melhor do que isso.', 'I take responsibility. This team is better than that.', 'Asumo la responsabilidad. El equipo es mejor que eso.']],
      torcida: [['A cobrança é justa. Vocês merecem mais.', 'The criticism is fair. You deserve more.', 'El reclamo es justo. Merecen más.'], ['Pode cobrar, mas fica com a gente.', 'Be hard on us, but stay with us.', 'Reclamen, pero quédense con nosotros.']]
    }
  },
  virada: {
    ask: [['Vocês perderam o primeiro mapa e viraram contra {team}. O que mudou?', 'You lost the first map and came back against {team}. What changed?', 'Perdieron el primer mapa y lo dieron vuelta contra {team}. ¿Qué cambió?'], ['Que virada contra {team}. Como foi a conversa entre os mapas?', 'What a comeback against {team}. What was said between maps?', 'Qué remontada contra {team}. ¿Qué se dijo entre mapas?']],
    say: {
      time: [['Ninguém baixou a cabeça. Foi isso.', 'Nobody put their head down. That was it.', 'Nadie bajó la cabeza. Fue eso.'], ['A gente respirou e voltou para o básico.', 'We took a breath and went back to basics.', 'Respiramos y volvimos a lo básico.']],
      confiante: [['Eu sabia que o segundo mapa era nosso.', 'I knew the second map was ours.', 'Sabía que el segundo mapa era nuestro.'], ['Primeiro mapa não ganha série.', 'The first map does not win a series.', 'El primer mapa no gana la serie.']],
      torcida: [['Quem não desligou no primeiro mapa se deu bem.', 'Good thing you did not turn it off after map one.', 'Bien por los que no apagaron en el primer mapa.'], ['Deu para sentir a força de vocês na virada.', 'We felt your energy in that comeback.', 'Sentimos su fuerza en la remontada.']]
    }
  },
  apagao: {
    ask: [['Vocês ganharam o primeiro mapa e {team} virou. O que aconteceu?', 'You won the first map and {team} came back. What happened?', 'Ganaron el primer mapa y {team} lo dio vuelta. ¿Qué pasó?'], ['A série estava na mão contra {team}. Onde escapou?', 'You had the series against {team}. Where did it slip?', 'Tenían la serie contra {team}. ¿Dónde se escapó?']],
    say: {
      humilde: [['Eles ajustaram e a gente demorou para responder.', 'They adjusted and we were slow to answer.', 'Ellos ajustaron y tardamos en responder.'], ['A gente parou de jogar cedo demais.', 'We stopped playing too early.', 'Dejamos de jugar demasiado pronto.']],
      time: [['Não foi um jogador, foi o time inteiro. Eu incluso.', 'It was not one player, it was all of us. Me included.', 'No fue un jugador, fue todo el equipo. Yo incluido.'], ['Essa doeu, mas o vestiário continua junto.', 'That one hurt, but we are still together.', 'Esta dolió, pero seguimos juntos.']],
      torcida: [['Sei a raiva que dá. A gente sente igual.', 'I know how angry you are. So are we.', 'Sé la bronca que da. Sentimos lo mismo.'], ['Vocês fizeram a parte de vocês. Faltou a nossa.', 'You did your part. We did not do ours.', 'Ustedes hicieron su parte. Faltó la nuestra.']]
    }
  },
  craque: {
    ask: [['Rating {rating} contra {team}. Foi o seu melhor jogo aqui?', 'A {rating} rating against {team}. Your best match here?', 'Rating {rating} contra {team}. ¿Tu mejor partido acá?'], ['Você carregou o jogo contra {team}, com rating {rating}. De onde veio isso?', 'You took over against {team} with a {rating} rating. Where did that come from?', 'Te cargaste el partido contra {team}, con rating {rating}. ¿De dónde salió eso?'], ['Melhor em campo contra {team}, rating {rating}. Dá para manter esse nível?', 'Best on the server against {team}, {rating} rating. Can you keep this up?', 'El mejor contra {team}, rating {rating}. ¿Puedes mantener este nivel?']],
    say: {
      confiante: [['Eu me preparei para jogar assim.', 'I prepared to play like this.', 'Me preparé para jugar así.'], ['Quando a mira encaixa, pode mandar qualquer um.', 'When my aim is on, bring anyone.', 'Cuando la mira entra, que venga cualquiera.'], ['Dá. E ainda tenho mais para mostrar.', 'I can. And I have more to show.', 'Puedo. Y todavía tengo más para mostrar.']],
      time: [['O time abriu o espaço. Eu só terminei.', 'The team made the space. I just finished.', 'El equipo abrió el espacio. Yo solo terminé.'], ['Número bom é fácil com esses quatro do lado.', 'Good numbers are easy next to these four.', 'Los números salen fácil con estos cuatro al lado.'], ['Com esse time do lado, dá sim.', 'With this team next to me, yes.', 'Con este equipo al lado, sí.']],
      provocador: [['Podiam ter estudado um pouco mais.', 'They could have studied a bit more.', 'Podrían haber estudiado un poco más.'], ['Pergunta para eles como foi do outro lado.', 'Ask them how it was on the other side.', 'Pregúntenles cómo fue del otro lado.'], ['Quem vem depois já pode ir se preocupando.', 'Whoever is next can start worrying.', 'El que sigue ya se puede ir preocupando.']]
    }
  },
  apagado: {
    ask: [['Noite difícil, rating {rating} contra {team}. O que pesou para você?', 'A tough one, {rating} rating against {team}. What went wrong for you?', 'Noche difícil, rating {rating} contra {team}. ¿Qué te pesó?'], ['Você não apareceu tanto contra {team}. Está tudo bem?', 'We did not see much of you against {team}. Is everything fine?', 'No apareciste tanto contra {team}. ¿Está todo bien?']],
    say: {
      humilde: [['Joguei mal. Não tem outra palavra.', 'I played badly. There is no other word.', 'Jugué mal. No hay otra palabra.'], ['Dia ruim acontece. Amanhã eu volto.', 'Bad days happen. I will be back tomorrow.', 'Los días malos pasan. Mañana vuelvo.']],
      confiante: [['Um jogo não muda quem eu sou.', 'One match does not change who I am.', 'Un partido no cambia quién soy.'], ['Guarda essa pergunta para o próximo jogo.', 'Save that question for the next match.', 'Guarda esa pregunta para el próximo partido.']],
      torcida: [['Devo um jogo bom para vocês, e ele vem.', 'I owe you a good match, and it is coming.', 'Les debo un buen partido, y va a llegar.'], ['Li as mensagens. Obrigado pela força.', 'I read the messages. Thanks for the support.', 'Leí los mensajes. Gracias por el apoyo.']]
    }
  },
  atropelo: {
    ask: [['Foi {score} sem sustos contra {team}. Esperavam tanta facilidade?', 'A comfortable {score} over {team}. Did you expect it to be that easy?', 'Fue {score} sin sustos contra {team}. ¿Esperaban tanta facilidad?'], ['{team} quase não respirou hoje. Esse é o nível de vocês?', '{team} could barely breathe today. Is this your level?', '{team} casi no respiró hoy. ¿Este es su nivel?']],
    say: {
      humilde: [['O placar engana. Deu trabalho.', 'The score is misleading. It was hard work.', 'El marcador engaña. Costó.'], ['Hoje encaixou. O próximo começa do zero.', 'It clicked today. The next one starts from zero.', 'Hoy encajó. El próximo empieza de cero.']],
      confiante: [['Esse é o nosso nível. Pode se acostumar.', 'This is our level. Get used to it.', 'Este es nuestro nivel. Acostúmbrense.'], ['Jogando assim, é difícil parar a gente.', 'Playing like this, we are hard to stop.', 'Jugando así es difícil pararnos.']],
      provocador: [['Pensei que ia ser mais difícil.', 'I thought it would be harder.', 'Pensé que iba a ser más difícil.'], ['Deu até para jantar cedo.', 'We even get an early dinner.', 'Hasta da para cenar temprano.']]
    }
  },
  surra: {
    ask: [['{score} pesado para {team}. O time sentiu?', 'A heavy {score} loss to {team}. Did it hit the team?', '{score} duro ante {team}. ¿El equipo lo sintió?'], ['{team} dominou do começo ao fim. Como levanta depois disso?', '{team} dominated from start to finish. How do you get back up?', '{team} dominó de principio a fin. ¿Cómo se levantan?']],
    say: {
      humilde: [['Fomos dominados. É assumir e estudar.', 'We were dominated. We own it and study.', 'Nos dominaron. Hay que asumirlo y estudiar.'], ['Hoje nada funcionou. Mérito deles.', 'Nothing worked today. Credit to them.', 'Hoy no funcionó nada. Mérito de ellos.']],
      time: [['Já passamos por pior. Esse time sabe voltar.', 'We have been through worse. This team knows how to come back.', 'Pasamos por peores. Este equipo sabe volver.'], ['Ninguém aqui desistiu de ninguém.', 'Nobody here has given up on anybody.', 'Acá nadie dejó de creer en nadie.']],
      torcida: [['Vocês mereciam ver um jogo melhor.', 'You deserved to watch a better match.', 'Merecían ver un partido mejor.'], ['Obrigado a quem ficou até o último round.', 'Thanks to everyone who stayed until the last round.', 'Gracias a los que se quedaron hasta el último round.']]
    }
  },
  apertado: {
    ask: [['Só decidiu no último mapa contra {team}. Como fica o coração?', 'It went to the last map against {team}. How is your heart?', 'Se definió en el último mapa contra {team}. ¿Cómo está el corazón?'], ['Foi {score} no sufoco contra {team}. O que segurou o time?', 'A tight {score} against {team}. What held the team together?', 'Fue {score} sufrido contra {team}. ¿Qué sostuvo al equipo?']],
    say: {
      time: [['A confiança um no outro. Só isso.', 'Trust in each other. That is all.', 'La confianza entre nosotros. Solo eso.'], ['A gente sofre junto e ganha junto.', 'We suffer together and we win together.', 'Sufrimos juntos y ganamos juntos.']],
      confiante: [['Mapa decisivo é onde a gente cresce.', 'Deciders are where we grow.', 'En el mapa decisivo crecemos.'], ['Pressão? Eu gosto.', 'Pressure? I like it.', '¿Presión? Me gusta.']],
      torcida: [['Desculpa o susto, galera. Mas valeu a pena.', 'Sorry for the scare, everyone. Worth it though.', 'Perdón por el susto, gente. Pero valió la pena.'], ['Sei que vocês sofreram junto. Obrigado.', 'I know you suffered with us. Thank you.', 'Sé que sufrieron con nosotros. Gracias.']]
    }
  },
  detalhe: {
    ask: [['Escapou no último mapa contra {team}. Foi detalhe?', 'It slipped away on the last map against {team}. Small details?', 'Se escapó en el último mapa contra {team}. ¿Fue un detalle?'], ['Tão perto contra {team}. O que fica desse jogo?', 'So close against {team}. What stays with you?', 'Tan cerca contra {team}. ¿Qué queda de este partido?']],
    say: {
      humilde: [['Foi no detalhe, e o detalhe foi deles.', 'It was in the details, and they got them.', 'Fue por detalles, y los detalles fueron de ellos.'], ['Faltou calma no fim. Vamos treinar isso.', 'We lacked calm at the end. We will work on it.', 'Faltó calma al final. Vamos a entrenarlo.']],
      confiante: [['Se tiver revanche, a gente ganha.', 'If there is a rematch, we win.', 'Si hay revancha, ganamos.'], ['Ficou provado que a gente aguenta qualquer um.', 'We proved we can go toe to toe with anyone.', 'Quedó claro que aguantamos a cualquiera.']],
      torcida: [['Faltou pouco, galera. Fica com a gente.', 'So close, everyone. Stay with us.', 'Faltó poco, gente. Quédense con nosotros.'], ['Vocês empurraram até o fim. A gente viu.', 'You pushed us to the end. We noticed.', 'Empujaron hasta el final. Lo vimos.']]
    }
  },
  galera: {
    ask: [['{crowd} fez barulho o jogo inteiro contra {team}. O que você diz para ela?', '{crowd} made noise all match against {team}. What do you say to them?', '{crowd} hizo ruido todo el partido contra {team}. ¿Qué le dices?'], ['{crowd} vive cada round com vocês. Isso ajuda ou pesa?', '{crowd} live every round with you. Does that help or weigh on you?', '{crowd} vive cada round con ustedes. ¿Ayuda o pesa?'], ['As redes não param de falar de você depois de {team}. Deixa um recado?', 'Social media will not stop talking about you after {team}. Any message?', 'Las redes no paran de hablar de ti después de {team}. ¿Un mensaje?']],
    say: {
      torcida: [['Vocês são o sexto jogador. Obrigado de verdade.', 'You are our sixth player. Thank you, truly.', 'Son el sexto jugador. Gracias de verdad.'], ['Ajuda demais. Ninguém torce como vocês.', 'It helps a lot. Nobody cheers like you do.', 'Ayuda muchísimo. Nadie alienta como ustedes.'], ['Li muita coisa bonita. Isso aqui é por vocês.', 'I read a lot of kind words. This is for you.', 'Leí cosas muy lindas. Esto es por ustedes.']],
      confiante: [['Pode continuar, que ainda tem muito jogo.', 'Keep going, there is a lot left to play.', 'Sigan así, que queda mucho por jugar.'], ['Peso nenhum. Eu jogo melhor com barulho.', 'No weight at all. I play better with noise.', 'Ningún peso. Juego mejor con ruido.'], ['Guarda um pouco para a final.', 'Save some of it for the final.', 'Guarden un poco para la final.']],
      humilde: [['A gente só tenta merecer esse carinho.', 'We just try to deserve that love.', 'Solo intentamos merecer ese cariño.'], ['É responsabilidade. A gente trata com respeito.', 'It is a responsibility. We treat it with respect.', 'Es una responsabilidad. La tratamos con respeto.'], ['Obrigado, mas ainda não ganhamos nada.', 'Thank you, but we have not won anything yet.', 'Gracias, pero todavía no ganamos nada.']]
    }
  },
  galeraDerrota: {
    ask: [['{crowd} ficou até o fim, mesmo na derrota para {team}. O que você diz para ela?', '{crowd} stayed to the end, even in the loss to {team}. What do you say to them?', '{crowd} se quedó hasta el final, incluso en la derrota ante {team}. ¿Qué le dices?'], ['{crowd} está cobrando depois da derrota para {team}. É justo?', '{crowd} are demanding answers after the loss to {team}. Is it fair?', '{crowd} exige respuestas tras la derrota ante {team}. ¿Es justo?']],
    say: {
      torcida: [['Não desiste da gente. A gente vai devolver.', 'Do not give up on us. We will pay you back.', 'No nos abandonen. Se lo vamos a devolver.'], ['É justo. Quem ama cobra.', 'It is fair. You are hard on those you love.', 'Es justo. Quien ama exige.']],
      time: [['Cobra de mim. O time está trabalhando.', 'Blame me. The team is working.', 'Exíjanme a mí. El equipo está trabajando.'], ['Aqui dentro a gente se cobra mais ainda.', 'We are even harder on ourselves in here.', 'Acá adentro nos exigimos aún más.']],
      provocador: [['Na vitória todo mundo é fã, né?', 'Everybody is a fan when we win, right?', 'Cuando ganamos todos son fans, ¿no?'], ['Quem só aparece para reclamar pode desligar.', 'If you only show up to complain, turn it off.', 'El que solo aparece para quejarse puede apagar.']]
    }
  },
  stage: {
    ask: [['Vaga garantida no próximo stage. Qual é o clima?', 'You are through to the next stage. What is the mood?', 'Clasificados al próximo stage. ¿Cómo es el ambiente?'], ['Mais um stage para trás. Até onde vocês vão?', 'Another stage behind you. How far can you go?', 'Otro stage superado. ¿Hasta dónde llegan?']],
    say: {
      humilde: [['Clima bom, mas ninguém ganhou nada ainda.', 'Good mood, but nobody has won anything yet.', 'Buen ambiente, pero todavía no ganamos nada.'], ['Um jogo de cada vez. Agora fica mais difícil.', 'One match at a time. It gets harder now.', 'Un partido a la vez. Ahora se pone más difícil.']],
      confiante: [['A gente veio para ir longe.', 'We came here to go far.', 'Vinimos para llegar lejos.'], ['Até o último dia, se depender de mim.', 'To the very last day, if it is up to me.', 'Hasta el último día, si depende de mí.']],
      torcida: [['Pode remarcar o compromisso, que tem mais jogo.', 'Clear your schedule, there are more matches.', 'Cancelen los planes, que hay más partidos.'], ['Vem com a gente, que ainda tem chão.', 'Come with us, there is still a way to go.', 'Vengan con nosotros, que falta camino.']]
    }
  }
};

const LABEL: Record<ZoneTone, Text> = {
  humilde: ['Humilde', 'Humble', 'Humilde'], confiante: ['Confiante', 'Confident', 'Confiado'], provocador: ['Provocador', 'Cocky', 'Provocador'],
  time: ['Defende o time', 'Backs the team', 'Defiende al equipo'], torcida: ['Fala com a torcida', 'Speaks to the fans', 'Le habla a la hinchada']
};
const HINT: Record<ZoneTone, Text> = {
  humilde: ['A reputação sobe um pouco.', 'Your reputation goes up a little.', 'La reputación sube un poco.'],
  confiante: ['Ganha alguns fãs.', 'Wins some fans.', 'Suma algunos fans.'],
  provocador: ['Ganha mais fãs, mas a reputação cai.', 'Wins more fans, but your reputation drops.', 'Suma más fans, pero la reputación baja.'],
  time: ['O elenco fica mais unido.', 'The roster grows closer.', 'El equipo se une más.'],
  torcida: ['Ganha fãs, e mais ainda com torcida grande.', 'Wins fans, even more with a big following.', 'Suma fans, y más con una hinchada grande.']
};
const CROWD: Record<'br' | 'own', Text> = { br: ['A torcida brasileira', 'The Brazilian fans', 'La hinchada brasileña'], own: ['A sua torcida', 'Your fans', 'Tu hinchada'] };
const say = (text: Text, language: Language) => text[language === 'en' ? 1 : language === 'es' ? 2 : 0];

/** Do que dá para falar dessa série, do mais forte ao mais comum. */
export function zoneTopics(facts: { won: boolean; maps: Array<{ won: boolean; gap: number }>; rating: number; gap: number; crowd: boolean; best?: boolean }): ZoneTopic[] {
  const { won, maps, rating, gap } = facts;
  const long = maps.length >= 3;
  const clean = maps.length >= 2 && maps.every((map) => map.won === won && map.gap >= 5);
  return [
    ...(won && gap >= ZONE.upset ? ['zebra' as const] : []), ...(!won && -gap >= ZONE.upset ? ['susto' as const] : []),
    ...(long && maps[0].won !== won ? [won ? 'virada' as const : 'apagao' as const] : []),
    ...(won && (facts.best || rating >= ZONE.star) ? ['craque' as const] : []), ...(!won && rating > 0 && rating < ZONE.off ? ['apagado' as const] : []),
    ...(clean ? [won ? 'atropelo' as const : 'surra' as const] : []), ...(long ? [won ? 'apertado' as const : 'detalhe' as const] : []),
    ...(facts.crowd ? [won ? 'galera' as const : 'galeraDerrota' as const] : []), won ? 'vitoria' : 'derrota'
  ];
}

const mineOf = (campaign: CampaignMajorState, series: SeriesResult) => (series.teamA.id === campaign.userTeamId ? 'a' as const : series.teamB.id === campaign.userTeamId ? 'b' as const : null);

/** Sorteia a entrevista do jogo que acabou, quando o dia do próximo abre. `before`: as entrevistas deste campeonato. */
export function rollZone(state: PlayerCareerState, campaign: CampaignMajorState, seed: string, before: ZoneTalk[], big: boolean, newStage: boolean): ZoneTalk | null {
  if (state.orgId === 'lan-house') return null;
  const rng = createSeededRng(`${seed}:zona`);
  const roll = rng();
  const played = campaign.run.matches.filter((series) => series.winnerId && mineOf(campaign, series));
  const last = played.at(-1);
  const talk = (topic: ZoneTopic, more: Omit<ZoneTalk, 'topic' | 'pick'>): ZoneTalk => {
    // As versões da pergunta giram: a mesma só volta depois de passar por todas.
    const count = ZONE_SCRIPTS[topic].ask.length;
    const old = before.filter((one) => one.topic === topic).at(-1);
    return { topic, pick: old ? (old.pick + 1) % count : Math.floor(rng() * count), ...more };
  };
  const called = roll < pressChance(state, big);
  if (!last) return newStage && called ? talk('stage', { won: true }) : null;
  const side = mineOf(campaign, last)!;
  const won = last.winnerId === campaign.userTeamId;
  const rival = side === 'a' ? last.teamB : last.teamA;
  const ranks = new Map(teamRanking(state).map((team) => [team.orgId, team.rank]));
  const [us, them] = [ranks.get(state.orgId), ranks.get(rival.id)];
  const lines = aggregatePlayerLines([last]);
  const rating = lines.find((line) => line.playerId === `${state.seed}:me`)?.rating ?? 0;
  // O melhor da partida, na vitória, sempre fala.
  const best = won && rating > 0 && lines.every((line) => line.rating <= rating);
  if (!called && !best) return null;
  const maps = last.maps.map((map) => ({ won: (map.scoreA > map.scoreB) === (side === 'a'), gap: Math.abs(map.scoreA - map.scoreB) }));
  const topics = zoneTopics({ won, maps, rating, best, gap: us && them ? us - them : 0, crowd: brazilian(state) || (state.fame ?? 0) >= ZONE.crowd });
  // O mesmo assunto não volta nas duas entrevistas seguintes; o mais forte vem quase sempre, mas não toda vez.
  const recent = before.slice(-2).map((one) => one.topic);
  const fresh = topics.filter((topic) => !recent.includes(topic));
  const list = fresh.length ? fresh : topics.slice(-1);
  const topic = best && list.includes('craque') ? 'craque' : list[rng() < 0.7 ? 0 : Math.floor(rng() * list.length)];
  const [ours, theirs] = side === 'a' ? [last.scoreA, last.scoreB] : [last.scoreB, last.scoreA];
  return talk(topic, { won, team: rival.name, score: `${Math.max(ours, theirs)} a ${Math.min(ours, theirs)}`, rating: rating.toFixed(2) });
}

export interface ZoneView { question: string; won: boolean; answers: Array<{ tone: ZoneTone; label: string; quote: string; hint: string }> }
export function zoneView(state: PlayerCareerState, talk: ZoneTalk, language: Language): ZoneView {
  const script = ZONE_SCRIPTS[talk.topic];
  const score = language === 'pt-BR' ? talk.score : talk.score?.replace(' a ', '-');
  const rating = language === 'en' ? talk.rating : talk.rating?.replace('.', ',');
  const words: Record<string, string | undefined> = { team: talk.team, score, rating, crowd: say(CROWD[brazilian(state) ? 'br' : 'own'], language) };
  return {
    won: talk.won, question: say(script.ask[talk.pick] ?? script.ask[0], language).replace(/\{(\w+)\}/g, (_, key: string) => words[key] ?? ''),
    answers: (Object.entries(script.say) as Array<[ZoneTone, Text[]]>).map(([tone, quotes]) => ({ tone, label: say(LABEL[tone], language), quote: say(quotes[talk.pick] ?? quotes[0], language), hint: say(HINT[tone], language) }))
  };
}
export const zoneQuote = (state: PlayerCareerState, talk: ZoneTalk, language: Language = 'pt-BR'): string | null => zoneView(state, talk, language).answers.find((one) => one.tone === talk.answer)?.quote ?? null;

/** Quanto cada resposta deixa. Pouco por vez, com teto no campeonato: são muitas entrevistas. */
export const ZONE_GAIN: Record<ZoneTone, { fame: number; bond: number; rep: number }> = {
  humilde: { fame: 0.1, bond: 0, rep: 1 }, confiante: { fame: 0.4, bond: 0, rep: 0 }, provocador: { fame: 0.7, bond: 0, rep: -1 }, time: { fame: 0.1, bond: 1, rep: 0 }, torcida: { fame: 0.4, bond: 0, rep: 0 }
};
export const ZONE_CAP = { bond: 2, rep: 3 };
export function zoneGains(state: PlayerCareerState, talks: ZoneTalk[]): { fame: number; bond: number; rep: number } {
  const unit = FAME_UNIT[orgOf(state.orgId, state).level] ?? 100;
  const loved = brazilian(state) || (state.fame ?? 0) >= ZONE.chance[1][0];
  const sum = { fame: 0, bond: 0, rep: 0 };
  for (const { answer } of talks) if (answer) {
    const gain = ZONE_GAIN[answer];
    sum.fame += gain.fame * (answer === 'torcida' && loved ? 1.5 : 1); sum.bond += gain.bond; sum.rep += gain.rep;
  }
  return { fame: Math.round(sum.fame * unit), bond: Math.min(ZONE_CAP.bond, sum.bond), rep: Math.max(-ZONE_CAP.rep, Math.min(ZONE_CAP.rep, sum.rep)) };
}
