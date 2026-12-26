import { endOf, toMinutes } from './time.js';
import type { Stop } from './types.js';

const DAYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];
const RULE = /^(?:((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:[-,](?:Mo|Tu|We|Th|Fr|Sa|Su))*)\s+)?((?:\d{1,2}:\d{2}-\d{1,2}:\d{2})(?:\s*,\s*\d{1,2}:\d{2}-\d{1,2}:\d{2})*|off|closed)$/i;

const covers = (spec: string | undefined, day: number): boolean => !spec || spec.toLowerCase().split(',').some((part) => {
  const [from = '', to = from] = part.split('-');
  const a = DAYS.indexOf(from);
  const b = DAYS.indexOf(to);
  return a <= b ? day >= a && day <= b : day >= a || day <= b;
});

/**
 * Reads the common forms of OpenStreetMap opening hours. Null means "not sure", which covers holidays,
 * seasons and anything unusual, so SAFAR stays quiet instead of guessing. An empty list means closed.
 */
export const openOn = (hours: string | undefined, date: string): [number, number][] | null => {
  if (!hours) return null;
  if (hours.trim() === '24/7') return [[0, 1440]];
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  let windows: [number, number][] | null = null;
  let listsOpenDays = false;
  for (const raw of hours.split(';').map((r) => r.trim()).filter(Boolean)) {
    // Public holidays are not known here, so that part is left to the reader.
    if (/^(PH|SH)\s+(off|closed)$/i.test(raw)) continue;
    const rule = RULE.exec(raw);
    if (!rule) return null;
    const off = /off|closed/i.test(rule[2] ?? '');
    if (!off) listsOpenDays = true;
    if (!covers(rule[1], day)) continue;
    windows = off ? [] : (rule[2] ?? '').split(',').map((w) => {
      const [from = '', to = ''] = w.trim().split('-');
      const start = toMinutes(from);
      const end = toMinutes(to);
      return [start, end <= start ? end + 1440 : end];
    });
  }
  // "Tu off" says nothing about the other days. "Mo-Fr 09:00-17:00" does.
  return windows ?? (listsOpenDays ? [] : null);
};

export const hoursProblem = (stop: Pick<Stop, 'start' | 'minutes'>, hours: string | undefined, date: string): string | null => {
  const windows = openOn(hours, date);
  if (!windows) return null;
  if (windows.length === 0) return 'Listed as closed on this day';
  const from = toMinutes(stop.start);
  const to = endOf(stop);
  if (windows.some(([a, b]) => from >= a && to <= b)) return null;
  return `Listed hours: ${hours ?? ''}`;
};
