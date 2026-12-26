import { Trash } from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import { summarise } from '../../shared/budget';
import { formatDate, formatMoney, localToday } from '../../shared/time';
import type { Trip } from '../../shared/types';
import { sampleTrip } from '../lib/sample';
import { removeTrip, saveTrip, useTrips } from '../lib/store';
import { Cover } from '../ui/Photo';

const Card = ({ trip }: { trip: Trip }) => {
  const money = summarise(trip);
  const first = trip.days[0]?.date ?? '';
  const last = trip.days.at(-1)?.date ?? '';
  return (
    <li>
      <Cover place={trip.destination} />
      <Link to={`/trip/${trip.id}`} viewTransition><b>{trip.destination.name}</b><span>{formatDate(first, { day: 'numeric', month: 'short', year: 'numeric' })}{first !== last && ` to ${formatDate(last, { day: 'numeric', month: 'short' })}`}</span><span>{money.stops} stops, {money.logged ? `${formatMoney(money.spent)} paid` : `${formatMoney(money.planned)} planned`}</span></Link>
      <button type="button" className="icon solid" aria-label={`Delete ${trip.destination.name}`} onClick={() => removeTrip(trip.id)}><Trash /></button>
    </li>
  );
};

export const Trips = () => {
  const trips = useTrips();
  const navigate = useNavigate();
  const today = localToday();
  const ahead = trips.filter((t) => (t.days.at(-1)?.date ?? '') >= today).sort((a, b) => (a.days[0]?.date ?? '').localeCompare(b.days[0]?.date ?? ''));
  const past = trips.filter((t) => !ahead.includes(t));
  return (
    <main id="main" className="page wide">
      <h1>Trips</h1>
      {trips.length === 0 && <div className="empty"><p>No trips yet. Plan one, or open the sample to see how a wet day is handled.</p><p className="actions"><Link className="button" to="/new" viewTransition>Plan a trip</Link><button type="button" className="button quiet" onClick={() => { saveTrip(sampleTrip()); void navigate('/trip/sample', { viewTransition: true }); }}>Open the sample trip</button></p></div>}
      {ahead.length > 0 && <ul className="trip-cards">{ahead.map((t) => <Card key={t.id} trip={t} />)}</ul>}
      {past.length > 0 && <><h2>Past</h2><ul className="trip-cards">{past.map((t) => <Card key={t.id} trip={t} />)}</ul></>}
      {trips.length > 0 && <p className="hint">Trips are saved in this browser only. Use Share inside a trip to move it to another device.</p>}
    </main>
  );
};
