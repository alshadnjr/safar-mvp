import { z } from 'zod';
import { kmBetween } from '../../shared/geo.js';
import type { Destination } from '../../shared/types.js';
import { createCache, fetchJson } from '../upstream.js';
import { INDIA } from './india.js';

const cache = createCache<Destination[]>(24 * 3600_000);

const openMeteo = z.object({
  results: z.array(z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), country: z.string().optional(), population: z.number().optional(), admin1: z.string().optional(), admin2: z.string().optional() })).optional(),
});
const nominatim = z.array(z.object({ lat: z.coerce.number(), lon: z.coerce.number(), name: z.string(), display_name: z.string() }));

const search = async (query: string): Promise<Destination[]> => {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=20&language=en&format=json`;
  const { results = [] } = openMeteo.parse(await fetchJson('Place search', url, { timeoutMs: 6000 }));
  // Many villages share a famous name, so the larger place comes first.
  return results.sort((a, b) => (b.population ?? 0) - (a.population ?? 0)).map((r) => ({ name: r.name, region: [r.admin2, r.admin1, r.country].filter((x, i, all) => x && x !== r.name && all.indexOf(x) === i).join(', '), lat: r.latitude, lon: r.longitude }));
};

const known = (query: string): Destination[] => INDIA.flatMap(([names, region, lat, lon]) => {
  const name = names.find((n) => n.toLowerCase() === query) ?? names.find((n) => n.toLowerCase().startsWith(query));
  return name ? [{ name, region: `${region}, India`, lat, lon }] : [];
}).sort((a, b) => Number(b.name.toLowerCase() === query) - Number(a.name.toLowerCase() === query)).slice(0, 5);

/**
 * Well-known Indian destinations are matched first from a fixed list. The open index files "Goa" under
 * Genoa in Italy, and does not know Coorg or Wayanad at all.
 */
export const searchDestinations = (raw: string): Promise<Destination[]> => {
  const query = raw.trim().toLowerCase();
  return cache(query, async () => {
    const local = known(query);
    let found: Destination[] = [];
    try {
      found = await search(query);
      if (found.length === 0 && local.length === 0) {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=jsonv2&limit=5&accept-language=en`;
        found = nominatim.parse(await fetchJson('OpenStreetMap search', url)).map((r) => ({ name: (r.name || raw.trim()).slice(0, 120), region: r.display_name.split(', ').slice(1).join(', ').slice(0, 200), lat: r.lat, lon: r.lon }));
      }
    } catch (error) {
      if (local.length === 0) throw error;
    }
    const inIndia = (d: Destination): number => (d.region.endsWith('India') ? 0 : 1);
    const indian = local.length > 0 || found.some((d) => inIndia(d) === 0);
    // SAFAR plans India. Abroad is only offered when nothing here has the name.
    const others = found.filter((d) => !indian || inIndia(d) === 0).filter((d) => !local.some((l) => kmBetween(l, d) < 25));
    return [...local, ...others].slice(0, 6);
  });
};
