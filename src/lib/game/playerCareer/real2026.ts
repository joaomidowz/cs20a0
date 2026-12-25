// src/lib/game/playerCareer/real2026.ts
// 2026 como foi. A cena do jogo é a de dezembro de 2026; na primeira temporada de uma carreira nova os elencos voltam no
// tempo e mudam mês a mês até chegar nela, e as trocas viram notícia no mês em que aconteceram. De 2027 em diante quem
// manda é o mundo da carreira. Só fato publicado (a fonte está em cima de cada notícia), nunca frase entre aspas nem boato.
// Vaga sem dono anterior confirmado não volta no tempo, e notícia que não bate com os elencos da carreira não sai.
import { memberNick, memberRoles, pastMember, sceneOrgById, type SceneRosterMember } from './data';

/** A vaga de `now` (o titular de dezembro) e quem jogou nela antes: [nick, último mês]. Em ordem. */
type Slot = [now: string, ...before: Array<[nick: string, until: number]>];
const SLOTS: Record<string, Slot[]> = {
  'falcons-2026': [['karrigan', ['kyxsan', 3]]],
  'faze-clan-2026': [['Neityu', ['karrigan', 3]], ['JBOEN', ['broky', 5]]],
  'aurora-2026': [['kyxsan', ['MAJ3R', 6]], ['Jimpphat', ['soulfly', 6]]],
  'mouz-2026': [['xelex', ['Brollan', 3]], ['PR', ['Jimpphat', 3], ['jL', 6]]],
  'gamerlegion-2026': [['FL4MUS', ['PR', 6]]],
  'g2-2026': [['NertZ', ['malbsMd', 2]], ['r1nkle', ['SunPayus', 5]]],
  'liquid-2026': [['malbsMd', ['NertZ', 2]], ['JT', ['siuhy', 6]], ['Jorko', ['ultimate', 6]]],
  'fut-2026': [['SunPayus', ['cmtry', 9]], ['xfl0ud', ['lauNX', 6]]],
  'heroic-2026': [['Brollan', ['xfl0ud', 6]], ['MartinezSa', ['Alkaren', 6]]],
  'ninjas-in-pyjamas-2026': [['stavn', ['r1nkle', 3]], ['Krimbo', ['Snappi', 8]], ['adamb', ['cairne', 5]]],
  'fnatic-2026': [['cairne', ['KRIMZ', 5]]],
  'astralis-2026': [['siuhy', ['jabbi', 9]]],
  'the-mongolz-2026': [['nin9', ['mzinho', 6], ['tikuak', 9]], ['cobrazera', ['cobrazera', 6], ['DarkMeister', 9]]],
  'bc-game-esports-2026': [['mzinho', ['krazy', 6]], ['Senzu', ['aragornN', 4]], ['asap', ['electroNic', 8]]],
  '100t-2026': [['Gizmy', ['Ag1l', 6]]],
  'gentle-mates-2026': [['Ag1l', ['MartinezSa', 6]]],
  'monte-2026': [['lux', ['Gizmy', 6]]],
  'mibr-2026': [['nqz', ['kl1m', 5]], ['tomaszin', ['brnz4n', 7]]],
  'pain-2026': [['saffee', ['nqz', 3]], ['Rkzinho', ['vsm', 8]], ['gtw', ['piriajr', 8], ['Tatu', 11]]],
  'legacy-2026': [['arT', ['lux', 1]], ['try', ['saadzin', 6]], ['brnz4n', ['n1ssim', 9], ['ksloks', 12]]],
  'imperial-esports-2026': [['saadzin', ['try', 6]]],
  'eternal-fire-2026': [['soulfly', ['br0', 7]]],
  'betclic-apogee-esports-2026': [['Brain47', ['hades', 7], ['ultimate', 10]]],
  'eyeballers-2026': [['KRIMZ', ['bobeksde', 5]]]
};

/** Tier B que fica com um nome inventado enquanto o titular de dezembro jogava em outro time, porque quem estava lá não
 *  foi confirmado: a vaga de n1ssim no 00 Nation e a de krazy na SAW. */
export const FILLED: ReadonlySet<string> = new Set(['00-nation-2026', 'saw-2026']);

const key = (nick: string) => nick.toLowerCase();
const cache = new WeakMap<ReadonlyMap<string, SceneRosterMember[]>, Map<string, Map<string, SceneRosterMember[]>>>();

/** Os elencos da primeira temporada num mês de 2026. `fixed`: times que ficam no elenco de dezembro (o seu, onde a vaga
 *  que você tomou é de alguém dele). */
export function rosters2026(base: Map<string, SceneRosterMember[]>, month: number, fixed: ReadonlySet<string> = new Set()): Map<string, SceneRosterMember[]> {
  const known = cache.get(base) ?? new Map<string, Map<string, SceneRosterMember[]>>();
  cache.set(base, known);
  const id = `${Math.max(1, month)}|${[...fixed].sort().join(',')}`;
  const cached = known.get(id);
  if (cached) return cached;
  const home = new Map<string, { member: SceneRosterMember; orgId: string }>();
  for (const [orgId, roster] of base) for (const member of roster) home.set(key(memberNick(member)), { member, orgId });
  const next = new Map(base);
  /** O que mudou: time e posição -> quem está nela. */
  const placed = new Map<string, { orgId: string; index: number; nick: string }>();
  for (const [orgId, slots] of Object.entries(SLOTS)) {
    const roster = base.get(orgId);
    if (!roster || fixed.has(orgId)) continue;
    for (const [now, ...before] of slots) {
      const index = roster.findIndex((member) => key(memberNick(member)) === key(now));
      const was = before.find(([, until]) => month <= until)?.[0];
      if (index >= 0 && was && key(was) !== key(now)) placed.set(`${orgId}:${index}`, { orgId, index, nick: was });
    }
  }
  // Quem voltou para o time antigo deixou uma vaga em dezembro que ninguém ocupa antes: num time pequeno entra um nome
  // inventado; num grande, a volta não vale, e isso pode desfazer outra. Repete até ninguém estar em dois lugares.
  const holes = new Map<string, { orgId: string; index: number }>();
  for (let changed = true; changed;) {
    changed = false;
    holes.clear();
    for (const [slot, { nick }] of [...placed]) {
      const from = home.get(key(nick));
      if (!from) {
        if (!pastMember(nick)) { placed.delete(slot); changed = true; }
        continue;
      }
      const index = base.get(from.orgId)!.indexOf(from.member);
      if (placed.has(`${from.orgId}:${index}`)) continue;
      if (fixed.has(from.orgId) || ((sceneOrgById.get(from.orgId)?.level ?? 0) < 3 && !FILLED.has(from.orgId))) { placed.delete(slot); changed = true; } else holes.set(`${from.orgId}:${index}`, { orgId: from.orgId, index });
    }
  }
  const put = (orgId: string, index: number, member: SceneRosterMember) => next.set(orgId, next.get(orgId)!.map((other, at) => (at === index ? member : other)));
  for (const { orgId, index, nick } of placed.values()) put(orgId, index, home.get(key(nick))?.member ?? pastMember(nick)!);
  for (const { orgId, index } of holes.values()) {
    const { member } = home.get(key(memberNick(base.get(orgId)![index])))!;
    put(orgId, index, { nick: `${orgId.replace(/-2026.*$/, '').replace(/[^a-z0-9]/g, '').slice(0, 5)}${index + 1}k`, country: member.country, birthDate: null, roles: memberRoles(member), catalogBaseId: null, prospect: null, generated: true, overall: 68 });
  }
  known.set(id, next);
  return next;
}

export interface RealNews {
  id: string;
  month: number;
  orgId: string;
  /** De quem é a foto. */
  nick?: string;
  title: string;
  text: string;
  weight: number;
  /** Quem precisa ter entrado ou saído do time neste mês nesta carreira para a notícia sair. */
  in?: Array<[nick: string, orgId: string]>;
  out?: Array<[nick: string, orgId: string]>;
}

/** As notícias de 2026, em ordem. O comentário de cada uma é a fonte. */
export const REAL_NEWS: RealNews[] = [
  // 2026-01-06, https://esportsinsider.com/2026/01/100-thieves-finalises-cs2-roster-with-dev1ce-signing
  { id: '01-06-device', month: 1, orgId: '100t-2026', nick: 'device', title: 'device é da 100 Thieves', text: 'Sai da Astralis e fecha o elenco da 100 Thieves, que volta ao CS neste ano.', weight: 60 },
  // 2026-01-08, https://www.dust2.us/news/69440/official-astralis-sign-phzy-and-ryu
  { id: '01-08-phzy', month: 1, orgId: 'astralis-2026', nick: 'phzy', title: 'Astralis contrata phzy e ryu', text: 'Os dois chegam no lugar de device e Magisk.', weight: 44 },
  // 2026-01-09, https://pley.gg/cs2-transfers-for-the-2026-season/
  { id: '01-09-blameF', month: 1, orgId: 'big-2026', nick: 'blameF', title: 'blameF troca fnatic por BIG', text: 'A fnatic busca Maden para a vaga.', weight: 40 },
  // 2026-01-09, https://pley.gg/cs2-transfers-for-the-2026-season/
  { id: '01-09-vsm', month: 1, orgId: 'pain-2026', title: 'paiN fecha com vsm e piriajr', text: 'O elenco de 2026 é todo brasileiro.', weight: 50 },
  // 2026-01-13, https://cs2news.com/news/mibr-sign-lnz-venomzera-cs2-roster-rebuild-2026
  { id: '01-13-LNZ', month: 1, orgId: 'mibr-2026', nick: 'LNZ', title: 'MIBR contrata LNZ e venomzera', text: 'LNZ vem da HEROIC, e venomzera, da RED Canids.', weight: 50 },
  // 2026-02-04, https://players.com.ua/en/news/legacy-officially-sign-art-to-replace-lux/
  { id: '02-04-arT', month: 2, orgId: 'legacy-2026', nick: 'arT', title: 'arT é o novo IGL da Legacy', text: 'Sai do Fluxo e entra no lugar de lux, que foi para o banco.', weight: 56, in: [['arT', 'legacy-2026']], out: [['lux', 'legacy-2026']] },
  // 2026-03-13, https://pley.gg/cs2-transfers-for-the-2026-season/
  { id: '03-13-NertZ', month: 3, orgId: 'g2-2026', nick: 'NertZ', title: 'G2 e Liquid trocam jogadores', text: 'NertZ vai para a G2, e malbsMd, para a Liquid.', weight: 62, in: [['NertZ', 'g2-2026'], ['malbsMd', 'liquid-2026']] },
  // 2026-04-15, https://insider-gaming.com/stavn-returns-to-pro-play-as-ninjas-in-pyjamas-awper-replacing-r1nkle/
  { id: '04-15-stavn', month: 4, orgId: 'ninjas-in-pyjamas-2026', nick: 'stavn', title: 'stavn volta a jogar, na NiP', text: 'Entra como AWPer principal no lugar de r1nkle.', weight: 50, in: [['stavn', 'ninjas-in-pyjamas-2026']] },
  // 2026-04-17, https://dotesports.com/counter-strike/news/fallen-retirement-cs2-2026
  { id: '04-17-FalleN', month: 4, orgId: 'furia-2026', nick: 'FalleN', title: 'FalleN anuncia a aposentadoria', text: 'O capitão da FURIA avisou no Brasil, durante o IEM Rio, que pretende parar no fim do ano.', weight: 125 },
  // 2026-04-18, https://www.dust2.us/news/72976/breaking-mouz-add-jl-and-xelex
  { id: '04-18-Brollan', month: 4, orgId: 'mouz-2026', nick: 'xertioN', title: 'MOUZ muda o elenco', text: 'Brollan e Jimpphat vão para o banco. xelex sobe da base, jL chega emprestado da NAVI e xertioN vira o IGL.', weight: 72, in: [['xelex', 'mouz-2026'], ['jL', 'mouz-2026']] },
  // 2026-04-20, https://www.hotspawn.com/counter-strike/news/falcons-sign-karrigan
  { id: '04-20-karrigan', month: 4, orgId: 'falcons-2026', nick: 'karrigan', title: 'karrigan troca FaZe por Falcons', text: 'Assume como IGL. kyxsan perde a vaga.', weight: 90, in: [['karrigan', 'falcons-2026']], out: [['karrigan', 'faze-clan-2026']] },
  // 2026-04-22, https://www.dust2.us/news/75428/official-mibr-announce-nqz-signing
  { id: '04-22-saffee', month: 4, orgId: 'pain-2026', nick: 'saffee', title: 'saffee é o novo AWPer da paiN', text: 'Entra no lugar de nqz.', weight: 50, in: [['saffee', 'pain-2026']], out: [['nqz', 'pain-2026']] },
  // 2026-04-23, https://www.dust2.us/news/73131/official-faze-confirm-neityu-as-stand-in
  { id: '04-23-Neityu', month: 4, orgId: 'faze-clan-2026', nick: 'Neityu', title: 'FaZe chama Neityu', text: 'Vem da ENCE para cobrir a saída de karrigan.', weight: 44, in: [['Neityu', 'faze-clan-2026']] },
  // 2026-06-04, https://fnatic.com/news/krimz-update
  { id: '06-04-KRIMZ', month: 6, orgId: 'fnatic-2026', nick: 'KRIMZ', title: 'KRIMZ sai da fnatic', text: 'Foram quase 12 anos no clube.', weight: 64, out: [['KRIMZ', 'fnatic-2026']] },
  // 2026-06-25, https://www.dust2.us/news/75391/g2-sign-r1nkle-to-replace-sunpayus
  { id: '06-25-r1nkle', month: 6, orgId: 'g2-2026', nick: 'r1nkle', title: 'r1nkle assume a AWP da G2', text: 'SunPayus vai para o banco.', weight: 52, in: [['r1nkle', 'g2-2026']], out: [['SunPayus', 'g2-2026']] },
  // 2026-06-25, https://www.hltv.org/news/44998/summer-2026-rostermania-as-it-happened
  { id: '06-25-broky', month: 6, orgId: 'faze-clan-2026', nick: 'broky', title: 'FaZe coloca broky no banco', text: 'JBOEN chega emprestado da base da BIG até o fim do ano.', weight: 62, in: [['JBOEN', 'faze-clan-2026']], out: [['broky', 'faze-clan-2026']] },
  // 2026-06-26, https://www.hltv.org/news/44998/summer-2026-rostermania-as-it-happened
  { id: '06-26-nqz', month: 6, orgId: 'mibr-2026', nick: 'nqz', title: 'nqz é do MIBR', text: 'Vem da paiN para a vaga de kl1m, que estava emprestado.', weight: 54, in: [['nqz', 'mibr-2026']] },
  // 2026-07-01, https://www.dust2.us/news/75582/jl-officially-leaves-navi-becoming-free-agent
  { id: '07-01-jL', month: 7, orgId: 'natus-vincere-2026', nick: 'jL', title: 'jL deixa a NAVI', text: 'O contrato acabou e ele está livre para assinar com outro time.', weight: 56, out: [['jL', 'mouz-2026']] },
  // 2026-07-01, https://www.hltv.org/news/44998/summer-2026-rostermania-as-it-happened
  { id: '07-01-Gizmy', month: 7, orgId: '100t-2026', nick: 'Gizmy', title: 'Gizmy é o novo IGL da 100 Thieves', text: 'Vem da Monte e entra no lugar de Ag1l.', weight: 42, in: [['Gizmy', '100t-2026']] },
  // 2026-07-07, https://www.dust2.us/news/75753/official-heroic-add-martinezsa-and-brollan
  { id: '07-07-Brollan', month: 7, orgId: 'heroic-2026', nick: 'Brollan', title: 'Brollan é da HEROIC', text: 'Estava no banco da MOUZ desde abril.', weight: 46, in: [['Brollan', 'heroic-2026']] },
  // 2026-07-07, https://www.hltv.org/news/44998/summer-2026-rostermania-as-it-happened
  { id: '07-07-xfl0ud', month: 7, orgId: 'fut-2026', nick: 'xfl0ud', title: 'FUT contrata xfl0ud', text: 'Vem da HEROIC para a vaga de lauNX.', weight: 44, in: [['xfl0ud', 'fut-2026']], out: [['lauNX', 'fut-2026']] },
  // 2026-07-08, https://www.dust2.us/news/75795/official-aurora-complete-kyxsan-signing
  { id: '07-08-kyxsan', month: 7, orgId: 'aurora-2026', nick: 'kyxsan', title: 'Aurora muda com kyxsan e Jimpphat', text: 'kyxsan é o novo IGL. MAJ3R faz uma pausa na carreira, e soulfly perde a vaga.', weight: 70, in: [['kyxsan', 'aurora-2026'], ['Jimpphat', 'aurora-2026']], out: [['MAJ3R', 'aurora-2026']] },
  // 2026-07-09, https://www.hltv.org/news/44998/summer-2026-rostermania-as-it-happened
  { id: '07-09-mzinho', month: 7, orgId: 'bc-game-esports-2026', nick: 'mzinho', title: 'mzinho deixa a The MongolZ', text: 'Assina com a BC.Game.', weight: 58, in: [['mzinho', 'bc-game-esports-2026']], out: [['mzinho', 'the-mongolz-2026']] },
  // 2026-07-12, https://www.hltv.org/news/44998/summer-2026-rostermania-as-it-happened
  { id: '07-12-try', month: 7, orgId: 'legacy-2026', nick: 'try', title: 'Legacy e Imperial trocam de AWPer', text: 'try chega na Legacy, e saadzin vai para a Imperial.', weight: 56, in: [['try', 'legacy-2026'], ['saadzin', 'imperial-esports-2026']] },
  // 2026-07-14, https://www.dust2.us/news/75966/mouz-sign-former-academy-player-pr
  { id: '07-14-PR', month: 7, orgId: 'mouz-2026', nick: 'PR', title: 'PR volta para a MOUZ', text: 'Passou pela base do clube e vem da GamerLegion.', weight: 52, in: [['PR', 'mouz-2026']] },
  // 2026-07-22, https://www.dust2.us/news/76107/official-liquid-announce-jt-signing
  { id: '07-22-JT', month: 7, orgId: 'liquid-2026', nick: 'JT', title: 'JT é o novo IGL da Liquid', text: 'siuhy vai para o banco. Jorko, de 17 anos, assume a AWP.', weight: 58, in: [['JT', 'liquid-2026'], ['Jorko', 'liquid-2026']], out: [['siuhy', 'liquid-2026']] },
  // 2026-08-11, https://insider-gaming.com/faze-sign-neityu-permanent-deal/
  { id: '08-11-Neityu', month: 8, orgId: 'faze-clan-2026', nick: 'Neityu', title: 'Neityu fica na FaZe', text: 'O time comprou o passe dele em definitivo.', weight: 36 },
  // 2026-08-28, https://community.skin.club/en/news/mibr-sign-tomaszin-to-complete-starting-lineup
  { id: '08-28-tomaszin', month: 8, orgId: 'mibr-2026', nick: 'tomaszin', title: 'tomaszin é do MIBR', text: 'O argentino vem da BESTIA. brnz4n vai para o banco.', weight: 52, in: [['tomaszin', 'mibr-2026']], out: [['brnz4n', 'mibr-2026']] },
  // 2026-09-02, https://community.skin.club/en/news/nip-loaned-krimbo-from-big-will-become-the-new-igl
  { id: '09-02-Krimbo', month: 9, orgId: 'ninjas-in-pyjamas-2026', nick: 'Krimbo', title: 'Krimbo assume como IGL da NiP', text: 'Chega emprestado da BIG. Snappi vai para o banco.', weight: 46, in: [['Krimbo', 'ninjas-in-pyjamas-2026']], out: [['Snappi', 'ninjas-in-pyjamas-2026']] },
  // 2026-09-04, https://esports.ru/counter-strike-2/news/rkzinho-zamenil-vsm-pain-gaming/
  { id: '09-04-vsm', month: 9, orgId: 'pain-2026', nick: 'Rkzinho', title: 'paiN sobe dois da base', text: 'Rkzinho, de 16 anos, e Tatu entram. vsm e piriajr vão para o banco.', weight: 54, in: [['Rkzinho', 'pain-2026'], ['Tatu', 'pain-2026']], out: [['vsm', 'pain-2026']] },
  // 2026-10-01, https://insider-gaming.com/fut-signs-sunpayus-will-it-work/
  { id: '10-01-SunPayus', month: 10, orgId: 'fut-2026', nick: 'SunPayus', title: 'SunPayus é da FUT', text: 'Estava no banco da G2 e assume a AWP no lugar de cmtry.', weight: 52, in: [['SunPayus', 'fut-2026']] },
  // 2026-10-01, https://pley.gg/cs2/snappi-becomes-head-coach-for-heroic/
  { id: '10-01-Snappi', month: 10, orgId: 'heroic-2026', title: 'Snappi para de jogar e vira coach', text: 'Assume a HEROIC.', weight: 50 },
  // 2026-10-05, https://pley.gg/cs2/the-mongolz-finalizes-roster-with-nin9/
  { id: '10-05-nin9', month: 10, orgId: 'the-mongolz-2026', nick: 'nin9', title: 'The MongolZ fecha com nin9', text: 'cobrazera também volta ao time.', weight: 50, in: [['nin9', 'the-mongolz-2026']] },
  // 2026-10-13, https://esportsinsider.com/2026/10/astralis-roster-siuhy-cmtry
  { id: '10-13-siuhy', month: 10, orgId: 'astralis-2026', nick: 'siuhy', title: 'siuhy é da Astralis', text: 'Vem da Liquid. jabbi vai para o banco.', weight: 50, in: [['siuhy', 'astralis-2026']], out: [['jabbi', 'astralis-2026']] },
  // 2026-10-28, https://pley.gg/cs2/legacy-bench-n1ssim-and-bring-in-ksloks-for-the-singapore-major/
  { id: '10-28-n1ssim', month: 10, orgId: 'legacy-2026', nick: 'ksloks', title: 'Legacy chama ksloks', text: 'n1ssim vai para o banco na reta final do ano.', weight: 44, in: [['ksloks', 'legacy-2026']], out: [['n1ssim', 'legacy-2026']] },
  // 2026-11-06, https://esports.ru/counter-strike-2/news/chopper-oficialno-pokinul-team-spirit/
  { id: '11-06-chopper', month: 11, orgId: 'spirit-2026', title: 'chopper deixa a Spirit e para de jogar', text: 'O ex-capitão confirmou que não volta a competir.', weight: 72 },
  // 2026-11-30, https://www.dust2.com.br/noticias/80492/fallen-adia-aposentadoria-e-continuara-na-furia-em-2027
  { id: '11-30-FalleN', month: 11, orgId: 'furia-2026', nick: 'FalleN', title: 'FalleN desiste da aposentadoria', text: 'Ele tinha avisado em abril que pararia. Agora segue na FURIA em 2027.', weight: 130 },
  // 2026-12-09, https://counterstrikego.com/news/falcons-bench-karrigan-and-kyousuke-after-singapore-major-exit/
  { id: '12-09-karrigan', month: 12, orgId: 'falcons-2026', nick: 'karrigan', title: 'Falcons coloca karrigan e kyousuke no banco', text: 'A mudança vem depois do Major. NiKo, m0NESY e TeSeS seguem no time.', weight: 100 },
  // 2026-12-21, https://www.hltv.org/news/46270/rostermania-tracker-winter-2026
  { id: '12-21-HooXi', month: 12, orgId: 'astralis-2026', nick: 'Staehr', title: 'HooXi e Staehr deixam a Astralis', text: 'Staehr passou três anos e meio no clube.', weight: 60 },
  // 2026-12-24, https://www.hltv.org/news/46270/rostermania-tracker-winter-2026
  { id: '12-24-HUASOPEEK', month: 12, orgId: 'legacy-2026', nick: 'HUASOPEEK', title: 'Legacy contrata HUASOPEEK', text: 'Vem da 9z para jogar 2027.', weight: 58 },
  // 2026-12-25, https://www.hltv.org/news/46312/spirit-part-ways-with-zont1x
  { id: '12-25-zont1x', month: 12, orgId: 'spirit-2026', nick: 'zont1x', title: 'Spirit coloca zont1x no banco', text: 'Ele tinha voltado ao time titular há um ano. A Spirit ainda não disse quem entra.', weight: 96 }
];

/** Quem fechou 2026 fora do time titular, mas ainda aparece nele na cena de dezembro: na virada para 2027 o mundo procura
 *  time para eles primeiro. `to` quando o destino já foi anunciado: [time, quem sai]. */
export const LEAVES_2026: Array<{ nick: string; orgId: string; to?: [orgId: string, out: string] }> = [
  { nick: 'HUASOPEEK', orgId: '9z-2026', to: ['legacy-2026', 'brnz4n'] },
  { nick: 'zont1x', orgId: 'spirit-2026' },
  { nick: 'kyousuke', orgId: 'falcons-2026' },
  { nick: 'karrigan', orgId: 'falcons-2026' },
  { nick: 'Staehr', orgId: 'astralis-2026' }
];
