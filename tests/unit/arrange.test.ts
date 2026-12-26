import { describe, expect, it } from 'vitest';
import { arrange } from '../../src/trip/arrange';

const size = { w: 200, h: 58 };
const view = { w: 800, h: 600 };
const hits = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('tags beside the pins', () => {
  it('never overlap each other, a pin, or the edge', () => {
    const pins = [[300, 300], [320, 330], [260, 280], [600, 320], [340, 200]].map(([x = 0, y = 0], i) => ({ id: String(i), x, y, first: i === 3 }));
    const placed = [...arrange(pins, size, view, []).values()];
    expect(placed.length).toBeGreaterThanOrEqual(3);
    placed.forEach((a, i) => {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= view.w && a.y + a.h <= view.h).toBe(true);
      placed.slice(i + 1).forEach((b) => expect(hits(a, b)).toBe(false));
      pins.forEach((p) => expect(hits(a, { x: p.x - 17, y: p.y - 17, w: 34, h: 34 })).toBe(false));
    });
  });
  it('gives a stop at risk of rain the first choice, and hides what cannot fit', () => {
    const placed = arrange([{ id: 'dry', x: 110, y: 90, first: false }, { id: 'wet', x: 112, y: 92, first: true }], size, { w: 230, h: 130 }, []);
    expect([...placed.keys()]).toEqual(['wet']);
  });
});
