// Os cinco da página inicial e da escolha do Normal: cartas reais do catálogo, de anos diferentes (é o que o modo faz).
import { playerById } from './data';
import { licensedImageSrc, playerPhotoFor } from './visuals/licensed';

export interface HomeLinePlayer { id: string; nick: string; year: number | null | undefined; overall: number | null | undefined; photo: string | null }

export const HOME_LINE_IDS = ['fallen-2016', 'coldzera-2016', 's1mple-2021', 'zywoo-2025', 'donk-2024'] as const;

export const homeLine: HomeLinePlayer[] = HOME_LINE_IDS.flatMap((id) => {
  const player = playerById.get(id);
  if (!player) return [];
  const photo = playerPhotoFor(player);
  return [{ id, nick: player.nickname ?? id, year: player.year, overall: player.overall, photo: photo ? licensedImageSrc(photo) : null }];
});
