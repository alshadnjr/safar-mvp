import { useEffect, useRef } from 'react';
import { useCalm } from '../lib/motion';

interface Streak { x: number; y: number; depth: number }
const noise = (n: number): number => {
  const s = Math.sin(n * 91.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Rain in front of a photo: a grey cast, three depths of streaks, and splashes on the ground. Draws nothing at zero. */
export const RainOverlay = ({ strength }: { strength: number }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useCalm();
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || strength <= 0) return;
    let frame = 0;
    let seen = false;
    let w = 0;
    let h = 0;
    let streaks: Streak[] = [];
    let shown = still ? 1 : 0;
    const paint = (seconds: number): void => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = `rgba(38,52,62,${0.3 * shown * Math.min(1, strength + 0.2)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = 'round';
      for (const [near, far, width, alpha] of [[0, 0.4, 1.2, 0.45], [0.4, 0.75, 1.8, 0.62], [0.75, 1, 2.8, 0.8]] as const) {
        ctx.beginPath();
        for (const s of streaks) {
          if (s.depth < near || s.depth >= far) continue;
          const long = 18 + s.depth * 52;
          const y = ((s.y * h + seconds * (620 + s.depth * 900)) % (h + long * 2)) - long;
          const x = s.x * (w + 120) - y * 0.14;
          ctx.moveTo(x, y);
          ctx.lineTo(x - long * 0.14, y + long);
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = `rgba(232,241,245,${alpha * shown})`;
        ctx.stroke();
      }
      // Splashes: small rings that open and fade where the ground is.
      ctx.lineWidth = 1.4;
      for (let i = 0; i < streaks.length; i += 5) {
        const s = streaks[i] as Streak;
        const beat = seconds * 1.7 + s.depth * 7;
        const age = beat % 1;
        const spot = noise(Math.floor(beat) * 3.1 + i);
        ctx.beginPath();
        ctx.ellipse(spot * w, h * (0.62 + noise(spot * 97 + i) * 0.38), 2 + age * 12, 0.8 + age * 3.6, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232,241,245,${0.6 * (1 - age) * shown * strength})`;
        ctx.stroke();
      }
    };
    const loop = (ms: number): void => {
      shown = Math.min(1, shown + 0.05);
      paint(ms / 1000);
      frame = requestAnimationFrame(loop);
    };
    const sync = (): void => {
      cancelAnimationFrame(frame);
      if (still) paint(1);
      else if (seen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const size = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 1.5);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      streaks = Array.from({ length: Math.round(Math.max(150, Math.min(700, w * 0.46)) * (0.35 + strength * 0.65)) }, (_, i) => ({ x: noise(i + 0.2), y: noise(i + 0.6), depth: noise(i + 0.9) }));
      if (still) paint(1);
    });
    size.observe(el);
    const view = new IntersectionObserver(([entry]) => { seen = entry?.isIntersecting ?? false; sync(); });
    view.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
      document.removeEventListener('visibilitychange', sync);
      ctx.clearRect(0, 0, w, h);
    };
  }, [strength, still]);
  return <canvas ref={canvas} className="rain-overlay" aria-hidden="true" />;
};
