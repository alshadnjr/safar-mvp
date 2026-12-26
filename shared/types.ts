import { z } from 'zod';

export const KINDS = ['sight', 'food', 'shop', 'stay', 'other'] as const;
export const SETTINGS = ['outdoor', 'indoor', 'mixed'] as const;
export const INTERESTS = ['history', 'nature', 'food', 'crafts', 'art', 'faith', 'views', 'family'] as const;
export const PACES = ['slow', 'steady', 'full'] as const;

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(s)), 'Not a date');
const lat = z.number().min(-90).max(90);
const lon = z.number().min(-180).max(180);

export const pointSchema = z.object({ lat, lon });

/** The Wikidata item for a place, which leads to its photo. */
export const wikidataId = z.string().regex(/^Q\d{1,12}$/);

export const placeSchema = z.object({
  id: z.string().max(120),
  name: z.string().min(1).max(160),
  category: z.string().max(60),
  kind: z.enum(KINDS),
  setting: z.enum(SETTINGS),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
  address: z.string().max(300).optional(),
  hours: z.string().max(200).optional(),
  website: z.string().max(300).optional(),
  lat,
  lon,
  wikidata: wikidataId.optional(),
  /** How well documented the place is, 0 and up. Used for ranking only. */
  weight: z.number(),
});

export const stopSchema = z.object({
  id: z.string().max(60),
  title: z.string().min(1).max(160),
  start: clock,
  minutes: z.number().int().min(15).max(720),
  kind: z.enum(KINDS),
  setting: z.enum(SETTINGS),
  note: z.string().max(400).default(''),
  /** Estimated cost for the whole group. */
  cost: z.number().min(0).max(10_000_000),
  /** What was actually paid. Null until logged; zero is a real value. */
  spent: z.number().min(0).max(10_000_000).nullable().default(null),
  placeId: z.string().max(120).optional(),
  wikidata: wikidataId.optional(),
  address: z.string().max(300).optional(),
  hours: z.string().max(200).optional(),
  lat: lat.optional(),
  lon: lon.optional(),
  change: z.object({ from: z.string().max(200), reason: z.string().max(200) }).optional(),
});

export const daySchema = z.object({ date: isoDate, stops: z.array(stopSchema).max(24) });

export const destinationSchema = z.object({
  name: z.string().min(1).max(120),
  region: z.string().max(200).default(''),
  lat,
  lon,
});

export const tripSchema = z.object({
  version: z.literal(2),
  id: z.string().max(60),
  destination: destinationSchema,
  days: z.array(daySchema).min(1).max(14),
  people: z.number().int().min(1).max(30),
  pace: z.enum(PACES),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
  budget: z.number().min(0).max(100_000_000),
  source: z.enum(['ai', 'map', 'sample']),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
});

export const planRequestSchema = z.object({
  destination: destinationSchema,
  startDate: isoDate,
  days: z.number().int().min(1).max(14),
  people: z.number().int().min(1).max(30),
  pace: z.enum(PACES),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
  budget: z.number().min(0).max(100_000_000),
});

export type Point = z.infer<typeof pointSchema>;
export type Place = z.infer<typeof placeSchema>;
export type Stop = z.infer<typeof stopSchema>;
export type Day = z.infer<typeof daySchema>;
export type Destination = z.infer<typeof destinationSchema>;
export type Trip = z.infer<typeof tripSchema>;
export type PlanRequest = z.infer<typeof planRequestSchema>;
export type Kind = Stop['kind'];
export type Setting = Stop['setting'];
export type Interest = (typeof INTERESTS)[number];
export type Pace = (typeof PACES)[number];

export interface HourForecast {
  hour: number;
  /** Chance of rain, 0 to 100. */
  chance: number;
  /** Millimetres in the hour. */
  mm: number;
  temp: number;
  thunder: boolean;
  /** Share of the sky covered, 0 to 100. */
  cloud: number;
}
export interface DayForecast {
  date: string;
  hours: HourForecast[];
}
export interface ForecastResponse {
  days: DayForecast[];
  /** Dates asked for that the forecast does not reach yet. */
  missing: string[];
  fetchedAt: string;
}
export interface RouteLeg {
  minutes: number;
  delayMinutes: number;
  km: number;
  path: [number, number][];
}
export interface RouteResponse {
  legs: RouteLeg[];
  source: 'tomtom' | 'osrm' | 'estimate';
  traffic: boolean;
}
export interface PlacesResponse {
  places: Place[];
  source: 'geoapify' | 'openstreetmap';
  /** One source did not answer, so this is not kept for long. */
  partial?: boolean;
}
export interface PlanResponse {
  trip: Trip;
  /** Why the plan was built without AI, when it was. */
  note?: string;
  /** What the plan may be missing. */
  caution?: string;
}

export const editSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('remove'), stopId: z.string() }),
  z.object({ op: z.literal('retime'), stopId: z.string(), start: clock }),
  z.object({ op: z.literal('add'), day: z.number().int().min(1).max(14), placeId: z.string(), start: clock, cost: z.number().min(0).max(1_000_000) }),
]);
export type Edit = z.infer<typeof editSchema>;
export interface AssistantResponse {
  reply: string;
  edits: Edit[];
}
export interface ApiError {
  error: { code: string; message: string };
}
export interface Photo {
  url: string;
  width: number;
  height: number;
  author: string;
  licence: string;
  source: string;
}
export interface Charger extends Point {
  id: string;
  name: string;
}
