import lz from 'lz-string';
import { newId } from './planner.js';
import { tripSchema, type Trip } from './types.js';

/** The whole trip travels inside the link, after the #, so it never reaches a server. */
export const encodeTrip = (trip: Trip, options: { spending: boolean }): string => {
  const clean: Trip = options.spending ? trip : { ...trip, days: trip.days.map((d) => ({ ...d, stops: d.stops.map((s) => ({ ...s, spent: null })) })) };
  return lz.compressToEncodedURIComponent(JSON.stringify(clean));
};

export const decodeTrip = (data: string): Trip | null => {
  try {
    const parsed = tripSchema.safeParse(JSON.parse(lz.decompressFromEncodedURIComponent(data) ?? ''));
    return parsed.success ? { ...parsed.data, id: newId() } : null;
  } catch {
    return null;
  }
};
