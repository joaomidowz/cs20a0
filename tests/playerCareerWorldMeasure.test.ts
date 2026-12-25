// tests/playerCareerWorldMeasure.test.ts
// Medida do mundo da carreira, só quando pedida (MEDIR=arquivo de saída): 2 carreiras de 2 temporadas. A assinatura junta campeão,
// MVP e colocação de todo campeonato: se ela não muda, nenhum resultado que alguém já viu mudou.
import { createHash } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cachedWorldResults, clearWorldCache, ensureWorldResults } from '../src/lib/game/playerCareer/circuit';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { createPlayerCareer, finishSeason, recordEventResult, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { simulateSceneEvent } from '../src/lib/game/playerCareer/live';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { playerRanking } from '../src/lib/game/playerCareer/playerRanking';
import { teamRankOf } from '../src/lib/game/playerCareer/ranking';
import { registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { withWorldYear } from '../src/lib/game/playerCareer/worldLog';

const kb = (value: unknown) => Math.round(JSON.stringify(value).length / 1024);

describe.skipIf(!process.env.MEDIR)('medida do mundo da carreira', () => {
  it.each([['mundo-a', 1], ['mundo-b', 3]] as const)('%s', (seed, level) => {
    clearWorldCache();
    const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
    let state: PlayerCareerState = { ...base, orgId: sceneOrgs.find((org) => org.level === level)!.id, pendingDraw: null, drawDone: true, seatsTaken: [] };
    const signature: string[] = [];
    const sizes: string[] = [];
    for (let year = 0; year < 2; year += 1) {
      state = startSeason(state);
      registerCareerWorld(state);
      for (const entry of state.calendar!) {
        ensureWorldResults(state);
        state = recordEventResult(state, entry.index, simulateSceneEvent(state, entry.index).result);
      }
      ensureWorldResults(state);
      const results = cachedWorldResults(state.seed);
      for (const result of results.filter((item) => item.season === state.seasonNumber)) {
        signature.push(`${result.key}:${result.champion}:${result.mvp?.nick}:${result.mvp?.rating}:${result.placements.map((item) => item.orgId + item.place).join()}`);
      }
      // Nenhum mês dos últimos 6 sem notícia, e a lista sai rápida o bastante para abrir a tela sem travar.
      const start = performance.now();
      const news = careerNews(state);
      const took = Math.round(performance.now() - start);
      expect(new Set(news.map((item) => item.month)).size).toBe(6);
      expect(took).toBeLessThan(200);
      state = withWorldYear(state);
      const open = kb(state);
      state = finishSeason(state, teamRankOf(state, state.orgId), playerRanking(state));
      state = { ...state, pendingOffers: null, released: false };
      sizes.push(`${2026 + year}: cache ${kb(results)} KB, save ${open} KB aberto e ${kb(state)} KB fechado, ${news.length} notícias em ${took} ms`);
    }
    appendFileSync(process.env.MEDIR!, `${seed} ${createHash('sha1').update(signature.join('|')).digest('hex').slice(0, 12)} (${signature.length} campeonatos)\n${sizes.join('\n')}\n`);
    expect(signature.length).toBeGreaterThan(30);
  }, 60_000);
});
