// tests/playerCareerYearReview.test.ts
// O mundo dentro do "Como foi {ano}" (yearReview.ts): poucas notas, cada uma com a sua notícia, e nada inventado.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import type { PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { rankOrderAt } from '../src/lib/game/playerCareer/ranking';
import { worldYearOf } from '../src/lib/game/playerCareer/worldLog';
import { REVIEW_HEADLINES, yearReviewOf } from '../src/lib/game/playerCareer/yearReview';
import { career, line, log, mine, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());

/** O ano 1 acabou de fechar: o circuito inteiro jogado, você com 120 mapas e o diário anotado (ou não). */
function closed(seed: string, withLog: boolean): PlayerCareerState {
  const event = mine('Copa grande', { me: line({ maps: 60, kills: 300 }) });
  const state = career(seed, 12, { seasonNumber: 2, year: 2027, calendar: null, history: [log(1, [event, { ...event, name: 'Copa dois', month: 9 }])] });
  const order = rankOrderAt(state, { season: 1, month: 0 });
  for (const item of worldEventsOf(state, 1)) {
    const champion = order[item.index % 3];
    played(state, item, champion, { mvp: { nick: 'donk', orgId: champion, rating: 1.3 }, lines: [{ nick: 'donk', orgId: champion, rating: 1.3, rounds: 200, s: line({ rounds: 200, kills: 180, damage: 18000 }) }] });
  }
  return withLog ? { ...state, worldLog: [worldYearOf(state, 1)] } : state;
}

describe('o mundo no resumo do ano', () => {
  it('marco, até 3 notícias de tipos diferentes, o primeiro do ranking e os líderes', () => {
    const notes = yearReviewOf(closed('review-full', true), 1);
    expect(notes[0]).toMatchObject({ key: 'marcos', title: 'Marco: 100 mapas' });
    const headlines = notes.filter((note) => note.key.startsWith('noticia:'));
    expect(headlines.length).toBeGreaterThan(0);
    expect(headlines.length).toBeLessThanOrEqual(REVIEW_HEADLINES);
    expect(new Set(headlines.map((note) => note.news!.split(':')[0])).size).toBe(headlines.length);
    expect(notes.at(-2)!.title).toMatch(/termina em primeiro no ranking$/);
    expect(notes.at(-1)!.text).toContain('Rating: donk, 1.30');
    for (const note of notes) expect(`${note.title} ${note.text}`).not.toMatch(/—|--|["“”]|undefined|NaN/);
  });

  it('toda nota que abre notícia acha a notícia, mesmo com mais de 6 meses', () => {
    const state = closed('review-open', true);
    const recent = new Set(careerNews(state).map((item) => item.key));
    const keys = yearReviewOf(state, 1).flatMap((note) => (note.news ? [note.news] : []));
    for (const key of keys) expect(careerNews(state, key).some((item) => item.key === key), key).toBe(true);
    const old = careerNews(state, 'campeao:1:0');
    expect(recent.has('campeao:1:0')).toBe(false);
    expect(old.filter((item) => !recent.has(item.key)).map((item) => item.key)).toEqual(['campeao:1:0']);
  });

  it('ano fechado antes da atualização: sem diário, sem ranking e sem líderes', () => {
    const keys = yearReviewOf(closed('review-old', false), 1).map((note) => note.key);
    expect(keys).not.toContain('topo');
    expect(keys).not.toContain('lideres');
  });

  it('uma tela só: a mesma lista, com "Ver mais" no celular e o toque na central', () => {
    const page = readFileSync('src/routes/player-career/+page.svelte', 'utf8');
    expect(page).toContain('...yearReviewOf(career, lastLog.seasonNumber)');
    expect(page.match(/<HubYear /g)).toHaveLength(1);
    expect(page).toContain("onNews={(key) => openWorld('noticias', key)}");
    expect(readFileSync('src/lib/components/career/HubYear.svelte', 'utf8')).toContain('Ver mais {hidden}');
  });
});
