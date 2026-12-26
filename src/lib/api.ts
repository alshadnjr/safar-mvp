import { useCallback, useEffect, useState } from 'react';
import type { ApiError, AssistantResponse, Charger, Destination, ForecastResponse, Photo, PlacesResponse, PlanRequest, PlanResponse, Point, RouteResponse, Trip } from '../../shared/types';

export class RequestError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

const call = async <T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new RequestError('offline', 'No connection. Your saved plan still works.');
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const detail = (data as ApiError | null)?.error;
    throw new RequestError(detail?.code ?? 'server', detail?.message ?? 'The server did not answer properly. Try again.');
  }
  return data as T;
};

const at = (p: Point): string => `lat=${p.lat.toFixed(4)}&lon=${p.lon.toFixed(4)}`;

export const api = {
  health: () => call<{ ai: boolean; aiState?: 'on' | 'no_key' | 'key_refused'; traffic: boolean; places: string }>('/health'),
  destinations: (q: string, signal?: AbortSignal) => call<{ results: Destination[] }>(`/destinations?q=${encodeURIComponent(q)}`, undefined, signal),
  places: (p: Point) => call<PlacesResponse>(`/places?${at(p)}`),
  photo: (name: string, p: Point, { wikidata, wide }: { wikidata?: string | undefined; wide?: boolean } = {}) => call<{ photo: Photo | null }>(`/photo?name=${encodeURIComponent(name.slice(0, 160))}&${at(p)}${wikidata ? `&wikidata=${wikidata}` : ''}${wide ? '&wide=1' : ''}`),
  chargers: (p: Point) => call<{ chargers: Charger[] }>(`/chargers?${at(p)}`),
  forecast: (p: Point, from: string, days: number) => call<ForecastResponse>(`/forecast?${at(p)}&from=${from}&days=${days}`),
  route: (points: Point[]) => call<RouteResponse>('/route', { points }),
  plan: (request: PlanRequest) => call<PlanResponse>('/plan', request),
  assistant: (input: { trip: Trip; message: string; language: string; history: { role: 'user' | 'assistant'; text: string }[] }) => call<AssistantResponse>('/assistant', input),
};

interface Query<T> { data?: T; error?: RequestError; loading: boolean; retry: () => void }
const cache = new Map<string, { at: number; promise: Promise<unknown>; value?: unknown }>();
const FRESH = 10 * 60_000;

/** Shared, cached loading. Failed requests are forgotten so a retry is a real retry. */
export const useQuery = <T,>(key: string | null, load: () => Promise<T>): Query<T> => {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: RequestError }>({ key: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (key === null) return;
    let live = true;
    let entry = cache.get(key);
    if (!entry || Date.now() - entry.at > FRESH) {
      entry = { at: Date.now(), promise: load() };
      cache.set(key, entry);
    }
    entry.promise.then(
      (data) => live && setState({ key, data: data as T }),
      (error: unknown) => {
        cache.delete(key);
        if (live) setState({ key, error: error instanceof RequestError ? error : new RequestError('server', 'Something failed. Try again.') });
      },
    );
    return () => {
      live = false;
    };
    // The key fully describes the request, so the loader is not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  const retry = useCallback(() => {
    setState({ key: null });
    setAttempt((n) => n + 1);
  }, []);
  const current = state.key === key ? state : { data: undefined, error: undefined };
  return { ...(current.data === undefined ? {} : { data: current.data }), ...(current.error ? { error: current.error } : {}), loading: key !== null && current.data === undefined && !current.error, retry };
};

export const usePlaces = (p: Point | undefined) => useQuery(p ? `places ${at(p)}` : null, () => api.places(p as Point));
export const useForecast = (trip: Trip) => {
  const from = trip.days[0]?.date ?? '';
  return useQuery(`forecast ${at(trip.destination)} ${from} ${trip.days.length}`, () => api.forecast(trip.destination, from, trip.days.length));
};
export const useRoute = (points: Point[]) => useQuery(points.length > 1 ? `route ${points.map(at).join(' ')}` : null, () => api.route(points));
export const useHealth = () => useQuery('health', api.health);
