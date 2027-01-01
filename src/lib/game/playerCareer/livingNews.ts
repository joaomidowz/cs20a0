// src/lib/game/playerCareer/livingNews.ts
// O diário do mundo em notícia. Cada linha sai de uma anotação (diary.ts), que já mexeu no jogo: nada aqui é enfeite.
// Jogador e time reais só aparecem com o fato (lesão, banco, fase, troca, cargo). Festa, atraso, briga e polêmica são de
// nome inventado ou de você. Boato vem marcado, sem fonte e sem frase entre aspas.
import { canonicalOrgId, worldResultsUntil, type CircuitClock } from './circuit';
import { coachWorld } from './coaches';
import { memberNick, sceneOrgById } from './data';
import { diaryAt, entryAt, isPhase, livingAt, MONTH_WORDS, monthOfAt, seasonOfAt, type DiaryEntry } from './diary';
import { orgOf, type PlayerCareerState } from './engine';
import { fiveOf } from './honors';
import { NEW_COACH_TRUST } from './living';
import { moveStory } from './moveStory';
import type { Draft } from './news';
import { isGiant, TIER_A_LAST } from './orgLife';
import { rankOrderAt } from './ranking';
import { REAL_NEWS, type RealNews } from './real2026';
import { sceneFor, teamNameOf } from './startScene';
import { teamTierLabel } from './tiers';
import { createSeededRng } from '../simulation';
import { isInvented, MID_YEAR_MONTH, npcContractIn, rosterIn, worldHistory, worldOrgOfNick, yearOfSeason } from './world';
import { tideOf } from './tides';

/** Até que posição do ranking a fase do time inteiro vira notícia. */
const PHASE_NEWS = 16;

export type LivingDraft = Draft & { at: CircuitClock };
type NameOf = (orgId: string) => string;

const BOATO = { text: 'Boato', tone: 'risk' } as const;
const CERTO = { text: 'Confirmado', tone: 'good' } as const;
const ERRADO = { text: 'Não se confirmou', tone: 'muted' } as const;

/** Até quando vale, dito como mês de volta. */
const backIn = (until: number) => MONTH_WORDS[monthOfAt(until + 1) - 1];
/** Uma das frases possíveis, sempre a mesma para a mesma anotação. */
const oneOf = (key: string, lines: string[]) => lines[Math.floor(createSeededRng(`frase:${key}`)() * lines.length)];

/** O maior título do time no mês: é dele que o deslumbre vem. */
function titleOf(state: PlayerCareerState, entry: DiaryEntry): { name: string; major: boolean } | null {
  const won = worldResultsUntil(state, entry.s, entry.m).filter((result) => result.month === entry.m && result.champion === entry.o);
  const top = won.find((result) => result.tier === 'Major') ?? won.find((result) => result.tier === 'S');
  return top ? { name: top.name, major: top.tier === 'Major' } : null;
}

const memberOf = (state: PlayerCareerState, entry: DiaryEntry) => rosterIn(state.seed, entry.s, entry.o!, entry.m).find((member) => memberNick(member) === entry.n) ?? null;

/** De onde o boato de troca nasceu. */
function reasonOf(state: PlayerCareerState, log: DiaryEntry[], entry: DiaryEntry, nameOf: NameOf): string {
  const phase = livingAt(log, entryAt(entry) + 1).players.get(entry.n!.toLowerCase());
  const member = memberOf(state, entry);
  if (phase && isPhase(phase.k) && phase.k !== 'alta') return `${entry.n} não vive boa fase na ${nameOf(entry.o!)}.`;
  if (member && npcContractIn(state.seed, entry.s, member)?.until === entry.s) return `O contrato com a ${nameOf(entry.o!)} acaba neste ano.`;
  return `A ${nameOf(entry.o!)} vem abaixo do esperado.`;
}

export function livingNews(state: PlayerCareerState, seasons: number[], nameToday: NameOf): LivingDraft[] {
  const log = state.diary?.log;
  if (!log?.length) return [];
  const you = state.nick.toLowerCase();
  const items: LivingDraft[] = [];
  const ranks = new Map<number, Map<string, number>>();
  const rankIn = (entry: DiaryEntry, orgId: string) => {
    const at = entryAt(entry);
    if (!ranks.has(at)) ranks.set(at, new Map(rankOrderAt(state, { season: entry.s, month: entry.m }).map((id, index) => [id, index + 1])));
    return ranks.get(at)!.get(orgId) ?? 999;
  };
  log.forEach((entry, index) => {
    if (!seasons.includes(entry.s) || entry.k === 'posto' || entry.k === 'lido') return;
    // O nome de cada time naquele mês: a organização pode ter mudado depois.
    const nameOf: NameOf = (id) => teamNameOf(id, { seed: state.seed, season: entry.s, month: entry.m }) ?? nameToday(id);
    const orgId = entry.o ?? entry.t!;
    const org = nameOf(orgId);
    const rank = Math.min(rankIn(entry, orgId), entry.t ? rankIn(entry, entry.t) : 999);
    // Time de cima pesa mais: um top 5 briga com campeão de Tier A pela capa.
    const size = rank <= 5 ? 30 : rank <= 12 ? 20 : rank <= 25 ? 10 : 0;
    const key = `mundo:${entry.s}:${entry.m}:${entry.k}${entry.b ? `:${entry.b}` : ''}:${entry.n ?? orgId}`;
    const mine = entry.n?.toLowerCase() === you;
    const rumour = log.slice(0, index).reverse().find((other) => other.k === 'boato' && other.n === entry.n && entryAt(entry) - entryAt(other) <= 8);
    const add = (title: string, text: string, weight: number, extra: Partial<Draft> = {}) => items.push({
      at: { season: entry.s, month: entry.m }, key, kind: 'mundo', title, text, filters: [], weight: weight + size, orgId, ...(entry.n ? { nick: entry.n } : {}), ...(mine ? { you: true } : {}),
      numbers: [['Time', org], ...(rank < 999 ? [['Ranking', `${rank}º`] as [string, string]] : [])], ...extra
    });
    const market: Partial<Draft> = { filters: ['mercado'] };
    const story = (move: DiaryEntry, month?: number, partner = move.w) => moveStory(state, { nick: move.n!, season: move.s, fromId: move.o ?? null, toId: move.t ?? null, with: partner, month }, nameOf);
    switch (entry.k) {
      case 'lesao': return add(`${entry.n} fica fora por lesão`, `${entry.w} joga na ${org} até a volta, prevista para ${backIn(entry.u!)}.`, 42, { numbers: [['Time', org], ['Entra', entry.w!], ['Volta', backIn(entry.u!)]] });
      case 'pausa': return add(`${entry.n} faz uma pausa`, `Fica longe das partidas até ${backIn(entry.u!)}. ${entry.w} entra na ${org}.`, 45, { numbers: [['Time', org], ['Entra', entry.w!], ['Volta', backIn(entry.u!)]] });
      case 'visto': return add(`${entry.n} não consegue o visto`, `${entry.w} viaja com a ${org} no lugar.`, 30, { numbers: [['Time', org], ['Entra', entry.w!]] });
      case 'banco': return add(`${entry.n} vai para o banco`, `${entry.w} assume a vaga na ${org} por enquanto.`, 45, { ...market, numbers: [['Time', org], ['Entra', entry.w!]], ...(rumour?.b === 'banco' && rumour.y === 1 ? { tag: CERTO } : {}) });
      case 'alta': return add(`${entry.n} em grande fase`, oneOf(key, [`Rende acima do normal na ${org}.`, `A ${org} cresce junto.`, `É um dos nomes do mês na ${org}.`]), 26);
      case 'baixa': return add(`${entry.n} cai de rendimento`, oneOf(key, [`Rende abaixo do normal na ${org}.`, `A ${org} sente a queda nas partidas.`, `Fase difícil na ${org}.`]), 26);
      // A fase do time inteiro (tides.ts): só a de quem está no alto do ranking vira notícia.
      case 'forte': return rank > PHASE_NEWS ? undefined : add(`A ${org} embalou`, oneOf(key, ['Os resultados e o jogo melhoraram juntos.', 'O time inteiro rende acima do normal.', 'Vive a melhor fase em meses.']), 24);
      case 'queda': return rank > PHASE_NEWS ? undefined : entry.y === 1 ? add(`A ${org} sente o desgaste`, 'Depois de ganhar tanto, o time rende abaixo do normal.', 40) : add(`A ${org} caiu de rendimento`, oneOf(key, ['O time inteiro rende abaixo do normal.', 'Fase ruim, e sem um culpado só.']), 24);
      case 'reinventa': return rank > PHASE_NEWS ? undefined : add(`A ${org} muda o jeito de jogar`, 'Os rivais já liam o time. Quem estudou precisa começar de novo.', 36);
      case 'funcao': return add(`${entry.n} muda de função`, `A ${org} mexe no time e a adaptação custa rendimento por uns meses.`, 24);
      case 'briga': return add(`Clima ruim na ${org}`, `${entry.n} se desentende com o elenco e o jogo do time sente.`, 28);
      case 'atraso': return add(`${entry.n} perde treinos`, oneOf(key, ['Chegou atrasado três vezes na mesma semana.', 'Dormiu demais e perdeu dois treinos.', 'Perdeu o voo e só chegou na véspera.']) + ` A ${org} sente no jogo.`, 26);
      case 'polemica': return add(`${entry.n} vira assunto fora do jogo`, oneOf(key, ['Discutiu com a torcida em uma live.', 'Reclamou do próprio time em uma live.', 'Provocou um rival na internet e virou piada.']) + ' O rendimento cai junto.', 28);
      case 'deslumbre': {
        const title = titleOf(state, entry);
        const after = title?.major ? 'depois do Major' : 'depois do título';
        const member = memberOf(state, entry);
        if (mine) return add(`Você relaxou ${after}`, oneOf(key, ['Festa, prêmio gasto e treino pela metade.', 'Dormiu tarde, chegou atrasado e pulou treino.', 'O dinheiro do prêmio sumiu e a mira também.']) + ' O rendimento cai por uns meses. Uma conversa boa com o coach encurta isso.', 85);
        const text = member && isInvented(member)
          ? oneOf(key, ['Gastou o prêmio, faltou a treinos e perdeu o ritmo.', 'Trocou treino por festa desde a final.', 'Chega atrasado desde que levantou a taça.'])
          : `Campeão ${title ? `do ${title.name} ` : ''}pela ${org}, rende abaixo do normal desde então.`;
        return add(`${entry.n} caiu de rendimento ${after}`, text, 46, { numbers: [['Time', org], ...(title ? [['Título', title.name] as [string, string]] : [])] });
      }
      case 'volta': return mine ? add('Você voltou ao normal', 'A queda depois do título ficou para trás.', 60) : add(`${entry.n} volta a render`, `A queda depois do título acabou. A ${org} agradece.`, 40);
      case 'risco': return add(`${entry.n} com o cargo em risco`, `A ${org} entrega menos do que o ranking pede.`, 34, { ...market, numbers: [['Time', org], ['Cargo', 'Coach'], ...(rank < 999 ? [['Ranking', `${rank}º`] as [string, string]] : [])] });
      case 'alivio': return add(`${entry.n} respira na ${org}`, 'Os resultados melhoraram e o cargo de coach está seguro por enquanto.', 26, market);
      case 'coach': {
        const yours = orgId === canonicalOrgId(state.orgId) && entry.s === state.seasonNumber;
        const who = entry.f === 'ex' ? `${entry.w} parou de jogar e assume o time.` : entry.f === 'livre' ? `${entry.w} estava sem time e assume.` : `${entry.w} assume.`;
        return add(yours ? `Seu coach caiu: ${entry.n} sai da ${org}` : `${org} demite ${entry.n}`, yours ? `${who} O trabalho com você começa do zero, com confiança de no máximo ${NEW_COACH_TRUST}.` : `Os resultados ficaram abaixo do esperado. ${who}`, 58,
          { ...market, nick: undefined, numbers: [['Sai', entry.n!], ['Entra', entry.w!], ...(entry.a ? [['Idade', `${entry.a} anos`] as [string, string]] : [])], ...(rumour?.b === 'coach' && rumour.y === 1 ? { tag: CERTO } : {}) });
      }
      // As organizações (orgLife.ts). `size` já faz o time de cima pesar mais.
      case 'crise': {
        const last = entry.m === 12 && isGiant(log.slice(0, index), orgId) && rank < 999 ? `Fechou o ano em ${rank}º no ranking. ` : '';
        return add(`Futuro da ${org} em dúvida`, `${last}A organização estuda deixar o CS.`, last ? 70 : 34, { ...market, tag: BOATO });
      }
      case 'firme': return add(`${org} segue no CS`, 'A organização garantiu o time e o assunto acabou.', 30, { ...market, tag: { text: 'Garantido', tone: 'good' } });
      case 'acaba': {
        if (entry.f === 'vendeu') return add(`${org} troca de elenco inteiro`, `Ficou com cinco jogadores de outro time. Os antigos seguem juntos como ${entry.w}.`, 48, market);
        const base = entry.f === 'base';
        return add(`${org} encerra o time de CS`, `${base ? 'A base acaba junto com o time principal. ' : ''}Os cinco seguem juntos como ${entry.w} até alguém comprar o elenco.`, base ? 24 : 62, { ...market, numbers: [['Acaba', org], ['Jogam como', entry.w!], ...(rank < 999 ? [['Ranking', `${rank}º`] as [string, string]] : [])] });
      }
      case 'compra': {
        const numbers: Array<[string, string]> = [['Antes', org], ['Agora', entry.w!]];
        if (entry.f === 'elenco') return add(`${entry.w} compra o elenco da ${org}`, 'Os cinco seguem juntos no time novo.', 60, { ...market, tag: CERTO, numbers });
        if (entry.f === 'volta') return add(`${entry.w} está de volta ao CS`, `Tinha encerrado o time e volta com os cinco da ${org}.`, 60, { ...market, tag: CERTO, numbers });
        return add(`${entry.w} entra no CS com os cinco da ${org}`, 'Organização nova, elenco e pontos no ranking iguais.', 52, { ...market, tag: CERTO, numbers });
      }
      case 'desfaz': return add(`Ninguém compra o elenco da ${org}`, `Cada um dos cinco procura time. A vaga fica com a ${entry.w}, que ${entry.f === 'volta' ? 'volta ao CS e ' : ''}monta outro elenco.`, 50, { ...market, numbers: [['Acaba', org], ['Entra', entry.w!]] });
      case 'troca': return add(`${entry.n} troca ${org} por ${nameOf(entry.t!)}`, story(entry, MID_YEAR_MONTH).text, 48, { ...market, orgId: entry.t!, teams: [orgId, entry.t!], numbers: story(entry, MID_YEAR_MONTH).numbers, ...(rumour?.b === 'troca' && rumour.y === 1 ? { tag: CERTO } : {}) });
      case 'retorno': return add(`${entry.n} volta a jogar`, `Tinha parado na virada do ano e fecha com a ${org} no lugar de ${entry.w}.`, 65, { ...market, numbers: [['Time', org], ['Sai', entry.w!]] });
      case 'boato': {
        // O destino já foi anunciado de verdade: a notícia é a de 2026 (real2026.ts).
        if (entry.f === 'real') return;
        const rumoured: Partial<Draft> = { ...market, tag: BOATO };
        if (entry.b === 'troca') return add(`${entry.n} na mira da ${nameOf(entry.t!)}`, `${reasonOf(state, log, entry, nameOf)} A troca envolveria ${entry.w} e sairia ${entry.m < 7 ? 'em julho' : 'na virada do ano'}.`, 44, { ...rumoured, teams: [orgId, entry.t!], numbers: [['Hoje', org], ['Destino', nameOf(entry.t!)], ['Na troca', entry.w!]] });
        if (entry.b === 'coach') return add(`${org} pode trocar de coach`, `O cargo de ${entry.n} balança depois dos últimos resultados.`, 40, { ...rumoured, nick: undefined });
        if (entry.b === 'banco') return add(`${entry.n} pode perder a vaga`, `A fase não ajuda e a ${org} estuda mudar o time.`, 38, rumoured);
        return add(`${nameOf(entry.t!)} de olho em você`, `O seu nome aparece ligado a uma ida na virada do ano. ${coachName(state, entry)} não gostou de saber.`, 80, { ...rumoured, orgId: entry.t!, teams: [orgId, entry.t!], numbers: [['Hoje', org], ['Destino', nameOf(entry.t!)]] });
      }
      case 'fim': {
        // O que se confirmou já é notícia sozinho (o banco, a demissão, a troca de julho): só a virada e a sua proposta entram aqui.
        if (entry.b === 'voce') return entry.y ? add(`A proposta da ${nameOf(entry.t!)} chegou`, 'O boato era verdade. A resposta é sua na janela do fim do ano.', 80, { ...market, tag: CERTO, orgId: entry.t! }) : add(`A proposta da ${nameOf(entry.t!)} não veio`, 'O boato não passou de boato.', 55, { ...market, tag: ERRADO, orgId: entry.t! });
        if (entry.y) return entry.b === 'troca' && entry.m === 1 ? add(`${entry.n} é da ${nameOf(entry.t!)}`, story(entry, undefined, rumour?.w).text, 50, { ...market, tag: CERTO, orgId: entry.t!, teams: [orgId, entry.t!], numbers: story(entry, undefined, rumour?.w).numbers }) : undefined;
        if (entry.b === 'troca') return add(`${entry.n} não vai para a ${nameOf(entry.t!)}`, 'A janela passou e o negócio não saiu.', 30, { ...market, tag: ERRADO });
        if (entry.f === 'saiu') return add(`${entry.n} sai da ${org} antes do banco`, entry.t ? `A troca com a ${nameOf(entry.t)} em julho encerrou o assunto.` : 'A vaga ficou com quem voltou a jogar em julho.', 26, { ...market, tag: ERRADO });
        return add(`${entry.n} segue na ${org}`, entry.b === 'coach' ? 'A troca de coach não aconteceu.' : 'A vaga de titular continua com o mesmo dono.', 26, { ...market, tag: ERRADO, ...(entry.b === 'coach' ? { nick: undefined } : {}) });
      }
    }
  });
  return items;
}

/** Como o time está neste mês, para a ficha dele: quem está fora e quem cobre, e a fase de cada um. */
export function teamStatusOf(state: PlayerCareerState, orgId: string): Array<{ nick: string; text: string; tone: 'risk' | 'good' }> {
  if (!state.diary) return [];
  const now = livingAt(state.diary.log, state.diary.upTo + 1);
  const team = canonicalOrgId(orgId);
  const nicks = new Set([...rosterIn(state.seed, state.seasonNumber, team).map((member) => memberNick(member).toLowerCase()), ...(team === canonicalOrgId(state.orgId) ? [state.nick.toLowerCase()] : [])]);
  const lines = [...now.players].filter(([nick]) => nicks.has(nick)).map(([, entry]) => ({
    nick: entry.n!, tone: entry.k === 'alta' ? 'good' as const : 'risk' as const,
    text: entry.w ? `Fora ${entry.k === 'lesao' ? 'por lesão' : entry.k === 'banco' ? 'no banco' : entry.k === 'visto' ? 'sem visto' : 'em pausa'} até ${backIn(entry.u!)}. Joga ${entry.w}.`
      : entry.k === 'alta' ? 'Em grande fase.' : entry.k === 'funcao' ? 'Adaptando à função nova.' : 'Rendendo abaixo do normal.'
  }));
  const at = state.diary.upTo + 1;
  const tide = tideOf(state.seed, team, seasonOfAt(at), monthOfAt(at));
  if (tide.phase !== 'normal') lines.push({ nick: 'Time', tone: tide.phase === 'alta' ? 'good' : 'risk', text: tide.phase === 'alta' ? 'Em alta: o time inteiro rende mais.' : 'Em baixa: o time inteiro rende menos.' });
  if (tide.fresh) lines.push({ nick: 'Jogo novo', tone: 'good', text: 'Mudou o jeito de jogar. O estudo pode não pegar.' });
  else if (tide.study >= 1) lines.push({ nick: 'Muito estudado', tone: 'risk', text: 'Os rivais já conhecem o jogo deste time.' });
  const coach = now.orgs.get(team);
  return coach ? [...lines, { nick: coach.w!, tone: (coach.p ?? 0) < 0 ? 'risk' : 'good', text: 'Coach novo: o time ainda se ajusta.' }] : lines;
}

/** O coach do time naquele mês: quem saiu depois ainda era ele. */
const coachName = (state: PlayerCareerState, entry: DiaryEntry) => {
  const later = state.diary?.log.find((other) => other.k === 'coach' && other.o === entry.o && other.s === entry.s && other.m > entry.m);
  const name = later?.n ?? coachWorld(state.seed, entry.s).coaches.get(entry.o!)?.name;
  return name ? `O coach ${name}` : 'O coach';
};

// ---------------------------------------------------------------------------------------------------------------
// 2026 como foi.

/** As notícias de 2026 até o mês do relógio, menos as que não batem com os elencos desta carreira (a sua vaga mexe neles). */
export const realNews = (state: PlayerCareerState, seasons: number[], clock: CircuitClock): LivingDraft[] => (seasons.includes(1) ? realNewsUntil(state, clock) : [])
  .map(({ id, month, orgId, nick, title, text, weight }) => ({ at: { season: 1, month }, key: `2026:${id}`, kind: 'mundo', title, text, filters: ['mercado'], weight, orgId, ...(nick ? { nick } : {}), numbers: [['Time', teamNameOf(orgId, { seed: state.seed, season: 1, month }) ?? orgOf(orgId, state).name]] }));

export function realNewsUntil(state: PlayerCareerState, clock: CircuitClock): RealNews[] {
  if (!state.realYear) return [];
  const last = clock.season > 1 ? 12 : clock.month;
  const plays = (nick: string, orgId: string, month: number) => rosterIn(state.seed, 1, orgId, month).some((member) => memberNick(member).toLowerCase() === nick.toLowerCase());
  return REAL_NEWS.filter(({ month, in: arrived = [], out: left = [] }) => month <= last
    && arrived.every(([nick, orgId]) => plays(nick, orgId, month) && !plays(nick, orgId, month - 1)) && left.every(([nick, orgId]) => !plays(nick, orgId, month) && plays(nick, orgId, month - 1)));
}

// ---------------------------------------------------------------------------------------------------------------
// Quem mudou de tier na virada (orgLife.ts, nextOrgTiers).

/** Em janeiro, os times que passaram do Tier A para o B e do B para o A. O seu time tem a nota dele no fim do ano. */
export function tierNews(state: PlayerCareerState, seasons: number[], nameOf: NameOf): LivingDraft[] {
  const mine = canonicalOrgId(state.orgId);
  return seasons.flatMap((season) => Object.entries(state.orgTiers?.[season] ?? {}).flatMap(([orgId, level]): LivingDraft[] => {
    const before = sceneFor(state.seed, season - 1).get(orgId)?.level;
    if (before === undefined || orgId === mine || (before <= 2) === (level <= 2)) return [];
    const up = level <= 2;
    const giant = (sceneOrgById.get(orgId)?.level ?? 9) <= 1;
    return [{
      at: { season, month: 1 }, key: `tier:${season}:${orgId}`, kind: 'mundo', title: `${nameOf(orgId)} ${up ? 'sobe para o Tier A' : 'cai para o Tier B'}`,
      text: `Fechou ${yearOfSeason(season - 1)} ${up ? 'entre os' : 'fora dos'} ${TIER_A_LAST} melhores do ranking.`,
      filters: ['resultados'], weight: giant ? 82 : 32, orgId, numbers: [['Antes', teamTierLabel(before)], ['Agora', teamTierLabel(level)]]
    }];
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// Dinastia e queda: contas dentro do ano, para o passado nunca mudar de um ano para o outro.

/** Títulos grandes (Major e Tier S) nos últimos oito do ano. */
export const DYNASTY_WINS = 4;
const DYNASTY_WINDOW = 8;
const FALL_WINDOW = 6;

export function dynastyNews(events: Array<{ key: string; name: string; tier: string; season: number; month: number; champion: string }>, nameOf: NameOf): LivingDraft[] {
  const items: LivingDraft[] = [];
  for (const season of new Set(events.map((event) => event.season))) {
    const big = events.filter((event) => event.season === season && event.champion && (event.tier === 'S' || event.tier === 'Major'));
    let ruler: string | null = null;
    big.forEach((event, index) => {
      const last = big.slice(Math.max(0, index + 1 - DYNASTY_WINDOW), index + 1);
      const wins = last.filter((other) => other.champion === event.champion).length;
      const at = { season, month: event.month };
      if (wins >= DYNASTY_WINS && ruler !== event.champion) {
        ruler = event.champion;
        items.push({ at, key: `dinastia:${season}:${event.champion}`, kind: 'mundo', title: `A era ${nameOf(event.champion)}`, text: `São ${wins} dos últimos ${last.length} títulos grandes. O mais novo foi o ${event.name}.`, filters: ['resultados'], weight: 104, orgId: event.champion, numbers: [['Títulos grandes', `${wins} de ${last.length}`]] });
      } else if (ruler && index + 1 >= FALL_WINDOW && !big.slice(index + 1 - FALL_WINDOW, index + 1).some((other) => other.champion === ruler)) {
        items.push({ at, key: `queda:${season}:${ruler}`, kind: 'mundo', title: `${nameOf(ruler)} perde o domínio`, text: `Já são ${FALL_WINDOW} títulos grandes seguidos nas mãos dos outros.`, filters: ['resultados'], weight: 88, orgId: ruler, numbers: [['Sem título grande', `${FALL_WINDOW} campeonatos`]] });
        ruler = null;
      }
    });
  }
  return items;
}

// ---------------------------------------------------------------------------------------------------------------
// Onde estão agora: quem já jogou com você.

const WHERE_MONTHS = [3, 6, 9, 12];

/** Quatro vezes por ano, um ex-parceiro seu: onde ele está naquele mês. */
export function whereNews(state: PlayerCareerState, seasons: number[], clock: CircuitClock, nameOf: NameOf): LivingDraft[] {
  if (state.livingWorldFrom === undefined) return [];
  const items: LivingDraft[] = [];
  for (const season of seasons.filter((year) => year >= state.livingWorldFrom!)) {
    const together = new Map<string, { nick: string; season: number; orgId: string }>();
    for (const log of state.history) if (log.seasonNumber < season && sceneOrgById.has(log.orgId)) for (const nick of fiveOf(state, log.seasonNumber, log.orgId).slice(1)) together.set(nick.toLowerCase(), { nick, season: log.seasonNumber, orgId: log.orgId });
    const mine = season === state.seasonNumber ? state.orgId : state.history.find((log) => log.seasonNumber === season)?.orgId;
    if (mine && sceneOrgById.has(mine)) for (const nick of fiveOf(state, season, mine)) together.delete(nick.toLowerCase());
    const pool = [...together.values()].sort((a, b) => a.nick.localeCompare(b.nick));
    const rng = createSeededRng(`${state.seed}:onde:${season}`);
    for (const month of WHERE_MONTHS) {
      const mate = pool.splice(Math.floor(rng() * pool.length), 1)[0];
      if (!mate || diaryAt(season, month) > diaryAt(clock.season, clock.month)) continue;
      const orgId = worldOrgOfNick(state.seed, season, mate.nick, month);
      const coach = [...coachWorld(state.seed, season).coaches].find(([, entry]) => entry.name.toLowerCase() === mate.nick.toLowerCase());
      const stopped = Array.from({ length: season - mate.season }, (_, index) => mate.season + 1 + index).find((year) => worldHistory(state.seed, year).retirements.some((entry) => entry.nick.toLowerCase() === mate.nick.toLowerCase()));
      const place = orgId ? rankOrderAt(state, { season, month }).indexOf(orgId) + 1 : 0;
      const now = orgId ? `Hoje joga na ${nameOf(orgId)}${place ? `, ${place}ª do mundo` : ''}.` : coach ? `Hoje é coach da ${nameOf(coach[0])}.` : stopped ? `Parou de jogar em ${yearOfSeason(stopped)}.` : 'Hoje está sem vaga de titular.';
      items.push({
        at: { season, month }, key: `onde:${season}:${month}:${mate.nick}`, kind: 'mundo', title: `Onde está ${mate.nick}`, text: `Jogou com você na ${orgOf(mate.orgId, state).name} em ${yearOfSeason(mate.season)}. ${now}`,
        filters: ['time'], weight: 22, orgId: orgId ?? coach?.[0] ?? mate.orgId, nick: mate.nick, numbers: [['Com você', `${orgOf(mate.orgId, state).name}, ${yearOfSeason(mate.season)}`], ['Agora', orgId ? nameOf(orgId) : coach ? `Coach da ${nameOf(coach[0])}` : stopped ? 'Aposentado' : 'Sem time']]
      });
    }
  }
  return items;
}
