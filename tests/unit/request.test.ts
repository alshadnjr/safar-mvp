import { describe, expect, it } from 'vitest';
import { readTripRequest } from '../../shared/request';

const today = '2026-12-27'; // A Sunday.
const read = (text: string) => readTripRequest(text, today);

describe('reading a trip from a sentence', () => {
  it('takes everything that was said', () => {
    expect(read('Plan 3 days in Hampi from 18 July for 4 people under ₹15,000')).toMatchObject({ places: ['Hampi'], days: 3, startDate: '2027-07-18', people: 4, budget: 15000, assumed: [] });
    expect(read('Can you create a 3-day travel itinerary for Varanasi suitable for a first-time visitor? from 18 July 2027')).toMatchObject({ places: ['Varanasi'], days: 3, startDate: '2027-07-18' });
  });
  it.each([
    ['I want a weekend trip to Coorg with my family, 20k', 'Coorg', 2, '2027-01-02', 4],
    ['two day trip to Fort Kochi for a couple tomorrow', 'Fort Kochi', 2, '2026-12-28', 2],
    ['Munnar 4 day trip in Jan 10', 'Munnar', 4, '2027-01-10', 2],
    ['plan a solo holiday in leh for a week', 'leh', 7, '2026-12-28', 1],
  ])('%s', (text, place, days, startDate, people) => {
    const r = read(text);
    expect(r?.places[0]).toBe(place);
    expect(r).toMatchObject({ days, startDate, people });
  });
  it('takes a bare amount such as 25k', () => {
    expect(read('3 days in Puri from 2 January for a family of 5, 25k')).toMatchObject({ people: 5, budget: 25000, startDate: '2027-01-02', assumed: [] });
  });
  it('says what it had to assume', () => {
    expect(read('Plan a trip to Puri')?.assumed).toEqual(['3 days', '2 people', 'starting tomorrow', 'a budget of ₹9,000']);
  });
  it.each(['What is the plan for day 1?', 'Will it rain on us?', 'make day 2 shorter in the evening', 'Remove the palace', 'Move the zoo to 9', 'How much is left in the budget?', 'plan something indoors for the afternoon'])('leaves "%s" to the assistant', (text) => {
    expect(read(text)).toBeNull();
  });
});
