// tests/playerCareerMilestones.test.ts
// Os marcos (milestones.ts): a conta da carreira nova e a da antiga, que começa na atualização.
import { describe, expect, it } from 'vitest';
import { milestoneText, milestonesOf } from '../src/lib/game/playerCareer/milestones';
import { career, line, log, mine } from './helpers/careerWorld';

describe('marcos da carreira', () => {
  it('100 mapas na carreira nova; na antiga, conta desde a atualização e diz o ano', () => {
    const big = mine('Copa grande', { me: line({ maps: 60, kills: 900, won1: 10 }) });
    const fresh = milestonesOf(career('marks-new', 1, { seasonNumber: 2, year: 2027, history: [log(1, [big, { ...big, name: 'Copa dois' }])] }));
    expect(fresh.map((mark) => `${mark.value} ${mark.kind}`)).toEqual(['100 mapas', '1000 kills']);
    expect(fresh[0].since).toBeNull();
    const old = milestonesOf(career('marks-old', 1, { seasonNumber: 3, year: 2028, history: [log(1, [mine('Copa velha')]), log(2, [big, big])] }));
    expect(old[0]).toMatchObject({ kind: 'mapas', value: 100, since: 2027 });
    expect(milestoneText(old[0])).toContain('contados desde 2027');
  });
});
