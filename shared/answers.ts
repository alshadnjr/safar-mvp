import { summarise } from './budget.js';
import { atRisk } from './rain.js';
import { formatDate, formatMoney, localToday } from './time.js';
import type { DayForecast, Trip } from './types.js';

/** Plain answers from the trip itself, used when the AI assistant is off. English only. */
export const answerFromTrip = (trip: Trip, forecast: DayForecast[], question: string, today = localToday()): string => {
  const q = question.toLowerCase();
  const has = (...words: string[]): boolean => words.some((w) => new RegExp(`\\b${w}`).test(q));
  if (has('rain', 'weather', 'wet', 'forecast')) {
    if (forecast.length === 0) return 'There is no forecast for these dates yet. It opens about two weeks before the trip.';
    const wet = trip.days.flatMap((d, i) => atRisk(d, forecast.find((f) => f.date === d.date)).map((s) => `${s.title} on day ${i + 1}`));
    return wet.length ? `Rain could hit ${wet.join(', ')}. Open the plan to see swaps.` : 'No outdoor stop is forecast to get wet.';
  }
  if (has('budget', 'spen', 'cost', 'money', 'left', 'paid')) {
    const b = summarise(trip);
    return `You have paid ${formatMoney(b.spent)} of ${formatMoney(b.budget)}. With estimates for the rest, the trip comes to ${formatMoney(b.forecast)}${b.over > 0 ? `, which is ${formatMoney(b.over)} over` : ''}.`;
  }
  const asked = /\bday (\d+)/.exec(q);
  const index = asked ? Number(asked[1]) - 1 : has('tomorrow') ? trip.days.findIndex((d) => d.date > today) : has('today', 'next', 'now', 'plan') ? Math.max(0, trip.days.findIndex((d) => d.date >= today)) : -1;
  const day = trip.days[index];
  if (day) return `Day ${index + 1}, ${formatDate(day.date)}: ${day.stops.map((s) => `${s.start} ${s.title}`).join(', ') || 'nothing planned yet'}.`;
  return 'I can answer about the plan for a day, rain, and the budget. Open questions need the AI assistant, which is not set up on this server.';
};
