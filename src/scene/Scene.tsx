import { useEffect, useRef } from 'react';
import { useCalm } from '../lib/motion';
import { useTheme } from '../lib/theme';
import { drawScene, makeDrops, type SceneInput } from './draw';

/** Runs only while on screen and in a visible tab. With reduced motion it is a still picture. */
export const Scene = ({ input, className = '' }: { input: Omit<SceneInput, 'dark'> & { real?: boolean }; className?: string }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const still = useCalm();
  const latest = useRef({ ...input, dark: theme === 'dark' && !input.real });
  const redraw = useRef<() => void>(() => undefined);
  useEffect(() => {
    latest.current = { ...input, dark: theme === 'dark' && !input.real };
    redraw.current();
  }, [input, theme]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    let frame = 0;
    let seen = false;
    let w = 0;
    let h = 0;
    let drops = makeDrops(0);
    const paint = (seconds: number): void => {
      if (w > 0 && h > 0) drawScene(ctx, w, h, seconds, latest.current, drops);
    };
    const loop = (ms: number): void => {
      paint(ms / 1000);
      frame = requestAnimationFrame(loop);
    };
    const sync = (): void => {
      cancelAnimationFrame(frame);
      if (still) paint(4);
      else if (seen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const size = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio, 1.75);
      w = box.width;
      h = box.height;
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drops = makeDrops(Math.round(Math.min(620, w * 0.5)));
      paint(4);
    });
    size.observe(el);
    const view = new IntersectionObserver(([entry]) => { seen = entry?.isIntersecting ?? false; sync(); });
    view.observe(el);
    document.addEventListener('visibilitychange', sync);
    redraw.current = () => { if (still) paint(4); };
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [still]);
  return <canvas ref={canvas} className={`scene ${className}`} aria-hidden="true" />;
};
