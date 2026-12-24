import type { Language, Player } from '../types';

const LABELS: Record<NonNullable<Player['status']>, Record<Language, string>> = {
  'free-agent': { 'pt-BR': 'Sem time', en: 'Free agent', es: 'Agente libre' },
  retired: { 'pt-BR': 'Aposentado', en: 'Retired', es: 'Retirado' }
};

/** What the card says under the name: the current club, the market situation, or the team of the card. */
export const cardAffiliation = (player: Pick<Player, 'club' | 'status'>, teamName: string, language: Language): string =>
  player.club ?? (player.status ? LABELS[player.status][language] : teamName);
