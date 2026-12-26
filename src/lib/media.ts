import { useSyncExternalStore } from 'react';

const lists = new Map<string, MediaQueryList>();
const list = (query: string): MediaQueryList => {
  const found = lists.get(query) ?? matchMedia(query);
  lists.set(query, found);
  return found;
};
export const useMedia = (query: string): boolean => useSyncExternalStore((l) => {
  list(query).addEventListener('change', l);
  return () => list(query).removeEventListener('change', l);
}, () => list(query).matches);
