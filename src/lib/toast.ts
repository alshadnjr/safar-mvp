import { useSyncExternalStore } from 'react';

export interface Toast { id: number; text: string; action?: { label: string; run: () => void } | undefined }
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let count = 0;
const listeners = new Set<() => void>();
const set = (next: Toast | null): void => {
  current = next;
  listeners.forEach((l) => l());
};

export const dismissToast = (): void => {
  clearTimeout(timer);
  set(null);
};
export const holdToast = (): void => clearTimeout(timer);
export const releaseToast = (): void => {
  clearTimeout(timer);
  timer = setTimeout(() => set(null), current?.action ? 8000 : 4500);
};
export const toast = (text: string, action?: Toast['action']): void => {
  set({ id: ++count, text, action });
  releaseToast();
};
export const useToast = (): Toast | null => useSyncExternalStore((l) => {
  listeners.add(l);
  return () => listeners.delete(l);
}, () => current);
