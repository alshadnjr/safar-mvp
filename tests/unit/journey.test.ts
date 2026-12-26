import { describe, expect, it } from 'vitest';
import { along, momentAt } from '../../src/trip/journey.js';
import type { Point, RouteLeg, Stop } from '../../shared/types.js';

const stop = (id: string, start: string, minutes: number, lon: number): Stop & Point => ({ id, title: id, start, minutes, kind: 'sight', setting: 'indoor', note: '', cost: 0, spent: null, lat: 12, lon });
const legs: RouteLeg[] = [{ minutes: 20, delayMinutes: 0, km: 5, path: [[12, 76], [12, 76.05], [12, 76.1]] }];
const stops = [stop('a', '09:00', 60, 76), stop('b', '10:30', 60, 76.1)];

describe('playing the day', () => {
  it('waits, leaves in time, drives and arrives', () => {
    expect(momentAt(9 * 60 + 30, stops, legs)).toMatchObject({ stop: 0, travelling: false });
    expect(momentAt(10 * 60 + 5, stops, legs)).toMatchObject({ stop: 0, travelling: false });
    const driving = momentAt(10 * 60 + 20, stops, legs);
    expect(driving).toMatchObject({ travelling: true, share: 0.5 });
    expect(driving?.at[0]).toBeCloseTo(76.05, 4);
    expect(momentAt(10 * 60 + 30, stops, legs)).toMatchObject({ stop: 1, travelling: false });
  });
  it('copes with overlaps and empty days', () => {
    expect(momentAt(600, [], [])).toBeNull();
    expect(momentAt(9 * 60 + 61, [stop('a', '09:00', 60, 76), stop('b', '09:30', 60, 76.1)], [])?.stop).toBe(1);
  });
  it('measures along the path by distance', () => {
    expect(along([[0, 0], [1, 0], [4, 0]], 0.5)[0]).toBeCloseTo(2, 3);
  });
});
