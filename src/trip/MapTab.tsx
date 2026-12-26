import { NavigationArrow } from '@phosphor-icons/react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { hasPoint } from '../../shared/geo';
import { formatMinutes, sortStops } from '../../shared/time';
import { api, useQuery, useRoute } from '../lib/api';
import { Problem, Segmented } from '../ui/bits';
import { DayPicker, type TabProps } from './shared';
import { HAS_TRAFFIC_TILES } from './traffic';

const TripMap = lazy(() => import('./TripMap').then((m) => ({ default: m.TripMap })));

export const MapTab = (props: TabProps) => {
  const { trip, dayIndex } = props;
  const stops = useMemo(() => sortStops(trip.days[dayIndex]?.stops ?? []), [trip.days, dayIndex]);
  const pinned = useMemo(() => stops.filter(hasPoint), [stops]);
  const [selected, setSelected] = useState<string>();
  const [view, setView] = useState<'map' | 'satellite'>('map');
  const [traffic, setTraffic] = useState(false);
  const [charging, setCharging] = useState(false);
  const route = useRoute(pinned);
  const { lat, lon } = trip.destination;
  const chargers = useQuery(charging ? `chargers ${lat},${lon}` : null, () => api.chargers({ lat, lon }));
  const total = route.data?.legs.reduce((sum, l) => ({ minutes: sum.minutes + l.minutes, km: sum.km + l.km, delay: sum.delay + l.delayMinutes }), { minutes: 0, km: 0, delay: 0 });
  const point = (s: { lat: number; lon: number } | undefined): string => (s ? `${s.lat},${s.lon}` : '');
  const google = `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${point(pinned[0])}&destination=${point(pinned.at(-1))}&waypoints=${encodeURIComponent(pinned.slice(1, -1).map(point).join('|'))}`;
  const none = useMemo(() => [], []);
  return (
    <div className="map-tab">
      <DayPicker {...props} />
      <div className="map-tools">
        <Segmented label="Map style" value={view} onChange={setView} options={[{ value: 'map', label: 'Map' }, { value: 'satellite', label: 'Satellite' }]} />
        {HAS_TRAFFIC_TILES && <button type="button" className="chip" aria-pressed={traffic} onClick={() => setTraffic(!traffic)}>Traffic</button>}
        <button type="button" className="chip" aria-pressed={charging} onClick={() => setCharging(!charging)}>EV charging{chargers.data && <span className="n">{chargers.data.chargers.length}</span>}</button>
        {pinned.length > 1 && <a className="button small" href={google} target="_blank" rel="noreferrer"><NavigationArrow aria-hidden="true" /> Navigate in Google Maps</a>}
      </div>
      <Suspense fallback={<div className="map-frame"><div className="map" /></div>}><TripMap stops={pinned} order={stops} route={route.data} centre={trip.destination} selected={selected} onSelect={setSelected} view={view} traffic={traffic} chargers={chargers.data?.chargers ?? none} /></Suspense>
      {total && <p><b>{formatMinutes(total.minutes)} of driving, {total.km.toFixed(1)} km.</b> {route.data?.traffic ? (total.delay ? `Traffic adds ${total.delay} min right now.` : 'Traffic is clear right now.') : route.data?.source === 'osrm' ? 'Without live traffic.' : 'A straight-line estimate, because the route service is down.'}</p>}
      {route.error && <Problem retry={route.retry}>{route.error.message}</Problem>}
      {chargers.error && <Problem retry={chargers.retry}>{chargers.error.message}</Problem>}
      {charging && chargers.data && <p className="hint">{chargers.data.chargers.length ? 'Charging points mapped within 20 km. Whether a plug is free or working is not known.' : 'No charging points are mapped within 20 km.'}</p>}
      <ol className="map-list">{stops.map((s) => <li key={s.id}><button type="button" aria-pressed={selected === s.id} onClick={() => setSelected(s.id)}><span className="mono">{s.start}</span> {s.title}{!hasPoint(s) && <span className="hint"> (not on the map)</span>}</button></li>)}</ol>
    </div>
  );
};
