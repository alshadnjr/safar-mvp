import { z } from 'zod';
import { formatMoney } from '../../shared/time';
import { readTripRequest } from '../../shared/request';
import { editSchema, type Destination, type Trip } from '../../shared/types';
import { api } from './api';
import { saveTrip } from './store';

const messageSchema = z.object({
  id: z.number(),
  role: z.enum(['user', 'assistant']),
  text: z.string().max(6000),
  /** Shows the trip day by day under the words. */
  plan: z.boolean().optional(),
  edits: z.array(editSchema).optional(),
  done: z.enum(['applied', 'dismissed']).optional(),
});
export type Message = z.infer<typeof messageSchema>;
const key = (tripId: string): string => `safar.chat.${tripId}`;

/** The chat stays with its trip in this browser. */
export const loadChat = (trip: Trip): Message[] => {
  try {
    const saved = z.array(messageSchema).safeParse(JSON.parse(localStorage.getItem(key(trip.id)) ?? 'null'));
    if (saved.success) return saved.data;
  } catch { /* An unreadable chat is an empty one. */ }
  return trip.source === 'sample' ? [
    { id: 1, role: 'user', text: `Plan 2 days in Mysuru for ${trip.people} people under \u20b912,000` },
    { id: 2, role: 'assistant', text: 'Here is a two-day plan for Mysuru. Pick a stop to see it on the map, or tell me what to change.', plan: true },
  ] : [];
};
export const saveChat = (tripId: string, messages: Message[]): void => {
  try {
    if (messages.length) localStorage.setItem(key(tripId), JSON.stringify(messages.slice(-40)));
    else localStorage.setItem(key(tripId), '[]');
  } catch { /* The chat then lasts for this visit only. */ }
};

const plain = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/** Builds and saves a trip from one sentence. Null when the sentence is not asking for one, or names no place we can find. */
export const planFromSentence = async (text: string, said = text): Promise<{ trip: Trip } | { missing: string } | null> => {
  const request = readTripRequest(text);
  if (!request) return null;
  let destination: Destination | undefined;
  for (const name of request.places) {
    if (name.length < 2) continue;
    const { results } = await api.destinations(name.slice(0, 80));
    // The search also returns loose matches, so the name has to agree.
    const same = results.filter((r) => plain(r.name).startsWith(plain(name).slice(0, 5)) || plain(name).startsWith(plain(r.name)));
    destination = same.find((r) => r.region.endsWith('India')) ?? same[0] ?? results.find((r) => r.region.endsWith('India'));
    if (destination) break;
  }
  if (!destination) return { missing: request.places[0] ?? '' };
  const { trip, caution } = await api.plan({ destination, startDate: request.startDate, days: request.days, people: request.people, pace: 'steady', interests: request.interests, budget: request.budget });
  saveTrip(trip);
  const guess = request.assumed.length ? ` You did not say, so I assumed ${request.assumed.length > 1 ? `${request.assumed.slice(0, -1).join(', ')} and ${request.assumed.at(-1)}` : request.assumed[0]}.` : '';
  saveChat(trip.id, [
    { id: 1, role: 'user', text: said },
    { id: 2, role: 'assistant', text: `Here is a plan for ${trip.days.length === 1 ? 'one day' : `${trip.days.length} days`} in ${trip.destination.name}, for ${trip.people} within ${formatMoney(trip.budget)}.${guess}${caution ? ` ${caution}` : ''}`, plan: true },
  ]);
  return { trip };
};
