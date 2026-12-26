import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Destination } from '../../shared/types';
import { usePlaces } from '../lib/api';
import { addPlace } from '../lib/edits';
import { useTrips } from '../lib/store';
import { FEATURED } from '../lib/featured';
import { DestinationSearch } from '../ui/DestinationSearch';
import { Cover } from '../ui/Photo';
import { PlaceList } from '../ui/PlaceList';
import { Towns } from '../ui/Towns';
import { Problem } from '../ui/bits';

export const Explore = () => {
  const trips = useTrips();
  const [where, setWhere] = useState<Destination | null>(null);
  const spot = where ?? trips[0]?.destination ?? null;
  const { data, error, loading, retry } = usePlaces(spot ?? undefined);
  const near = trips.filter((t) => spot && Math.abs(t.destination.lat - spot.lat) < 1 && Math.abs(t.destination.lon - spot.lon) < 1);
  return (
    <main id="main" className="explore">
      <header className="page-cover">
        <Cover key={spot?.name ?? ''} place={spot ?? (FEATURED[1] as Destination)} photo={spot ? undefined : FEATURED[1]?.photo} />
        <div className="cover-panel">
          <h1>{spot ? `Around ${spot.name}` : 'Look around any town'}</h1>
          <p>{spot?.region || 'See what is mapped there: sights, food, markets, and what stays dry when it rains.'}</p>
          <DestinationSearch label="Explore a town or region" placeholder="Any town in India" value={where} onPick={(d) => { if (d) setWhere(d); }} />
        </div>
      </header>
      <div className="page wide">
      {!spot && <Towns onPick={setWhere} />}
      {loading && <p className="hint" role="status">Looking up places around {spot?.name}</p>}
      {error && <Problem retry={retry}>{error.message}</Problem>}
      {spot && data && <PlaceList cards key={`${spot.lat},${spot.lon}`} places={data.places} centre={spot} action={(place) => near.length ? (
        <label className="add-to"><span className="sr">Add {place.name} to a day</span>
          <select value="" onChange={(e) => { const [id = '', day = '0'] = e.target.value.split('|'); addPlace(id, Number(day), place); }}>
            <option value="" disabled>Add to</option>
            {near.flatMap((t) => t.days.map((_, i) => <option key={`${t.id}${i}`} value={`${t.id}|${i}`}>{t.destination.name}, day {i + 1}</option>))}
          </select>
        </label>
      ) : <Link className="link" to="/new" viewTransition state={{ destination: spot }}>Plan a trip</Link>} />}
      </div>
    </main>
  );
};
