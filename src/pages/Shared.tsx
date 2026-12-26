import { useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { decodeTrip } from '../../shared/share';
import { formatDate, sortStops } from '../../shared/time';
import { saveTrip } from '../lib/store';

export const Shared = () => {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const trip = useMemo(() => decodeTrip(hash.slice(1)), [hash]);
  if (!trip) return <main id="main" className="page narrow"><h1>This link is incomplete</h1><p>Trip links are long, and some apps cut them short. Ask for the link again, copied whole.</p><p><Link className="button" to="/new">Plan a trip</Link></p></main>;
  return (
    <main id="main" className="page narrow">
      <h1>{trip.destination.name}</h1>
      <p>Someone shared this trip with you. Save a copy to edit it, check the rain and track spending. Your changes stay yours.</p>
      <p><button type="button" className="button" onClick={() => { saveTrip(trip); void navigate(`/trip/${trip.id}`); }}>Save a copy</button></p>
      {trip.days.map((d, i) => <section key={d.date} className="shared-day"><h2>Day {i + 1}, {formatDate(d.date)}</h2><ol>{sortStops(d.stops).map((s) => <li key={s.id}><span className="mono">{s.start}</span> {s.title}</li>)}</ol></section>)}
    </main>
  );
};
