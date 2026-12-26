import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
const media = matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();
const saved = (): Theme | null => {
  try {
    const value = localStorage.getItem('safar.theme');
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
};
let chosen = saved();
const current = (): Theme => chosen ?? (media.matches ? 'dark' : 'light');
const apply = (): void => {
  document.documentElement.dataset.theme = current();
  listeners.forEach((l) => l());
};
media.addEventListener('change', apply);
apply();

export const toggleTheme = (): void => {
  chosen = current() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('safar.theme', chosen);
  } catch {
    // The choice then lasts for this visit only.
  }
  apply();
};
export const useTheme = (): Theme => useSyncExternalStore((l) => {
  listeners.add(l);
  return () => listeners.delete(l);
}, current);
