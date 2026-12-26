import { describe, expect, it } from 'vitest';
import { sounds } from '../../server/services/places';
import { planCaution, planFromPlaces } from '../../shared/planner';
import type { Place, PlanRequest } from '../../shared/types';

const place = (id: string, kind: Place['kind'], weight = 1): Place => ({ id, name: id, kind, category: 'x', setting: 'outdoor', interests: kind === 'shop' ? ['crafts'] : ['history'], lat: 27.6, lon: 93.8, weight });
const request: PlanRequest = { destination: { name: 'Ziro', region: 'Arunachal Pradesh, India', lat: 27.6, lon: 93.8 }, startDate: '2027-01-02', days: 2, people: 2, pace: 'steady', interests: [], budget: 9000 };

describe('planning a small town', () => {
  it('shares few sights across the days instead of emptying the last one', () => {
    const days = planFromPlaces(request, [place('a', 'sight'), place('b', 'sight'), place('c', 'sight'), place('f1', 'food'), place('f2', 'food')]);
    expect(days.map((d) => d.stops.filter((s) => s.kind === 'sight').length)).toEqual([2, 1]);
    expect(planCaution(days, 'Ziro', 'steady', false)).toContain('Few places are mapped around Ziro');
  });
  it('leaves shops out while there are sights, unless shopping was asked for', () => {
    const places = [...Array.from({ length: 8 }, (_, i) => place(`s${i}`, 'sight')), place('shop', 'shop', 3), place('f1', 'food'), place('f2', 'food')];
    const kinds = (r: PlanRequest): string[] => planFromPlaces(r, places).flatMap((d) => d.stops.map((s) => s.kind));
    expect(kinds(request)).not.toContain('shop');
    expect(kinds({ ...request, interests: ['crafts'] })).toContain('shop');
    expect(planCaution(planFromPlaces(request, places), 'Ziro', 'steady', false)).toBeUndefined();
  });
  it('says when a map service did not answer', () => {
    expect(planCaution([], 'Puri', 'steady', true)).toContain('did not answer');
  });
  it('mixes kinds of sights when they are equally good', () => {
    const churches = Array.from({ length: 9 }, (_, i) => ({ ...place(`church ${i}`, 'sight', 4), category: 'Church' }));
    const days = planFromPlaces(request, [...churches, { ...place('museum', 'sight', 3.5), category: 'Museum' }]);
    expect(days.flatMap((d) => d.stops.map((s) => s.title))).toContain('museum');
  });
});

describe('one place under two spellings', () => {
  it('matches spelling variants and keeps real neighbours apart', () => {
    expect(sounds('Bucesvara Temple')).toBe(sounds('Bucheshwara Temple'));
    expect(sounds('Kalaram Mandir')).toBe(sounds('Sri Kalaram Temple'));
    expect(sounds('Vimala Temple')).not.toBe(sounds('Jagannath Temple'));
    expect(sounds('Temple')).not.toBe('');
  });
});
