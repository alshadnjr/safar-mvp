import http from 'node:http';

/**
 * Stands in for every outside service. The real server runs against it unchanged;
 * only UPSTREAM_BASE differs. Places are real Mysuru places with their real positions.
 */
const node = (id: number, name: string, lat: number, lon: number, tags: Record<string, string>) => ({ type: 'node', id, lat, lon, tags: { name, ...tags } });
export const ELEMENTS = [
  node(1, 'Mysore Palace', 12.3052, 76.6552, { historic: 'palace', wikidata: 'Q1', wikipedia: 'en:x', opening_hours: 'Mo-Su 10:00-17:30' }),
  node(2, 'Jaganmohan Palace', 12.3069, 76.6498, { tourism: 'gallery', wikidata: 'Q2' }),
  node(3, 'Railway Museum', 12.3163, 76.6438, { tourism: 'museum', wikidata: 'Q3' }),
  node(4, 'Karanji Lake', 12.3025, 76.6735, { leisure: 'nature_reserve', wikidata: 'Q4' }),
  node(5, 'Chamundi Hill', 12.2725, 76.6706, { natural: 'peak', wikidata: 'Q5' }),
  node(6, 'Devaraja Market', 12.3107, 76.6521, { amenity: 'marketplace', wikidata: 'Q6' }),
  node(7, "St. Philomena's Cathedral", 12.321, 76.6583, { amenity: 'place_of_worship', wikidata: 'Q7' }),
  node(8, 'Mysuru Zoo', 12.3024, 76.6639, { tourism: 'zoo', wikidata: 'Q8' }),
  node(9, 'Folklore Museum', 12.315, 76.6215, { tourism: 'museum' }),
  node(10, 'Regional Museum of Natural History', 12.2985, 76.6745, { tourism: 'museum', wikidata: 'Q10' }),
  node(11, 'Kukkarahalli Lake', 12.311, 76.632, { leisure: 'park', wikidata: 'Q11' }),
  node(12, 'Lalitha Mahal View', 12.298, 76.693, { tourism: 'viewpoint' }),
  node(13, 'Cauvery Crafts', 12.306, 76.656, { shop: 'craft' }),
  node(20, 'Vinayaka Mylari', 12.3035, 76.666, { amenity: 'restaurant' }),
  node(21, 'Hotel RRR', 12.3065, 76.654, { amenity: 'restaurant' }),
  node(22, 'Mahesh Prasad', 12.304, 76.64, { amenity: 'restaurant' }),
  node(23, 'Depth N Green', 12.324, 76.627, { amenity: 'cafe' }),
  node(30, 'Tata Power', 12.309, 76.65, { amenity: 'charging_station' }),
  node(31, 'Chittaranjan Palace', 12.32, 76.63, { tourism: 'hotel', historic: 'castle', wikidata: 'Q31' }),
  node(32, 'Trinesvara Temple', 12.3046, 76.6549, { building: 'temple', wikidata: 'Q32' }),
  node(99, '<img src=x onerror=alert(1)>', 12.3, 76.65, { tourism: 'museum', website: 'javascript:alert(1)' }),
];

export interface StubState { down: Set<string>; calls: string[]; gemini: string; geminiStatus: number; wetHours: [number, number]; busy: number }

const hourly = (from: string, to: string, [start, end]: [number, number]) => {
  const out = { time: [] as string[], temperature_2m: [] as number[], precipitation_probability: [] as number[], precipitation: [] as number[], weather_code: [] as number[], cloud_cover: [] as number[] };
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T23:00:00Z`); t += 3_600_000) {
    const iso = new Date(t).toISOString();
    const hour = Number(iso.slice(11, 13));
    const wet = iso.startsWith(from) && hour >= start && hour < end;
    out.time.push(iso.slice(0, 16));
    out.temperature_2m.push(24);
    out.precipitation_probability.push(wet ? 82 : 6);
    out.precipitation.push(wet ? 2.4 : 0);
    out.weather_code.push(wet ? 63 : 1);
    out.cloud_cover.push(wet ? 96 : 25);
  }
  return { hourly: out };
};

export const startStub = (port = 0): Promise<{ url: string; state: StubState; close: () => Promise<void> }> => {
  const state: StubState = { down: new Set(), calls: [], gemini: '', geminiStatus: 200, wetHours: [14, 18], busy: 0 };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://stub');
    const [, host = '', ...rest] = url.pathname.split('/');
    const path = rest.join('/');
    state.calls.push(`${host}/${path}`);
    req.resume();
    const json = (data: unknown, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (host === 'ready') return json({ ok: true });
    if (state.down.has(host)) return json({ error: 'down' }, 503);
    if (host === 'geocoding-api.open-meteo.com') {
      const q = (url.searchParams.get('name') ?? '').toLowerCase();
      if ('mysuru'.startsWith(q) || 'mysore'.startsWith(q)) return json({ results: [{ name: 'Mysuru', latitude: 12.2979, longitude: 76.6393, country: 'India', admin1: 'Karnataka' }] });
      // What the live service really answers for Goa, checked on 26 December 2026.
      if (q === 'goa') return json({ results: [{ name: 'Genoa', latitude: 44.4, longitude: 8.9, country: 'Italy', admin1: 'Liguria' }] });
      return json({});
    }
    if (host === 'nominatim.openstreetmap.org') return json([]);
    if (host.startsWith('overpass')) return json({ elements: ELEMENTS });
    if (host === 'photon.komoot.io') {
      const tags = url.searchParams.getAll('osm_tag');
      const feature = (osm_id: number, osm_key: string, osm_value: string, name: string, lat: number, lon: number) => ({ geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { osm_type: 'N', osm_id, osm_key, osm_value, name, city: 'Mysuru' } });
      if (state.down.has('overpass-api.de')) return json({ features: tags.includes('amenity:restaurant') ? [feature(91, 'amenity', 'restaurant', 'Photon Tiffin', 12.306, 76.655)] : tags.includes('amenity:charging_station') ? [feature(92, 'amenity', 'charging_station', 'Photon Charger', 12.31, 76.65)] : tags.includes('leisure:park') ? [feature(93, 'leisure', 'garden', 'Photon Garden', 12.3, 76.65)] : [] });
      return json({ features: [] });
    }
    if (host === 'api.open-meteo.com') return json(hourly(url.searchParams.get('start_date') ?? '', url.searchParams.get('end_date') ?? '', state.wetHours));
    if (host === 'www.wikidata.org') return json(url.searchParams.get('entity') === 'Q1' ? { claims: { P18: [{ mainsnak: { datavalue: { value: 'Mysore Palace chosen.jpg' } } }] } } : { claims: {} });
    if (host === 'en.wikipedia.org') {
      if (url.searchParams.get('generator') === 'geosearch') {
        const page = (pageid: number, title: string, description: string, wikibase_item: string, lat = 12.3052, lon = 76.6552) => ({ pageid, title, description, length: 20_000, coordinates: [{ lat, lon }], pageprops: { wikibase_item } });
        return json({ query: { pages: [page(1, 'Mysore Palace', 'Palace in Mysuru, India', 'Q1'), page(2, 'Oriental Library, Mysore', 'Museum and library in Mysuru', 'Q90', 12.3099, 76.6436), page(3, 'Jagannath Temple, Bengaluru', 'Hindu temple in Karnataka, India', 'Q91'), page(4, 'Mysuru', 'City in Karnataka, India', 'Q92'), page(5, 'Mysore Junction railway station', 'Railway station in Karnataka', 'Q93')] } });
      }
      const title = url.searchParams.get('titles');
      const at = title === 'Mysuru' ? { lat: 12.3, lon: 76.64 } : title === 'Leh' ? { lat: 47, lon: 11 } : null;
      return json(at ? { query: { pages: [{ title, pageimage: `${title} skyline.jpg`, coordinates: [at] }] } } : { batchcomplete: true });
    }
    if (host === 'commons.wikimedia.org') {
      // What the live search answers when it is overloaded, seen on 26 December 2026.
      if (state.busy > 0) { state.busy--; return json({ error: { code: 'cirrussearch-too-busy-error' } }); }
      if (state.down.has('commons-search')) return json({ error: { code: 'cirrussearch-too-busy-error', info: 'Search is currently too busy.' } });
      const query = url.searchParams.get('gsrsearch') ?? '';
      const name = /^"([^"]+)"/.exec(query)?.[1] ?? query.split(' filetype')[0] ?? '';
      if (/folklore/i.test(name) || name === 'Chamundi Hill') return json({ batchcomplete: true });
      const page = (index: number, title: string, thumbwidth: number, licence?: string) => ({ title: `File:${title}`, index, imageinfo: [{ thumburl: `https://thumb.wikimedia.org/${encodeURIComponent(title)}?utm=1`, thumbwidth, thumbheight: 640, descriptionurl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title)}`, extmetadata: { Artist: { value: '<a href="//x" onclick="bad()">Test &amp; Author</a>' }, ...(licence ? { LicenseShortName: { value: licence } } : {}) } }] });
      const chosen = url.searchParams.get('titles')?.replace('File:', '');
      if (chosen) return json({ query: { pages: [page(1, chosen, Number(url.searchParams.get('iiurlwidth')), 'CC BY-SA 4.0')] } });
      return json({ query: { pages: [page(1, `Map of ${name}.jpg`, 960, 'CC0'), page(2, 'Unlicensed.jpg', 960), page(3, `${name} tall.jpg`, 480, 'CC BY 4.0'), page(4, `${name}.jpg`, 960, 'CC BY-SA 4.0')] } });
    }
    if (host === 'router.project-osrm.org') {
      const points = (rest.at(-1) ?? '').split(';').map((p) => p.split(',').map(Number) as [number, number]);
      return json({ routes: [{ legs: points.slice(1).map((to, i) => ({ distance: 3200, duration: 660, steps: [{ geometry: { coordinates: [points[i], to] } }] })) }] });
    }
    if (host === 'api.tomtom.com' && path.includes('nearbySearch')) return json({ results: [{ id: 'T1', poi: { name: 'Ather Grid' }, position: { lat: 12.31, lon: 76.66 } }, { id: 'T2', poi: { name: 'Tata Power Mysuru' }, position: { lat: 12.3091, lon: 76.6501 } }] });
    if (host === 'api.tomtom.com') {
      const points = (rest[3] ?? '').split(':').map((p) => p.split(',').map(Number) as [number, number]);
      return json({ routes: [{ legs: points.slice(1).map((to, i) => ({ summary: { lengthInMeters: 4000, travelTimeInSeconds: 1200, trafficDelayInSeconds: 420 }, points: [points[i], to].map((p) => ({ latitude: p?.[0], longitude: p?.[1] })) })) }] });
    }
    if (host === 'generativelanguage.googleapis.com') return json({ candidates: [{ content: { parts: [{ text: state.gemini }] } }] }, state.geminiStatus);
    json({ error: 'unknown host' }, 404);
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      const actual = typeof address === 'object' && address ? address.port : port;
      resolve({ url: `http://127.0.0.1:${actual}`, state, close: () => new Promise((done) => server.close(() => done())) });
    });
  });
};
