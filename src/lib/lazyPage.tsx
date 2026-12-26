import { lazy, type ComponentType } from 'react';

const all: (() => Promise<unknown>)[] = [];

/** A page in its own file. Once fetched it renders at once, so moving between pages has no loading gap to cut the animation. */
export const lazyPage = (load: () => Promise<{ default: ComponentType }>) => {
  let Ready: ComponentType | undefined;
  const fetchPage = () => load().then((m) => { Ready = m.default; return m; });
  const Later = lazy(fetchPage);
  all.push(fetchPage);
  return () => (Ready ? <Ready /> : <Later />);
};

/** Fetches the other pages once the first one has settled. */
export const warmPages = (): void => {
  const run = (): void => { for (const load of all) void load().catch(() => undefined); };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
};
