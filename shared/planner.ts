import { eventProblem, fixedEvent, suitableStart } from './events.js';
import { kmBetween } from './geo.js';
import { hoursProblem } from './hours.js';
import { addDays, sortStops, toClock, toMinutes } from './time.js';
import type { Day, Interest, Pace, Place, PlanRequest, Stop, Trip } from './types.js';

export const newId = (): string => globalThis.crypto.randomUUID().slice(0, 8);

const SLOTS: Record<Pace, { start: string; minutes: number; food?: boolean }[]> = {
  slow: [{ start: '10:00', minutes: 105 }, { start: '13:00', minutes: 75, food: true }, { start: '15:30', minutes: 105 }],
  steady: [{ start: '09:00', minutes: 105 }, { start: '11:15', minutes: 75 }, { start: '13:00', minutes: 60, food: true }, { start: '15:00', minutes: 90 }, { start: '17:15', minutes: 75 }],
  full: [{ start: '08:30', minutes: 90 }, { start: '10:30', minutes: 75 }, { start: '12:15', minutes: 60, food: true }, { start: '13:45', minutes: 75 }, { start: '15:30', minutes: 75 }, { start: '17:15', minutes: 75 }, { start: '19:30', minutes: 60, food: true }],
};
export const stopsPerDay = (pace: Pace): number => SLOTS[pace].length;

const score = (place: Place, interests: Interest[]): number =>
  place.weight + 3 * place.interests.filter((i) => interests.includes(i)).length
  // A shop is worth a slot when somebody asked for shopping, or when nothing else is left.
  - (place.kind === 'shop' && !place.interests.some((i) => interests.includes(i)) ? 4 : 0);

/** Share of the budget held for beds and transport, which SAFAR does not book. */
const ACTIVITY_SHARE = 0.45;

export const stopFromPlace = (place: Place, start: string, minutes: number, cost: number): Stop => ({
  id: newId(),
  title: place.name,
  start,
  minutes,
  kind: place.kind,
  setting: place.setting,
  note: '',
  cost,
  spent: null,
  placeId: place.id,
  ...(place.wikidata ? { wikidata: place.wikidata } : {}),
  address: place.address,
  hours: place.hours,
  lat: place.lat,
  lon: place.lon,
});

export const roundCost = (n: number): number => Math.max(0, Math.round(n / 10) * 10);

/**
 * Plan from map data alone. Picks the best match, then fills the day with what is close to it,
 * so a day stays in one part of town.
 */
export const planFromPlaces = (request: PlanRequest, places: Place[]): Day[] => {
  const rank = (list: Place[]): Place[] => [...list].sort((a, b) => score(b, request.interests) - score(a, request.interests));
  let sights = rank(places.filter((p) => p.kind === 'sight' || p.kind === 'shop'));
  let food = rank(places.filter((p) => p.kind === 'food'));
  const slots = SLOTS[request.pace];
  const totalSlots = slots.length * request.days;
  const perStop = (request.budget * ACTIVITY_SHARE) / Math.max(1, totalSlots);

  // The fifth church of a trip is worth less than the first museum.
  const seen = new Map<string, number>();
  const worth = (p: Place): number => score(p, request.interests) - (p.kind === 'food' ? 0 : 0.8 * (seen.get(p.category) ?? 0));
  // An evening event may take the last sightseeing slot, a little later than usual.
  const lastSight = [...slots].reverse().find((s) => !s.food);
  const startOf = (p: Place, slot: { start: string }): string => (slot === lastSight && fixedEvent(p.name)?.part === 'evening' ? suitableStart({ name: p.name }, '00:00') : slot.start);
  const sightSlots = slots.filter((s) => !s.food).length;

  return Array.from({ length: request.days }, (_, index) => {
    // In a small town, share the sights out so the last day is not left empty.
    let left = Math.min(sightSlots, Math.ceil(sights.length / (request.days - index)));
    const anchor = sights[0] ?? food[0];
    const date = addDays(request.startDate, index);
    const near = (list: Place[], slot: { start: string; minutes: number }): Place | undefined =>
      anchor && list.filter((p) => { const start = startOf(p, slot); return !eventProblem({ title: p.name, start }) && !hoursProblem({ ...slot, start }, p.hours, date); }).slice(0, 30).sort((a, b) => kmBetween(anchor, a) - worth(a) - (kmBetween(anchor, b) - worth(b)))[0];
    const stops: Stop[] = [];
    for (const slot of slots) {
      if (!slot.food && left === 0) continue;
      const pick = near(slot.food ? food : sights, slot);
      if (!pick) continue;
      if (slot.food) food = food.filter((p) => p.id !== pick.id);
      else {
        sights = sights.filter((p) => p.id !== pick.id);
        seen.set(pick.category, (seen.get(pick.category) ?? 0) + 1);
        left -= 1;
      }
      stops.push(stopFromPlace(pick, startOf(pick, slot), Math.min(slot.minutes, fixedEvent(pick.name) ? 60 : slot.minutes), roundCost(perStop * (slot.food ? 1.4 : 0.8))));
    }
    return { date, stops };
  });
};

/** Said out loud when the map has less than the trip needs, so a short day is never a surprise. */
export const planCaution = (days: Day[], town: string, pace: Pace, partial: boolean): string | undefined => {
  const said = [
    ...(days.some((d) => d.stops.length < stopsPerDay(pace)) ? [`Few places are mapped around ${town}, so some days are short. Add stops you know, or take fewer days.`] : []),
    ...(partial ? ['One map service did not answer, so some places may be missing. Planning again in a few minutes may find more.'] : []),
  ];
  return said.length ? said.join(' ') : undefined;
};

export const buildTrip = (request: PlanRequest, days: Day[], source: Trip['source']): Trip => {
  const now = new Date().toISOString();
  return { version: 2, id: newId(), destination: request.destination, days, people: request.people, pace: request.pace, interests: request.interests, budget: request.budget, source, createdAt: now, updatedAt: now };
};

/** Push overlapping stops later so a model can never hand back an impossible day. */
export const untangle = (stops: Stop[]): Stop[] => {
  let clock = 0;
  const out: Stop[] = [];
  for (const stop of sortStops(stops)) {
    const start = Math.max(toMinutes(stop.start), clock);
    if (start + stop.minutes > 24 * 60) continue;
    out.push({ ...stop, start: toClock(start) });
    clock = start + stop.minutes;
  }
  return out;
};
