import { photoFinder, type PhotoAsk } from '../../shared/photos';
import type { Photo } from '../../shared/types';

const find = photoFinder(async (url) => {
  const response = await fetch(`${url}&origin=*`, { signal: AbortSignal.timeout(9000) });
  // 429 means too many at once. It is treated like the busy answer, so it waits and asks again.
  return response.status === 429 ? { error: 'busy' } : response.json();
});

const KEY = 'safar.photos.v1';
const WEEK = 7 * 24 * 3600_000;
type Saved = Record<string, [at: number, photo: Photo | null]>;
const read = (): Saved => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return value !== null && typeof value === 'object' ? (value as Saved) : {};
  } catch {
    return {};
  }
};
const saved = read();
const isPhoto = (p: unknown): p is Photo => typeof p === 'object' && p !== null && /^https:\/\/[\w.-]+\.wikimedia\.org\//.test(String((p as Photo).url)) && /^https:\/\/commons\.wikimedia\.org\//.test(String((p as Photo).source));

/** Remembered in this browser for a week, so a trip opened again shows its photos at once. */
export const photoOf = async (ask: PhotoAsk): Promise<{ photo: Photo | null }> => {
  const key = `${ask.wide ? 'w' : 'n'}|${ask.wikidata ?? ''}|${ask.name.toLowerCase()}|${ask.point.lat.toFixed(2)},${ask.point.lon.toFixed(2)}`;
  const hit = saved[key];
  if (Array.isArray(hit) && Date.now() - Number(hit[0]) < WEEK && (hit[1] === null || isPhoto(hit[1]))) return { photo: hit[1] };
  const photo = await find(ask);
  saved[key] = [Date.now(), photo];
  try {
    const recent = Object.entries(saved).sort((a, b) => b[1][0] - a[1][0]).slice(0, 400);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(recent)));
  } catch { /* It is only a shortcut. */ }
  return { photo };
};
