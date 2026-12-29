import { eventProblem, fixedEvent } from '../../shared/events';
import { stopFromPlace } from '../../shared/planner';
import { endOf, sortStops, toClock, toMinutes } from '../../shared/time';
import type { Day, Edit, Place, Stop, Trip } from '../../shared/types';
import { changeTrip } from './store';

export const mapDay = (trip: Trip, index: number, change: (day: Day) => Day): Trip => ({ ...trip, days: trip.days.map((d, i) => (i === index ? change(d) : d)) });
export const mapStop = (trip: Trip, stopId: string, change: (stop: Stop) => Stop): Trip => ({ ...trip, days: trip.days.map((d) => ({ ...d, stops: sortStops(d.stops.map((s) => (s.id === stopId ? change(s) : s))) })) });

/** First gap that fits, starting mid-morning. Falls back to after the last stop. */
export const freeSlot = (day: Day, minutes = 60): string => {
  let clock = 10 * 60;
  for (const s of sortStops(day.stops)) {
    if (toMinutes(s.start) - clock >= minutes) break;
    clock = Math.max(clock, endOf(s) + 15);
  }
  return toClock(Math.min(clock, 24 * 60 - minutes));
};

/** An evening event starts in the evening, even when that overlaps something. The plan points overlaps out. */
const startFor = (day: Day, place: Place): string => {
  const free = freeSlot(day);
  return eventProblem({ title: place.name, start: free }) ? fixedEvent(place.name)?.start ?? free : free;
};

export const addPlace = (tripId: string, dayIndex: number, place: Place): void =>
  changeTrip(tripId, (t) => mapDay(t, dayIndex, (d) => ({ ...d, stops: sortStops([...d.stops, stopFromPlace(place, startFor(d, place), 60, 0)]) })), `Added ${place.name} to day ${dayIndex + 1}`);

export const applyEdits = (trip: Trip, edits: Edit[], places: Place[]): Trip => edits.reduce((t, e) => {
  if (e.op === 'remove') return { ...t, days: t.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.id !== e.stopId) })) };
  if (e.op === 'retime') return mapStop(t, e.stopId, (s) => ({ ...s, start: e.start }));
  const place = places.find((p) => p.id === e.placeId);
  return place ? mapDay(t, e.day - 1, (d) => ({ ...d, stops: sortStops([...d.stops, stopFromPlace(place, e.start, 60, e.cost)]) })) : t;
}, trip);

export const describeEdit = (trip: Trip, edit: Edit, places: Place[]): string => {
  if (edit.op === 'add') return `Add ${places.find((p) => p.id === edit.placeId)?.name ?? 'a place'} to day ${edit.day} at ${edit.start}`;
  const title = trip.days.flatMap((d) => d.stops).find((s) => s.id === edit.stopId)?.title ?? 'a stop';
  return edit.op === 'remove' ? `Remove ${title}` : `Move ${title} to ${edit.start}`;
};
