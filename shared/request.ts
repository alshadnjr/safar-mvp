import { addDays, localToday } from './time.js';
import type { Interest } from './types.js';

export interface TripRequest {
  /** Possible place names, best first. The place search decides which one is real. */
  places: string[];
  days: number;
  startDate: string;
  people: number;
  budget: number;
  interests: Interest[];
  /** What was filled in because the sentence did not say. */
  assumed: string[];
}

const NUMBER: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const count = (word: string | undefined): number | undefined => (word === undefined ? undefined : NUMBER[word.toLowerCase()] ?? (Number(word) || undefined));
const N = `(\\d{1,2}|${Object.keys(NUMBER).join('|')})`;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = `(${MONTHS.join('|')})[a-z]*`;
const NOT_A_PLACE = /^(a|an|the|my|our|your|me|us|we|them|it|this|that|day|days|night|today|tomorrow|now|next|week|weekend|morning|afternoon|evening|family|friends?|couple|kids?|children|people|two|three|four|five|six|seven|eight|nine|ten|first|each|every|under|budget|rain|trip|time|less|more|indoors?|outdoors?|town|place|places)\b/i;
const TASTE: [RegExp, Interest][] = [
  [/histor|fort|palace|heritage|monument/i, 'history'], [/nature|hill|water ?fall|wildlife|trek|beach/i, 'nature'], [/food|eat|street food/i, 'food'],
  [/craft|shopping|market/i, 'crafts'], [/\bart\b|museum|gallery/i, 'art'], [/temple|church|mosque|spiritual|pilgrim/i, 'faith'], [/view|sunset|sunrise/i, 'views'], [/kid|child|family/i, 'family'],
];

const iso = (year: number, month: number, day: number): string | undefined => {
  const date = new Date(Date.UTC(year, month, day));
  return date.getUTCMonth() === month ? date.toISOString().slice(0, 10) : undefined;
};
const findDate = (text: string, today: string): string | undefined => {
  if (/\btomorrow\b/i.test(text)) return addDays(today, 1);
  if (/\btoday\b/i.test(text)) return today;
  const exact = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(text);
  if (exact) return iso(Number(exact[1]), Number(exact[2]) - 1, Number(exact[3]));
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+(\\d{4}))?`, 'i').exec(text);
  const monthFirst = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, 'i').exec(text);
  const found = dayFirst ? [dayFirst[1], dayFirst[2], dayFirst[3]] : monthFirst ? [monthFirst[2], monthFirst[1], monthFirst[3]] : null;
  if (found) {
    const month = MONTHS.indexOf((found[1] ?? '').slice(0, 3).toLowerCase());
    const thisYear = Number(today.slice(0, 4));
    if (found[2]) return iso(Number(found[2]), month, Number(found[0]));
    const near = iso(thisYear, month, Number(found[0]));
    return near && near < today ? iso(thisYear + 1, month, Number(found[0])) : near;
  }
  if (/\bweekend\b/i.test(text)) {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    return addDays(today, (6 - weekday + 7) % 7);
  }
  return undefined;
};

/** Reads "Plan 3 days in Hampi from 18 July for 4 people under 15,000". Null when it is not asking for a new trip. */
export const readTripRequest = (raw: string, today = localToday()): TripRequest | null => {
  const text = raw.replace(/\s+/g, ' ').trim();
  const asks = /\b(plan|create|make|build|give|suggest|want|need|organi[sz]e|design|book)\b.*\b(trip|itinerary|days?|nights?|weekend|holiday|vacation|tour|visit)\b/i.test(text)
    || /\b(trip|itinerary|holiday|tour|weekend|vacation)\s+(to|in|for|at)\b/i.test(text) || new RegExp(`^${N}[- ]?(days?|nights?)\\b`, 'i').test(text)
    || new RegExp(`${N}[- ]?days?\\s+(trip|itinerary|tour|plan)\\b`, 'i').test(text);
  // "Day 2" points at a day of the trip that is already open.
  if (!asks || /\bday \d+\b/i.test(text)) return null;
  const places: string[] = [];
  const add = (value: string | undefined): void => {
    const name = value?.replace(/^(visit(ing)?|see(ing)?|explor(e|ing))\s+/i, '').trim();
    if (name && name.length > 1 && !NOT_A_PLACE.test(name) && !new RegExp(`^${MONTH}$`, 'i').test(name) && !places.includes(name)) places.push(name);
  };
  const stop = '(?=\\s+(?:from|for|on|with|under|starting|suitable|in|next|this|tomorrow|today|within|and|at|by|of|to|trip|itinerary|tour|holiday)\\b|\\s+\\d|\\s*[,.?!;]|\\s*$)';
  for (const lead of ['to', 'in', 'visit(?:ing)?', 'explor(?:e|ing)', 'around', 'for', 'at']) for (const m of text.matchAll(new RegExp(`\\b${lead}\\s+(\\p{L}[\\p{L}.'’ -]*?)${stop}`, 'giu'))) add(m[1]);
  // "Hampi 3 day trip" and "a Hampi trip"
  for (const m of text.matchAll(/\b(\p{Lu}[\p{L}'’]+(?: \p{Lu}[\p{L}'’]+)*)\b/gu)) if (!/^(plan|create|make|build|give|suggest|can|could|please|i|need|want|trip|day|what|when|where|which|who|how|why|will|is|are|do|does|show|tell|change|move|remove|add|swap|find|let)\b/i.test(m[1] ?? '')) add(m[1]);
  if (places.length === 0) return null;

  const assumed: string[] = [];
  const weekend = /\bweekend\b/i.test(text);
  const length = count(new RegExp(`\\b${N}[- ]?(?:days?|nights?)\\b`, 'i').exec(text)?.[1]) ?? (weekend ? 2 : /\bweek\b/i.test(text) ? 7 : undefined);
  const days = Math.min(14, Math.max(1, length ?? 3));
  if (!length) assumed.push('3 days');
  const group = count(new RegExp(`\\b${N}\\s+(?:people|persons?|adults|friends|of us|travell?ers)\\b`, 'i').exec(text)?.[1]) ?? count(new RegExp(`\\b(?:family|group) of ${N}\\b`, 'i').exec(text)?.[1]) ?? (/\b(solo|alone|myself)\b/i.test(text) ? 1 : /\bcouple\b/i.test(text) ? 2 : /\bfamily\b/i.test(text) ? 4 : undefined);
  const people = Math.min(30, group ?? 2);
  if (!group) assumed.push('2 people');
  const date = findDate(text, today);
  const startDate = date && date >= today ? date : addDays(today, 1);
  if (!date || date < today) assumed.push('starting tomorrow');
  const money = /(?:₹|\brs\.?|\binr|\bunder|\bwithin|\bbudget(?: of| is)?|\bbelow|\babout)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?)?\b/i.exec(text) ?? /\b(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?)?\s*(?:rupees|rs\b|inr)/i.exec(text) ?? /\b(\d+(?:\.\d+)?)\s*(k|thousand|lakhs?)\b/i.exec(text);
  const amount = money ? Number((money[1] ?? '').replace(/,/g, '')) * (/^(k|thousand)/i.test(money[2] ?? '') ? 1000 : /^lakh/i.test(money[2] ?? '') ? 100_000 : 1) : undefined;
  const budget = amount && amount >= 100 ? Math.min(100_000_000, amount) : people * days * 1500;
  if (budget !== amount) assumed.push(`a budget of \u20b9${budget.toLocaleString('en-IN')}`);
  return { places: places.slice(0, 4), days, startDate, people, budget, interests: TASTE.flatMap(([rule, interest]) => (rule.test(text) ? [interest] : [])), assumed };
};
