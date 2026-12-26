import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

const media = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = (): boolean => media.matches;
export const useCalm = (): boolean => useSyncExternalStore((l) => {
  media.addEventListener('change', l);
  return () => media.removeEventListener('change', l);
}, calm);

/** Lets the browser glide things from their old place to the new one. Without support it just updates. */
export const glide = (update: () => void): void => {
  if (calm() || !('startViewTransition' in document) || document.visibilityState !== 'visible') return update();
  document.startViewTransition(() => flushSync(update));
};
