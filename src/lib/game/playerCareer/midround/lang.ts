// src/lib/game/playerCareer/midround/lang.ts
// As escolhas de round em inglês e espanhol. O motor pensa em português (ids, regras e textos de origem); a tradução
// entra só na saída para a tela. As situações escritas à mão e as falas do round decisivo ficam em situations.<língua>.json, baixados só por quem joga
// naquela língua; os motivos, os fatos e os rótulos ficam aqui.
import type { Language } from '../../types';

type Pair = [en: string, es: string];

export const FIXED: Record<string, Pair> = {
  // Tipo de cada opção
  'Em time': ['Team play', 'En equipo'],
  'Solo, na leitura': ['Solo, by reading', 'Solo, con lectura'],
  'Solo, no duelo': ['Solo, in the duel', 'Solo, al duelo'],
  'Segura': ['Safe', 'Segura'],
  'Guardar': ['Save', 'Guardar'],
  // Resultado
  'Boa escolha': ['Good choice', 'Buena elección'],
  'Escolha razoável': ['Fair choice', 'Elección razonable'],
  'Escolha ruim': ['Bad choice', 'Mala elección'],
  'Era a que mais cabia no momento': ['It was the best fit for the moment', 'Era la que mejor encajaba en el momento'],
  'o time não entrou junto': ["the team didn't go in together", 'el equipo no entró junto'],
  'você se mexeu tarde': ['you moved too late', 'te moviste tarde'],
  'você abriu tarde': ['you peeked too late', 'abriste tarde'],
  'a posição demorou a fechar': ['the position took too long to set', 'la posición tardó en cerrarse'],
  // O que você sabe
  'Seu time': ['Your team', 'Tu equipo'],
  'Time deles': ['Their team', 'Equipo rival'],
  'Se perder este': ['If you lose this one', 'Si pierden esta'],
  'Perdidos seguidos': ['Losses in a row', 'Perdidas seguidas'],
  'Seu comando': ['Your calling', 'Tu mando'],
  'Sua AWP': ['Your AWP', 'Tu AWP'],
  'Sua Mira': ['Your Aim', 'Tu Puntería'],
  'Seu Mental': ['Your Mental', 'Tu Mental'],
  'Seu Clutch': ['Your Clutch', 'Tu Clutch'],
  'Entrosamento': ['Chemistry', 'Química'],
  'Nível deles': ['Their level', 'Nivel de ellos'],
  'Idioma do time': ['Team language', 'Idioma del equipo'],
  'não fala': ["don't speak it", 'no lo hablas'],
  'Cansaço': ['Fatigue', 'Cansancio'],
  'alto': ['high', 'alto'],
  'médio': ['medium', 'medio'],
  'Fase do time': ['Team form', 'Racha del equipo'],
  'alta': ['high', 'alta'],
  'baixa': ['low', 'baja'],
  'Sua fase': ['Your form', 'Tu racha'],
  'boa': ['good', 'buena'],
  'ruim': ['bad', 'mala'],
  // Motivos
  'Com a AWP na mão, o round passa por você': ['With the AWP in hand, the round goes through you', 'Con la AWP en la mano, la ronda pasa por ti'],
  'Abrir o round é o seu papel': ['Opening the round is your job', 'Abrir la ronda es tu papel'],
  'Pegar eles de costas é o seu papel': ['Catching them from behind is your job', 'Cazarlos por la espalda es tu papel'],
  'Dar condição para o time é o seu papel': ['Setting up the team is your job', 'Darle condiciones al equipo es tu papel'],
  'De rifle, você segura a posição': ['With a rifle, you can hold the spot', 'Con rifle, aguantas la posición'],
  'Você estudou o jogo deles': ['You studied their game', 'Estudiaste su juego'],
  'Você ensaiou isto na semana': ['You rehearsed this during the week', 'Ensayaste esto en la semana'],
  'Vocês se entendem bem': ['You understand each other well', 'Se entienden bien'],
  'O entrosamento ainda é fraco': ['The chemistry is still weak', 'La química todavía es floja'],
  'O time está em fase alta': ['The team is in good form', 'El equipo está en buena racha'],
  'O time está em fase baixa': ['The team is in bad form', 'El equipo está en mala racha'],
  'Você comanda bem': ['You call well', 'Mandas bien'],
  'O IGL comanda bem': ['The IGL calls well', 'El IGL manda bien'],
  'Falta comando para coordenar': ['Your calling is not enough to coordinate it', 'Falta mando para coordinar'],
  'O IGL ainda erra na coordenação': ['The IGL still slips when coordinating', 'El IGL todavía falla al coordinar'],
  'Você ainda não fala o idioma do time': ["You don't speak the team's language yet", 'Todavía no hablas el idioma del equipo'],
  'Tem gente viva para coordenar': ['There are players alive to coordinate with', 'Hay gente viva para coordinar'],
  'Não sobrou ninguém para ajudar': ['Nobody is left to help', 'No queda nadie para ayudar'],
  'Só um parceiro vivo': ['Only one teammate alive', 'Solo un compañero vivo'],
  'Seus parceiros são melhores que eles': ['Your teammates are better than them', 'Tus compañeros son mejores que ellos'],
  'Eles são mais fortes no coletivo': ['They are stronger as a team', 'Ellos son más fuertes en equipo'],
  'Sua utilitária está em dia': ['Your utility is sharp', 'Tu utilidad está afinada'],
  'Sua utilitária ainda falha': ['Your utility still lets you down', 'Tu utilidad todavía falla'],
  'Seu Mental está alto': ['Your Mental is high', 'Tu Mental está alto'],
  'Seu Mental ainda balança': ['Your Mental is still shaky', 'Tu Mental todavía tambalea'],
  'Você é bom de clutch': ['You are good in clutches', 'Eres bueno en los clutches'],
  'Clutch não é o seu forte': ['Clutching is not your strength', 'El clutch no es tu fuerte'],
  'Você está em boa fase': ['You are in good form', 'Estás en buena racha'],
  'Você está em fase ruim': ['You are in bad form', 'Estás en mala racha'],
  'O cansaço atrapalha a leitura': ['Fatigue gets in the way of your reads', 'El cansancio estorba la lectura'],
  'Ainda dá tempo de ler': ['There is still time to read', 'Todavía hay tiempo para leer'],
  'Não há tempo para esperar': ['There is no time to wait', 'No hay tiempo para esperar'],
  'Atrás, a informação vale mais': ['When behind, info is worth more', 'Por detrás, la info vale más'],
  'Você é melhor que eles de AWP': ['You are better than them with the AWP', 'Eres mejor que ellos con la AWP'],
  'Sua Mira é melhor que a deles': ['Your Aim is better than theirs', 'Tu Puntería es mejor que la de ellos'],
  'A sua arma não ganha esse duelo': ["Your gun doesn't win this duel", 'Tu arma no gana ese duelo'],
  'De AWP eles levam vantagem': ['They have the edge with the AWP', 'Con la AWP ellos tienen ventaja'],
  'Eles levam vantagem na Mira': ['They have the edge in Aim', 'Ellos tienen ventaja en Puntería'],
  'Você está cansado': ['You are tired', 'Estás cansado'],
  'Atrás, esperar não resolve': ["When behind, waiting doesn't help", 'Por detrás, esperar no resuelve'],
  'Com vantagem, não precisa arriscar': ['With the advantage, no need to gamble', 'Con ventaja, no hace falta arriesgar'],
  'O placar pede risco': ['The score calls for risk', 'El marcador pide riesgo'],
  'Na frente, o risco é de vocês': ['When ahead, the risk is all yours', 'Yendo arriba, el riesgo es de ustedes'],
  'O relógio obriga a agir': ['The clock forces you to act', 'El reloj obliga a actuar'],
  'O relógio já trabalha por vocês': ['The clock is already on your side', 'El reloj ya trabaja para ustedes'],
  'Você ganha o primeiro contato': ['You win first contact', 'Ganas el primer contacto'],
  'O primeiro contato ainda não é o seu forte': ['First contact is not your strength yet', 'El primer contacto todavía no es tu fuerte'],
  'Vocês têm vantagem de gente': ['You have the numbers', 'Tienen ventaja numérica'],
  'Eles têm vantagem de gente': ['They have the numbers', 'Ellos tienen ventaja numérica'],
  'A C4 joga por vocês': ['The C4 is on your side', 'La C4 juega para ustedes'],
  'O tempo joga por vocês': ['Time is on your side', 'El tiempo juega para ustedes'],
  'A C4 está contando contra vocês': ['The C4 is ticking against you', 'La C4 corre en contra de ustedes'],
  'O tempo está contra vocês': ['Time is against you', 'El tiempo está en contra de ustedes'],
  'Você é constante': ['You are consistent', 'Eres constante'],
  'Falta constância no seu jogo': ['Your game lacks consistency', 'Falta constancia en tu juego'],
  'Na frente, o simples resolve': ['When ahead, simple is enough', 'Yendo arriba, lo simple alcanza'],
  'Atrás assim, o simples não basta': ['This far behind, simple is not enough', 'Tan abajo, lo simple no alcanza'],
  'Eles estão no eco': ['They are on eco', 'Ellos están en eco'],
  'Ainda não dá para uma arma boa': ["You can't afford a good gun yet", 'Todavía no alcanza para un arma buena'],
  'Você já tem dinheiro para uma arma boa': ['You already have the money for a good gun', 'Ya tienes dinero para un arma buena'],
  'Eles também estão sem dinheiro': ['They are broke too', 'Ellos también están sin dinero'],
  'O round está quase perdido': ['The round is almost lost', 'La ronda está casi perdida'],
  'O round ainda dá para ganhar': ['The round can still be won', 'La ronda todavía se puede ganar'],
  'As armas de vocês valem o próximo round': ["Your team's guns are worth the next round", 'Las armas del equipo valen la próxima ronda'],
  'Sua arma vale o próximo round': ['Your gun is worth the next round', 'Tu arma vale la próxima ronda'],
  'As armas de vocês são baratas': ["Your team's guns are cheap", 'Las armas del equipo son baratas'],
  'A sua arma é barata': ['Your gun is cheap', 'Tu arma es barata'],
  'TR vivo sem plant não recebe do round': ['A T alive with no plant gets no round money', 'Un TR vivo sin plant no cobra la ronda'],
  // Dinheiro e pausa
  'Mesmo perdendo, o próximo round é compra cheia': ['Even with a loss, the next round is a full buy', 'Aun perdiendo, la próxima ronda es full buy'],
  'Mesmo guardando, ainda falta dinheiro': ['Even if you save, the money falls short', 'Aun guardando, todavía falta dinero'],
  'O dinheiro de agora já dá para brigar': ['The money you have now is enough to fight', 'El dinero de ahora ya alcanza para pelear'],
  'Dá para comprar armas boas': ['You can afford good guns', 'Alcanza para armas buenas'],
  'O dinheiro não dá para rifles': ["The money doesn't cover rifles", 'El dinero no alcanza para rifles'],
  'Dá para brigar sem quebrar o próximo round': ['You can fight without breaking the next round', 'Se puede pelear sin romper la próxima ronda'],
  'Fica no meio: nem arma boa, nem economia': ['It lands in between: no good guns, no savings', 'Queda a medias: ni armas buenas ni ahorro'],
  'A hora é boa: corta o embalo deles': ['Good timing: it cuts their momentum', 'Es buen momento: les corta el impulso'],
  'Fora de hora, a pausa vale pouco': ['At the wrong time, the timeout is worth little', 'A destiempo, la pausa vale poco'],
  // Quantas escolhas são suas
  'Todas': ['All', 'Todas'],
  'Só a decisiva': ['Only the deciding one', 'Solo la decisiva'],
  'Nenhuma': ['None', 'Ninguna'],
  // Tática
  'Você tem saído muito da call, e o time sentiu.': ['You have been leaving the call a lot, and the team felt it.', 'Te sales mucho de la call, y el equipo lo sintió.'],
  'O coach gostou da iniciativa.': ['The coach liked the initiative.', 'Al coach le gustó la iniciativa.'],
  'O coach cobrou a saída da call.': ['The coach called you out for leaving the call.', 'El coach te reclamó por salirte de la call.']
};

type Book = Record<string, string>;
const books: Partial<Record<Language, Book>> = {};

/** Traz as situações na língua de quem joga. Em português não baixa nada. */
export async function loadCallTexts(language: Language): Promise<void> {
  if (language === 'pt-BR' || books[language]) return;
  books[language] = (language === 'en' ? await import('./situations.en.json') : await import('./situations.es.json')).default;
}

/** O texto fixo na língua pedida; sem tradução, sai como veio. */
export const say = (text: string, language: Language = 'pt-BR'): string =>
  language === 'pt-BR' ? text : FIXED[text]?.[language === 'en' ? 0 : 1] ?? books[language]?.[text] ?? text;

/** A frase montada na hora: uma versão por língua. */
export const pickSay = (language: Language, pt: string, en: string, es: string): string => (language === 'en' ? en : language === 'es' ? es : pt);

/** Situação escrita à mão na língua de quem joga: só os textos mudam. */
export const saySituation = <T extends { text: string; alternatives: Array<{ text: string }> }>(situation: T, language: Language = 'pt-BR'): T =>
  language === 'pt-BR' ? situation : { ...situation, text: say(situation.text, language), alternatives: situation.alternatives.map((alternative) => ({ ...alternative, text: say(alternative.text, language) })) };

export const sayMoney = (value: number, language: Language = 'pt-BR'): string => `US$ ${value.toLocaleString(language === 'en' ? 'en-US' : 'pt-BR')}`;
