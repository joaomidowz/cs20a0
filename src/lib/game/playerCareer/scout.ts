// src/lib/game/playerCareer/scout.ts
// O básico de cada jogador à vista: país, idioma, idade e se ele fala a língua da call (cartas do seu time e dos
// adversários). E a busca de jogador do mundo da carreira: onde ele está agora (titular, reserva ou aposentado) e
// o caminho dele temporada a temporada (trocas, a vaga que cedeu para você, estreia, aposentadoria).
import { countryName } from '../visuals/flags';
import type { Player } from '../types';
import { announcedRetirementYear, isAgeEstimated, memberBornFor, memberCatalogOverall, memberCountryIn, memberNick, memberRoles, orgLanguage, resolvedRoster, sceneOrgById, type SceneRosterMember } from './data';
import type { PlayerCareerState } from './engine';
import { englishBase, flagOf, fluencyLabel, LANGUAGE_LABEL, myFluency, nativeLanguage, npcFluency, spokenLabel, type Language } from './language';
import { fallbackBorn, myLanguageFit, planOf, seatedNicks, teamOrgOf } from './squad';
import { benchIn, freeAgentsIn, npcContractIn, orgIn, seatMovesOf, worldHistory, worldRosterIn, worldRosters, yearOfSeason, type SceneBenchMove } from './world';
import { coachWorld } from './coaches';
import { currentLevelOf } from './tiers';

export interface CardInfo {
  flag: string | null;
  /** País em português ("Brasil"); null quando a coleta não diz. */
  country: string | null;
  /** Idioma nativo ("Português"). */
  spoken: string;
  /** Idade conhecida; null quando o nascimento real não é (a estimada vem em `ageEstimate`). */
  age: number | null;
  /** Idade estimada (pelo id da HLTV ou pela estreia no catálogo), só quando a real não é conhecida. */
  ageEstimate: number | null;
  /** O país é o do time ou o do núcleo dele: o do jogador não foi coletado. */
  countryEstimated: boolean;
  /** A língua da call quando ele não é nativo dela: sigla, nome, fluência e se dá para jogar sem travar. */
  call: { code: string; label: string; fluency: number; ok: boolean } | null;
  /** Uma linha com tudo (tooltip e ficha grande). */
  detail: string;
}

const countryPt = (country: string | null | undefined) => {
  const flag = flagOf(country);
  return flag ? countryName(flag, 'pt-BR') : country && !['Internacional', 'Non-representing'].includes(country) ? country : null;
};

function infoFrom(country: string | null, age: number | null, call: Language, fluency: number, threshold: number, estimate: { age: number | null; country: boolean } = { age: null, country: false }): CardInfo {
  const native = nativeLanguage(country) === call;
  const spoken = spokenLabel(country);
  const known = countryPt(country);
  const place = known && estimate.country ? `${known} (país provável)` : known;
  const years = age !== null ? `${age} anos` : estimate.age !== null ? `cerca de ${estimate.age} anos (estimativa)` : null;
  const callText = native ? `call em ${LANGUAGE_LABEL[call]}: nativo` : `call em ${LANGUAGE_LABEL[call]}: ${fluencyLabel(fluency)} (${fluency})`;
  return {
    flag: flagOf(country),
    country: known,
    spoken,
    age,
    ageEstimate: age === null ? estimate.age : null,
    countryEstimated: estimate.country,
    call: native ? null : { code: (call === 'pt-pt' ? 'pt' : call).toUpperCase(), label: LANGUAGE_LABEL[call], fluency, ok: fluency >= threshold },
    detail: [place, `fala ${spoken}`, years, callText].filter(Boolean).join(' · ')
  };
}

/** Monta a ficha de cada carta de um time (o seu ou um adversário) na temporada atual. */
export function cardInfoFor(state: PlayerCareerState, orgId: string): (player: Player) => CardInfo {
  const year = yearOfSeason(state.seasonNumber);
  // O seu time vem do save (com os membros da sua carreira); o dos outros, do mundo.
  const org = orgId === 'lan-house' ? undefined : orgId === state.orgId ? teamOrgOf(state) : orgIn(state.seed, state.seasonNumber, orgId);
  const roster = org ? resolvedRoster(org) : [];
  const byNick = new Map(roster.map((member) => [memberNick(member).toLowerCase(), member]));
  const call: Language = orgId === state.orgId ? myLanguageFit(state).language : org ? orgLanguage(org) : nativeLanguage(state.country);
  // Sem ficha (lan house, quem entrou no lugar de quem você tirou): o país mais comum do elenco, ou o seu.
  const counts = new Map<string, number>();
  for (const member of roster) if (member.country) counts.set(member.country, (counts.get(member.country) ?? 0) + 1);
  const usual = orgId === 'lan-house' ? state.country : [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? state.country;
  // Quem a coleta não diz de onde é: o país mostrado é o do time.
  const guessed = new Set((org?.roster ?? []).filter((member) => !member.country && !member.generated).map((member) => memberNick(member).toLowerCase()));
  return (player) => {
    if (player.id === `${state.seed}:me`) return infoFrom(state.country, state.age, call, myFluency(state, call), 70);
    const nick = player.nickname ?? player.id;
    const member = byNick.get(nick.toLowerCase());
    const country = member ? member.country : usual;
    const estimated = Boolean(member && !member.generated && isAgeEstimated(member));
    let born = member ? memberBornFor(member) : null;
    if (born === null && (!member || member.generated)) born = fallbackBorn(state.seed, nick);
    const native = nativeLanguage(country);
    const fluency = member ? npcFluency(member, call) : native === call ? 100 : call === 'en' ? Math.min(100, englishBase(country) + 15) : 60;
    const age = born === null ? null : year - born;
    return infoFrom(country, estimated ? null : age, call, fluency, 60, { age: estimated ? age : null, country: guessed.has(nick.toLowerCase()) });
  };
}

export type ScoutStatus = 'titular' | 'reserva' | 'livre' | 'aposentado' | 'voce' | 'coach';

export interface ScoutHit {
  nick: string;
  orgId: string | null;
  orgName: string | null;
  level: number | null;
  role: string | null;
  /** Idade conhecida; a estimada vai só na frase (`note`). */
  age: number | null;
  overall: number | null;
  flag: string | null;
  spoken: string;
  status: ScoutStatus;
  /** Onde ele está, numa frase. */
  note: string;
  /** O caminho dele no mundo da carreira (mais recente primeiro). */
  history: Array<{ year: number; text: string }>;
}

const norm = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function historyOf(state: PlayerCareerState, nick: string): ScoutHit['history'] {
  const key = nick.toLowerCase();
  const lines: ScoutHit['history'] = [];
  for (const move of seatMovesOf(state.seed)) {
    const year = yearOfSeason(move.season);
    if (move.nick.toLowerCase() === key) lines.push({ year, text: move.why ? `Trocou a ${move.fromName} pela ${move.toName} (no lugar do ${move.standIn}).` : `Cedeu a vaga na ${move.fromName} para você e assinou com a ${move.toName}.` });
    if (move.standIn.toLowerCase() === key) lines.push({ year, text: `Foi da ${move.toName} para a ${move.fromName} na troca pelo ${move.nick}.` });
  }
  for (let season = 2; season <= state.seasonNumber; season += 1) {
    const year = yearOfSeason(season);
    const { transfers, retirements, debuts } = worldHistory(state.seed, season);
    for (const transfer of transfers) {
      if (transfer.nick.toLowerCase() === key) lines.push({ year, text: `Trocou a ${transfer.fromName} pela ${transfer.toName} (no lugar do ${transfer.swappedNick}).` });
      if (transfer.swappedNick.toLowerCase() === key) lines.push({ year, text: `Trocou a ${transfer.toName} pela ${transfer.fromName} (no lugar do ${transfer.nick}).` });
    }
    for (const retirement of retirements) {
      if (retirement.nick.toLowerCase() === key) lines.push({ year, text: `Pendurou o mouse ${retirement.ageEstimated ? `com cerca de ${retirement.age}` : `aos ${retirement.age}`} anos, na ${retirement.orgName}.` });
      if (retirement.replacement.toLowerCase() === key) lines.push({ year, text: `Entrou na ${retirement.orgName} no lugar do ${retirement.nick}, que se aposentou.` });
    }
    for (const debut of debuts) if (debut.nick.toLowerCase() === key) lines.push({ year, text: `Estreou na ${debut.orgName} aos ${debut.age} anos.` });
    for (const move of worldHistory(state.seed, season).benchMoves) {
      if (move.nick.toLowerCase() === key) lines.push({ year, text: benchMoveLine(move) });
      else if (move.swappedNick?.toLowerCase() === key && move.kind === 'contractEnd') lines.push({ year, text: `Entrou na ${move.orgName} no lugar do ${move.nick}, que terminou o contrato.` });
      else if (move.swappedNick?.toLowerCase() === key && move.kind !== 'benched') lines.push({ year, text: `Perdeu a vaga na ${move.orgName} para o ${move.nick} e foi para o banco.` });
    }
  }
  return lines.sort((a, b) => b.year - a.year);
}

/** A movimentação do banco numa frase, para o caminho do jogador. */
export function benchMoveLine(move: SceneBenchMove): string {
  if (move.kind === 'promoted') return `Saiu do banco e voltou a ser titular da ${move.orgName}${move.swappedNick ? ` no lugar do ${move.swappedNick}` : ''}.`;
  if (move.kind === 'benched') return `Perdeu a vaga e foi para o banco da ${move.orgName}.`;
  if (move.kind === 'signed') return `Saiu do banco da ${move.fromName} e assinou com a ${move.orgName}${move.swappedNick ? ` no lugar do ${move.swappedNick}` : ''}.`;
  if (move.kind === 'released') return `Foi dispensado pela ${move.fromName} e ficou sem time (free agent).`;
  if (move.kind === 'faSigned') return `Estava sem time e assinou com a ${move.orgName}${move.swappedNick ? ` no lugar do ${move.swappedNick}` : ''}.`;
  if (move.kind === 'contractEnd') return `O contrato com a ${move.orgName} acabou, não renovaram e ele ficou sem time (free agent).`;
  if (move.kind === 'academyUp') return `Subiu da ${move.fromName} para a ${move.orgName}${move.swappedNick ? ` no lugar do ${move.swappedNick}` : ''}.`;
  if (move.kind === 'loaned') return `Saiu emprestado da ${move.fromName} para a ${move.orgName} por um ano.`;
  if (move.kind === 'loanBack') return `O empréstimo na ${move.fromName} acabou e ele voltou para a ${move.orgName}.`;
  if (move.kind === 'loanBought') return `Estava emprestado pela ${move.fromName} e a ${move.orgName} ficou com ele.`;
  return `Pendurou o mouse${move.orgName ? ` no banco da ${move.orgName}` : ' sem time'}.`;
}

/** Busca no mundo da temporada atual (nick com 2+ letras): titulares, banco dos times, sem time e aposentados. */
export function scoutPlayers(state: PlayerCareerState, query: string, limit = 8): ScoutHit[] {
  const q = norm(query.trim());
  if (q.length < 2) return [];
  const year = yearOfSeason(state.seasonNumber);
  const seat = [...state.seatsTaken].reverse().find((taken) => taken.orgId === state.orgId);
  const benched = new Set(seat ? seatedNicks(state, seat) : []);
  const hits: ScoutHit[] = [];
  const seen = new Set<string>();
  const push = (hit: ScoutHit) => {
    if (seen.has(hit.nick.toLowerCase())) return;
    seen.add(hit.nick.toLowerCase());
    hits.push(hit);
  };
  if (norm(state.nick).includes(q)) {
    const org = sceneOrgById.get(state.orgId);
    push({
      nick: state.nick, orgId: state.orgId, orgName: org?.name ?? 'Lan house', level: currentLevelOf(state, state.orgId), role: state.role, age: state.age, overall: state.overall,
      flag: flagOf(state.country), spoken: spokenLabel(state.country), status: 'voce', note: `Você, no ${org?.name ?? 'time da lan house'}.`, history: []
    });
  }
  // O contrato do titular no mundo (estimado pela seed): até que ano ele está preso ao time.
  const contractNote = (member: SceneRosterMember, orgId: string) => {
    const contract = npcContractIn(state.seed, state.seasonNumber, member);
    if (!contract || contract.orgId !== (sceneOrgById.get(orgId)?.id ?? orgId)) return '';
    return contract.until <= state.seasonNumber ? ' Último ano de contrato.' : ` Contrato até ${yearOfSeason(contract.until)}.`;
  };
  const ageNote = (member: SceneRosterMember) => (!member.generated && isAgeEstimated(member) ? ` Idade estimada: cerca de ${year - memberBornFor(member)!} anos.` : '');
  const make = (member: SceneRosterMember, orgId: string): ScoutHit => {
    const org = sceneOrgById.get(orgId);
    const nick = memberNick(member);
    const born = memberBornFor(member) ?? (member.generated ? fallbackBorn(state.seed, nick) : null);
    const estimated = !member.generated && isAgeEstimated(member);
    // Quem cobre uma vaga que a HLTV não lista: escolha do jogo, nunca apresentada como contratação.
    const cover = member.transferListed ? ' Está na lista de transferências e cobre a vaga porque o time não anunciou ninguém.'
      : member.coverOf ? ' Cobre no jogo uma vaga que a HLTV não lista: não é contratação anunciada.' : '';
    const onBench = orgId === state.orgId && benched.has(nick.toLowerCase());
    return {
      nick, orgId, orgName: org?.name ?? null, level: org ? currentLevelOf(state, orgId) : null, role: memberRoles(member)[0] ?? null,
      age: born === null || estimated ? null : year - born, overall: member.overall ?? memberCatalogOverall(member) ?? null,
      flag: flagOf(memberCountryIn(member, org)), spoken: spokenLabel(memberCountryIn(member, org)),
      status: onBench ? 'reserva' : 'titular',
      note: `${onBench ? `Reserva da ${org?.name}: está no banco desde que você chegou.` : `Titular da ${org?.name}.${contractNote(member, orgId)}${cover}`}${ageNote(member)}${(announcedRetirementYear(member) ?? 9999) <= year ? ' Anunciou que ia parar, mas segue jogando.' : ''}`,
      history: historyOf(state, nick)
    };
  };
  for (const [orgId, roster] of worldRosters(state.seed, state.seasonNumber)) {
    for (const member of roster) if (norm(memberNick(member)).includes(q)) push(make(member, orgId));
  }
  // O banco dos times e quem está sem time (free agent).
  for (const [orgId] of worldRosters(state.seed, state.seasonNumber)) {
    for (const entry of benchIn(state.seed, state.seasonNumber, orgId)) {
      if (!norm(memberNick(entry.member)).includes(q)) continue;
      const hit = make(entry.member, orgId);
      push({ ...hit, status: 'reserva', note: `No banco da ${hit.orgName} desde ${yearOfSeason(entry.since)}: fora dos 5 titulares.${ageNote(entry.member)}` });
    }
  }
  // Quem a sua carreira tirou do time (você pediu a saída e a diretoria contratou outro, ou o reserva tomou a vaga): no
  // mundo ele segue na vaga, coberto pelo membro da carreira. Na busca ele aparece onde está de verdade: no seu banco
  // (se é o reserva de agora) ou sem time.
  const reserveNick = state.orgId !== 'lan-house' ? planOf(state).reserve?.nick.toLowerCase() ?? null : null;
  for (const member of (state.careerMembers ?? []).filter((entry) => entry.since <= state.seasonNumber)) {
    const covered = worldRosterIn(state.seed, state.seasonNumber, member.orgId)[member.slot];
    if (!covered || !norm(memberNick(covered)).includes(q)) continue;
    const org = sceneOrgById.get(member.orgId);
    const hit = make(covered, member.orgId);
    const onMyBench = member.orgId === state.orgId && reserveNick === memberNick(covered).toLowerCase();
    push(onMyBench
      ? { ...hit, status: 'reserva', note: `No banco da ${org?.name}: ${member.nick} entrou no lugar dele.` }
      : { ...hit, orgId: null, orgName: null, level: null, status: 'livre', note: `Saiu da ${org?.name} em ${yearOfSeason(member.since)} (${member.nick} entrou no lugar dele) e está sem time.` });
  }
  for (const entry of freeAgentsIn(state.seed, state.seasonNumber)) {
    if (!norm(memberNick(entry.member)).includes(q)) continue;
    // Você trouxe ele sem time: está no banco do seu time (o mundo só tira ele do mercado na próxima temporada).
    if (reserveNick === memberNick(entry.member).toLowerCase()) {
      const mine = make(entry.member, state.orgId);
      push({ ...mine, status: 'reserva', note: `No banco do ${mine.orgName}: assinou com o seu time em ${yearOfSeason(state.seasonNumber)}.` });
      continue;
    }
    const hit = make(entry.member, '');
    push({ ...hit, orgId: null, orgName: null, level: null, status: 'livre', note: `Sem time desde ${yearOfSeason(entry.since)}: free agent, esperando proposta.${ageNote(entry.member)}` });
  }
  // Coaches: o de cada time agora, com o caminho (assumiu, parou).
  const coachLines = (name: string) => {
    const key = name.toLowerCase();
    const lines: ScoutHit['history'] = [];
    for (let season = 2; season <= state.seasonNumber; season += 1) {
      for (const change of coachWorld(state.seed, season).changes) {
        if (change.in.toLowerCase() === key) lines.push({ year: yearOfSeason(season), text: `Assumiu como coach da ${change.orgName}${change.formerPlayer ? ', logo depois de parar de jogar' : ''}.` });
        if (change.out.toLowerCase() === key) lines.push({ year: yearOfSeason(season), text: change.month ? `Demitido da ${change.orgName}.` : `Parou de treinar aos ${change.outAge} anos, na ${change.orgName}.` });
      }
    }
    return lines.sort((a, b) => b.year - a.year);
  };
  const coaching = new Set([...coachWorld(state.seed, state.seasonNumber).coaches.values()].map((coach) => coach.name.toLowerCase()));
  for (const [orgId, coach] of coachWorld(state.seed, state.seasonNumber).coaches) {
    if (!norm(coach.name).includes(q)) continue;
    const org = sceneOrgById.get(orgId);
    push({
      nick: coach.name, orgId, orgName: org?.name ?? null, level: org ? currentLevelOf(state, orgId) : null, role: null, age: year - coach.born, overall: coach.overall,
      flag: null, spoken: '', status: 'coach', note: `Coach da ${org?.name}${coach.formerPlayer ? ' (ex-jogador)' : coach.real ? '' : ''}.`, history: [...coachLines(coach.name), ...historyOf(state, coach.name)]
    });
  }
  for (let season = state.seasonNumber; season >= 2; season -= 1) {
    for (const change of coachWorld(state.seed, season).changes) {
      if (!norm(change.out).includes(q)) continue;
      if (coaching.has(change.out.toLowerCase())) continue;
      push({
        nick: change.out, orgId: null, orgName: change.orgName, level: null, role: null, age: change.outAge + (state.seasonNumber - season), overall: null,
        flag: null, spoken: '', status: change.month ? 'livre' : 'aposentado', note: change.month ? `Coach sem time desde ${yearOfSeason(season)} (último time: ${change.orgName}).` : `Coach aposentado desde ${yearOfSeason(season)} (último time: ${change.orgName}).`, history: coachLines(change.out)
      });
    }
  }
  // Quem pendurou: estava na cena e não está em nenhum elenco agora.
  for (let season = state.seasonNumber; season >= 2; season -= 1) {
    for (const retirement of worldHistory(state.seed, season).retirements) {
      if (!norm(retirement.nick).includes(q)) continue;
      push({
        nick: retirement.nick, orgId: null, orgName: retirement.orgName, level: null, role: null, age: retirement.ageEstimated ? null : retirement.age + (state.seasonNumber - season), overall: null,
        flag: null, spoken: '', status: 'aposentado', note: `Aposentado desde ${yearOfSeason(season)} (último time: ${retirement.orgName}).`, history: historyOf(state, retirement.nick)
      });
    }
  }
  const rank = (hit: ScoutHit) => (norm(hit.nick) === q ? 0 : norm(hit.nick).startsWith(q) ? 1 : 2);
  return hits
    .sort((a, b) => rank(a) - rank(b) || (a.level ?? 9) - (b.level ?? 9) || (b.overall ?? 0) - (a.overall ?? 0))
    .slice(0, limit);
}
