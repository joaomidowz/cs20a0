// Quem aparece na capa de cada modo. O sorteio muda a cada visita, mas cada modo só chama gente que combina com ele:
// Normal 90 e 91, Ranked de 92 a 94, Pro 95 ou mais, Dinastia times que dominaram, Player quem foi MVP de Major,
// Sem conta cartas 99 e Com conta outras 99 e 98 (regra do dono, 2026-12-24).
import { playerById, teamById } from './data';
import type { HomeChoice } from './homeCopy';
import { licensedImageSrc, playerPhotoFor } from './visuals/licensed';
import type { Player } from './types';

export interface CoverStar { id: string; nick: string; team: string; overall: number; stats: Record<'firepower' | 'entry' | 'awp' | 'clutch', number>; cutout: string }
export interface SideCard { id: string; nick: string; overall: number; photo: string }
export interface CoverCast { stars: Record<HomeChoice, CoverStar>; crest: string; mvpOf: string; cards: SideCard[]; code: string }

/** Cartas com recorte em static/licensed/cutouts, por modo. O nome do arquivo é o nick, salvo exceção em FILES. */
export const COVER_POOL: Record<HomeChoice, readonly string[]> = {
  premier: ['torzsi-2024', 'brollan-2022', 'yuurih-2022', 'jks-2019', 'jabbi-2023', 'b1t-2022', 'karrigan-2019', 'kjaerbye-2016', 'rain-2018', 'gla1ve-2020', 'twistzz-2021', 'xyp9x-2020', 'valde-2018', 'autimatic-2018'],
  faceit: ['xyp9x-2018', 'nertz-2023', 'taco-2016', 'twistzz-2019', 'kscerato-2022', 'b1t-2021', 'dupreeh-2017', 'kennys-2016', 'karrigan-2018', 'device-2021', 'flusha-2016', 'ropz-2019', 'xantares-2025'],
  pro: ['dupreeh-2018', 'gla1ve-2018', 'apex-2023', 'kennys-2017', 'karrigan-2022', 'rain-2017', 'sh1ro-2022', 'shox-2016', 'spinx-2023', 'boombl4-2021', 'aleksib-2024', 'frozen-2025', 'tarik-2018', 'snax-2016', 'fer-2017'],
  dynasty: ['device-2019', 'dupreeh-2019', 'gla1ve-2019', 'xyp9x-2019', 'apex-2025', 'ropz-2025', 'mezii-2025', 'coldzera-2017', 'fer-2017', 's1mple-2021', 'b1t-2021', 'flusha-2016'],
  player: ['coldzera-2016', 'kjaerbye-2017', 'tarik-2018', 'device-2018', 's1mple-2021', 'rain-2022', 'jame-2022', 'donk-2024'],
  room: ['s1mple-2018', 'coldzera-2017', 'donk-2024'],
  account: ['device-2018', 'device-2019', 'coldzera-2016', 'donk-2025', 's1mple-2019']
};
/** O Major de que cada um foi MVP, como está nos prêmios do catálogo. */
export const COVER_MVP: Record<string, string> = {
  'coldzera-2016': 'MLG Columbus 2016', 'kjaerbye-2017': 'ELEAGUE Atlanta 2017', 'tarik-2018': 'ELEAGUE Boston 2018', 'device-2018': 'FACEIT London 2018',
  's1mple-2021': 'PGL Stockholm 2021', 'rain-2022': 'PGL Antwerp 2022', 'jame-2022': 'IEM Rio 2022', 'donk-2024': 'Perfect World Shanghai 2024'
};
/** As duas cartas ao lado da caixa, no Com conta: também 99 e 98. */
export const COVER_CARDS = ['zywoo-2025', 'zywoo-2023', 'fallen-2016', 'niko-2023', 'm0nesy-2024'] as const;
const FILES: Record<string, string> = { 'fer-2017': 'fer-2017' };
const CREST: Record<string, string> = { astralis: 'astralis', vitality: 'vitality', sk: 'sk', 'natus-vincere': 'natus-vincere', fnatic: 'fnatic' };
/** Do modo com menos opções para o que tem mais: assim ninguém se repete entre as sete capas. */
const ORDER: readonly HomeChoice[] = ['room', 'account', 'player', 'dynasty', 'faceit', 'pro', 'premier'];
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const orgOf = (player: Player) => (player.teamId ?? '').replace(/-\d{4}$/, '');
export const cutoutOf = (id: string) => `/licensed/cutouts/${FILES[id] ?? id.replace(/-\d{4}$/, '')}.webp`;

function starOf(id: string): CoverStar | null {
  const player = playerById.get(id);
  if (!player) return null;
  const team = teamById.get(player.teamId ?? '');
  return {
    id,
    nick: player.nickname ?? id,
    team: team ? `${team.name} ${team.year}` : String(player.year ?? ''),
    overall: player.overall ?? 0,
    stats: { firepower: player.firepower ?? 0, entry: player.entry ?? 0, awp: player.awp ?? 0, clutch: player.clutch ?? 0 },
    cutout: cutoutOf(id)
  };
}

export function drawCoverCast(random: () => number = Math.random): CoverCast {
  const any = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const used = new Set<string>();
  const nickOf = (id: string) => (playerById.get(id)?.nickname ?? id).toLowerCase();
  const stars = {} as Record<HomeChoice, CoverStar>;
  for (const choice of ORDER) {
    const known = COVER_POOL[choice].filter((id) => playerById.has(id));
    const fresh = known.filter((id) => !used.has(nickOf(id)));
    const id = any(fresh.length ? fresh : known);
    used.add(nickOf(id));
    stars[choice] = starOf(id)!;
  }
  const cards: SideCard[] = [];
  const left = COVER_CARDS.filter((id) => playerById.has(id));
  while (cards.length < 2 && left.length) {
    const id = left.splice(Math.floor(random() * left.length), 1)[0];
    const player = playerById.get(id)!;
    const photo = playerPhotoFor(player);
    if (photo && !cards.some((card) => card.nick === player.nickname)) cards.push({ id, nick: player.nickname ?? id, overall: player.overall ?? 0, photo: licensedImageSrc(photo) });
  }
  return {
    stars,
    crest: `/licensed/cutouts/org-${CREST[orgOf(playerById.get(stars.dynasty.id)!)]}.webp`,
    mvpOf: COVER_MVP[stars.player.id],
    cards,
    code: Array.from({ length: 8 }, () => any([...LETTERS])).join('')
  };
}
