import { toMinutes } from './time.js';
import type { Place, Stop } from './types.js';

/**
 * Things that happen at their own hour, so SAFAR must not slide them around the day.
 * Known by name, because the maps have no tag for it. Exact times change with the season and are not claimed here.
 */
export interface FixedEvent {
  part: 'morning' | 'evening' | null;
  /** Any start in this span is plausible, in minutes after midnight. */
  from: number;
  to: number;
  /** Used when SAFAR has to pick a time itself. */
  start: string;
}

const EVENING: FixedEvent = { part: 'evening', from: 16 * 60 + 30, to: 21 * 60, start: '18:15' };
const MORNING: FixedEvent = { part: 'morning', from: 4 * 60, to: 8 * 60, start: '05:30' };
const ANYTIME: FixedEvent = { part: null, from: 0, to: 24 * 60, start: '18:15' };
/** "Sunset Point" is a place you can visit all day. "Sunset at the fort" is not. */
const NOT_A_POINT = '(?!\\s*(?:point|view|beach|park|hotel|cafe|restaurant|resort))';
const RULES: [RegExp, FixedEvent][] = [
  [new RegExp(`\\b(?:subah[- ]e[- ]banaras|(?:morning|mangala|dawn|sunrise)\\s+(?:ganga\\s+)?aa?rth?i|sun ?rise\\b${NOT_A_POINT})`, 'i'), MORNING],
  [new RegExp(`\\b(?:(?:ganga|evening|sandhya|sandhi|maha)\\s+(?:\\w+\\s+)?aa?rth?i|(?:light|sound)\\s*(?:and|&|n)\\s*(?:sound|light)|beating (?:the )?retreat|sun ?set\\b${NOT_A_POINT})`, 'i'), EVENING],
  // Temples hold this one several times a day, so only the hour it was given is trusted.
  [/\baa?rth?i\b/i, ANYTIME],
];

export const fixedEvent = (name: string): FixedEvent | null => RULES.find(([rule]) => rule.test(name))?.[1] ?? null;

export const eventProblem = (stop: Pick<Stop, 'title' | 'start'>): string | null => {
  const event = fixedEvent(stop.title);
  const at = toMinutes(stop.start);
  return event?.part && (at < event.from || at > event.to) ? `Usually held in the ${event.part}. Check the time before you go` : null;
};

/** The given start when it suits the place, otherwise the event's own part of the day. */
export const suitableStart = (place: Pick<Place, 'name'>, start: string): string =>
  eventProblem({ title: place.name, start }) ? fixedEvent(place.name)?.start ?? start : start;
