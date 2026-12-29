import { fixedEvent } from './events.js';
import { hasPoint, kmBetween } from './geo.js';
import { hoursProblem } from './hours.js';
import { endOf, sortStops, toMinutes } from './time.js';
import type { Day, DayForecast, HourForecast, Place, Stop, Trip } from './types.js';

export const RAIN_CHANCE = 55;
export const RAIN_MM = 0.3;
const HEAVY_MM = 4;

export const isWet = (hour: HourForecast): boolean => hour.thunder || (hour.chance >= RAIN_CHANCE && hour.mm >= RAIN_MM);

const hoursDuring = (stop: Pick<Stop, 'start' | 'minutes'>, forecast: DayForecast): HourForecast[] => {
  const from = toMinutes(stop.start);
  const to = endOf(stop);
  return forecast.hours.filter((h) => h.hour * 60 < to && (h.hour + 1) * 60 > from);
};

export interface Risk {
  chance: number;
  mm: number;
  thunder: boolean;
  fromHour: number;
  toHour: number;
}

/** Outdoor stops are at risk in any wet hour. Partly covered stops only in heavy rain or thunder. */
export const riskFor = (stop: Pick<Stop, 'start' | 'minutes' | 'setting'>, forecast: DayForecast | undefined): Risk | null => {
  if (!forecast || stop.setting === 'indoor') return null;
  const wet = hoursDuring(stop, forecast).filter((h) => isWet(h) && (stop.setting === 'outdoor' || h.thunder || h.mm >= HEAVY_MM));
  const first = wet[0];
  const last = wet[wet.length - 1];
  if (!first || !last) return null;
  return {
    chance: Math.max(...wet.map((h) => h.chance)),
    mm: wet.reduce((sum, h) => sum + h.mm, 0),
    thunder: wet.some((h) => h.thunder),
    fromHour: first.hour,
    toHour: last.hour + 1,
  };
};

export const atRisk = (day: Day, forecast: DayForecast | undefined): Stop[] => day.stops.filter((s) => riskFor(s, forecast));

export type Proposal =
  | { type: 'trade'; stopId: string; withId: string; title: string; withTitle: string; start: string; withStart: string }
  | { type: 'swap'; stopId: string; title: string; place: Place; km: number | null }
  | { type: 'none'; stopId: string; title: string };

const pad = (hour: number): string => `${String(hour).padStart(2, '0')}:00`;
export const describeRisk = (risk: Risk): string =>
  `${risk.thunder ? 'Thunderstorms' : 'Rain'} ${pad(risk.fromHour)} to ${risk.toHour === 24 ? '24:00' : pad(risk.toHour)}, ${risk.chance}% chance`;

const tradeSlots = (a: Stop, b: Stop): [Stop, Stop] => [{ ...a, start: b.start }, { ...b, start: a.start }];

const fits = (stops: Stop[]): boolean => {
  const sorted = sortStops(stops);
  return sorted.every((s, i) => {
    const next = sorted[i + 1];
    return !next || endOf(s) <= toMinutes(next.start);
  }) && sorted.every((s) => endOf(s) <= 24 * 60);
};

/**
 * Keep the stop if possible: first trade times with a stop that is fine in the rain,
 * and only then suggest a real indoor place nearby. Meals, hotels and events with their own hour are not traded.
 */
export const proposeChanges = (day: Day, forecast: DayForecast | undefined, places: Place[], usedPlaceIds: Iterable<string> = []): Proposal[] => {
  if (!forecast) return [];
  let working = [...day.stops];
  const used = new Set(usedPlaceIds);
  const proposals: Proposal[] = [];
  const moved = new Set<string>();

  for (const { id } of day.stops) {
    const stop = working.find((s) => s.id === id);
    if (!stop || moved.has(id) || !riskFor(stop, forecast)) continue;

    const partner = fixedEvent(stop.title) ? undefined : working.find((other) => {
      if (other.id === id || moved.has(other.id) || other.kind === 'food' || other.kind === 'stay' || other.spent !== null || fixedEvent(other.title)) return false;
      const [a, b] = tradeSlots(stop, other);
      if (riskFor(a, forecast) || riskFor(b, forecast)) return false;
      if (hoursProblem(a, a.hours, day.date) || hoursProblem(b, b.hours, day.date)) return false;
      return fits(working.map((s) => (s.id === a.id ? a : s.id === b.id ? b : s)));
    });
    if (partner && stop.kind !== 'food' && stop.kind !== 'stay') {
      const [a, b] = tradeSlots(stop, partner);
      working = working.map((s) => (s.id === a.id ? a : s.id === b.id ? b : s));
      moved.add(a.id).add(b.id);
      proposals.push({ type: 'trade', stopId: id, withId: partner.id, title: stop.title, withTitle: partner.title, start: a.start, withStart: b.start });
      continue;
    }

    const wantFood = stop.kind === 'food';
    const place = places
      .filter((p) => p.setting === 'indoor' && !used.has(p.id) && !hoursProblem(stop, p.hours, day.date) && (wantFood ? p.kind === 'food' : p.kind === 'sight' || p.kind === 'shop'))
      .map((p) => ({ p, score: (hasPoint(stop) ? kmBetween(stop, p) : 0) - Math.min(p.weight, 6) }))
      .sort((x, y) => x.score - y.score)[0]?.p;
    if (place) {
      used.add(place.id);
      proposals.push({ type: 'swap', stopId: id, title: stop.title, place, km: hasPoint(stop) ? kmBetween(stop, place) : null });
    } else {
      proposals.push({ type: 'none', stopId: id, title: stop.title });
    }
  }
  return proposals;
};

export const applyProposal = (day: Day, proposal: Proposal, reason: string): Day => {
  if (proposal.type === 'none') return day;
  if (proposal.type === 'trade') {
    return {
      ...day,
      stops: sortStops(day.stops.map((s) => {
        if (s.id === proposal.stopId) return { ...s, start: proposal.start, change: { from: `${s.title} at ${s.start}`, reason } };
        if (s.id === proposal.withId) return { ...s, start: proposal.withStart, change: { from: `${s.title} at ${s.start}`, reason } };
        return s;
      })),
    };
  }
  const { place } = proposal;
  return {
    ...day,
    stops: day.stops.map((s) => s.id === proposal.stopId
      ? { ...s, title: place.name, kind: place.kind, setting: place.setting, placeId: place.id, wikidata: place.wikidata, address: place.address, hours: place.hours, lat: place.lat, lon: place.lon, note: place.hours ? '' : 'Check opening hours before you go.', change: { from: s.title, reason } }
      : s),
  };
};

export const usedPlaces = (trip: Pick<Trip, 'days'>): string[] =>
  trip.days.flatMap((d) => d.stops.flatMap((s) => (s.placeId ? [s.placeId] : [])));

/** A made-up shower for rehearsing the replan. Callers must label it as a rehearsal. */
export const rehearsalForecast = (date: string, fromHour: number, toHour: number, temp = 24): DayForecast => ({
  date,
  hours: Array.from({ length: 24 }, (_, hour) => {
    const inside = hour >= fromHour && hour < toHour;
    const edge = hour === fromHour - 1 || hour === toHour;
    return { hour, chance: inside ? 85 : edge ? 35 : 5, mm: inside ? 3 : 0, temp, thunder: false, cloud: inside ? 95 : edge ? 70 : 20 };
  }),
});

/**
 * When to start a rehearsal so that it shows something: the hour nearest 14:00 whose rain catches an outdoor stop,
 * and best of all one that a trade can save. 14:00 when the whole day is under cover.
 */
export const rehearsalHour = (day: Day): number => {
  const hours = Array.from({ length: 15 }, (_, i) => i + 6).sort((a, b) => Math.abs(a - 14) - Math.abs(b - 14));
  const caught = hours.filter((h) => atRisk(day, rehearsalForecast(day.date, h, h + 3)).length > 0);
  return caught.find((h) => proposeChanges(day, rehearsalForecast(day.date, h, h + 3), []).some((p) => p.type === 'trade')) ?? caught[0] ?? 14;
};
