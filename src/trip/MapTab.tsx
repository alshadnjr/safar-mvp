import { Cube, NavigationArrow, X } from '@phosphor-icons/react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { hasPoint } from '../../shared/geo';
import { atRisk } from '../../shared/rain';
import { formatMinutes, sortStops } from '../../shared/time';
import type { RouteLeg } from '../../shared/types';
import { api, useQuery, useRoute } from '../lib/api';
import { PlacePhoto } from '../ui/Photo';
import { Problem, Segmented, SETTING_NAME } from '../ui/bits';
import { PlayBar, usePlayback } from './PlayBar';
import { DayPicker, type TabProps } from './shared';
import { HAS_TRAFFIC_TILES } from './traffic';

const TripMap = lazy(() => import('./TripMap').then((m) => ({ default: m.TripMap })));
const NO_LEGS: RouteLeg[] = [];

interface Shared extends TabProps { selected: string | undefined; setSelected: (id: string | undefined) => void }

/** The map of one day with its tools and clock. Beside the plan on a wide screen, or a tab of its own. */
export const MapStage = ({ trip, dayIndex, setDayIndex, forecast, selected, setSelected, stepper = false }: Shared & { stepper?: boolean }) => {
  const day = trip.days[dayIndex];
  const stops = useMemo(() => sortStops(day?.stops ?? []), [day]);
  const pinned = useMemo(() => stops.filter(hasPoint), [stops]);
  const today = forecast.find((f) => f.date === day?.date);
  const wet = useMemo(() => new Set(day ? atRisk(day, today).map((s) => s.id) : []), [day, today]);
  const [view, setView] = useState<'map' | 'satellite'>('map');
  const [tilted, setTilted] = useState(false);
  const [traffic, setTraffic] = useState(false);
  const [charging, setCharging] = useState(false);
  const route = useRoute(pinned);
  const play = usePlayback(pinned, route.data?.legs ?? NO_LEGS);
  const { lat, lon } = trip.destination;
  const chargers = useQuery(charging ? `chargers ${lat},${lon}` : null, () => api.chargers({ lat, lon }));
  const total = route.data?.legs.reduce((sum, l) => ({ minutes: sum.minutes + l.minutes, km: sum.km + l.km, delay: sum.delay + l.delayMinutes }), { minutes: 0, km: 0, delay: 0 });
  const point = (s: { lat: number; lon: number } | undefined): string => (s ? `${s.lat},${s.lon}` : '');
  const google = `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${point(pinned[0])}&destination=${point(pinned.at(-1))}&waypoints=${encodeURIComponent(pinned.slice(1, -1).map(point).join('|'))}`;
  const none = useMemo(() => [], []);
  const shown = stops.find((s) => s.id === selected);
  const order = pinned.findIndex((s) => s.id === selected);
  const legIn = order > 0 ? route.data?.legs[order - 1] : undefined;
  return (
    <div className="map-block">
      <div className="map-tools">
        {stepper && trip.days.length > 1 && <div className="stepper" role="group" aria-label="Day on the map"><button type="button" aria-label="Day before" disabled={dayIndex === 0} onClick={() => setDayIndex(dayIndex - 1)}>&lsaquo;</button><output>Day {dayIndex + 1}</output><button type="button" aria-label="Day after" disabled={dayIndex === trip.days.length - 1} onClick={() => setDayIndex(dayIndex + 1)}>&rsaquo;</button></div>}
        <Segmented label="Map style" value={view} onChange={setView} options={[{ value: 'map', label: 'Map' }, { value: 'satellite', label: 'Satellite' }]} />
        <button type="button" className="chip" aria-pressed={tilted} onClick={() => setTilted(!tilted)}><Cube aria-hidden="true" /> 3D</button>
        {HAS_TRAFFIC_TILES && <button type="button" className="chip" aria-pressed={traffic} onClick={() => setTraffic(!traffic)}>Traffic</button>}
        <button type="button" className="chip" aria-pressed={charging} onClick={() => setCharging(!charging)} aria-label="EV charging">{stepper ? 'EV' : 'EV charging'}{chargers.data && <span className="n">{chargers.data.chargers.length}</span>}</button>
        {pinned.length > 1 && <a className="button small" href={google} target="_blank" rel="noreferrer" aria-label="Navigate in Google Maps"><NavigationArrow aria-hidden="true" /> {stepper ? <span className="roomy">Navigate</span> : 'Navigate in Google Maps'}</a>}
      </div>
      <div className="map-stage">
        <Suspense fallback={<div className="map-frame"><div className="map" /></div>}><TripMap stops={pinned} order={stops} route={route.data} centre={trip.destination} selected={selected} wet={wet} onSelect={setSelected} view={view} tilted={tilted} traffic={traffic} chargers={chargers.data?.chargers ?? none} traveller={play.moment} tags /></Suspense>
        {shown && (
          <aside className="map-card" aria-label={shown.title}>
            <button type="button" className="icon solid" aria-label="Close" onClick={() => setSelected(undefined)}><X /></button>
            <PlacePhoto key={shown.id + shown.title} subject={{ ...shown, name: shown.title }} />
            <div><h3>{shown.title}</h3><p><span className="mono">{shown.start}</span>, {formatMinutes(shown.minutes)}, {SETTING_NAME[shown.setting].toLowerCase()}</p>{legIn && <p>{formatMinutes(legIn.minutes)} and {legIn.km.toFixed(1)} km from the stop before</p>}{wet.has(shown.id) && <p className="risk-text">Under the rain. See Plan for options.</p>}</div>
          </aside>
        )}
        {pinned.length > 1 && <PlayBar play={play} stops={pinned} forecast={today} />}
      </div>
      {total && <p><b>{formatMinutes(total.minutes)} of driving, {total.km.toFixed(1)} km.</b> {route.data?.traffic ? (total.delay ? `Traffic adds ${total.delay} min right now.` : 'Traffic is clear right now.') : route.data?.source === 'osrm' ? 'Without live traffic.' : 'A straight-line estimate, because the route service is down.'}</p>}
      {route.error && <Problem retry={route.retry}>{route.error.message}</Problem>}
      {chargers.error && <Problem retry={chargers.retry}>{chargers.error.message}</Problem>}
      {charging && chargers.data && <p className="hint">{chargers.data.chargers.length ? 'Pick a charging point for its name and directions. Whether a plug is free or working is not known.' : 'No charging points are mapped within 20 km.'}</p>}
    </div>
  );
};

export const MapTab = (props: Shared & { withMap: boolean }) => {
  const { trip, dayIndex, selected, setSelected, withMap } = props;
  const stops = sortStops(trip.days[dayIndex]?.stops ?? []);
  return (
    <div className="map-tab">
      <DayPicker {...props} />
      {withMap && <MapStage key={dayIndex} {...props} />}
      <ol className="map-list">{stops.map((s) => <li key={s.id}><button type="button" aria-pressed={selected === s.id} onClick={() => setSelected(s.id)}><span className="mono">{s.start}</span> {s.title}{!hasPoint(s) && <span className="hint"> (not on the map)</span>}</button></li>)}</ol>
    </div>
  );
};
