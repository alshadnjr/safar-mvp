import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchJson } from '../../server/upstream.js';
import { isAbout, photoFinder, PhotosBusy } from '../../shared/photos.js';
import { startStub } from '../stub.js';

let stub: Awaited<ReturnType<typeof startStub>>;
const find = photoFinder((url) => fetchJson('Photos', url), [0, 0, 0]);
const mysuru = { lat: 12.3, lon: 76.65 };
beforeAll(async () => { stub = await startStub(); vi.stubEnv('UPSTREAM_BASE', stub.url); });
afterAll(async () => { vi.unstubAllEnvs(); await stub.close(); });
beforeEach(() => { stub.state.down.clear(); stub.state.busy = 0; });

describe('photos', () => {
  it('picks a licensed landscape photo of the named place and cleans the credit', async () => {
    expect(await find({ name: 'Karanji Lake', point: mysuru })).toEqual({ url: 'https://thumb.wikimedia.org/Karanji%20Lake.jpg', width: 960, height: 640, author: 'Test & Author', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Karanji%20Lake.jpg' });
  });
  it('tries the separate words when the exact name finds nothing', async () => {
    expect((await find({ name: 'Chamundi Hill', point: mysuru }))?.url).toContain('chamundi%20hill');
  });
  it('uses the picture Wikidata chose, and searches when there is none', async () => {
    expect((await find({ name: 'Somewhere', point: mysuru, wikidata: 'Q1' }))?.url).toContain('Mysore%20Palace%20chosen');
    expect((await find({ name: 'Somewhere', point: mysuru, wikidata: 'Q2' }))?.url).toContain('Somewhere.jpg');
  });
  it('takes a town cover from its article only when the coordinates agree', async () => {
    expect(await find({ name: 'Mysuru', point: mysuru, wide: true })).toMatchObject({ width: 1920 });
    expect(await find({ name: 'Leh', point: { lat: 34.15, lon: 77.57 }, wide: true })).toBeNull();
  });
  it('knows an article about a town from one that only mentions it', () => {
    expect(['Manali, Himachal Pradesh', 'Jagannath Temple, Puri', 'Puri (city)', 'Leh\u2013Manali Highway', 'Manali Sanctuary'].map((t, i) => isAbout(t, i === 1 || i === 2 ? 'Puri' : 'Manali'))).toEqual([true, true, true, false, false]);
  });
  it('waits and asks again when the search is busy, and says so if it stays busy', async () => {
    stub.state.busy = 2;
    expect((await find({ name: 'Patient Place', point: mysuru }))?.url).toContain('Patient%20Place');
    stub.state.down.add('commons-search');
    await expect(find({ name: 'Busy Place', point: mysuru })).rejects.toBeInstanceOf(PhotosBusy);
  });
  it('returns nothing when there is no photo, instead of a stand-in', async () => {
    expect(await find({ name: 'Folklore Museum', point: mysuru })).toBeNull();
  });
});
