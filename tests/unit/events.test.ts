import { describe, expect, it } from 'vitest';
import { eventProblem, fixedEvent } from '../../shared/events.js';
import { planFromPlaces } from '../../shared/planner.js';
import { proposeChanges, rehearsalForecast } from '../../shared/rain.js';
import { toMinutes } from '../../shared/time.js';
import { PACES, type Day, type Place, type Stop } from '../../shared/types.js';

const date = '2026-12-30';
const stop = (title: string, start: string, over: Partial<Stop> = {}): Stop => ({ id: title, title, start, minutes: 60, kind: 'sight', setting: 'outdoor', note: '', cost: 0, spent: null, lat: 25.3, lon: 83, ...over });
const place = (name: string, over: Partial<Place> = {}): Place => ({ id: name, name, category: 'Attraction', kind: 'sight', setting: 'outdoor', interests: [], lat: 25.3, lon: 83, weight: 1, ...over });
const museum = stop('Bharat Kala Bhavan', '09:00', { setting: 'indoor' });

describe('events with their own hour', () => {
  it.each([
    ['Ganga Aarti', 'evening'], ['Evening Ganga Arti at Assi Ghat', 'evening'], ['Ganga Maha Aarti', 'evening'], ['Light & Sound Show, Golconda', 'evening'], ['Sunset at Nahargarh', 'evening'],
    ['Subah-e-Banaras', 'morning'], ['Morning Aarti', 'morning'], ['Sunrise over the ghats', 'morning'], ['Aarti at Kashi Vishwanath', null],
  ])('knows %s', (name, part) => expect(fixedEvent(name)?.part).toBe(part));
  it.each(['Dashashwamedh Ghat', 'Sunset Point', 'Sunrise View', 'Aarthika Stores', 'Lighthouse', 'Party Hall'])('leaves %s alone', (name) => expect(fixedEvent(name)).toBeNull());

  it('never trades the Ganga Aarti to the morning', () => {
    const day: Day = { date, stops: [museum, stop('Ganga Aarti', '18:00')] };
    expect(proposeChanges(day, rehearsalForecast(date, 17, 20), [])).toEqual([{ type: 'none', stopId: 'Ganga Aarti', title: 'Ganga Aarti' }]);
    expect(proposeChanges(day, rehearsalForecast(date, 17, 20), [place('Man Mandir', { setting: 'indoor' })])[0]).toMatchObject({ type: 'swap' });
  });
  it('does not push it aside to save another stop', () => {
    const day: Day = { date, stops: [stop('Boat ride', '10:00'), stop('Ganga Aarti', '18:00', { setting: 'mixed' })] };
    expect(proposeChanges(day, rehearsalForecast(date, 10, 12), [])[0]?.type).toBe('none');
  });
  it('says so when it sits at the wrong hour', () => {
    expect(eventProblem(stop('Ganga Aarti', '09:00'))).toContain('evening');
    expect(eventProblem(stop('Ganga Aarti', '18:45'))).toBeNull();
    expect(eventProblem(stop('Aarti at Kashi Vishwanath', '11:00'))).toBeNull();
  });
  it.each(PACES)('plans it in the evening at a %s pace, without overlaps', (pace) => {
    const places = [place('Ganga Aarti', { weight: 9 }), ...Array.from({ length: 9 }, (_, i) => place(`Sight ${i}`)), place('Tiffin', { kind: 'food' }), place('Thali', { kind: 'food' })];
    const [day] = planFromPlaces({ destination: { name: 'Varanasi', region: '', lat: 25.3, lon: 83 }, startDate: date, days: 1, people: 2, pace, interests: [], budget: 9000 }, places);
    const stops = day?.stops ?? [];
    expect(stops.find((s) => s.title === 'Ganga Aarti')?.start).toBe('18:15');
    stops.slice(1).forEach((s, i) => expect(toMinutes(s.start)).toBeGreaterThanOrEqual(toMinutes(stops[i]?.start ?? '') + (stops[i]?.minutes ?? 0)));
  });
});
