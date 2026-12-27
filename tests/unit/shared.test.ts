import { describe, expect, it } from 'vitest';
import { summarise } from '../../shared/budget.js';
import { hoursProblem, openOn } from '../../shared/hours.js';
import { toIcs } from '../../shared/ics.js';
import { buildTrip, untangle } from '../../shared/planner.js';
import { applyProposal, atRisk, proposeChanges, rehearsalForecast, rehearsalHour, riskFor, type Proposal } from '../../shared/rain.js';
import { decodeTrip, encodeTrip } from '../../shared/share.js';
import { addDays, daysBetween, formatMinutes, toClock } from '../../shared/time.js';
import type { Day, Place, Stop } from '../../shared/types.js';

const date = '2026-08-10';
const stop = (id: string, start: string, over: Partial<Stop> = {}): Stop => ({ id, title: id, start, minutes: 60, kind: 'sight', setting: 'outdoor', note: '', cost: 100, spent: null, lat: 12.3, lon: 76.65, ...over });
const place = (id: string, over: Partial<Place> = {}): Place => ({ id, name: id, category: 'Museum', kind: 'sight', setting: 'indoor', interests: [], lat: 12.3, lon: 76.65, weight: 1, ...over });
const day = (...stops: Stop[]): Day => ({ date, stops });
const wet = rehearsalForecast(date, 14, 17);

describe('rain risk', () => {
  it('flags only outdoor stops that overlap the rain', () => {
    expect(atRisk(day(stop('early', '09:00'), stop('lake', '15:00'), stop('museum', '15:00', { setting: 'indoor' })), wet).map((s) => s.id)).toEqual(['lake']);
  });
  it('treats a stop that ends as rain starts as dry', () => {
    expect(riskFor(stop('a', '13:00'), wet)).toBeNull();
    expect(riskFor(stop('a', '13:00', { minutes: 75 }), wet)).toMatchObject({ fromHour: 14, toHour: 15 });
  });
  it('says nothing without a forecast', () => {
    expect(riskFor(stop('a', '15:00'), undefined)).toBeNull();
    expect(proposeChanges(day(stop('a', '15:00')), undefined, [])).toEqual([]);
  });
  it('ignores a high chance of almost no rain', () => {
    const drizzle = { date, hours: [{ hour: 15, chance: 90, mm: 0.1, temp: 20, thunder: false, cloud: 90 }] };
    expect(riskFor(stop('a', '15:00'), drizzle)).toBeNull();
  });
  it('flags covered stops only in thunder or heavy rain', () => {
    const mixed = stop('a', '15:00', { setting: 'mixed' });
    expect(riskFor(mixed, wet)).toBeNull();
    expect(riskFor(mixed, { date, hours: [{ hour: 15, chance: 60, mm: 5, temp: 20, thunder: false, cloud: 90 }] })).not.toBeNull();
  });
});

describe('rehearsal hour', () => {
  it('lands on an outdoor stop, as near to the afternoon as it can', () => {
    const aarti = day(stop('temple', '09:00', { setting: 'mixed' }), stop('lunch', '12:30', { setting: 'indoor' }), stop('aarti', '17:00'));
    const from = rehearsalHour(aarti);
    expect(atRisk(aarti, rehearsalForecast(date, from, from + 3)).map((s) => s.id)).toEqual(['aarti']);
    expect(proposeChanges(aarti, rehearsalForecast(date, from, from + 3), [])[0]).toMatchObject({ type: 'trade' });
    expect(rehearsalHour(day(stop('lake', '15:00'), stop('museum', '09:00', { setting: 'indoor' })))).toBe(14);
  });
  it('keeps 14:00 when everything is under cover', () => {
    expect(rehearsalHour(day(stop('museum', '15:00', { setting: 'indoor' })))).toBe(14);
  });
});

describe('proposals', () => {
  it('trades times first, so nothing is lost', () => {
    const d = day(stop('museum', '09:00', { setting: 'indoor' }), stop('lake', '15:00'));
    const [p] = proposeChanges(d, wet, [place('other')]) as [Proposal];
    expect(p).toMatchObject({ type: 'trade', stopId: 'lake', start: '09:00', withStart: '15:00' });
    const after = applyProposal(d, p, 'Rain');
    expect(after.stops.map((s) => [s.id, s.start])).toEqual([['lake', '09:00'], ['museum', '15:00']]);
    expect(atRisk(after, wet)).toEqual([]);
  });
  it('will not trade into an overlap', () => {
    const d = day(stop('museum', '09:00', { setting: 'indoor' }), stop('next', '10:00', { setting: 'indoor', kind: 'food' }), stop('lake', '15:00', { minutes: 120 }));
    expect(proposeChanges(d, wet, [place('gallery')])[0]).toMatchObject({ type: 'swap', place: { id: 'gallery' } });
  });
  it('never moves a stop already paid for', () => {
    const d = day(stop('museum', '09:00', { setting: 'indoor', spent: 0 }), stop('lake', '15:00'));
    expect(proposeChanges(d, wet, [])[0]?.type).toBe('none');
  });
  it('uses each nearby indoor place once and keeps the estimate', () => {
    const d = day(stop('lake', '14:00'), stop('park', '15:30'));
    const ps = proposeChanges(d, wet, [place('far', { lat: 12.6 }), place('near'), place('garden', { setting: 'outdoor' })]) as [Proposal, Proposal];
    expect(ps.map((p) => (p.type === 'swap' ? p.place.id : p.type))).toEqual(['near', 'far']);
    expect(applyProposal(d, ps[0], 'Rain').stops[0]).toMatchObject({ title: 'near', cost: 100, start: '14:00', change: { from: 'lake' } });
  });
  it('replaces food with food', () => {
    expect(proposeChanges(day(stop('beach shack', '14:00', { kind: 'food' })), wet, [place('museum'), place('cafe', { kind: 'food', lat: 12.35 })])[0]).toMatchObject({ place: { id: 'cafe' } });
  });
});

const trip = buildTrip({ destination: { name: 'Mysuru', region: '', lat: 12.3, lon: 76.6 }, startDate: date, days: 1, people: 2, pace: 'steady', interests: [], budget: 250 }, [day(stop('a', '09:00', { spent: 180 }), stop('b', '11:00', { cost: 90 }), stop('c', '13:00', { spent: 0 }))], 'map');

describe('budget', () => {
  it('counts a logged zero as paid', () => {
    const s = summarise(trip);
    expect(s).toMatchObject({ planned: 290, spent: 180, forecast: 270, over: 20, left: 70, logged: 2 });
    expect(s.trim.map((t) => t.id)).toEqual(['b']);
  });
});

describe('sharing', () => {
  it('leaves spending out unless asked', () => {
    expect(decodeTrip(encodeTrip(trip, { spending: false }))?.days[0]?.stops[0]?.spent).toBeNull();
    expect(decodeTrip(encodeTrip(trip, { spending: true }))?.days[0]?.stops[0]?.spent).toBe(180);
  });
  it('rejects damaged links', () => {
    expect(decodeTrip('nonsense')).toBeNull();
    expect(decodeTrip('')).toBeNull();
  });
});

describe('opening hours', () => {
  // 2026-08-10 is a Monday.
  it.each([
    ['Mo-Su 10:00-17:30', [[600, 1050]]], ['10:00-13:00, 15:00-18:00', [[600, 780], [900, 1080]]], ['Tu-Su 09:00-17:00', []], ['Sa-Mo 09:00-17:00', [[540, 1020]]],
    ['Mo-Su 09:00-17:00; Mo off', []], ['24/7', [[0, 1440]]], ['18:00-02:00', [[1080, 1560]]], ['Mo-Su sunrise-sunset', null], ['PH off', null], [undefined, null],
    // Copied from live Delhi data.
    ['Tu off', null], ['tu-su 10:00-17:00', []], ['Mo-Fr 08:30-20:00', [[510, 1200]]], ['Tu-Su 10:30-18:30; PH closed', []], ['Mo-Su 07:00-12:00, 13:30-18:30', [[420, 720], [810, 1110]]], ['Apr 01-Oct 15 08:30-17:30; Fr closed', null],
  ])('reads %s', (hours, expected) => expect(openOn(hours, date)).toEqual(expected));
  it('stays quiet when it is not sure', () => {
    expect(hoursProblem(stop('a', '09:00'), 'by appointment', date)).toBeNull();
    expect(hoursProblem(stop('a', '09:00'), 'Mo-Su 10:00-17:30', date)).toContain('10:00-17:30');
  });
  it('does not suggest a place that is shut', () => {
    const d = day(stop('lake', '15:00'));
    expect(proposeChanges(d, wet, [place('shut', { hours: 'Mo off' }), place('open', { lat: 12.4, hours: 'Mo-Su 09:00-18:00' })])[0]).toMatchObject({ place: { id: 'open' } });
  });
});

describe('calendar file', () => {
  it('escapes text, folds long lines and keeps local times', () => {
    const t = { ...trip, days: [day(stop('a', '23:30', { title: 'Lunch, tea; more', note: 'x'.repeat(200) }))] };
    const ics = toIcs(t, new Date('2026-08-01T00:00:00Z'));
    expect(ics).toContain('SUMMARY:Lunch\\, tea\\; more');
    expect(ics).toContain('DTSTART:20260810T233000\r\nDTEND:20260811T003000');
    expect(ics.split('\r\n').every((l) => l.length <= 75)).toBe(true);
  });
});

describe('time', () => {
  it('crosses months and formats', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-02-27', '2026-03-01')).toBe(2);
    expect(toClock(9999)).toBe('23:59');
    expect(formatMinutes(90)).toBe('1 h 30 min');
  });
  it('untangles overlaps', () => {
    expect(untangle([stop('b', '09:30'), stop('a', '09:00')]).map((s) => s.start)).toEqual(['09:00', '10:00']);
  });
});
