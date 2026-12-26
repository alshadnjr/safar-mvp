import { kmBetween } from '../../shared/geo';
import { endOf, toMinutes } from '../../shared/time';
import type { Point, RouteLeg, Stop } from '../../shared/types';

export type Coord = [lon: number, lat: number];
export interface Moment { at: Coord; stop: number; travelling: boolean; leg: number; share: number }

/** A point part-way along a path, measured by distance so speed looks even. */
export const along = (path: Coord[], share: number): Coord => {
  const first = path[0] ?? [0, 0];
  const lengths = path.slice(1).map((p, i) => kmBetween({ lon: (path[i] ?? p)[0], lat: (path[i] ?? p)[1] }, { lon: p[0], lat: p[1] }));
  let left = lengths.reduce((a, b) => a + b, 0) * Math.min(1, Math.max(0, share));
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i] ?? 0;
    const a = path[i] ?? first;
    const b = path[i + 1] ?? a;
    if (left <= length) {
      const t = length === 0 ? 0 : left / length;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    left -= length;
  }
  return path.at(-1) ?? first;
};

export const pathOf = (leg: RouteLeg | undefined, a: Point, b: Point): Coord[] =>
  leg && leg.path.length > 1 ? leg.path.map(([lat, lon]): Coord => [lon, lat]) : [[a.lon, a.lat], [b.lon, b.lat]];

/** Where the travellers are at a time of day, from the plan and the driving times. */
export const momentAt = (minute: number, stops: (Stop & Point)[], legs: RouteLeg[]): Moment | null => {
  const first = stops[0];
  if (!first) return null;
  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i] as Stop & Point;
    const next = stops[i + 1];
    if (!next || minute < endOf(stop)) return { at: [stop.lon, stop.lat], stop: i, travelling: false, leg: i, share: 0 };
    // Set off in time to arrive, or straight away when the gap is too short.
    const drive = legs[i]?.minutes ?? 10;
    const leave = Math.max(endOf(stop), toMinutes(next.start) - drive);
    const arrive = Math.max(leave + 1, toMinutes(next.start));
    if (minute < leave) return { at: [stop.lon, stop.lat], stop: i, travelling: false, leg: i, share: 0 };
    if (minute < arrive) {
      const share = (minute - leave) / (arrive - leave);
      return { at: along(pathOf(legs[i], stop, next), share), stop: i, travelling: true, leg: i, share };
    }
  }
  return null;
};
