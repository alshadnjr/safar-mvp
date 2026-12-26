import { z } from 'zod';
import { kmBetween } from '../../shared/geo.js';
import type { Charger, Interest, Kind, Place, PlacesResponse, Point, Setting } from '../../shared/types.js';
import { INDIA } from './india.js';
import { createCache, fetchJson, UpstreamError } from '../upstream.js';

const RADIUS = 15_000;
const WIDE_RADIUS = 35_000;
const SPARSE = 45;
const cache = createCache<PlacesResponse>(24 * 3600_000);

interface Class { category: string; kind: Kind; setting: Setting; interests: Interest[] }
const c = (category: string, kind: Kind, setting: Setting, ...interests: Interest[]): Class => ({ category, kind, setting, interests });

/** Order matters: the first tag that matches names the place. */
const RULES: [key: string, value: string, result: Class][] = [
  ['tourism', 'museum', c('Museum', 'sight', 'indoor', 'history', 'art')],
  ['tourism', 'gallery', c('Gallery', 'sight', 'indoor', 'art')],
  ['tourism', 'aquarium', c('Aquarium', 'sight', 'indoor', 'family', 'nature')],
  ['tourism', 'zoo', c('Zoo', 'sight', 'outdoor', 'family', 'nature')],
  ['tourism', 'theme_park', c('Theme park', 'sight', 'outdoor', 'family')],
  ['tourism', 'viewpoint', c('Viewpoint', 'sight', 'outdoor', 'views', 'nature')],
  ['amenity', 'planetarium', c('Planetarium', 'sight', 'indoor', 'family')],
  ['amenity', 'theatre', c('Theatre', 'sight', 'indoor', 'art')],
  ['amenity', 'arts_centre', c('Arts centre', 'sight', 'indoor', 'art', 'crafts')],
  ['historic', 'fort', c('Fort', 'sight', 'outdoor', 'history', 'views')],
  ['historic', 'castle', c('Palace or castle', 'sight', 'mixed', 'history')],
  ['historic', 'palace', c('Palace', 'sight', 'mixed', 'history')],
  ['historic', 'monument', c('Monument', 'sight', 'outdoor', 'history')],
  ['historic', 'archaeological_site', c('Archaeological site', 'sight', 'outdoor', 'history')],
  ['historic', 'ruins', c('Ruins', 'sight', 'outdoor', 'history')],
  ['waterway', 'waterfall', c('Waterfall', 'sight', 'outdoor', 'nature', 'views')],
  ['natural', 'beach', c('Beach', 'sight', 'outdoor', 'nature', 'views')],
  ['natural', 'peak', c('Peak', 'sight', 'outdoor', 'nature', 'views')],
  ['leisure', 'nature_reserve', c('Nature reserve', 'sight', 'outdoor', 'nature')],
  ['leisure', 'garden', c('Garden', 'sight', 'outdoor', 'nature', 'family')],
  ['leisure', 'park', c('Park', 'sight', 'outdoor', 'nature', 'family')],
  ['amenity', 'marketplace', c('Market', 'shop', 'mixed', 'food', 'crafts')],
  ['shop', 'craft', c('Craft shop', 'shop', 'indoor', 'crafts')],
  ['shop', 'art', c('Art shop', 'shop', 'indoor', 'art', 'crafts')],
  ['shop', 'gift', c('Gift shop', 'shop', 'indoor', 'crafts')],
  ['amenity', 'restaurant', c('Restaurant', 'food', 'indoor', 'food')],
  ['amenity', 'cafe', c('Cafe', 'food', 'indoor', 'food')],
  ['amenity', 'place_of_worship', c('Place of worship', 'sight', 'mixed', 'faith', 'history')],
  // Many famous temples and tombs carry only one of these tags.
  ...(['temple', 'church', 'cathedral', 'mosque', 'monastery', 'shrine', 'gurdwara'] as const).flatMap((kind): [string, string, Class][] => ['historic', 'building'].map((key) => [key, kind, c('Place of worship', 'sight', 'mixed', 'faith', 'history')])),
  ['amenity', 'monastery', c('Monastery', 'sight', 'mixed', 'faith', 'history')],
  ['historic', 'tomb', c('Tomb', 'sight', 'outdoor', 'history')],
  ['historic', 'city_gate', c('City gate', 'sight', 'outdoor', 'history')],
  ['historic', 'memorial', c('Memorial', 'sight', 'outdoor', 'history')],
  ['man_made', 'lighthouse', c('Lighthouse', 'sight', 'outdoor', 'views')],
  ['tourism', 'attraction', c('Attraction', 'sight', 'outdoor', 'history')],
];

const overpassSchema = z.object({
  elements: z.array(z.object({
    type: z.string(), id: z.number(), lat: z.number().optional(), lon: z.number().optional(),
    center: z.object({ lat: z.number(), lon: z.number() }).optional(), tags: z.record(z.string(), z.string()).optional(),
  })),
});

export const classify = (tags: Record<string, string>): Class | undefined => RULES.find(([key, value]) => tags[key] === value)?.[2];

const safeUrl = (value: string | undefined): string | undefined => (value && /^https?:\/\//i.test(value) && value.length < 300 ? value : undefined);

/** Tagged as sights, but the name alone tells a visitor nothing. */
const NAMELESS = /^(lake|sunrise|sunset|sun ?set point|sun ?rise point|view ?point|park|garden|temple|beach|waterfall|fish market|market|play ?ground|children'?s? park|\d+)$|\bopen ?space\b/i;
const plain = (name: string): string => name.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
/** One temple is often mapped twice: "Bucesvara Temple" and "Bucheshwara Mandir". Same letters once the spelling habits are gone. */
export const sounds = (name: string): string =>
  plain(name.replace(/\b(the|sh?ri|sh?ree|temple|mandira?|kovil|masjid|mosque|church)\b/gi, '')).replace(/h/g, '').replace(/w/g, 'v').replace(/(.)\1+/g, '$1') || plain(name);

/** The same item, or the same name close by, is one place mapped twice. A park's middle can lie far outside the search, so those go. */
const tidy = (places: Place[], centre: Point, radius = RADIUS): Place[] => {
  const kept: Place[] = [];
  const towns = INDIA.filter(([, , lat, lon]) => kmBetween(centre, { lat, lon }) < 15).flatMap(([names]) => names.map(plain));
  const near = (p: Place): number => Math.max(0, 3 - kmBetween(centre, p) / 5);
  for (const place of places.filter((p) => !NAMELESS.test(p.name.trim()) && !towns.includes(plain(p.name)) && kmBetween(centre, p) <= (radius / 1000) * 1.2).sort((a, b) => b.weight + near(b) - (a.weight + near(a)))) {
    const same = kept.find((k) => (k.wikidata !== undefined && k.wikidata === place.wikidata) || ((k.kind === 'food') === (place.kind === 'food') && sounds(k.name) === sounds(place.name) && kmBetween(k, place) < 0.4));
    if (same) {
      // One source knows the hours, another the article. Keep both facts.
      same.hours ??= place.hours;
      same.website ??= place.website;
      same.address ??= place.address;
      same.wikidata ??= place.wikidata;
      // The map's own tags say more than a one-line description does.
      if (same.id.startsWith('wiki:') && !place.id.startsWith('wiki:')) Object.assign(same, { id: place.id, category: place.category, kind: place.kind, setting: place.setting, interests: place.interests });
      continue;
    }
    kept.push({ ...place });
  }
  const food = kept.filter((p) => p.kind === 'food').slice(0, 50);
  const rest = kept.filter((p) => p.kind !== 'food').slice(0, 110);
  return [...rest, ...food];
};

const overpassQuery = ({ lat, lon }: Point, radius: number): string => {
  const at = `(around:${radius},${lat},${lon})`;
  return `[out:json][timeout:20];(
nwr${at}[name][tourism~"^(museum|gallery|aquarium|zoo|theme_park|viewpoint|attraction)$"];
nwr${at}[name][historic~"^(fort|castle|palace|monument|archaeological_site|ruins)$"];
nwr${at}[name][amenity~"^(planetarium|theatre|arts_centre|marketplace)$"];
nwr${at}[name][amenity~"^(place_of_worship|monastery)$"][wikidata];
nwr${at}[name][historic~"^(temple|church|mosque|monastery|shrine|tomb|city_gate|memorial)$"][wikidata];
nwr${at}[name][building~"^(temple|church|cathedral|mosque|monastery|shrine|gurdwara)$"][wikidata];
nwr${at}[name][man_made=lighthouse][wikidata];
nwr${at}[name][leisure~"^(nature_reserve|garden|park)$"];
nwr${at}[name][natural~"^(beach|peak)$"];
nwr${at}[name][waterway=waterfall];
nwr${at}[name][shop~"^(craft|art|gift)$"];
)->.all;nwr.all[wikidata]->.known;.known out center tags 200;(.all; - .known;);out center tags 120;
nwr(around:6000,${lat},${lon})[name][amenity~"^(restaurant|cafe)$"];out center tags 90;`;
};

const itemId = (value: string | undefined): string | undefined => /Q\d{1,12}/.exec(value ?? '')?.[0];

const LODGING = /^(hotel|guest_house|hostel|motel|apartment|resort)$/;

const fromOverpass = async (centre: Point, radius: number, longest = 12_000): Promise<Place[]> => {
  let failure: unknown;
  for (const [host, usual] of [['overpass-api.de', 12_000], ['overpass.private.coffee', 6000]] as const) {
    try {
      const body = `data=${encodeURIComponent(overpassQuery(centre, radius))}`;
      const data = overpassSchema.parse(await fetchJson('OpenStreetMap places', `https://${host}/api/interpreter`, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeoutMs: Math.min(usual, longest) }));
      return data.elements.flatMap((el): Place[] => {
        const tags = el.tags ?? {};
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        const kind = classify(tags);
        const name = tags['name:en'] ?? tags.name;
        if (!kind || !name || lat === undefined || lon === undefined || tags.access === 'private' || LODGING.test(tags.tourism ?? '')) return [];
        const address = [tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean).join(', ');
        const weight = (tags.wikidata && kind.kind !== 'shop' ? 3 : 0) + (tags.wikipedia ? 2 : 0) + (tags.website ? 1 : 0) + (tags.opening_hours ? 1 : 0) + (kind.category === 'Park' && !tags.wikidata ? -2 : 0);
        return [{ id: `osm:${el.type}/${el.id}`, name: name.slice(0, 160), ...kind, address: address.slice(0, 300) || undefined, hours: tags.opening_hours?.slice(0, 200), website: safeUrl(tags.website), wikidata: itemId(tags.wikidata), lat, lon, weight }];
      });
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
};

const geoapifySchema = z.object({
  features: z.array(z.object({
    properties: z.object({ place_id: z.string(), name: z.string().optional(), formatted: z.string().optional(), categories: z.array(z.string()), lat: z.number(), lon: z.number(), website: z.string().optional(), opening_hours: z.string().optional(), wiki_and_media: z.object({ wikidata: z.string().optional() }).optional() }),
  })),
});
const GEOAPIFY: [prefix: string, result: Class][] = [
  ['entertainment.museum', c('Museum', 'sight', 'indoor', 'history', 'art')],
  ['entertainment.culture', c('Arts centre', 'sight', 'indoor', 'art')],
  ['entertainment.zoo', c('Zoo', 'sight', 'outdoor', 'family', 'nature')],
  ['tourism.sights.fort', c('Fort', 'sight', 'outdoor', 'history', 'views')],
  ['tourism.sights.castle', c('Palace or castle', 'sight', 'mixed', 'history')],
  ['tourism.sights.place_of_worship', c('Place of worship', 'sight', 'mixed', 'faith', 'history')],
  ['tourism.attraction.viewpoint', c('Viewpoint', 'sight', 'outdoor', 'views')],
  ['commercial.marketplace', c('Market', 'shop', 'mixed', 'food', 'crafts')],
  ['commercial.gift_and_souvenir', c('Gift shop', 'shop', 'indoor', 'crafts')],
  ['commercial.art', c('Art shop', 'shop', 'indoor', 'art', 'crafts')],
  ['catering.cafe', c('Cafe', 'food', 'indoor', 'food')],
  ['catering.restaurant', c('Restaurant', 'food', 'indoor', 'food')],
  ['leisure.park', c('Park', 'sight', 'outdoor', 'nature', 'family')],
  ['tourism', c('Attraction', 'sight', 'outdoor', 'history')],
];
const fromGeoapify = async (centre: Point, key: string): Promise<Place[]> => {
  const groups = ['tourism.sights,tourism.attraction', 'entertainment.museum,entertainment.culture,entertainment.zoo,leisure.park', 'commercial.marketplace,commercial.gift_and_souvenir,commercial.art', 'catering.restaurant,catering.cafe'];
  const results = await Promise.all(groups.map(async (categories) => {
    const url = `https://api.geoapify.com/v2/places?categories=${categories}&filter=circle:${centre.lon},${centre.lat},${RADIUS}&bias=proximity:${centre.lon},${centre.lat}&limit=60&apiKey=${encodeURIComponent(key)}`;
    return geoapifySchema.parse(await fetchJson('Geoapify', url)).features;
  }));
  return results.flat().flatMap(({ properties: p }): Place[] => {
    const kind = GEOAPIFY.find(([prefix]) => p.categories.some((x) => x.startsWith(prefix)))?.[1];
    if (!kind || !p.name) return [];
    return [{ id: `geo:${p.place_id}`.slice(0, 120), name: p.name.slice(0, 160), ...kind, address: p.formatted?.slice(0, 300), hours: p.opening_hours?.slice(0, 200), website: safeUrl(p.website), wikidata: itemId(p.wiki_and_media?.wikidata), lat: p.lat, lon: p.lon, weight: (p.wiki_and_media?.wikidata ? 4 : 0) + (p.website ? 1 : 0) + (/park/i.test(kind.category) && !p.wiki_and_media?.wikidata ? -2 : 0) }];
  });
};

const photonSchema = z.object({
  features: z.array(z.object({
    geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
    properties: z.object({ osm_type: z.string(), osm_id: z.number(), osm_key: z.string(), osm_value: z.string(), name: z.string().optional(), street: z.string().optional(), city: z.string().optional() }),
  })),
});
/** Photon serves the same OpenStreetMap data from other machines, without a key. It keeps SAFAR planning when Overpass is down. */
const nearbyOnPhoton = async ({ lat, lon }: Point, km: number, tags: string[]) => {
  const url = `https://photon.komoot.io/reverse?lang=en&limit=50&radius=${km}&lat=${lat}&lon=${lon}${tags.map((t) => `&osm_tag=${t}`).join('')}`;
  return photonSchema.parse(await fetchJson('Photon', url, { timeoutMs: 7000 })).features.map(({ geometry, properties: p }) => ({
    ...p, id: `osm:${p.osm_type === 'N' ? 'node' : p.osm_type === 'W' ? 'way' : 'relation'}/${p.osm_id}`, lat: geometry.coordinates[1], lon: geometry.coordinates[0],
  }));
};
const fromPhoton = async (centre: Point): Promise<Place[]> => {
  const groups = await Promise.allSettled([
    nearbyOnPhoton(centre, 15, ['tourism:museum', 'tourism:gallery', 'tourism:zoo', 'tourism:theme_park', 'tourism:viewpoint', 'tourism:attraction', 'historic', 'waterway:waterfall']),
    nearbyOnPhoton(centre, 12, ['leisure:park', 'leisure:garden', 'leisure:nature_reserve', 'natural:beach', 'natural:peak', 'amenity:marketplace']),
    nearbyOnPhoton(centre, 6, ['amenity:restaurant', 'amenity:cafe']),
  ]);
  const failed = groups.find((g) => g.status === 'rejected');
  if (failed && groups.every((g) => g.status === 'rejected')) throw failed.reason;
  return groups.flatMap((g) => (g.status === 'fulfilled' ? g.value : [])).flatMap((p): Place[] => {
    const kind = classify({ [p.osm_key]: p.osm_value });
    if (!kind || !p.name) return [];
    return [{ id: p.id, name: p.name.slice(0, 160), ...kind, address: [p.street, p.city].filter(Boolean).join(', ').slice(0, 300) || undefined, lat: p.lat, lon: p.lon, weight: kind.category === 'Park' ? -2 : 0 }];
  });
};

const wikipediaSchema = z.object({
  query: z.object({
    pages: z.array(z.object({
      pageid: z.number(), title: z.string(), description: z.string().default(''), length: z.number().default(0),
      coordinates: z.array(z.object({ lat: z.number(), lon: z.number() })).optional(), pageprops: z.object({ wikibase_item: z.string().optional() }).optional(),
    })),
  }).optional(),
});
/** Read from the one-line description, such as "Hindu temple at Puri, Odisha, India". First match wins. */
const DESCRIBED: [rule: RegExp, result: Class][] = [
  [/\b(museum|planetarium)\b/, c('Museum', 'sight', 'indoor', 'history', 'art')],
  [/\bgaller(y|ies)\b/, c('Gallery', 'sight', 'indoor', 'art')],
  [/\b(zoo|zoological)\b/, c('Zoo', 'sight', 'outdoor', 'family', 'nature')],
  [/\b(fort|fortress|citadel|fortification)\b/, c('Fort', 'sight', 'outdoor', 'history', 'views')],
  [/\b(palace|haveli|mansion)\b/, c('Palace', 'sight', 'mixed', 'history')],
  [/\b(temple|mandir|mosque|masjid|church|cathedral|basilica|monastery|gompa|math|gurdwara|dargah|shrine|stupa|synagogue)\b/, c('Place of worship', 'sight', 'mixed', 'faith', 'history')],
  [/\b(waterfalls?|falls)\b/, c('Waterfall', 'sight', 'outdoor', 'nature', 'views')],
  [/\bbeach\b/, c('Beach', 'sight', 'outdoor', 'nature', 'views')],
  [/\b(national park|sanctuary|reserve|biodiversity)\b/, c('Nature reserve', 'sight', 'outdoor', 'nature')],
  [/\b(gardens?|park)\b/, c('Garden or park', 'sight', 'outdoor', 'nature', 'family')],
  [/\b(lake|lagoon|backwaters?)\b/, c('Lake', 'sight', 'outdoor', 'nature', 'views')],
  [/\b(tomb|mausoleum|monument|memorial|ruins|archaeological|stepwell|ghat|cave|caves|gateway|clock tower|cenotaphs?|heritage site)\b/, c('Monument', 'sight', 'outdoor', 'history')],
  [/\b(market|bazaar|bazar)\b/, c('Market', 'shop', 'mixed', 'food', 'crafts')],
  [/\b(hill|peak|viewpoint|mountain)\b/, c('Viewpoint', 'sight', 'outdoor', 'views', 'nature')],
  [/\blighthouse\b/, c('Lighthouse', 'sight', 'outdoor', 'views')],
];
const NOT_A_SIGHT = /\b(constituency|railway|station|airport|school|college|universit|hospital|village|district|city|town|municipality|festival|company|institut|politic|kingdom|state|suburb|neighbou?rhood|locality|census|road|highway|metro|airline|newspaper|dialect|people|battle|dynasty|taluk|tehsil|hotel chain|stadium|prison|residence)/;

/** Notable places near a town, longest article first. One quick request that keeps famous sights from being missed. */
const fromWikipedia = async (centre: Point): Promise<Place[]> => {
  const query = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', generator: 'geosearch', ggscoord: `${centre.lat}|${centre.lon}`, ggsradius: '10000', ggslimit: '100', prop: 'description|pageprops|coordinates|info', ppprop: 'wikibase_item', colimit: '100' });
  const data = wikipediaSchema.parse(await fetchJson('Wikipedia', `https://en.wikipedia.org/w/api.php?${query.toString()}`, { timeoutMs: 6000 }));
  return (data.query?.pages ?? []).flatMap((page): Place[] => {
    const point = page.coordinates?.[0];
    const about = page.description.toLowerCase();
    // "palace and heritage hotel" is still a palace, but "city in Odisha" is not a stop.
    const kind = DESCRIBED.find(([rule]) => rule.test(about.split(/ (?:in|at|of|near) /)[0] ?? ''))?.[1];
    if (!point || !kind || NOT_A_SIGHT.test(about.split(/ (?:in|at|near) /)[0] ?? '')) return [];
    // An article can carry wrong coordinates: "Jagannath Temple, Bengaluru" sits in Puri. Its own title gives it away.
    const [, plainName = page.title, where = ''] = /^(.*?)(?:, ([^,()]+))?(?: \([^)]*\))?$/.exec(page.title) ?? [];
    const claimed = INDIA.find(([names]) => names.some((n) => n.toLowerCase() === where.toLowerCase()));
    if (claimed && kmBetween({ lat: claimed[2], lon: claimed[3] }, point) > 60) return [];
    return [{ id: `wiki:${page.pageid}`, name: plainName.slice(0, 160), ...kind, ...point, wikidata: itemId(page.pageprops?.wikibase_item), weight: 4 + Math.min(4, page.length / 8000) }];
  });
};

/**
 * Real mapped places or an error. There is no invented fallback list.
 * Several sources are asked at once, because each misses sights the others have: Geoapify returned Puri without
 * the Jagannath Temple, and the public OpenStreetMap server stops answering when it is busy.
 */
export const findPlaces = (centre: Point): Promise<PlacesResponse> =>
  cache(`${centre.lat.toFixed(2)},${centre.lon.toFixed(2)}`, async () => {
    const key = process.env.GEOAPIFY_API_KEY?.trim();
    const [map, geo, wiki] = await Promise.allSettled([fromOverpass(centre, RADIUS, key ? 9000 : 12_000), key ? fromGeoapify(centre, key).catch(() => fromPhoton(centre)) : fromPhoton(centre), fromWikipedia(centre)]);
    const mapped = map.status === 'fulfilled' ? map.value : [];
    const extra = geo.status === 'fulfilled' ? geo.value : [];
    const famous = wiki.status === 'fulfilled' ? wiki.value : [];
    // A handful of famous sights with nowhere to eat is not a plan, so the maps have to answer.
    if (mapped.length + extra.length === 0 && map.status === 'rejected') throw map.reason;
    let places = tidy([...mapped, ...extra, ...famous], centre);
    if (map.status === 'fulfilled' && places.filter((p) => p.kind !== 'food').length < SPARSE) {
      // Hill districts spread their sights out. A failed second look is no reason to lose the first.
      const wider = await fromOverpass(centre, WIDE_RADIUS, 4000).catch(() => []);
      if (wider.length) places = tidy([...places, ...wider], centre, WIDE_RADIUS);
    }
    // Thrown so an empty answer is never cached for a day.
    if (places.length === 0) throw new UpstreamError('OpenStreetMap places', 404, 'No mapped places found here');
    return { places, source: extra.some((p) => p.id.startsWith('geo:')) ? 'geoapify' : 'openstreetmap', ...(map.status === 'rejected' ? { partial: true } : {}) };
  }, (found) => !found.partial);

const chargers = createCache<Charger[]>(24 * 3600_000);

const tomtomStations = z.object({ results: z.array(z.object({ id: z.string(), poi: z.object({ name: z.string() }), position: z.object({ lat: z.number(), lon: z.number() }) })) });

const chargersFromTomTom = async (centre: Point, key: string): Promise<Charger[]> => {
  const url = `https://api.tomtom.com/search/2/nearbySearch/.json?lat=${centre.lat}&lon=${centre.lon}&radius=20000&categorySet=7309&limit=100&key=${encodeURIComponent(key)}`;
  return tomtomStations.parse(await fetchJson('TomTom', url)).results.map((r) => ({ id: `tomtom/${r.id}`.slice(0, 120), name: r.poi.name.slice(0, 160), lat: r.position.lat, lon: r.position.lon }));
};
const chargersFromMap = async (centre: Point): Promise<Charger[]> => {
  const query = `[out:json][timeout:15];nwr(around:20000,${centre.lat},${centre.lon})[amenity=charging_station];out center tags 100;`;
  const data = overpassSchema.parse(await fetchJson('OpenStreetMap places', 'https://overpass-api.de/api/interpreter', { method: 'POST', body: `data=${encodeURIComponent(query)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeoutMs: 9000 }));
  return data.elements.flatMap((el): Charger[] => {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat === undefined || lon === undefined || el.tags?.amenity !== 'charging_station') return [];
    return [{ id: `${el.type}/${el.id}`, name: (el.tags.name ?? el.tags.operator ?? 'Charging point').slice(0, 160), lat, lon }];
  });
};

/** Charging points from both maps, since neither knows them all. Neither says whether a plug is free, so we do not. */
export const findChargers = (centre: Point): Promise<Charger[]> => {
  let whole = true;
  return chargers(`${centre.lat.toFixed(2)},${centre.lon.toFixed(2)}`, async () => {
    const key = process.env.TOMTOM_API_KEY?.trim();
    const answers = await Promise.allSettled([...(key ? [chargersFromTomTom(centre, key)] : []), chargersFromMap(centre).catch(async () => (await nearbyOnPhoton(centre, 20, ['amenity:charging_station'])).map((p) => ({ id: p.id.replace('osm:', ''), name: (p.name ?? 'Charging point').slice(0, 160), lat: p.lat, lon: p.lon })))]);
    const found = answers.flatMap((a) => (a.status === 'fulfilled' ? a.value : []));
    const failed = answers.find((a) => a.status === 'rejected');
    whole = !failed;
    // One source saying "none here" is an answer. No source answering is not.
    if (answers.every((a) => a.status === 'rejected') && failed) throw failed.reason;
    const kept: Charger[] = [];
    for (const c of found) if (!kept.some((k) => kmBetween(k, c) < 0.06)) kept.push(c);
    return kept.sort((a, b) => kmBetween(centre, a) - kmBetween(centre, b)).slice(0, 120);
  }, () => whole);
};
