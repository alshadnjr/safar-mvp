import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays } from '../../shared/time.js';
import type { PlacesResponse, PlanResponse, Trip } from '../../shared/types.js';
import { startStub } from '../stub.js';

let stub: Awaited<ReturnType<typeof startStub>>;
let app: ReturnType<typeof import('../../server/app.js').createApp>;
const today = new Date().toISOString().slice(0, 10);
const mysuru = { name: 'Mysuru', region: 'Karnataka, India', lat: 12.2979, lon: 76.6393 };
const plan = { destination: mysuru, startDate: today, days: 2, people: 3, pace: 'steady', interests: ['history'], budget: 12000 };

beforeAll(async () => {
  stub = await startStub();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterAll(() => stub.close());
beforeEach(async () => {
  vi.resetModules();
  for (const key of ['GEMINI_API_KEY', 'TOMTOM_API_KEY', 'GEOAPIFY_API_KEY', 'GEMINI_MODELS', 'gemini_key']) vi.stubEnv(key, '');
  vi.stubEnv('UPSTREAM_BASE', stub.url);
  Object.assign(stub.state, { calls: [], gemini: '', geminiStatus: 200 });
  stub.state.down.clear();
  app = (await import('../../server/app.js')).createApp();
});

describe('the copy on GitHub Pages', () => {
  it('may call the API, and nobody else is named', async () => {
    const asked = await request(app).options('/api/plan').set('Origin', 'https://alshadnjr.github.io').expect(204);
    expect(asked.headers).toMatchObject({ 'access-control-allow-origin': 'https://alshadnjr.github.io', 'access-control-allow-headers': 'Content-Type' });
    const other = await request(app).get('/api/health').set('Origin', 'https://example.com').expect(200);
    expect(other.headers['access-control-allow-origin']).toBe('https://alshadnjr.github.io');
  });
  it('can read an error', async () => {
    expect((await request(app).get('/api/destinations?q=a').expect(400)).headers['access-control-allow-origin']).toBe('https://alshadnjr.github.io');
  });
});

describe('destinations', () => {
  it('finds a town', async () => {
    const res = await request(app).get('/api/destinations?q=mysu').expect(200);
    expect(res.body.results[0].name).toBe('Mysuru');
  });
  it('puts Goa in India, not in Italy', async () => {
    const { results } = (await request(app).get('/api/destinations?q=goa').expect(200)).body;
    expect(results.map((r: { name: string }) => r.name)).toEqual(['Goa']);
  });
  it('still finds known places when the search service is down', async () => {
    stub.state.down.add('geocoding-api.open-meteo.com');
    expect((await request(app).get('/api/destinations?q=mys').expect(200)).body.results).toHaveLength(1);
    await request(app).get('/api/destinations?q=paris').expect(502);
  });
  it.each([['dharamshala', 'Himachal Pradesh, India'], ['puri', 'Odisha, India'], ['kota', 'Rajasthan, India'], ['trivandrum', 'Kerala, India']])('sends %s to the place people mean', async (q, region) => {
    expect((await request(app).get(`/api/destinations?q=${q}`).expect(200)).body.results[0].region).toBe(region);
  });
  it('knows Coorg by its common name', async () => {
    const res = await request(app).get('/api/destinations?q=coorg').expect(200);
    expect(res.body.results[0]).toMatchObject({ name: 'Coorg', lat: 12.4208 });
  });
  it('returns nothing for an unknown place, not a default town', async () => {
    const res = await request(app).get('/api/destinations?q=zzzzqq').expect(200);
    expect(res.body.results).toEqual([]);
  });
  it('rejects a one letter search', () => request(app).get('/api/destinations?q=a').expect(400));
});

describe('places', () => {
  it('returns mapped places and drops unsafe links', async () => {
    const res = await request(app).get('/api/places?lat=12.2979&lon=76.6393').expect(200);
    const { places, source } = res.body as PlacesResponse;
    expect(source).toBe('openstreetmap');
    expect(places.find((p) => p.name === 'Railway Museum')).toMatchObject({ setting: 'indoor', kind: 'sight' });
    expect(places.some((p) => p.name === 'Chittaranjan Palace')).toBe(false);
    expect(places.find((p) => p.name === 'Trinesvara Temple')).toMatchObject({ category: 'Place of worship', kind: 'sight' });
    expect(places.every((p) => !p.website?.startsWith('javascript'))).toBe(true);
    expect(res.headers['cache-control']).toContain('s-maxage');
  });
  it('adds famous sights from Wikipedia, once each and only when they are really there', async () => {
    const { places } = (await request(app).get('/api/places?lat=12.2979&lon=76.6393').expect(200)).body as PlacesResponse;
    const names = places.map((p) => p.name);
    expect(names.filter((n) => n === 'Mysore Palace')).toHaveLength(1);
    expect(places.find((p) => p.name === 'Mysore Palace')?.hours).toBe('Mo-Su 10:00-17:30');
    expect(places.find((p) => p.name === 'Oriental Library')).toMatchObject({ category: 'Museum', wikidata: 'Q90' });
    expect(names.some((n) => /Jagannath|Junction|^Mysuru$/.test(n))).toBe(false);
  });
  it('uses the second mirror when the first is down', async () => {
    stub.state.down.add('overpass-api.de');
    await request(app).get('/api/places?lat=12.2979&lon=76.6393').expect(200);
  });
  it('keeps planning and finding chargers when both OpenStreetMap servers are down', async () => {
    stub.state.down.add('overpass-api.de').add('overpass.private.coffee');
    const places = await request(app).get('/api/places?lat=12.2979&lon=76.6393').expect(200);
    const names = (places.body as PlacesResponse).places.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(['Mysore Palace', 'Photon Garden', 'Photon Tiffin']));
    expect(places.body.partial).toBe(true);
    const { trip, caution } = (await request(app).post('/api/plan').send(plan).expect(200)).body as PlanResponse;
    expect(trip.days.every((d) => d.stops.length > 0)).toBe(true);
    expect(caution).toContain('did not answer');
    const found = await request(app).get('/api/chargers?lat=12.2979&lon=76.6393').expect(200);
    expect(found.body.chargers).toMatchObject([{ id: 'node/92', name: 'Photon Charger' }]);
  });
  it('says so when places are unavailable, and does not cache the failure', async () => {
    stub.state.down.add('overpass-api.de').add('overpass.private.coffee').add('photon.komoot.io');
    const res = await request(app).get('/api/places?lat=12.2979&lon=76.6393').expect(502);
    expect(res.body.error.code).toBe('upstream');
    expect(res.headers['cache-control']).toBe('no-store');
    stub.state.down.clear();
    await request(app).get('/api/places?lat=12.2979&lon=76.6393').expect(200);
  });
  it('lists mapped chargers without claiming availability', async () => {
    const res = await request(app).get('/api/chargers?lat=12.2979&lon=76.6393').expect(200);
    expect(res.body.chargers).toEqual([{ id: 'node/30', name: 'Tata Power', lat: 12.309, lon: 76.65 }]);
  });
  it('adds TomTom chargers and drops the one both maps know', async () => {
    vi.stubEnv('TOMTOM_API_KEY', 'test');
    const res = await request(app).get('/api/chargers?lat=12.35&lon=76.6393').expect(200);
    expect(res.body.chargers.map((c: { name: string }) => c.name).sort()).toEqual(['Ather Grid', 'Tata Power Mysuru']);
  });
  it('rejects impossible coordinates', () => request(app).get('/api/places?lat=300&lon=1').expect(400));
});

describe('forecast', () => {
  it('returns hours per day', async () => {
    const res = await request(app).get(`/api/forecast?lat=12.3&lon=76.6&from=${today}&days=2`).expect(200);
    expect(res.body.days[0].hours[15]).toMatchObject({ hour: 15, chance: 82, mm: 2.4 });
    expect(res.body.missing).toEqual([]);
  });
  it('lists days beyond the forecast as missing and never makes them up', async () => {
    const res = await request(app).get(`/api/forecast?lat=12.3&lon=76.6&from=${addDays(today, 40)}&days=2`).expect(200);
    expect(res.body.days).toEqual([]);
    expect(res.body.missing).toHaveLength(2);
    expect(stub.state.calls).toEqual([]);
  });
  it('fails plainly when the service is down', async () => {
    stub.state.down.add('api.open-meteo.com');
    await request(app).get(`/api/forecast?lat=12.3&lon=76.6&from=${today}&days=1`).expect(502);
  });
  it('rejects a date that does not exist', () => request(app).get('/api/forecast?lat=1&lon=1&from=2026-02-31&days=1').expect(400));
});

describe('route', () => {
  const points = [{ lat: 12.3, lon: 76.65 }, { lat: 12.31, lon: 76.64 }, { lat: 12.32, lon: 76.63 }];
  it('uses OSRM without a key and claims no traffic', async () => {
    const res = await request(app).post('/api/route').send({ points }).expect(200);
    expect(res.body).toMatchObject({ source: 'osrm', traffic: false });
    expect(res.body.legs).toHaveLength(2);
    expect(res.body.legs[0].path[0]).toEqual([12.3, 76.65]);
  });
  it('sends the whole day to TomTom in one call', async () => {
    vi.stubEnv('TOMTOM_API_KEY', 'test');
    const res = await request(app).post('/api/route').send({ points }).expect(200);
    expect(res.body).toMatchObject({ source: 'tomtom', traffic: true });
    expect(res.body.legs[0].delayMinutes).toBe(7);
    expect(stub.state.calls).toHaveLength(1);
  });
  it('falls back from TomTom to OSRM to a labelled estimate', async () => {
    vi.stubEnv('TOMTOM_API_KEY', 'test');
    stub.state.down.add('api.tomtom.com');
    expect((await request(app).post('/api/route').send({ points })).body.source).toBe('osrm');
    stub.state.down.add('router.project-osrm.org');
    const other = [{ lat: 10, lon: 76 }, { lat: 10.1, lon: 76 }];
    expect((await request(app).post('/api/route').send({ points: other })).body).toMatchObject({ source: 'estimate', traffic: false });
  });
});

describe('plan', () => {
  it('plans from map data without a key, using only real places', async () => {
    const res = await request(app).post('/api/plan').send(plan).expect(200);
    const { trip, note } = res.body as PlanResponse;
    expect(trip.source).toBe('map');
    expect(note).toContain('map data');
    expect(trip.days.map((d) => d.date)).toEqual([today, addDays(today, 1)]);
    const ids = trip.days.flatMap((d) => d.stops.map((s) => s.placeId));
    expect(ids.every((id) => id === 'wiki:2' || id?.startsWith('osm:'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    const palace = trip.days.flatMap((d) => d.stops).find((s) => s.title === 'Mysore Palace');
    expect(palace && palace.start >= '10:00').toBe(true);
  });
  it('drops places the model invents and untangles overlaps', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test');
    const stop = (placeId: string, start: string) => ({ placeId, title: 'x', start, minutes: 90, note: 'Good fit.', cost: 200, kind: 'sight', setting: 'indoor' });
    stub.state.gemini = JSON.stringify({ days: [{ stops: [stop('osm:node/1', '09:00'), stop('made-up', '10:00'), stop('osm:node/3', '09:30')] }, { stops: [stop('osm:node/2', '09:00'), stop('osm:node/1', '12:00'), stop('osm:node/6', '14:00')] }] });
    const { trip } = (await request(app).post('/api/plan').send(plan).expect(200)).body as PlanResponse;
    expect(trip.source).toBe('ai');
    expect(trip.days[0]?.stops.map((s) => [s.title, s.start])).toEqual([['Mysore Palace', '09:00'], ['Railway Museum', '10:30']]);
    expect(trip.days[1]?.stops.map((s) => s.title)).toEqual(['Jaganmohan Palace', 'Devaraja Market']);
  });
  it.each([['garbage', 200], ['', 429], ['', 404]])('falls back to map data when Gemini answers %j with %i', async (text, status) => {
    vi.stubEnv('GEMINI_API_KEY', 'test');
    Object.assign(stub.state, { gemini: text, geminiStatus: status });
    const res = await request(app).post('/api/plan').send(plan).expect(200);
    expect(res.body.trip.source).toBe('map');
    expect(res.body.note).toContain('did not answer');
    expect(stub.state.calls.filter((c) => c.startsWith('generative'))).toHaveLength(3);
  });
  it('validates input', async () => {
    await request(app).post('/api/plan').send({ ...plan, days: 99 }).expect(400);
    await request(app).post('/api/plan').send('{bad').set('Content-Type', 'application/json').expect(400);
  });
  it('limits how often plans can be made', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 32; i++) codes.push((await request(app).post('/api/plan').send({})).status);
    expect(codes.at(-1)).toBe(429);
  });
});

describe('assistant', () => {
  const ask = async () => {
    const { trip } = (await request(app).post('/api/plan').send(plan)).body as PlanResponse;
    return { trip, body: { trip, message: 'Remove the first stop', language: 'Hindi', history: [] } };
  };
  it('is off without a key', async () => {
    const { body } = await ask();
    expect((await request(app).post('/api/assistant').send(body).expect(503)).body.error.code).toBe('ai_off');
  });
  it('keeps valid edits and drops the rest', async () => {
    const { trip, body } = await ask() as { trip: Trip; body: object };
    vi.stubEnv('GEMINI_API_KEY', 'test');
    const stopId = trip.days[0]?.stops[0]?.id;
    stub.state.gemini = JSON.stringify({ reply: 'ठीक है', edits: [{ op: 'remove', stopId }, { op: 'remove', stopId: 'nope' }, { op: 'add', day: 1, placeId: 'fake', start: '10:00', cost: 5 }, { op: 'drop database' }] });
    const res = await request(app).post('/api/assistant').send(body).expect(200);
    expect(res.body).toEqual({ reply: 'ठीक है', edits: [{ op: 'remove', stopId }] });
  });
});

describe('errors', () => {
  it('accepts the Gemini key under the name used on Vercel, quotes and all', async () => {
    expect((await request(app).get('/api/health')).body.aiState).toBe('no_key');
    vi.stubEnv('gemini_key', ' "a-key" ');
    expect((await request(app).get('/api/health')).body.aiState).toBe('on');
  });
  it('answers unknown endpoints in JSON', async () => {
    expect((await request(app).get('/api/nope').expect(404)).body.error.code).toBe('not_found');
  });
  it('reports which services are set up without exposing keys', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'secret-value');
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body.ai).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('secret-value');
  });
});
