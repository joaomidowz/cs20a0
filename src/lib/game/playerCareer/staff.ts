// src/lib/game/playerCareer/staff.ts
// O staff de cada time: preparador, psicólogo, analista e manager. No topo quase todo mundo tem os quatro, então ter
// staff é o normal e ajuda pouco; quem não tem joga como sempre jogou. Tudo sai da seed e do nível de casa do time, que
// só muda na virada. Nomes inventados, só o primeiro nome.
import { createSeededRng } from '../simulation';
import type { PlayerCareerState } from './engine';
import { homeLevelOf } from './tiers';

export type StaffRole = 'preparador' | 'psicologo' | 'analista' | 'manager';
export interface StaffMember { role: StaffRole; name: string }

export const STAFF_ROLES: StaffRole[] = ['preparador', 'psicologo', 'analista', 'manager'];
export const STAFF_META: Record<StaffRole, { label: string; does: string }> = {
  preparador: { label: 'Preparador', does: 'O cansaço cai mais 3 a cada campeonato' },
  psicologo: { label: 'Psicólogo', does: 'A pressão baixa mais 3 e a cabeça se recupera antes' },
  analista: { label: 'Analista', does: 'Uma dica do adversário por campeonato grande' },
  manager: { label: 'Manager', does: 'Metade dos problemas de viagem' }
};

/** O que cada um soma. Pequeno de propósito: os rivais do topo também têm. */
export const STAFF = { recovery: 3, pressure: 3, mind: 1, edge: 0.3, trips: 0.5 } as const;

/** Chance de ter o quadro completo e, sem ele, de ter cada cargo, pelo nível de casa do time. */
const ODDS: Record<number, { full: number; each: number }> = { 0: { full: 0.95, each: 0.6 }, 1: { full: 0.95, each: 0.6 }, 2: { full: 0.8, each: 0.55 }, 3: { full: 0.2, each: 0.35 }, 4: { full: 0, each: 0.08 } };
const NAMES = ['Renata', 'Paulo', 'Ivana', 'Marta', 'Diego', 'Lúcia', 'Oskar', 'Helena', 'Tomás', 'Karin', 'Bruno', 'Nadia', 'Felipe', 'Ingrid', 'Rafael', 'Petra', 'Sandro', 'Clara', 'Milan', 'Beatriz', 'Jonas', 'Elena', 'Mauro', 'Agnes'];

export function staffOf(state: PlayerCareerState, orgId: string = state.orgId): StaffMember[] {
  if (orgId === 'lan-house') return [];
  const odds = ODDS[Math.max(0, homeLevelOf(state, orgId))];
  if (!odds) return [];
  const rng = createSeededRng(`${state.seed}:staff:${orgId}`);
  const full = rng() < odds.full;
  const first = Math.floor(rng() * NAMES.length);
  // Os quatro sorteios saem sempre: subir de nível só acrescenta gente, nunca troca o nome de quem já estava.
  return STAFF_ROLES.map((role, index) => ({ role, name: NAMES[(first + index * 7) % NAMES.length], roll: rng() }))
    .filter((entry) => full || entry.roll < odds.each).map(({ role, name }) => ({ role, name }));
}

export const staffMember = (state: PlayerCareerState, role: StaffRole): StaffMember | null => staffOf(state).find((member) => member.role === role) ?? null;
/** "Staff completo", "Staff: 2 de 4" ou "Sem staff": para a proposta de outro time. */
export function staffLine(state: PlayerCareerState, orgId: string): string {
  const count = staffOf(state, orgId).length;
  return count === STAFF_ROLES.length ? 'Staff completo' : count ? `Staff: ${count} de ${STAFF_ROLES.length}` : 'Sem staff';
}
