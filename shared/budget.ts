import type { Kind, Trip } from './types.js';

export interface BudgetSummary {
  budget: number;
  planned: number;
  spent: number;
  /** Paid amounts where logged, estimates everywhere else. */
  forecast: number;
  left: number;
  over: number;
  logged: number;
  stops: number;
  byKind: { kind: Kind; planned: number; spent: number }[];
  byDay: { date: string; planned: number; spent: number; forecast: number }[];
  /** The priciest stops still open, offered only when the trip is heading over. */
  trim: { id: string; title: string; cost: number; day: number }[];
}

export const summarise = (trip: Trip): BudgetSummary => {
  const all = trip.days.flatMap((d, i) => d.stops.map((s) => ({ ...s, day: i + 1 })));
  const sum = <T>(items: T[], pick: (item: T) => number): number => items.reduce((n, item) => n + pick(item), 0);
  const planned = sum(all, (s) => s.cost);
  const spent = sum(all, (s) => s.spent ?? 0);
  const forecast = sum(all, (s) => s.spent ?? s.cost);
  const over = Math.max(0, forecast - trip.budget);
  const kinds = [...new Set(all.map((s) => s.kind))];
  return {
    budget: trip.budget,
    planned,
    spent,
    forecast,
    left: trip.budget - spent,
    over,
    logged: all.filter((s) => s.spent !== null).length,
    stops: all.length,
    byKind: kinds
      .map((kind) => ({ kind, planned: sum(all.filter((s) => s.kind === kind), (s) => s.cost), spent: sum(all.filter((s) => s.kind === kind), (s) => s.spent ?? 0) }))
      .sort((a, b) => b.planned - a.planned),
    byDay: trip.days.map((d) => ({ date: d.date, planned: sum(d.stops, (s) => s.cost), spent: sum(d.stops, (s) => s.spent ?? 0), forecast: sum(d.stops, (s) => s.spent ?? s.cost) })),
    trim: over > 0 ? all.filter((s) => s.spent === null && s.cost > 0).sort((a, b) => b.cost - a.cost).slice(0, 3).map(({ id, title, cost, day }) => ({ id, title, cost, day })) : [],
  };
};
