import express, { type ErrorRequestHandler, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { buildTrip, planCaution, planFromPlaces } from '../shared/planner.js';
import { planRequestSchema, pointSchema, tripSchema, type ApiError, type Day, type PlanResponse } from '../shared/types.js';
import { aiReady, aiState, askAssistant, planWithAi } from './services/ai.js';
import { searchDestinations } from './services/geocode.js';
import { findChargers, findPlaces } from './services/places.js';
import { getRoute } from './services/route.js';
import { getForecast } from './services/weather.js';
import { HttpError, UpstreamError } from './upstream.js';

const body = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  throw new HttpError(400, 'bad_request', issue ? `${issue.path.join('.') || 'Request'}: ${issue.message}` : 'Request not understood');
};
const send = <T>(res: Response, data: T, cacheSeconds = 0): void => {
  res.setHeader('Cache-Control', cacheSeconds > 0 ? `public, max-age=60, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}` : 'no-store');
  res.json(data);
};
const limit = (perMinute: number) => rateLimit({
  windowMs: 60_000, limit: perMinute, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: { code: 'too_many', message: 'Too many requests. Wait a minute and try again.' } } satisfies ApiError,
});

/** The copy of the site on GitHub Pages. It has no server of its own, so it asks this one. */
const PAGES_ORIGIN = 'https://alshadnjr.github.io';

const pointQuery = z.object({ lat: z.coerce.number(), lon: z.coerce.number() }).pipe(pointSchema);

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  // One fixed value, not an echo of the caller, so cached answers are right for everybody.
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', PAGES_ORIGIN);
    if (req.method !== 'OPTIONS') return next();
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
    res.status(204).end();
  });
  app.use(express.json({ limit: '300kb' }));
  // Roomy, because a whole hall can share one address at an event.
  app.use('/api', limit(600));
  const costly = limit(30);

  app.get('/api/health', (_req, res) => {
    send(res, { status: 'ok', ai: aiReady(), aiState: aiState(), traffic: Boolean(process.env.TOMTOM_API_KEY?.trim()), places: process.env.GEOAPIFY_API_KEY?.trim() ? 'geoapify' : 'openstreetmap' });
  });

  app.get('/api/destinations', async (req: Request, res: Response) => {
    const { q } = body(z.object({ q: z.string().trim().min(2).max(80) }), req.query);
    send(res, { results: await searchDestinations(q) }, 86_400);
  });

  app.get('/api/places', async (req: Request, res: Response) => {
    const found = await findPlaces(body(pointQuery, req.query));
    send(res, found, found.partial ? 60 : 86_400);
  });

  app.get('/api/chargers', async (req: Request, res: Response) => {
    send(res, { chargers: await findChargers(body(pointQuery, req.query)) }, 86_400);
  });

  app.get('/api/forecast', async (req: Request, res: Response) => {
    const point = body(pointQuery, req.query);
    const { from, days } = body(z.object({ from: z.iso.date(), days: z.coerce.number().int().min(1).max(14) }), req.query);
    send(res, await getForecast(point, from, days), 1800);
  });

  app.post('/api/route', async (req: Request, res: Response) => {
    const { points } = body(z.object({ points: z.array(pointSchema).min(2).max(24) }), req.body);
    send(res, await getRoute(points));
  });

  app.post('/api/plan', costly, async (req: Request, res: Response) => {
    const request = body(planRequestSchema, req.body);
    const { places, partial = false } = await findPlaces(request.destination);
    const answer = (days: Day[], source: 'ai' | 'map', note?: string): void => {
      const caution = planCaution(source === 'map' ? days : [], request.destination.name, request.pace, partial);
      send(res, { trip: buildTrip(request, days, source), ...(note ? { note } : {}), ...(caution ? { caution } : {}) } satisfies PlanResponse);
    };
    let note = aiState() === 'key_refused' ? 'Planned from map data, because Google refused the Gemini key.' : 'Planned from map data. Add a Gemini key on the server to plan with AI.';
    if (aiReady()) {
      try {
        return answer(await planWithAi(request, places), 'ai');
      } catch (error) {
        console.warn('AI plan failed:', error instanceof Error ? error.message.slice(0, 200) : 'unknown');
        note = aiState() === 'key_refused' ? 'Google refused the Gemini key, so this was planned from map data.' : 'The AI planner did not answer, so this was planned from map data.';
      }
    }
    const days = planFromPlaces(request, places);
    if (days.every((d) => d.stops.length === 0)) throw new HttpError(404, 'no_places', 'Too few mapped places here to build a plan. Try a larger town nearby.');
    answer(days, 'map', note);
  });

  app.post('/api/assistant', costly, async (req: Request, res: Response) => {
    if (!aiReady()) throw new HttpError(503, 'ai_off', 'The AI assistant needs a Gemini key on the server.');
    const input = body(z.object({
      trip: tripSchema,
      message: z.string().trim().min(1).max(1000),
      language: z.enum(['English', 'Hindi', 'Kannada', 'Malayalam', 'Tamil', 'Telugu']),
      history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(4000) })).max(12),
    }), req.body);
    const { trip } = input;
    const [forecast, places] = await Promise.allSettled([getForecast(trip.destination, trip.days[0]?.date ?? '', trip.days.length), findPlaces(trip.destination)]);
    send(res, await askAssistant({ ...input, forecast: forecast.status === 'fulfilled' ? forecast.value.days : [], places: places.status === 'fulfilled' ? places.value.places : [] }));
  });

  app.use('/api', () => {
    throw new HttpError(404, 'not_found', 'No such endpoint.');
  });

  const onError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) return next(error);
    const reply = (status: number, code: string, message: string): void => {
      res.setHeader('Cache-Control', 'no-store');
      res.status(status).json({ error: { code, message } } satisfies ApiError);
    };
    if (error instanceof HttpError) return reply(error.status, error.code, error.message);
    if (error instanceof UpstreamError) return error.status === 404 ? reply(404, 'nothing_found', `${error.message}.`) : reply(502, 'upstream', `${error.message}. Try again in a moment.`);
    if (error instanceof z.ZodError) return reply(502, 'upstream', 'A data service changed its format. Try again later.');
    const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number' ? error.status : 500;
    if (status < 500) return reply(status, 'bad_request', 'Request not understood.');
    console.error(error);
    reply(500, 'server', 'Something failed on our side.');
  };
  app.use(onError);
  return app;
};
