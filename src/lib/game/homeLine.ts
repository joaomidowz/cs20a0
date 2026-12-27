// Os cinco da página inicial e da escolha do Normal: cartas reais do catálogo, de anos diferentes (é o que o modo faz).
// A foto é um recorte sem fundo (static/licensed/home), todos no mesmo enquadramento, em cima da cor do time.
import { playerById } from './data';

export interface HomeLinePlayer { id: string; nick: string; year: number | null | undefined; overall: number | null | undefined; photo: string; tint: string }

const HOME_LINE: ReadonlyArray<readonly [id: string, file: string, tint: string]> = [
  ['fallen-2016', 'fallen', '#2358b5'],
  ['coldzera-2016', 'coldzera', '#1a4387'],
  ['s1mple-2021', 's1mple', '#b08600'],
  ['zywoo-2025', 'zywoo', '#7c8413'],
  ['donk-2024', 'donk', '#1b7486']
];
export const HOME_LINE_IDS = HOME_LINE.map(([id]) => id);

export const homeLine: HomeLinePlayer[] = HOME_LINE.flatMap(([id, file, tint]) => {
  const player = playerById.get(id);
  return player ? [{ id, nick: player.nickname ?? id, year: player.year, overall: player.overall, photo: `/licensed/home/${file}.webp`, tint }] : [];
});
