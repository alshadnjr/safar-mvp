import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { tripSchema, type Trip } from '../../shared/types';
import { glide } from './motion';
import { toast } from './toast';

const KEY = 'safar.trips.v2';
const listeners = new Set<() => void>();

const read = (): Trip[] => {
  try {
    const raw = z.array(z.unknown()).safeParse(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
    // One damaged trip must not take the others with it.
    return (raw.data ?? []).flatMap((item) => tripSchema.safeParse(item).data ?? []);
  } catch {
    return [];
  }
};
let trips = read();
const emit = (): void => listeners.forEach((l) => l());

const commit = (next: Trip[]): void => {
  trips = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    toast('This browser is not saving trips. Share or export the trip to keep it.');
  }
  emit();
};

window.addEventListener('storage', (event) => {
  if (event.key === KEY) {
    trips = read();
    emit();
  }
});

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useTrips = (): Trip[] => useSyncExternalStore(subscribe, () => trips);
export const useTrip = (id: string | undefined): Trip | undefined => useTrips().find((t) => t.id === id);

export const saveTrip = (trip: Trip): void => commit([trip, ...trips.filter((t) => t.id !== trip.id)]);

/** Every change can be undone from the toast that announces it. */
export const changeTrip = (id: string, change: (trip: Trip) => Trip, message?: string): void => {
  if (!trips.some((t) => t.id === id)) return;
  let before: Trip | undefined;
  // The page animates first and changes a moment later, so the trip is read then. Reading it now would let a quick second edit erase the first.
  glide(() => commit(trips.map((t) => {
    if (t.id !== id) return t;
    before = t;
    return { ...change(t), updatedAt: new Date().toISOString() };
  })));
  if (message) toast(message, { label: 'Undo', run: () => glide(() => commit(trips.map((t) => (t.id === id ? before ?? t : t)))) });
};

export const removeTrip = (id: string): void => {
  const index = trips.findIndex((t) => t.id === id);
  const gone = trips[index];
  if (!gone) return;
  commit(trips.filter((t) => t.id !== id));
  toast(`Deleted ${gone.destination.name}`, { label: 'Undo', run: () => commit(trips.toSpliced(index, 0, gone)) });
};
