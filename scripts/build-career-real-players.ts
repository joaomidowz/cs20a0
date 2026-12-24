// scripts/build-career-real-players.ts
// Tier S, A e B da Carreira só com gente real (decisão do dono, 2026-12-24). Grava
// src/lib/data/cs/career-real-players.game.json, que data.ts lê:
// - estimates: ano de nascimento e país ESTIMADOS de quem não tem o dado real (nunca aparecem como fato na tela);
// - seats: quem cobre cada vaga que a HLTV não lista num time do Tier B para cima;
// - free: os outros jogadores reais conhecidos que ficaram sem time na cena do jogo.
//   npx tsx scripts/build-career-real-players.ts        (rode depois de scripts/apply-hltv-ranking.ts)
// Determinístico: a mesma entrada gera o mesmo arquivo. Só usa o que já está no repositório.
//
// Idade estimada: o id da HLTV cresce com o tempo (quem apareceu antes tem id menor), então o nascimento sai dos 41
// jogadores de id mais próximo com data conhecida. Dentro da faixa deles (do 20º ao 80º percentil) o ano é sorteado pelo
// nick, para a cena não ter uma idade só. Acima do id 24500 quase ninguém tem data conhecida: soma 1 ano a cada 1000 ids.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import rawBench from '../src/lib/data/cs/career-bench.game.json';
import rawScene from '../src/lib/data/cs/career-scene.game.json';
import rawSheet from '../src/lib/data/cs/career-extra-rosters.game.json';
import rawFills from '../src/lib/data/cs/career-slot-fills.game.json';
import rawProspects from '../src/lib/data/cs/career-prospects.game.json';
import rawCoaches from '../src/lib/data/cs/coaches.game.json';
import {
  academiesOf, academyParentOf, identityOf, initialBenches, initialFreeAgents, keepsIdentity, memberBirthYear, memberCatalogOverall, memberRoles, REAL_ONLY_LEVEL, sceneBeforeRealRanking, sceneOrgById,
  sceneWithOpenSeats, type RealPlayerEntry, type RealRankingFile, type SceneOrg, type SceneRosterMember
} from '../src/lib/game/playerCareer/data';
import { regionOf } from '../src/lib/game/playerCareer/calendar';
import { faceOf, isPlaceholderNick } from '../src/lib/game/playerCareer/extraTeams';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUTPUT = path.join(ROOT, 'src/lib/data/cs/career-real-players.game.json');
const read = <T>(file: string) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8')) as T;
const REFERENCE_YEAR = 2026;
/** Com mais que isso em 2026, quem está sem time não entra na lista (parou de jogar ou virou coach). Quem só aparece na
 *  planilha (fora do ranking da HLTV de 2026) para mais cedo: a lista tinha gente já aposentada. */
const OLDEST_FREE = 34;
const OLDEST_FREE_UNRANKED = 31;

const previous = read<RealRankingFile>('docs/superpowers/specs/hltv-2026-11/cena.json');
const hltvId = new Map(Object.entries(read<Record<string, number>>('docs/superpowers/specs/hltv-2026-11/ids.json')));
for (const team of read<{ teams: Array<{ players: string[]; hltvIds: number[] }> }>('docs/superpowers/specs/hltv-2026-12/ranking.json').teams) {
  team.players.forEach((nick, index) => hltvId.set(nick.toLowerCase(), team.hltvIds[index]));
}

/** Os times com as vagas abertas: nada daqui lê a cena já coberta (o arquivo gerado não pode mudar a própria geração). */
const openOrg = new Map(sceneWithOpenSeats.map((org) => [org.id, org]));
const identityOfOrg = (orgId: string) => identityOf({ ...openOrg.get(orgId)!, roster: openOrg.get(orgId)!.roster.filter((member) => !member.generated) });

/** Número de 0 a 1 fixo pelo texto (FNV-1a). */
function roll(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------------------------------------------
// 1) Todo jogador real conhecido fora dos elencos de agora: identidade e o último time.
interface Known { player: RealPlayerEntry; orgId: string | null; level: number }
const slim = (member: SceneRosterMember): RealPlayerEntry => ({ nick: member.nick, country: member.country, birthDate: member.birthDate, roles: [...member.roles], catalogBaseId: member.catalogBaseId });
const starters = new Map<string, string>();
for (const org of sceneWithOpenSeats) for (const member of org.roster) if (!member.generated) starters.set(member.nick.toLowerCase(), org.id);

const known = new Map<string, Known>();
const learn = (player: RealPlayerEntry, orgId: string | null) => {
  const key = player.nick.toLowerCase();
  if (!key || isPlaceholderNick(player.nick) || player.roles.some((role) => /coach|manager|analyst/i.test(role))) return;
  const org = orgId ? sceneOrgById.get(orgId) : undefined;
  const seen = known.get(key);
  if (!seen) { known.set(key, { player, orgId: org?.id ?? null, level: org?.level ?? 4 }); return; }
  // Outra fonte completa o que falta; nunca troca o que já se sabe.
  seen.player = {
    nick: seen.player.nick, country: seen.player.country ?? player.country, birthDate: seen.player.birthDate ?? player.birthDate,
    roles: seen.player.roles.length ? seen.player.roles : player.roles, catalogBaseId: seen.player.catalogBaseId ?? player.catalogBaseId
  };
  if (!seen.orgId && org) { seen.orgId = org.id; seen.level = org.level; }
};
const orgIdByName = new Map(sceneBeforeRealRanking.map((org) => [org.name.toLowerCase(), org.id]));
for (const team of previous.teams) for (const member of team.roster) learn(slim(member), team.orgId);
for (const org of sceneBeforeRealRanking) for (const member of org.roster) if (!member.generated) learn(slim(member), org.id);
for (const org of (rawScene as unknown as { orgs: SceneOrg[] }).orgs) for (const member of org.roster) learn(slim(member), org.id);
interface SheetMember { nick: string; role: string; country: string | null; birthYear: number | null }
const nation = (value: string | null) => (!value || value === 'Internacional' ? null : value);
for (const team of (rawSheet as unknown as { teams: Array<{ name: string; roster: SheetMember[] }> }).teams) for (const entry of team.roster) {
  if (entry.nick) learn({ nick: entry.nick, country: nation(entry.country), birthDate: entry.birthYear ? `${entry.birthYear}-07-01` : null, roles: entry.role ? [entry.role] : [], catalogBaseId: null }, orgIdByName.get(team.name.toLowerCase()) ?? null);
}
for (const fill of (rawFills as unknown as { fills: Array<{ team: string; slotRole: string; role?: string; nick: string; country: string | null; birthYear: number | null }> }).fills) {
  learn({ nick: fill.nick, country: nation(fill.country), birthDate: fill.birthYear ? `${fill.birthYear}-07-01` : null, roles: [(fill.role ?? fill.slotRole).toLowerCase()], catalogBaseId: null }, orgIdByName.get(fill.team.toLowerCase()) ?? null);
}
const variants = new Set(previous.teams.flatMap((team) => team.roster.flatMap((member) => (member.formerNick && member.formerNick.toLowerCase() !== member.nick.toLowerCase() ? [member.formerNick.toLowerCase()] : []))));

const asMember = (player: RealPlayerEntry): SceneRosterMember => ({ ...player, prospect: null });
const bench = rawBench as { bench: Array<{ orgId: string; nick: string }>; freeAgents: Array<{ nick: string; lastOrgId: string }> };
const benchOrg = new Map(bench.bench.map((entry) => [entry.nick.toLowerCase(), sceneOrgById.get(entry.orgId)?.id ?? entry.orgId]));
const registeredFree = new Set(bench.freeAgents.map((entry) => entry.nick.toLowerCase()));
const debutants = new Set((rawProspects as unknown as { prospects: Array<{ nick: string }> }).prospects.map((kid) => kid.nick.toLowerCase()));
const coachesNow = new Set((rawCoaches as Array<{ name?: string; baseId?: string; year?: number }>).filter((coach) => (coach.year ?? 0) >= 2025).flatMap((coach) => [coach.name?.toLowerCase() ?? '', coach.baseId?.toLowerCase() ?? '']));

// ---------------------------------------------------------------------------------------------------------------
// 2) Nascimento estimado pelo id da HLTV.
const dated: Array<{ id: number; born: number }> = [];
const everyone = new Map<string, SceneRosterMember>();
for (const [key, entry] of known) everyone.set(key, asMember(entry.player));
for (const org of sceneWithOpenSeats) for (const member of org.roster) if (!member.generated) everyone.set(member.nick.toLowerCase(), member);
for (const [key, member] of everyone) {
  const born = memberBirthYear(member);
  const id = hltvId.get(key);
  if (born !== null && id) dated.push({ id, born });
}
dated.sort((a, b) => a.id - b.id || a.born - b.born);
const NEIGHBORS = 41;
const DATED_UNTIL = 24500;
function estimateBorn(nick: string): number {
  const at = 0.2 + roll(`nascimento:${nick.toLowerCase()}`) * 0.6;
  const id = hltvId.get(nick.toLowerCase());
  if (!id) return 2001 + Math.round(at * 5); // sem id da HLTV: faixa comum do Tier C (2002 a 2005)
  const reference = Math.min(id, DATED_UNTIL);
  const near = [...dated].sort((a, b) => Math.abs(a.id - reference) - Math.abs(b.id - reference) || a.id - b.id).slice(0, NEIGHBORS).map((entry) => entry.born).sort((a, b) => a - b);
  const late = Math.max(0, Math.round((id - DATED_UNTIL) / 1000));
  return Math.min(REFERENCE_YEAR - 16, near[Math.floor(at * (near.length - 1))] + late);
}

/** O país de quem não tem: o do núcleo do time (3+ do mesmo país) ou, sem núcleo, o do time. */
function estimateCountry(orgId: string | null): string | null {
  const org = orgId ? openOrg.get(sceneOrgById.get(orgId)?.id ?? orgId) : undefined;
  if (!org) return null;
  return identityOfOrg(org.id).nation ?? org.country;
}

const estimates: Record<string, { born?: number; country?: string }> = {};
for (const [key, member] of [...everyone].sort(([a], [b]) => a.localeCompare(b))) {
  const born = memberBirthYear(member) === null ? estimateBorn(member.nick) : undefined;
  const country = member.country ? null : estimateCountry(starters.get(key) ?? known.get(key)?.orgId ?? null);
  if (born !== undefined || country) estimates[key] = { ...(born !== undefined ? { born } : {}), ...(country ? { country } : {}) };
}
// Quem está no banco ou sem time pela pesquisa (career-bench) entra no jogo com a identidade da coleta: se ela não tem o
// nascimento, vale o da planilha (ou o estimado), senão ele nunca envelheceria.
for (const member of [...[...initialBenches().values()].flat(), ...initialFreeAgents().map((entry) => entry.member)]) {
  const key = member.nick.toLowerCase();
  if (memberBirthYear(member) !== null || estimates[key]?.born !== undefined) continue;
  estimates[key] = { ...estimates[key], born: (everyone.has(key) ? memberBirthYear(everyone.get(key)!) : null) ?? estimateBorn(member.nick) };
}
const bornOf = (key: string, member: SceneRosterMember) => memberBirthYear(member) ?? estimates[key]?.born ?? 2003;
const countryOf = (key: string, member: SceneRosterMember) => member.country ?? estimates[key]?.country ?? null;

// ---------------------------------------------------------------------------------------------------------------
// 3) As vagas abertas do Tier S, A e B, do time mais forte para o mais fraco.
const slots = new Map<string, SceneOrg>(sceneWithOpenSeats.map((org) => [org.id, org]));
const available = (key: string) => !starters.has(key) && !variants.has(key) && !debutants.has(key) && !coachesNow.has(key);
/** Mesma cara (sem leetspeak nem pontuação) ou uma letra de diferença, no mesmo país: é a mesma pessoa com outra grafia
 *  (dziugass e dziugss, slaxx e slaxz-). */
function oneLetterApart(a: string, b: string): boolean {
  if (a === b) return a.length >= 3;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < Math.min(a.length, b.length) && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  return Math.max(a.length, b.length) - start - end <= 1;
}
const placed = sceneWithOpenSeats.flatMap((org) => org.roster.filter((member) => !member.generated && member.country));
const respelled = (player: RealPlayerEntry) => player.country !== null && placed.some((member) => member.country === player.country && oneLetterApart(faceOf(member.nick), faceOf(player.nick)));
const ranked = new Set(previous.teams.flatMap((team) => team.roster.map((member) => member.nick.toLowerCase())));
const youngEnough = (key: string, player: RealPlayerEntry) => REFERENCE_YEAR - bornOf(key, asMember(player)) <= (ranked.has(key) ? OLDEST_FREE : OLDEST_FREE_UNRANKED);
const pool = [...known].filter(([key, entry]) => available(key) && !respelled(entry.player) && (youngEnough(key, entry.player) || benchOrg.has(key) || registeredFree.has(key)));
const lastRoster = new Map(previous.teams.map((team) => [team.orgId, new Set(team.roster.map((member) => member.nick.toLowerCase()))]));

type Via = 'banco' | 'ex-titular' | 'base' | 'sem time';
const seats: Array<{ orgId: string; via: Via; player: RealPlayerEntry }> = [];
const used = new Set<string>();
const order = sceneWithOpenSeats.filter((org) => org.level <= REAL_ONLY_LEVEL && org.roster.some((member) => member.generated))
  .sort((a, b) => a.level - b.level || (a.worldRank ?? 999) - (b.worldRank ?? 999) || a.id.localeCompare(b.id));
const unfilled: string[] = [];
for (const org of order) {
  for (const open of org.roster.filter((member) => member.generated)) {
    const current = slots.get(org.id)!.roster;
    const role = memberRoles(open)[0] ?? null;
    const academy = academiesOf(org.id).flatMap((id) => slots.get(id)?.roster ?? []).filter((member) => !member.generated && !used.has(member.nick.toLowerCase()));
    const candidates: Array<{ key: string; member: SceneRosterMember; level: number; via: Via }> = [
      ...pool.filter(([key]) => !used.has(key) && (benchOrg.get(key) ?? org.id) === org.id).map(([key, entry]) => ({
        key, member: asMember(entry.player), level: entry.level,
        via: (benchOrg.get(key) === org.id ? 'banco' : lastRoster.get(org.id)?.has(key) ? 'ex-titular' : 'sem time') as Via
      })),
      ...academy.map((member) => ({ key: member.nick.toLowerCase(), member: { ...asMember(slim(member)) }, level: 4, via: 'base' as Via }))
    ];
    const scored = candidates.map((candidate) => {
      const country = countryOf(candidate.key, candidate.member);
      const incoming = { ...candidate.member, country };
      const roles = memberRoles(candidate.member);
      const identity = identityOfOrg(org.id);
      const filled = (member: SceneRosterMember) => (member.generated ? { ...member, country: identity.nation } : member);
      const fits = keepsIdentity(org.id, current.map(filled), current.map((member) => (member === open ? incoming : filled(member))), identity);
      const age = REFERENCE_YEAR - bornOf(candidate.key, candidate.member);
      const score = (candidate.via === 'banco' ? 100 : candidate.via === 'ex-titular' ? 90 : candidate.via === 'base' ? 40 : 0)
        + (fits ? 0 : -200)
        + (country && identity.nation === country ? 30 : 0)
        + (country && org.region === regionOf(country) ? 15 : country ? -10 : -5)
        + (role && roles[0] === role ? 20 : role && roles.includes(role) ? 12 : roles.length ? 0 : 8)
        - Math.abs(candidate.level - org.level) * 6
        + (memberCatalogOverall(candidate.member) !== null ? 6 : 0)
        - Math.max(0, age - 29) * 3
        - (academyParentOf(org.id) && age > 21 ? 60 : 0); // base é de jovem
      return { ...candidate, score };
    }).sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
    const best = scored[0];
    if (!best) { unfilled.push(`${org.name} (${role})`); continue; }
    used.add(best.key);
    const player = slim(best.member);
    seats.push({ orgId: org.id, via: best.via, player });
    const next = slots.get(org.id)!;
    slots.set(org.id, { ...next, roster: next.roster.map((member) => (member === open ? { ...asMember(player), roles: player.roles.length ? player.roles : open.roles } : member)) });
  }
}

// 4) O resto dos reais conhecidos começa sem time (o banco e os sem time com fonte já estão em career-bench).
const free = pool.filter(([key]) => !used.has(key) && !benchOrg.has(key) && !registeredFree.has(key))
  .map(([, entry]) => ({ level: entry.level, player: entry.player }))
  .sort((a, b) => a.level - b.level || a.player.nick.localeCompare(b.player.nick));

const file = {
  _sobre: 'Jogadores reais da Carreira. Gerado por scripts/build-career-real-players.ts; não editar. estimates: idade (pelo id da HLTV) e país (pelo time) ESTIMADOS, só de quem não tem o dado real. seats: quem cobre, no jogo, as vagas que a HLTV não lista no Tier B para cima (não são contratações anunciadas). free: reais conhecidos sem time na cena do jogo (situação real não conferida).',
  estimates, seats, free
};
writeFileSync(OUTPUT, `{\n "_sobre": ${JSON.stringify(file._sobre)},\n "estimates": {\n${Object.entries(estimates).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n')}\n },\n "seats": [\n${seats.map((seat) => `  ${JSON.stringify(seat)}`).join(',\n')}\n ],\n "free": [\n${free.map((entry) => `  ${JSON.stringify(entry)}`).join(',\n')}\n ]\n}\n`);

const count = (via: Via) => seats.filter((seat) => seat.via === via).length;
console.log(`Vagas cobertas: ${seats.length} (banco ${count('banco')}, ex-titular ${count('ex-titular')}, base ${count('base')}, sem time ${count('sem time')}); abertas: ${unfilled.length} ${unfilled.join(', ')}`);
console.log(`Sem time: ${free.length}; estimativas: ${Object.keys(estimates).length} (${Object.values(estimates).filter((entry) => entry.born).length} idades, ${Object.values(estimates).filter((entry) => entry.country).length} países)`);
if (process.env.VERBOSE === '1') for (const seat of seats) console.log(`  ${sceneOrgById.get(seat.orgId)!.name}: ${seat.player.nick} (${seat.via}, ${seat.player.country ?? '?'}, ${seat.player.birthDate ?? `~${estimates[seat.player.nick.toLowerCase()]?.born}`}, ${seat.player.roles[0] ?? '?'})`);
