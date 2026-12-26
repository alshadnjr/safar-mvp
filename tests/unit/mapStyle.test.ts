import { describe, expect, it } from 'vitest';
import { houseStyle, readColour } from '../../src/trip/mapStyle';

describe('house map style', () => {
  it('reads every colour format the base maps use', () => {
    expect(readColour('#45516E')?.map(Math.round)).toEqual([222, 23, 35, 1]);
    expect(readColour('#fff')?.map(Math.round)).toEqual([0, 0, 100, 1]);
    expect(readColour('hsla(232,18%,30%,0.57)')).toEqual([232, 18, 30, 0.57]);
    expect(readColour('rgba(228, 241, 215, 0.5)')?.[3]).toBe(0.5);
    expect(readColour('interpolate')).toBeNull();
  });
  it('recolours inside expressions and leaves everything else as it was', () => {
    const style = { version: 8 as const, sources: {}, layers: [{ id: 'road', type: 'line' as const, source: 'x', paint: { 'line-width': 3, 'line-color': ['interpolate', ['linear'], ['zoom'], 5, '#fff', 6, '#000'] as unknown as string } }] };
    const paint = (houseStyle(style, 'dark').layers[0] as { paint: Record<string, unknown> }).paint;
    expect(paint['line-width']).toBe(3);
    expect(paint['line-color']).toEqual(['interpolate', ['linear'], ['zoom'], 5, 'hsla(206,24%,48%,1)', 6, 'hsla(206,24%,0%,1)']);
  });
});
