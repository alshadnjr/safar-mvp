import { ArrowsLeftRight, CarProfile, Clock, CloudRain, Plus, Umbrella } from '@phosphor-icons/react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { eventProblem } from '../../shared/events';
import { hasPoint } from '../../shared/geo';
import { hoursProblem } from '../../shared/hours';
import { applyProposal, atRisk, describeRisk, proposeChanges, riskFor, usedPlaces, type Proposal } from '../../shared/rain';
import { endOf, formatDate, formatMinutes, formatMoney, sortStops, toMinutes } from '../../shared/time';
import type { Stop } from '../../shared/types';
import { useRoute } from '../lib/api';
import { mapDay } from '../lib/edits';
import { calm } from '../lib/motion';
import { changeTrip } from '../lib/store';
import { DayScene } from '../scene/DayScene';
import { DayStrip, spanOf } from '../ui/DayStrip';
import { PhotoCredits, PlacePhoto } from '../ui/Photo';
import { Problem, SETTING_NAME } from '../ui/bits';
import { DayPicker, type TabProps } from './shared';
import { AddStop, StopEditor } from './StopDialogs';

const TripMap = lazy(() => import('./TripMap').then((m) => ({ default: m.TripMap })));

export const PlanTab = (props: TabProps & { selected: string | undefined; setSelected: (id: string | undefined) => void; withMap: boolean }) => {
  const { selected, setSelected, withMap, trip, dayIndex, forecast, forecastQuery, places, placesQuery } = props;
  const day = trip.days[dayIndex] as (typeof trip.days)[number];
  const stops = useMemo(() => sortStops(day.stops), [day.stops]);
  const today = forecast.find((f) => f.date === day.date);
  const risky = atRisk(day, today);
  const wet = useMemo(() => new Set(atRisk(day, today).map((s) => s.id)), [day, today]);
  const span = useMemo(() => spanOf([day]), [day]);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const pinned = useMemo(() => stops.filter(hasPoint), [stops]);
  const show = (id: string): void => {
    setSelected(id);
    document.querySelector(`[data-stop="${id}"]`)?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
  };
  const route = useRoute(pinned);
  const editStop = stops.find((s) => s.id === editing);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, dialog'))) return;
      const at = stops.findIndex((s) => s.id === selected);
      const next = e.key === 'j' ? stops[Math.min(at + 1, stops.length - 1)] : e.key === 'k' ? stops[Math.max(at - 1, 0)] : undefined;
      if (!next) return;
      setSelected(next.id);
      document.querySelector<HTMLElement>(`[data-stop="${next.id}"] .stop-main`)?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stops, selected, setSelected]);

  const proposals = useMemo(() => proposeChanges(day, today, places, usedPlaces(trip)), [day, today, places, trip]);
  const open = proposals.filter((p) => p.type !== 'none');
  const reasonFor = (p: Proposal): string => {
    const stop = day.stops.find((s) => s.id === p.stopId);
    const risk = stop && riskFor(stop, today);
    return risk ? describeRisk(risk) : 'Rain';
  };
  const accept = (list: Proposal[]): void =>
    changeTrip(trip.id, (t) => mapDay(t, dayIndex, (d) => list.reduce((x, p) => applyProposal(x, p, reasonFor(p)), d)), list.length === 1 ? `Changed ${list[0]?.title ?? 'the stop'}` : `Changed ${list.length} stops`);

  const legAfter = (stop: Stop, next: Stop | undefined) => {
    if (!next || !hasPoint(stop) || !hasPoint(next)) return null;
    const leg = route.data?.legs[pinned.findIndex((s) => s.id === stop.id)];
    if (!leg) return null;
    const gap = toMinutes(next.start) - endOf(stop);
    return { leg, gap, tight: gap < leg.minutes };
  };
  return (
    <div className={withMap ? 'plan' : 'plan alone'}>
      <DayPicker {...props} />
      <section className="day" aria-labelledby="day-title">
        <header className="day-head">
          <h2 id="day-title">Day {dayIndex + 1}, {formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <p>{today ? `Up to ${Math.round(Math.max(...today.hours.map((h) => h.temp)))}\u00b0C. ` : ''}{formatMoney(stops.reduce((n, s) => n + (s.spent ?? s.cost), 0))} for {stops.length} {stops.length === 1 ? 'stop' : 'stops'}</p>
        </header>
        <div className="day-visual">
          <DayScene day={day} forecast={today} span={span} selected={selected} onSelect={show} labels={false} />
          <DayStrip day={day} forecast={today} span={span} selected={selected} onSelect={show} />
        </div>
        {forecastQuery.error && <Problem retry={forecastQuery.retry}>Rain is not being checked. {forecastQuery.error.message}</Problem>}
        {!today && forecastQuery.data && <p className="hint">No forecast for this day yet. Rain is checked once it is about two weeks away.</p>}

        {risky.length > 0 && (
          <section className="rain-panel" aria-labelledby="rain-title">
            <header><CloudRain aria-hidden="true" /><h3 id="rain-title">{risky.length === 1 ? 'One stop is under the rain' : `${risky.length} stops are under the rain`}</h3>{open.length > 1 && <button type="button" className="button small" onClick={() => accept(open)}>Accept all</button>}</header>
            <ul>
              {proposals.map((p) => (
                <li key={p.stopId}>
                  <div>
                    <b>{p.title}</b><span>{reasonFor(p)}</span>
                    {p.type === 'trade' && <p><ArrowsLeftRight aria-hidden="true" /> Go at {p.start} instead, and see {p.withTitle} at {p.withStart}.</p>}
                    {p.type === 'swap' && <p><Umbrella aria-hidden="true" /> {p.place.name}, {p.place.category.toLowerCase()}{p.km !== null && `, ${p.km.toFixed(1)} km away`}.</p>}
                    {p.type === 'none' && <p>{placesQuery.loading ? 'Looking for indoor places nearby.' : placesQuery.error ? `Indoor places could not be looked up. ${placesQuery.error.message}` : 'No dry option found. Move it to another day, or go prepared.'}</p>}
                  </div>
                  {p.type !== 'none' && <button type="button" className="button small quiet" aria-label={`${p.type === 'trade' ? 'Trade times for' : 'Swap'} ${p.title}`} onClick={() => accept([p])}>{p.type === 'trade' ? 'Trade times' : 'Swap'}</button>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {stops.length === 0 && <div className="empty"><p>Nothing planned for this day.</p></div>}
        <ol className="stops">
          {stops.map((s, i) => {
            const risk = riskFor(s, today);
            const shut = hoursProblem(s, s.hours, day.date) ?? eventProblem(s);
            const travel = legAfter(s, stops[i + 1]);
            return (
              <li key={s.id} data-stop={s.id} style={{ viewTransitionName: `stop-${s.id}` }} className={selected === s.id ? 'on' : ''}>
                <button type="button" className="stop-main" onClick={() => { setSelected(s.id); setEditing(s.id); }} onFocus={() => setSelected(s.id)}>
                  <time className="mono">{s.start}</time>
                  <PlacePhoto key={s.title} subject={{ ...s, name: s.title }} small credit={false} />
                  <span className="stop-text">
                    <b>{s.title}</b>
                    <span>{formatMinutes(s.minutes)}, {SETTING_NAME[s.setting].toLowerCase()}</span>
                    {risk && <span className="risk-text"><CloudRain aria-hidden="true" /> {describeRisk(risk)}</span>}
                    {shut && <span className="risk-text"><Clock aria-hidden="true" /> {shut}</span>}
                    {s.change && !risk && <span className="change-text">Was {s.change.from}. {s.change.reason}</span>}
                    {s.note && <span>{s.note}</span>}
                  </span>
                  <span className="stop-cost mono">{s.spent === null ? formatMoney(s.cost) : <>{formatMoney(s.spent)}<small>paid</small></>}</span>
                </button>
                {travel && <p className={travel.tight ? 'leg tight' : 'leg'}><CarProfile aria-hidden="true" /> {route.data?.source === 'estimate' ? 'About ' : ''}{formatMinutes(travel.leg.minutes)}, {travel.leg.km.toFixed(1)} km{travel.leg.delayMinutes > 0 && `, ${travel.leg.delayMinutes} min of that is traffic`}{travel.tight && `. ${travel.gap < 0 ? 'These two stops overlap.' : `Only ${travel.gap} min between them.`}`}</p>}
              </li>
            );
          })}
        </ol>
        <button type="button" className="button quiet" onClick={() => setAdding(true)}><Plus aria-hidden="true" /> Add a stop</button>
        <PhotoCredits subjects={stops.map((s) => ({ ...s, name: s.title }))} />
        {route.data && pinned.length > 1 && <p className="hint">{route.data.traffic ? 'Travel times include live traffic from TomTom.' : route.data.source === 'osrm' ? 'Driving times from OSRM, without traffic.' : 'The route service is down. Travel times are straight-line estimates.'}</p>}
      </section>
      {withMap && <aside className="side-map" aria-label="Map of this day">
        <Suspense fallback={<div className="map" />}><TripMap stops={pinned} order={stops} route={route.data} centre={trip.destination} selected={selected} wet={wet} onSelect={setSelected} compact /></Suspense>
      </aside>}
      {editStop && <StopEditor key={editStop.id} trip={trip} dayIndex={dayIndex} stop={editStop} onClose={() => setEditing(null)} />}
      {adding && <AddStop {...props} onClose={() => setAdding(false)} />}
    </div>
  );
};
