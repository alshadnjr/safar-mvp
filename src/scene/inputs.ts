import { isWet } from '../../shared/rain';
import type { DayForecast, HourForecast } from '../../shared/types';
import type { SceneInput } from './draw';

const strength = (h: HourForecast | undefined): number => (h && isWet(h) ? Math.min(1, 0.45 + h.mm / 8 + (h.thunder ? 0.2 : 0)) : 0);

/** The whole day as one landscape: left is morning, right is evening. */
export const dayScene = (forecast: DayForecast | undefined, [from, to]: [number, number]): Omit<SceneInput, 'dark'> => {
  const hours = new Map(forecast?.hours.map((h) => [h.hour, h]));
  const at = (x: number): HourForecast | undefined => hours.get(Math.min(to - 1, Math.floor(from + Math.min(0.9999, Math.max(0, x)) * (to - from))));
  // The sun waits wherever the day is brightest, so it never hides behind the rain it belongs beside.
  let best = 0.8;
  let bestScore = Infinity;
  for (const x of [0.82, 0.16, 0.5, 0.33, 0.66]) {
    const score = strength(at(x)) * 5 + strength(at(x - 0.1)) + strength(at(x + 0.1)) + (at(x)?.cloud ?? 0) / 100;
    if (score < bestScore) { best = x; bestScore = score; }
  }
  return { rainAt: (x) => strength(at(x)), cloudAt: (x) => (at(x)?.cloud ?? 20) / 100, light: 1, glow: 0, sun: { x: best, y: 0.2 }, moon: false, thunder: forecast?.hours.some((h) => h.thunder && h.hour >= from && h.hour < to) ?? false };
};

const ramp = (value: number, a: number, b: number): number => Math.min(1, Math.max(0, (value - a) / (b - a)));

/** One hour, filling the whole view, with the light of that hour. */
export const hourScene = (hour: HourForecast | undefined, clock: number): Omit<SceneInput, 'dark'> & { real: true } => {
  const light = Math.min(ramp(clock, 5, 7.5), 1 - ramp(clock, 17.5, 19.5));
  const glow = Math.max(0, 1 - Math.abs(clock - 6.5) / 1.6, 1 - Math.abs(clock - 18.2) / 1.6);
  const arc = (clock - 6) / 12.5;
  return {
    real: true, rainAt: () => strength(hour), cloudAt: () => (hour?.cloud ?? 0) / 100, light, glow, moon: light < 0.35, thunder: hour?.thunder ?? false,
    sun: arc > 0 && arc < 1 ? { x: 0.08 + arc * 0.84, y: 0.52 - Math.sin(arc * Math.PI) * 0.36 } : null,
  };
};
