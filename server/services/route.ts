import { z } from 'zod';
import { estimateLeg } from '../../shared/geo.js';
import type { Point, RouteLeg, RouteResponse } from '../../shared/types.js';
import { createCache, fetchJson } from '../upstream.js';

const cache = createCache<RouteResponse>(5 * 60_000);

const tomtom = z.object({
  routes: z.array(z.object({
    legs: z.array(z.object({
      summary: z.object({ lengthInMeters: z.number(), travelTimeInSeconds: z.number(), trafficDelayInSeconds: z.number().default(0) }),
      points: z.array(z.object({ latitude: z.number(), longitude: z.number() })),
    })),
  })).min(1),
});
const osrm = z.object({
  routes: z.array(z.object({
    legs: z.array(z.object({ distance: z.number(), duration: z.number(), steps: z.array(z.object({ geometry: z.object({ coordinates: z.array(z.tuple([z.number(), z.number()])) }) })) })),
  })).min(1),
});

/** The whole day goes in one request, so a five-stop day costs one call and not four. */
const viaTomTom = async (points: Point[], key: string): Promise<RouteLeg[]> => {
  const path = points.map((p) => `${p.lat},${p.lon}`).join(':');
  const data = tomtom.parse(await fetchJson('TomTom', `https://api.tomtom.com/routing/1/calculateRoute/${path}/json?traffic=true&key=${encodeURIComponent(key)}`));
  return (data.routes[0]?.legs ?? []).map((leg) => ({
    km: leg.summary.lengthInMeters / 1000,
    minutes: Math.max(1, Math.round(leg.summary.travelTimeInSeconds / 60)),
    delayMinutes: Math.round(leg.summary.trafficDelayInSeconds / 60),
    path: leg.points.map((p) => [p.latitude, p.longitude]),
  }));
};

const viaOsrm = async (points: Point[]): Promise<RouteLeg[]> => {
  const path = points.map((p) => `${p.lon},${p.lat}`).join(';');
  const data = osrm.parse(await fetchJson('OSRM', `https://router.project-osrm.org/route/v1/driving/${path}?steps=true&geometries=geojson&overview=false`));
  return (data.routes[0]?.legs ?? []).map((leg) => ({
    km: leg.distance / 1000,
    minutes: Math.max(1, Math.round(leg.duration / 60)),
    delayMinutes: 0,
    path: leg.steps.flatMap((s) => s.geometry.coordinates.map(([lon, lat]): [number, number] => [lat, lon])),
  }));
};

export const getRoute = (points: Point[]): Promise<RouteResponse> =>
  cache(points.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join(';'), async () => {
    const key = process.env.TOMTOM_API_KEY?.trim();
    const wanted = points.length - 1;
    if (key) {
      try {
        const legs = await viaTomTom(points, key);
        if (legs.length === wanted) return { legs, source: 'tomtom', traffic: true };
      } catch (error) {
        console.warn('TomTom failed, using OSRM:', error instanceof Error ? error.message : 'unknown');
      }
    }
    try {
      const legs = await viaOsrm(points);
      if (legs.length === wanted) return { legs, source: 'osrm', traffic: false };
    } catch (error) {
      console.warn('OSRM failed, estimating:', error instanceof Error ? error.message : 'unknown');
    }
    const legs = points.slice(1).map((to, i) => estimateLeg(points[i] as Point, to));
    return { legs, source: 'estimate', traffic: false };
  });
