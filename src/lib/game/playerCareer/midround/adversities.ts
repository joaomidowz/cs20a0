// src/lib/game/playerCareer/midround/adversities.ts
// O que está acontecendo no round quando ele para: as situações novas, montadas com a cena (scene.ts). Cada uma diz quando
// é verdade, quais jogadas cabem e como contar nas 3 línguas. `dead` é a versão para o IGL que já caiu.
import type { MapSide } from '../../types';
import type { MomentKind } from './facts';
import type { MoveContext, MoveId, Say } from './moves';

export interface Adversity {
  side: MapSide | '*';
  kinds: MomentKind[];
  when: (context: MoveContext) => boolean;
  moves: MoveId[];
  say: Say[];
  dead?: Say[];
  /** Quanto mais específica, mais chance de aparecer (1 = comum). */
  weight?: number;
  /** Quantas opções (3; no gap, 2). */
  options?: 2;
  /** A jogada que a frase promete: sempre é uma das opções. */
  must?: MoveId;
  /** As opções são lugares para pickar, e "só cravar". */
  spots?: boolean;
  /** Coisa que dá errado por falta de entrosamento. */
  clumsy?: boolean;
}

const KIND: Record<string, MomentKind> = { o: 'open', m: 'mid', c: 'clock', p: 'planted' };
const row = (side: 't' | 'c' | '*', kinds: string, moves: string, when: Adversity['when'], say: Say[], more: Pick<Adversity, 'dead' | 'weight' | 'clumsy' | 'options' | 'spots' | 'must'> = {}): Adversity => ({
  side: side === 'c' ? 'ct' : side, kinds: [...kinds].map((letter) => KIND[letter]), moves: moves.split(' ') as MoveId[], when, say, ...more
});

const RETAKE = 'retake divide smokeC4 flashparc ouvir guardaNade fakeC4 ninja muda abre flashabre avanca smokefecha molo defusa';
const AFTER = 'cruzado flashparc passa guardaNade ouvir abre avanca segura relogio recua molo';
const armed = ({ f }: MoveContext) => f.gunPrice >= 1000;
const onSite = ({ s }: MoveContext) => s.zone === s.site;
const early = ({ f }: MoveContext) => f.second <= 45 && f.us >= 4 && f.them >= 4;
const calm = ({ f }: MoveContext) => f.us === 5 && f.them === 5;

const mateHasFlash = ({ f, s }: MoveContext) => f.us >= 2 && s.team.filter((nade) => nade === 'F').length > s.mine.filter((nade) => nade === 'F').length;

export const ADVERSITIES = {
  // ── Padrão TR e exec ──────────────────────────────────────────────────────────────────────────────────────────────
  default_tr: row('t', 'o', 'pegaarea flashparc ouvir guardaNade muda abre avanca segura', ({ f }) => f.us >= 4 && f.them >= 4 && f.left >= 55, [
    ['Padrão TR. Você está {p:em} e o time ainda não escolheu o bomb.', "T default. You're {p:em} and the team hasn't picked a site yet.", 'Default TR. Estás {p:em} y el equipo todavía no eligió bomb.'],
    ['Round aberto, time espalhado. O seu espaço é {p:em}.', 'Slow default, everyone spread out. Your spot is {p:em}.', 'Ronda lenta, equipo repartido. Tu zona es {p:em}.']]),
  sem_info: row('*', 'o', 'reagrupa sincro ouvir flanco abre avanca segura', (c) => calm(c) && c.f.second >= 16, [
    ['Ninguém viu ninguém ainda. Você está {p:em}.', "Nobody has seen anyone yet. You're {p:em}.", 'Nadie vio a nadie todavía. Estás {p:em}.'],
    ['Round quieto, cinco contra cinco, e zero info. Você está {p:em}.', "Quiet round, five on five, no info at all. You're {p:em}.", 'Ronda callada, cinco contra cinco, sin info. Estás {p:em}.']]),
  contato: row('*', 'o', 'rota reagrupa muda ouvir abre avanca segura recua', ({ f }) => f.us >= 4 && f.them >= 4, [
    ['Primeiro contato {p:em}. Eles sabem que tem gente aí.', 'First contact {p:em}. They know someone is there.', 'Primer contacto {p:em}. Saben que hay alguien ahí.'],
    ['Trocaram tiro com você {p:em} e ninguém caiu nessa.', 'You traded shots {p:em} and nobody dropped.', 'Hubo tiros contigo {p:em} y nadie cayó en esa.']]),
  util_cedo: row('*', 'om', 'vira rota junto ouvir muda avanca abre segura', ({ f, s }) => s.theirNades && f.theirBuy === 'full' && f.us >= 2 && f.them >= 3 && f.left >= 45 && f.second >= 25, [
    ['Eles já gastaram quase toda a utilitária. Você está {p:em}.', "They've burned most of their utility already. You're {p:em}.", 'Ya gastaron casi toda la utilidad. Estás {p:em}.'],
    ['Duas smokes e uma molotov deles, cedo demais, e você {p:em}.', 'Two smokes and a molly from them, way too early. You are {p:em}.', 'Dos smokes y una molo de ellos, muy temprano. Estás {p:em}.']]),
  sem_smoke: row('t', 'mc', 'junto divide flashparc barulho muda abre avanca segura', ({ f, s }) => f.us >= 2 && f.ourBuy === 'full' && !s.team.includes('S'), [
    ['O time ficou sem smoke. O {site} está todo aberto.', 'The team is out of smokes. {site} is wide open.', 'El equipo se quedó sin smokes. {site} está todo abierto.'],
    ['Acabaram as smokes, e vocês ainda precisam entrar no {site}.', 'No smokes left and you still need to get into {site}.', 'No quedan smokes y todavía hay que entrar a {site}.']]),
  exec_chamada: row('t', 'omc', 'exec flashparc guardaNade corta avanca flashabre segura', (c) => c.f.us >= 3 && c.s.mine.length > 0 && onSite(c) && c.f.left <= 85, [
    ['A exec do {site} vai sair e você está {p:em}.', "The {site} execute is on and you're {p:em}.", 'Sale la exec de {site} y estás {p:em}.'],
    ['O time está pronto para a exec do {site}. Você ainda tem {mine}.', 'The team is set for the {site} execute. You still have {mine}.', 'El equipo está listo para la exec de {site}. Todavía tienes {mine}.']], { weight: 1.5 }),
  exec_travou: row('t', 'omc', 'exec vira reagrupa flashparc muda guardaNade avanca flashabre segura smokefecha salva', (c) => c.f.us >= 2 && c.f.us < 5 && c.f.them >= 2 && c.f.last === 'them' && onSite(c), [
    ['A exec do {site} travou {p:em}, e vocês já perderam gente.', 'The {site} execute stalled {p:em} and you already lost someone.', 'La exec de {site} se trabó {p:em} y ya perdieron gente.'],
    ['Entraram no {site} e pararam no meio do caminho. Você está {p:em}.', "You went for {site} and got stuck halfway. You're {p:em}.", 'Fueron a {site} y se quedaron a mitad de camino. Estás {p:em}.']],
  { weight: 1.5, dead: [['Você caiu e a exec do {site} travou. São {u} contra {v}.', "You're dead and the {site} execute stalled. It's {u} on {v}.", 'Caíste y la exec de {site} se trabó. Son {u} contra {v}.']] }),
  smoke_errada: row('t', 'omc', 'junto vira reagrupa muda ouvir abre flashabre segura', (c) => c.f.us >= 2 && c.f.them >= 2 && c.f.ourBuy !== 'eco' && c.f.ourBuy !== 'pistol' && onSite(c), [
    ['A smoke caiu errada e abriu a linha {q:de}.', 'The smoke landed wrong and left {q} open.', 'La smoke cayó mal y dejó abierto {q}.'],
    ['A smoke da entrada do {site} caiu curta. Dá para ver vocês passando.', 'The {site} smoke landed short. They can see you crossing.', 'La smoke de {site} quedó corta. Se les ve al cruzar.']], { clumsy: true }),
  flash_parceiro: row('*', 'omc', 'reagrupa sincro muda abre avanca segura smokefecha', ({ f }) => f.us >= 2 && f.them >= 2 && f.ourBuy !== 'eco', [
    ['A flash do parceiro pegou em você {p:em}.', 'Your teammate flashed you {p:em}.', 'Tu compañero te flasheó {p:em}.'],
    ['Flash nossa, cegueira sua. Você está {p:em} e quase não enxerga.', "Team flash. You're {p:em} and can barely see.", 'Flash amiga. Estás {p:em} y casi no ves.']], { clumsy: true }),
  dois_entrada: row('t', 'omc', 'reagrupa flashparc muda abre flashabre segura', (c) => c.f.them >= 2 && c.f.left >= 12 && onSite(c), [
    ['Tem dois esperando na entrada do {site}. Você está {p:em}.', "Two of them are waiting at the {site} entrance. You're {p:em}.", 'Hay dos esperando en la entrada de {site}. Estás {p:em}.'],
    ['Dois deles com a mira {p:em}. Um só não passa.', 'Two of them are aiming {p:em}. One player alone won\'t get through.', 'Dos de ellos apuntan {p:em}. Uno solo no pasa.']]),
  entry_caiu: row('t', 'omc', 'junto reagrupa flashparc muda guardaNade avanca abre segura smokefecha', ({ f, s }) => f.us >= 2 && f.last === 'them' && s.fell === 'entry', [
    ['O entry caiu na frente. O próximo da fila é você, {p:em}.', 'Your entry went down. You are next in line, {p:em}.', 'Cayó el entry. El siguiente eres tú, {p:em}.'],
    ['O entry abriu e não voltou. Você está {p:em}.', "Your entry swung and didn't come back. You're {p:em}.", 'El entry abrió y no volvió. Estás {p:em}.']], { weight: 2.5 }),
  tempo_tr: row('t', 'c', 'exec divide junto barulho muda abre avanca planta salva', ({ f }) => f.us >= 2, [
    ['Faltam {l} segundos e a C4 não entrou. Você está {p:em}.', "{l} seconds left and no plant. You're {p:em}.", 'Quedan {l} segundos y no hay plant. Estás {p:em}.'],
    ['O relógio está em {l} segundos, e o {site} ainda é deles.', '{l} seconds on the clock and {site} is still theirs.', 'Quedan {l} segundos y {site} sigue siendo de ellos.']],
  { weight: 2, dead: [['Você caiu. Faltam {l} segundos, {u} contra {v}, e o time espera a call.', "You're dead. {l} seconds left, {u} on {v}, and the team is waiting for the call.", 'Caíste. Quedan {l} segundos, {u} contra {v}, y el equipo espera la call.']] }),
  // ── Defesa CT ─────────────────────────────────────────────────────────────────────────────────────────────────────
  setup_ct: row('c', 'o', 'cruzado rota flashparc ouvir guardaNade abre avanca segura molo smokefecha', (c) => calm(c) && c.f.second <= 22, [
    ['Defesa padrão, começo de round. Você está {p:em}.', "Standard CT setup, start of the round. You're {p:em}.", 'Defensa default, inicio de ronda. Estás {p:em}.'],
    ['Começo de round CT, e a área {p:de} é sua.', 'CT side, round just started, and {p} is yours.', 'Lado CT, empieza la ronda, y {p} es tuyo.']]),
  exec_deles: row('c', 'omc', 'rota flashparc cruzado ouvir passa abre flashabre molo smokefecha recua jogaretake', (c) => c.f.them >= 3 && c.f.second >= 25 && onSite(c) && c.f.theirBuy === 'full', [
    ['A exec deles começou no {site}. Você está {p:em}.', "Their execute is coming on {site}. You're {p:em}.", 'Empezó la exec de ellos en {site}. Estás {p:em}.'],
    ['Caiu smoke e flash no {site}: eles estão vindo. Você está {p:em}.', "Smokes and flashes on {site}: here they come. You're {p:em}.", 'Cayeron smokes y flashes en {site}: vienen. Estás {p:em}.']], { weight: 1.5 }),
  rush: row('c', 'o', 'rota ouvir passa abre flashabre recua molo smokefecha', (c) => c.f.them >= 4 && c.f.second <= 32 && onSite(c), [
    ['Rush no {site}! Você está {p:em}.', "They're rushing {site}! You're {p:em}.", '¡Rush en {site}! Estás {p:em}.'],
    ['Eles vêm correndo para o {site}, e quem está {p:em} é você.', "They're running at {site} and you're the one {p:em}.", 'Vienen corriendo a {site} y el que está {p:em} eres tú.']]),
  perdeu_area: row('c', 'omc', 'flashparc rota guardaNade ouvir flanco abre flashabre recua molo segura', ({ f, s }) => f.us >= 2 && f.them >= 2 && Boolean(s.facing?.who.includes('c')), [
    ['Eles tomaram {e:o}. Você está {p:em}.', "They've taken {e}. You're {p:em}.", 'Tomaron {e}. Estás {p:em}.'],
    ['A área {e:de} agora é deles, e você está logo ali, {p:em}.', '{e} is theirs now, and you are right there, {p:em}.', '{e} ahora es de ellos, y tú estás ahí al lado, {p:em}.']]),
  rotacao_cedo: row('c', 'omc', 'rota ouvir flanco avanca segura smokefecha relogio', (c) => c.f.us >= 2 && c.f.them >= 2 && !onSite(c), [
    ['A rotação saiu cedo demais, e o {site} ficou vazio. Você está {p:em}.', "Someone rotated too early and {site} is empty. You're {p:em}.", 'Rotaron muy temprano y {site} quedó vacío. Estás {p:em}.']], { clumsy: true }),
  fake_deles: row('c', 'omc', 'rota ouvir muda avanca segura', (c) => c.f.us >= 2 && c.f.them >= 3 && c.f.theirBuy === 'full', [
    ['Barulho e granada no {other}, mas ninguém entrou. Cheiro de fake.', 'Noise and nades on {other}, but nobody went in. Smells like a fake.', 'Ruido y granadas en {other}, pero no entró nadie. Huele a fake.'],
    ['Eles gastaram no {other} e pararam. Você está {p:em}.', "They used utility on {other} and stopped. You're {p:em}.", 'Gastaron en {other} y pararon. Estás {p:em}.']],
  { dead: [['Você caiu. Teve barulho no {other}, e ninguém entrou. O time quer saber se roda.', "You're dead. Noise on {other}, but nobody went in. The team wants to know if they rotate.", 'Caíste. Hubo ruido en {other} y no entró nadie. El equipo pregunta si rota.']] }),
  rival_lento: row('c', 'mco', 'rota cruzado ouvir muda avanca abre segura relogio', ({ f, s }) => f.us >= 2 && f.them >= 3 && s.quiet >= 26, [
    ['Eles estão lentos: faz tempo que ninguém aparece. Você está {p:em}.', "They're playing slow: nobody has shown up in a while. You're {p:em}.", 'Van lentos: hace rato que no aparece nadie. Estás {p:em}.'],
    ['Faltam {l} segundos e eles não fizeram nada ainda. Você está {p:em}.', "{l} seconds left and they haven't done anything. You're {p:em}.", 'Quedan {l} segundos y no hicieron nada todavía. Estás {p:em}.']], { weight: 1.4 }),
  c4_chao_deles: row('c', 'omc', 'cruzado ouvir passa avanca abre segura relogio', ({ s }) => s.bomb === 'down', [
    ['Quem levava a C4 caiu, e ela está no chão. Você está {p:em}.', "Their bomb carrier is dead and the bomb is down. You're {p:em}.", 'Cayó el que llevaba la C4 y está en el suelo. Estás {p:em}.'],
    ['A C4 deles ficou no chão, e eles vão ter que voltar para buscar.', 'Their bomb is on the ground and they have to come back for it.', 'Su C4 quedó en el suelo y van a tener que volver por ella.']], { weight: 2.5 }),
  tempo_ct: row('c', 'c', 'cruzado rota ouvir muda abre avanca relogio segura', () => true, [
    ['Faltam {l} segundos e eles não plantaram. Você está {p:em}.', "{l} seconds left and no plant. You're {p:em}.", 'Quedan {l} segundos y no plantaron. Estás {p:em}.'],
    ['O tempo está com vocês: {l} segundos e nada de C4.', 'Time is on your side: {l} seconds and no bomb down.', 'El tiempo está de su lado: {l} segundos y sin C4.']],
  { weight: 1.6, dead: [['Você caiu. Faltam {l} segundos sem plant, {u} contra {v}.', "You're dead. {l} seconds left, no plant, {u} on {v}.", 'Caíste. Quedan {l} segundos sin plant, {u} contra {v}.']] }),
  // ── Meio do round ─────────────────────────────────────────────────────────────────────────────────────────────────
  c4_chao: row('t', 'mco', 'pegaC4 isca barulho ouvir avanca abre segura smokefecha', ({ f, s }) => s.bomb === 'down' && f.us >= 2, [
    ['A C4 caiu e ninguém pegou ainda. Você está {p:em}.', "The bomb is down and nobody has it yet. You're {p:em}.", 'La C4 está en el suelo y nadie la agarró. Estás {p:em}.'],
    ['Quem levava a C4 morreu. Sem ela, não tem plant.', 'Your bomb carrier died. No bomb, no plant.', 'Murió el que llevaba la C4. Sin ella no hay plant.']],
  { weight: 3, dead: [['Você caiu, e a C4 está no chão. São {u} contra {v}.', "You're dead and the bomb is on the ground. It's {u} on {v}.", 'Caíste y la C4 está en el suelo. Son {u} contra {v}.']] }),
  lurker_caiu: row('t', 'omc', 'junto vira corta muda avanca abre segura planta', ({ f, s }) => f.us >= 2 && f.last === 'them' && s.fell === 'lurker', [
    ['O lurker caiu. Agora eles sabem que não tem ninguém nas costas.', 'Your lurker died. Now they know nobody is behind them.', 'Cayó el lurker. Ahora saben que no hay nadie a sus espaldas.']], { weight: 2.5 }),
  smoke_angulo: row('*', 'omc', 'rota sincro muda ouvir abre avanca segura recua', ({ f, s }) => f.them >= 2 && s.theirNades, [
    ['Smoke deles bem na sua frente. Você está {p:em}.', "Their smoke landed right in front of you. You're {p:em}.", 'Smoke de ellos justo delante. Estás {p:em}.'],
    ['Smokaram o seu ângulo {p:em}. Tem passo do outro lado.', 'They smoked your angle {p:em}. Footsteps on the other side.', 'Smokearon tu ángulo {p:em}. Se oyen pasos del otro lado.']]),
  fogo: row('*', 'omc', 'junto rota muda ouvir avanca abre recua segura', ({ f, s }) => f.them >= 2 && s.theirNades && Boolean(s.near), [
    ['Molotov {p:em}. Você teve que sair.', 'Molly {p:em}. You had to move.', 'Molo {p:em}. Tuviste que salir.'],
    ['Botaram fogo {p:em}, e você saiu correndo para {q:o}.', 'They mollied you {p:em} and you ran to {q}.', 'Te quemaron {p:em} y saliste corriendo hacia {q}.']]),
  vida_baixa: row('*', 'omcp', 'flashparc isca muda ouvir avanca abre segura recua salva', ({ f, s }) => f.myKills >= 1 && s.hp <= 40, [
    ['Você ganhou o duelo e ficou com {hp} de vida, {p:em}.', 'You won the duel but have {hp} HP left, {p:em}.', 'Ganaste el duelo y quedaste con {hp} de vida, {p:em}.'],
    ['{hp} de vida depois da troca de tiro. Você está {p:em}.', "{hp} HP after that fight. You're {p:em}.", '{hp} de vida después del duelo. Estás {p:em}.']], { weight: 4 }),
  descoberto: row('*', 'omcp', 'reagrupa sincro muda ouvir avanca abre recua segura', ({ f }) => f.them >= 2, [
    ['Eles sabem que você está {p:em}.', "They know you're {p:em}.", 'Saben que estás {p:em}.'],
    ['Viram você {p:em} e já devem ter passado a info.', "They spotted you {p:em} and the call must be out already.", 'Te vieron {p:em} y ya deben haber pasado la info.']], { weight: 0.6 }),
  isolado: row('*', 'omc', 'sincro vira barulho ouvir avanca abre segura flanco', (c) => c.f.us >= 2 && !onSite(c), [
    ['Você está sozinho {p:em}. O resto do time está longe.', "You're alone {p:em}. The rest of the team is far away.", 'Estás solo {p:em}. El resto del equipo está lejos.']]),
  preso: row('*', 'omc', 'flashparc isca flanco ouvir avanca abre smokefecha molo segura', ({ f, s }) => f.us >= 2 && f.them >= 2 && Boolean(s.near), [
    ['O seu parceiro ficou preso {q:em}, sem conseguir sair.', 'Your teammate is stuck {q:em} and can\'t get out.', 'Tu compañero quedó atrapado {q:em} y no puede salir.']]),
  cercado: row('*', 'mcp', 'cruzado isca muda ouvir abre avanca segura recua salva', ({ f }) => f.them >= 2, [
    ['Passos dos dois lados. Você está {p:em}.', "Footsteps on both sides. You're {p:em}.", 'Pasos de los dos lados. Estás {p:em}.'],
    ['Eles estão fechando em você, {p:em}, por dois lados.', "They're closing in on you {p:em} from two sides.", 'Te están cerrando {p:em} por dos lados.']], { weight: 0.8 }),
  costas: row('*', 'omcp', 'sincro passa abre segura isca', ({ f }) => f.them >= 2, [
    ['Um deles passou de costas para você, {p:em}.', 'One of them walked past with his back to you, {p:em}.', 'Uno de ellos pasó de espaldas a ti, {p:em}.']], { weight: 0.5 }),
  ouviu_rotacao: row('t', 'omcp', 'sincro cruzado junto corta avanca abre segura', ({ f }) => f.us >= 2 && f.them >= 2, [
    ['Você ouviu dois deles rodando. Você está {p:em}.', "You heard two of them rotating. You're {p:em}.", 'Escuchaste a dos rotando. Estás {p:em}.']]),
  rival_repetiu: row('c', 'om', 'rota cruzado flashparc muda ouvir passa abre avanca segura recua', ({ f, s }) => f.them >= 3 && s.repeats >= 2, [
    ['Terceiro round seguido em que eles jogam o {site}. Você está {p:em}.', "Third round in a row they go {site}. You're {p:em}.", 'Tercera ronda seguida en que juegan {site}. Estás {p:em}.'],
    ['De novo o {site}. Eles não mudaram nada, e você está {p:em}.', "{site} again. They haven't changed a thing, and you're {p:em}.", 'Otra vez {site}. No cambiaron nada, y estás {p:em}.']],
  { weight: 2.5, dead: [['Você caiu, e eles vão de novo no {site}. O time espera a call.', "You're dead and they're going {site} again. The team is waiting for the call.", 'Caíste y van otra vez a {site}. El equipo espera la call.']] }),
  vantagem: row('*', 'omc', 'divide sincro ouvir muda avanca caca segura', ({ f }) => f.us > f.them, [
    ['Vocês têm {u} contra {v}. Você está {p:em}.', "You're up {u} on {v}. You're {p:em}.", 'Van {u} contra {v}. Estás {p:em}.'],
    ['Gente a mais: {u} contra {v}, e o round está na mão de vocês.', 'Man advantage, {u} on {v}. The round is yours to lose.', 'Ventaja numérica, {u} contra {v}. La ronda depende de ustedes.']],
  { dead: [['Você caiu, mas vocês ainda têm {u} contra {v}.', "You're dead, but it's still {u} on {v} for you.", 'Caíste, pero siguen {u} contra {v}.']] }),
  desvantagem: row('*', 'mco', 'reagrupa isca muda flanco abre avanca segura salva salvaTodos', ({ f }) => f.us >= 2 && f.us < f.them, [
    ['Vocês estão {u} contra {v}. Você está {p:em}.', "You're down {u} on {v}. You're {p:em}.", 'Van {u} contra {v}. Estás {p:em}.'],
    ['Gente a menos: {u} contra {v}. Alguém precisa achar uma kill.', 'Man down, {u} on {v}. Someone has to find a kill.', 'Gente de menos, {u} contra {v}. Alguien tiene que encontrar una kill.']],
  { dead: [['Você caiu. São {u} contra {v}, e o time espera a call.', "You're dead. It's {u} on {v} and the team is waiting for the call.", 'Caíste. Son {u} contra {v} y el equipo espera la call.']] }),
  multikill: row('*', 'omcp', 'junto sincro cruzado muda ouvir avanca caca segura recua', ({ f }) => f.myKills >= 2, [
    ['Você já fez {k} neste round. Ainda está {p:em}.', "You've got {k} this round. You're still {p:em}.", 'Llevas {k} en esta ronda. Sigues {p:em}.'],
    ['{k} kills suas no round, e sobraram {v} deles.', '{k} kills for you this round, {v} of them left.', '{k} kills tuyas en la ronda, quedan {v} de ellos.']], { weight: 4 }),
  awp_deles: row('*', 'omcp', 'vira rota flashparc isca muda ouvir abre flashabre segura smokefecha recua retake', ({ f, s }) => f.theirAwp && Boolean(s.facing), [
    ['A AWP deles está {e:em}. Você está {p:em}.', "Their AWP is {e:em}. You're {p:em}.", 'La AWP de ellos está {e:em}. Estás {p:em}.'],
    ['A AWP deles segura a linha {e:de}. Quem passar toma tiro.', 'Their AWP holds the line from {e}. Whoever crosses gets shot.', 'La AWP de ellos cubre la línea {e:de}. El que cruza recibe el tiro.']], { weight: 2 }),
  awp_chao: row('*', 'omc', 'isca flashparc ouvir muda flashabre abre segura pegaArma', ({ f }) => f.awpDown && !f.awp && f.us >= 2, [
    ['A AWP do time ficou no chão, e você está de {gun}.', 'The team AWP is on the ground and you have the {gun}.', 'La AWP del equipo quedó en el suelo y tienes la {gun}.']], { weight: 3 }),
  // ── Com a C4 no chão ──────────────────────────────────────────────────────────────────────────────────────────────
  retake_vant: row('c', 'p', RETAKE, ({ f }) => f.us >= 2 && f.us > f.them, [
    ['C4 no {site}. Vocês são {u} contra {v} no retake. Você chega {p:por}.', "Bomb on {site}. It's {u} on {v} in the retake. You're coming from {p}.", 'C4 en {site}. Son {u} contra {v} en el retake. Llegas {p:por}.'],
    ['Retake no {site} com gente a mais: {u} contra {v}. {kit}', 'Retake on {site} with the numbers: {u} on {v}. {kit}', 'Retake en {site} con ventaja: {u} contra {v}. {kit}']],
  { weight: 3, dead: [['Você caiu. C4 no {site}, e o retake é {u} contra {v}.', "You're dead. Bomb on {site}, and the retake is {u} on {v}.", 'Caíste. C4 en {site} y el retake es {u} contra {v}.']] }),
  retake_igual: row('c', 'p', RETAKE, ({ f }) => f.us >= 2 && f.us === f.them, [
    ['C4 no {site}, {u} contra {v}. {kit}', 'Bomb on {site}, {u} on {v}. {kit}', 'C4 en {site}, {u} contra {v}. {kit}'],
    ['Retake igual no {site}: {u} contra {v}. Você chega {p:por}.', "Even retake on {site}: {u} on {v}. You're coming from {p}.", 'Retake parejo en {site}: {u} contra {v}. Llegas {p:por}.']],
  { weight: 3, dead: [['Você caiu. C4 no {site}, {u} contra {v}, e falta a call.', "You're dead. Bomb on {site}, {u} on {v}, and they need the call.", 'Caíste. C4 en {site}, {u} contra {v}, y falta la call.']] }),
  retake_desv: row('c', 'p', `${RETAKE} salva salvaTodos isca`, ({ f }) => f.us >= 2 && f.us < f.them, [
    ['C4 no {site}, e vocês são só {u} contra {v}. {kit}', "Bomb on {site} and it's only {u} of you on {v}. {kit}", 'C4 en {site} y son solo {u} contra {v}. {kit}'],
    ['Retake com gente a menos, {u} contra {v}. Você chega {p:por}.', "Outnumbered retake, {u} on {v}. You're coming from {p}.", 'Retake con menos gente, {u} contra {v}. Llegas {p:por}.']],
  { weight: 3, dead: [['Você caiu. C4 no {site}, {u} contra {v}. Tentar ou guardar?', "You're dead. Bomb on {site}, {u} on {v}. Go for it or save?", 'Caíste. C4 en {site}, {u} contra {v}. ¿Intentar o guardar?']] }),
  kit_chao: row('c', 'p', 'retake ouvir fakeC4 abre avanca pegaKit defusa salva', ({ f, s }) => s.kitDown && !f.defuser && !s.mateKit, [
    ['C4 no {site} e ninguém vivo tem kit. O último ficou no chão.', 'Bomb on {site} and nobody alive has a kit. The last one is on the ground.', 'C4 en {site} y nadie vivo tiene kit. El último quedó en el suelo.']], { weight: 4 }),
  pos_vant: row('t', 'p', `${AFTER} caca`, ({ f }) => f.us >= 2 && f.us > f.them, [
    ['C4 plantada no {site}, {u} contra {v}. Você está {p:em}.', "Bomb planted on {site}, {u} on {v}. You're {p:em}.", 'C4 plantada en {site}, {u} contra {v}. Estás {p:em}.'],
    ['Pós-plant no {site} com gente a mais: {u} contra {v}.', 'Post-plant on {site} with the numbers: {u} on {v}.', 'Post-plant en {site} con ventaja: {u} contra {v}.']],
  { weight: 3, dead: [['Você caiu. C4 plantada no {site}, e são {u} contra {v}.', "You're dead. Bomb planted on {site}, and it's {u} on {v}.", 'Caíste. C4 plantada en {site} y son {u} contra {v}.']] }),
  pos_igual: row('t', 'p', `${AFTER} isca`, ({ f }) => f.us >= 2 && f.us <= f.them, [
    ['C4 plantada no {site}, {u} contra {v}. Você está {p:em}.', "Bomb planted on {site}, {u} on {v}. You're {p:em}.", 'C4 plantada en {site}, {u} contra {v}. Estás {p:em}.'],
    ['A C4 explode em {l} segundos, e eles precisam vir. Você está {p:em}.', "The bomb blows in {l} seconds and they have to come. You're {p:em}.", 'La C4 explota en {l} segundos y tienen que venir. Estás {p:em}.']],
  { weight: 3, dead: [['Você caiu. C4 plantada no {site}, {u} contra {v}, {l} segundos.', "You're dead. Bomb planted on {site}, {u} on {v}, {l} seconds.", 'Caíste. C4 plantada en {site}, {u} contra {v}, {l} segundos.']] }),
  plant_ruim: row('t', 'p', 'cruzado isca guardaNade ouvir abre avanca segura molo smokefecha', ({ f }) => f.us >= 2, [
    ['A C4 ficou num lugar ruim no {site}, difícil de ver de longe.', 'The bomb is in a bad spot on {site}, hard to see from far away.', 'La C4 quedó en mal lugar en {site}, difícil de ver de lejos.']]),
  defuse_som: row('t', 'p', 'isca flashparc muda abre avanca molo passa segura', ({ f }) => f.left <= 28, [
    ['Clicaram na C4! Você está {p:em}.', "They're on the bomb! You're {p:em}.", '¡Están tocando la C4! Estás {p:em}.'],
    ['Barulho de defuse no {site}. Pode ser fake. Você está {p:em}.', "Defuse sound on {site}. Could be a fake. You're {p:em}.", 'Se oye el defuse en {site}. Puede ser fake. Estás {p:em}.']], { weight: 1.8 }),
  // ── Clutch, eco e arma ────────────────────────────────────────────────────────────────────────────────────────────
  ultimo: row('*', 'mcp', 'fakeC4 ninja ouvir guardaNade muda flanco passa abre flashabre avanca segura defusa relogio planta salva', ({ f }) => f.us === 1, [
    ['Só sobrou você, contra {v}. Você está {p:em}.', "You're the last one, 1 on {v}. You're {p:em}.", 'Solo quedas tú, contra {v}. Estás {p:em}.'],
    ['Clutch: você contra {v}. O próximo passo é seu, {p:em}.', 'Clutch time: you against {v}. Your move, {p:em}.', 'Clutch: tú contra {v}. Te toca, {p:em}.']], { weight: 6 }),
  anti_eco: row('*', 'omc', 'junto rota sincro ouvir muda avanca abre segura', (c) => c.f.theirBuy === 'eco' && c.f.us <= 4 && armed(c), [
    ['Eles estão no eco e mesmo assim já derrubaram gente. Você está {p:em}.', "They're on an eco and still got kills. You're {p:em}.", 'Están en eco y aun así ya mataron. Estás {p:em}.'],
    ['Eco deles ficando perigoso: {u} contra {v}, e eles querem os rifles.', 'Their eco is getting scary: {u} on {v}, and they want your rifles.', 'El eco de ellos se pone peligroso: {u} contra {v}, y quieren sus rifles.']], { weight: 4 }),
  eco_certo: row('*', 'omc', 'junto cruzado sincro ouvir caca avanca pegaArma segura', (c) => c.f.ourBuy === 'eco' && c.f.us > c.f.them && !armed(c), [
    ['O eco deu certo: {u} contra {v}. Você está de {gun}, {p:em}.', "The eco is working: {u} on {v}. You're on a {gun}, {p:em}.", 'El eco funciona: {u} contra {v}. Tienes la {gun}, {p:em}.']], { weight: 6 }),
  salvando: row('*', 'cp', 'cruzado ouvir caca segura relogio', ({ f }) => f.us - f.them >= 2 && f.them <= 2 && (f.side === 't') === f.planted, [
    ['Eles sumiram. Tem cara de quem vai guardar arma: {u} contra {v}.', "They've vanished. Looks like a save: {u} on {v}.", 'Desaparecieron. Parece que van a guardar: {u} contra {v}.']], { weight: 2 }),

  // ── Picks e gap ───────────────────────────────────────────────────────────────────────────────────────────────────
  onde_pickar: row('*', 'o', 'pick crava', (c) => early(c) && !c.f.awp && armed(c), [
    ['Round {r}. Onde pickar?', 'Round {r}. Where do you peek?', 'Ronda {r}. ¿Dónde pickeas?'],
    ['Começo de round e o time deixou o pick com você. Onde?', 'Round just started and the team gives you the peek. Where?', 'Empieza la ronda y el equipo te deja el pick. ¿Dónde?'],
    ['O time quer um pick antes de decidir o round. Por onde?', 'The team wants a pick before committing. Which way?', 'El equipo quiere un pick antes de decidir la ronda. ¿Por dónde?']], { weight: 3, spots: true }),
  pick_awp: row('*', 'o', 'pick crava', (c) => early(c) && c.f.awp, [
    ['Round {r}, você de AWP. Onde pickar?', 'Round {r} and you have the AWP. Where do you peek?', 'Ronda {r} y tienes la AWP. ¿Dónde pickeas?'],
    ['A AWP está com você e o round acabou de abrir. Qual linha?', 'You have the AWP and the round just opened. Which line?', 'Tienes la AWP y la ronda recién abre. ¿Qué línea?'],
    ['O time espera a sua AWP abrir o round. Por onde?', 'The team is waiting for your AWP to open the round. Which way?', 'El equipo espera que tu AWP abra la ronda. ¿Por dónde?']], { weight: 5, spots: true }),
  flash_pick: row('*', 'om', 'aceita guardaflash abre segura muda', (c) => mateHasFlash(c) && Boolean(c.s.facing), [
    ['O parceiro oferece uma flash para você abrir {e:em}.', 'Your teammate offers a flash so you can swing {e}.', 'Tu compañero te ofrece una flash para abrir {e:em}.'],
    ['Flash pronta na mão do parceiro. É só pedir. Você está {p:em}.', "Your teammate has a flash ready. Just ask. You're {p:em}.", 'Tu compañero tiene la flash lista. Solo pídela. Estás {p:em}.']], { weight: 2, must: 'aceita' }),
  flash_pedida: row('*', 'om', 'flashparc guardaNade flashabre segura', ({ f, s }) => f.us >= 2 && f.them >= 2 && s.mine.includes('F'), [
    ['O parceiro quer pickar e pede a sua flash.', 'Your teammate wants to peek and asks for your flash.', 'Tu compañero quiere pickear y te pide la flash.']], { weight: 1.5, must: 'flashparc' }),
  repick: row('*', 'omc', 'repick sincro reagrupa muda ouvir recua segura', ({ f, s }) => s.fresh && f.us >= 2 && f.them >= 2, [
    ['Caiu um na sua mira. Dá para repickar {e:em}.', 'You dropped one. You can repeek {e}.', 'Mataste a uno. Puedes repickear {e}.'],
    ['Kill sua, e o próximo ainda está {e:em}.', 'You got the kill, and the next one is still {e:em}.', 'Kill tuya, y el siguiente sigue {e:em}.']], { weight: 4, must: 'repick' }),
  gap: row('*', 'omc', 'arrisca naoarrisca', ({ f, s }) => f.us >= 2 && f.them >= 2 && Boolean(s.facing), [
    ['Você ouviu um deles largar {e:o}. Abriu um gap.', 'You heard one of them leave {e}. There is a gap.', 'Escuchaste a uno dejar {e}. Se abrió un hueco.'],
    ['Ninguém olhando {e:o} por uns segundos. Vai ou não vai?', 'Nobody watching {e} for a few seconds. Go or not?', 'Nadie mira {e} por unos segundos. ¿Vas o no?']], { weight: 1.6, options: 2 })
} satisfies Record<string, Adversity>;

export type AdversityId = keyof typeof ADVERSITIES;
export const adversityOf = (id: AdversityId): Adversity => ADVERSITIES[id];
