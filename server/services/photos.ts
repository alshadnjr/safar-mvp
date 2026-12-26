import { z } from 'zod';
import { kmBetween } from '../../shared/geo.js';
import { pointSchema, type Photo, type Point } from '../../shared/types.js';
import { createCache, createQueue, fetchJson, pause, UpstreamError } from '../upstream.js';

const cache = createCache<Photo | null>(7 * 24 * 3600_000, 1000);

const meta = z.object({ value: z.union([z.string(), z.number()]) }).optional();
const schema = z.object({
  query: z.object({
    pages: z.array(z.object({
      title: z.string(),
      index: z.number().default(99),
      imageinfo: z.array(z.object({
        thumburl: z.string(), thumbwidth: z.number(), thumbheight: z.number(), descriptionurl: z.string(),
        extmetadata: z.object({ Artist: meta, LicenseShortName: meta }).default({}),
      })).optional(),
    })),
  }).optional(),
});

/** Credits arrive as HTML written by strangers. Only the words are kept, and React escapes those. */
export const plainText = (html: string): string => html
  .replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();

const words = (text: string): string[] => text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !['the', 'and', 'point'].includes(w));
const safe = (url: string, hosts: RegExp): string | null => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !hosts.test(parsed.hostname)) return null;
    parsed.search = '';
    return parsed.href;
  } catch {
    return null;
  }
};

interface Ask {
  name: string;
  point: Point;
  /** From OpenStreetMap. Points at the one item that is this place, so nothing has to be guessed. */
  wikidata?: string | undefined;
  /** For page covers, where the name is a town. */
  wide?: boolean;
}
type Page = z.infer<typeof schema>['query'] extends infer Q ? NonNullable<Q> extends { pages: (infer P)[] } ? P : never : never;

/** Wikimedia turns people away who search more than a couple of things at once. Seen live on 27 December 2026. */
const searching = createQueue(2);
const BUSY_WAITS = [700, 1800, 3500];

const commons = async (params: Record<string, string>, width: number): Promise<Page[]> => {
  const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', ...params,
    prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: String(width), iiextmetadatafilter: 'Artist|LicenseShortName',
  }).toString()}`;
  const ask = async (): Promise<Page[]> => {
    for (let attempt = 0; ; attempt++) {
      // A busy search answers 200 with an error inside. Passing that on as "no photo" would be cached for a week.
      const data = await fetchJson('Wikimedia Commons', url).catch((error: unknown) => { if (error instanceof UpstreamError && error.status === 429) return { error: 'busy' }; throw error; });
      if (typeof data !== 'object' || data === null || !('error' in data)) return schema.parse(data).query?.pages ?? [];
      const wait = BUSY_WAITS[attempt];
      if (wait === undefined) throw new UpstreamError('Wikimedia Commons', 503, 'Wikimedia Commons is busy');
      await pause(wait);
    }
  };
  // Looking up a file by name does not touch the search service, so it need not queue.
  return 'titles' in params ? ask() : searching(ask);
};

/** No stated licence or an unexpected address means no use. */
const toPhoto = (page: Page): Photo | null => {
  const info = page.imageinfo?.[0];
  const licence = info?.extmetadata.LicenseShortName?.value;
  const url = info && safe(info.thumburl, /\.wikimedia\.org$/);
  const source = info && safe(info.descriptionurl, /^commons\.wikimedia\.org$/);
  if (!info || !url || !source || !licence) return null;
  return { url, width: info.thumbwidth, height: info.thumbheight, author: plainText(String(info.extmetadata.Artist?.value ?? '')).slice(0, 120) || 'Unknown author', licence: String(licence).slice(0, 60), source };
};

const claims = z.object({ claims: z.object({ P18: z.array(z.object({ mainsnak: z.object({ datavalue: z.object({ value: z.string() }).optional() }) })).optional() }).optional() });

/** The picture Wikidata editors chose for this exact place. */
const chosenPhoto = async (id: string, width: number): Promise<Photo | null> => {
  const data = claims.parse(await fetchJson('Wikidata', `https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbgetclaims', entity: id, property: 'P18', format: 'json' }).toString()}`, { timeoutMs: 5000 }));
  const file = data.claims?.P18?.[0]?.mainsnak.datavalue?.value;
  if (!file || !/\.(jpe?g|png|webp)$/i.test(file)) return null;
  const [page] = await commons({ titles: `File:${file}` }, width);
  return page ? toPhoto(page) : null;
};

const articles = z.object({ query: z.object({ pages: z.array(z.object({ title: z.string(), index: z.number().default(0), pageimage: z.string().optional(), coordinates: z.array(pointSchema).optional() })) }).optional() });

/** "Manali, Himachal Pradesh" and "Jagannath Temple, Puri" are about the town. "Leh-Manali Highway" is not. */
export const isAbout = (title: string, town: string): boolean => {
  const [t, n] = [title.toLowerCase(), town.toLowerCase()];
  return t === n || t.startsWith(`${n},`) || t.startsWith(`${n} (`) || t.endsWith(`, ${n}`);
};

/** The lead picture of the town's own article. Coordinates must agree, so Leh is never some other Leh. */
const townPhoto = async (name: string, point: Point): Promise<Photo | null> => {
  const ask = async (params: Record<string, string>, host = 'en.wikipedia.org') => {
    const data = articles.parse(await fetchJson('Wikipedia', `https://${host}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params, prop: 'pageimages|coordinates', piprop: 'name', pilicense: 'free', pilimit: '10', colimit: '10' }).toString()}`));
    return (data.query?.pages ?? []).filter((p) => p.pageimage && /\.(jpe?g|png|webp)$/i.test(p.pageimage) && p.coordinates?.[0] && kmBetween(p.coordinates[0], point) < 60).sort((a, b) => a.index - b.index);
  };
  const clean = name.replace(/["\\|]/g, ' ').trim();
  const found = [...await ask({ titles: clean, redirects: '1' }), ...(await ask({ generator: 'search', gsrsearch: `intitle:"${clean}" nearcoord:40km,${point.lat.toFixed(4)},${point.lon.toFixed(4)}`, gsrlimit: '10' })).filter((p) => isAbout(p.title, clean)).sort((a, b) => Number(b.title.toLowerCase().startsWith(clean.toLowerCase())) - Number(a.title.toLowerCase().startsWith(clean.toLowerCase())))];
  // The travel guide often has a picture where the encyclopedia shows a collage.
  found.push(...await ask({ titles: clean, redirects: '1' }, 'en.wikivoyage.org').catch(() => []));
  for (const { pageimage } of found.slice(0, 5)) {
    const [page] = await commons({ titles: `File:${pageimage}` }, 1920);
    const photo = page ? toPhoto(page) : null;
    if (photo && photo.width >= 900 && photo.width / photo.height > 1.1) return photo;
  }
  return null;
};

/** Lifts photos the Commons community has reviewed for quality. */
const REVIEWED = 'boost-templates:"Template:QualityImage|400% Template:Quality_image|400% Template:Featured_picture|500%"';
const NOT_A_VIEW = /\b(map|plan|logo|sign|board|ticket|diagram|poster|notice|stamp|coin|manuscript|inscription)\b/i;
/** Real photos of the place that make a poor first picture of it. */
const POOR_FIRST = /\b(from|seen|night|entrance|gate|statue|exhibit|interior|inside|ceiling|detail|relief|butterfly|bird|people|selfie|donation)\b/i;

/**
 * Works for any place on the map. A town gets the picture from its own article or none: a search for a town's
 * name turns up offices and portraits. A sight gets Wikidata's picture, then a search of Commons.
 * A searched photo counts only if Commons places it nearby and its page names the place,
 * so a namesake in another city cannot stand in. No match means no photo, never a stock one.
 */
export const findPhoto = ({ name, point, wikidata, wide = false }: Ask): Promise<Photo | null> =>
  cache(`${wide ? 'wide' : 'near'}|${wikidata ?? ''}|${name.toLowerCase()}|${point.lat.toFixed(2)},${point.lon.toFixed(2)}`, async () => {
    if (wide) return townPhoto(name, point);
    if (wikidata) {
      const chosen = await chosenPhoto(wikidata, 960).catch(() => null);
      if (chosen) return chosen;
    }
    const clean = name.replace(/["\\]/g, ' ').trim();
    const near = `filetype:bitmap nearcoord:15km,${point.lat.toFixed(4)},${point.lon.toFixed(4)} ${REVIEWED}`;
    const search = (query: string) => commons({ generator: 'search', gsrnamespace: '6', gsrlimit: '20', gsrsearch: `${query} ${near}` }, 960);
    const wanted = words(clean);
    // The exact name first. Then every word of it in any form, which finds "Chamundi Hills" for "Chamundi Hill".
    let pages = await search(`"${clean}"`);
    if (pages.length === 0 && wanted.length > 1) pages = await search(wanted.join(' '));
    const ranked = pages.flatMap((page) => {
      const photo = toPhoto(page);
      if (!photo) return [];
      const title = words(page.title);
      const named = wanted.length > 0 && wanted.every((w) => title.includes(w));
      return [{ photo, score: (named ? 0 : 20) + (photo.width >= photo.height ? 0 : 5) + (NOT_A_VIEW.test(page.title) ? 40 : 0) + (POOR_FIRST.test(page.title) ? 12 : 0) + page.index }];
    }).sort((a, b) => a.score - b.score);
    return ranked[0]?.photo ?? null;
  });
