import type { Point, RouteLeg } from './types.js';

const rad = (deg: number): number => (deg * Math.PI) / 180;

export const kmBetween = (a: Point, b: Point): number => {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** Straight line stretched by 1.4 for road bends, at 28 km/h. Always shown as an estimate. */
export const estimateLeg = (a: Point, b: Point): RouteLeg => {
  const km = kmBetween(a, b) * 1.4;
  return { km, minutes: Math.max(2, Math.round((km / 28) * 60)), delayMinutes: 0, path: [[a.lat, a.lon], [b.lat, b.lon]] };
};

export const hasPoint = <T extends { lat?: number | undefined; lon?: number | undefined }>(item: T): item is T & Point =>
  typeof item.lat === 'number' && typeof item.lon === 'number';
