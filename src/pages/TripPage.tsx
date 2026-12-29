import { CalendarPlus, ChatCircle, ListBullets, MapTrifold, Printer, ShareNetwork, Umbrella, Wallet } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { summarise } from '../../shared/budget';
import { toIcs } from '../../shared/ics';
import { atRisk, rehearsalForecast } from '../../shared/rain';
import { encodeTrip } from '../../shared/share';
import { formatDate, formatMoney, localToday } from '../../shared/time';
import type { DayForecast, Trip } from '../../shared/types';
import { useForecast, usePlaces } from '../lib/api';
import { useMedia } from '../lib/media';
import { useTrip } from '../lib/store';
import { toast } from '../lib/toast';
import { AskTab } from '../trip/AskTab';
import { BudgetTab } from '../trip/BudgetTab';
import { MapStage, MapTab } from '../trip/MapTab';
import { PlanTab } from '../trip/PlanTab';
import { WeatherTab } from '../trip/WeatherTab';
import { Cover } from '../ui/Photo';
import { Dialog } from '../ui/bits';

const TABS = [['', 'Plan', ListBullets], ['map', 'Map', MapTrifold], ['weather', 'Weather', Umbrella], ['budget', 'Budget', Wallet], ['ask', 'Ask', ChatCircle]] as const;

const ShareDialog = ({ trip, onClose }: { trip: Trip; onClose: () => void }) => {
  const [spending, setSpending] = useState(false);
  const url = `${location.origin}${import.meta.env.BASE_URL}shared#${encodeTrip(trip, { spending })}`;
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied');
      onClose();
    } catch {
      toast('Copying is blocked here. Select the link and copy it by hand.');
    }
  };
  return (
    <Dialog title="Share this trip" onClose={onClose}>
      <p>The link carries a copy of the plan. Anyone who has it can read the plan and save their own copy. It is not stored on a server, and later changes are not sent.</p>
      <label className="check"><input type="checkbox" checked={spending} onChange={(e) => setSpending(e.target.checked)} /> Include what was paid</label>
      <label>Link<input readOnly value={url} onFocus={(e) => e.target.select()} /></label>
      <div className="dialog-actions"><button type="button" className="button" onClick={() => void copy()}>Copy link</button></div>
    </Dialog>
  );
};

const Workspace = ({ trip, tab }: { trip: Trip; tab: string }) => {
  const today = localToday();
  const [dayIndex, setDayIndex] = useState(() => Math.max(0, trip.days.findIndex((d) => d.date === today)));
  const [rehearsal, setRehearsal] = useState<{ day: number; from: number } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [askOpen, setAskOpen] = useState(true);
  const wide = useMedia('(min-width: 1100px)');
  const roomy = useMedia('(min-width: 1360px)');
  const navigate = useNavigate();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { panel.current?.scrollTo(0, 0); }, [tab]);
  const forecast = useForecast(trip);
  const places = usePlaces(trip.destination);
  const index = Math.min(dayIndex, trip.days.length - 1);

  useEffect(() => {
    document.title = `${trip.destination.name} trip | SAFAR`;
    return () => { document.title = 'SAFAR'; };
  }, [trip.destination.name]);

  const days = useMemo((): DayForecast[] => {
    const real = forecast.data?.days ?? [];
    const date = rehearsal ? trip.days[rehearsal.day]?.date : undefined;
    return rehearsal && date ? [...real.filter((d) => d.date !== date), rehearsalForecast(date, rehearsal.from, rehearsal.from + 3)] : real;
  }, [forecast.data, rehearsal, trip.days]);

  const rehearsedDay = rehearsal ? trip.days[rehearsal.day] : undefined;
  const money = summarise(trip);
  const wet = trip.days.reduce((n, d) => n + atRisk(d, days.find((f) => f.date === d.date)).length, 0);
  const first = trip.days[0]?.date ?? today;
  const download = (): void => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([toIcs(trip)], { type: 'text/calendar' }));
    link.download = `safar-${trip.destination.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const shared = { trip, dayIndex: index, setDayIndex: (i: number) => { setDayIndex(i); setSelected(undefined); }, forecast: days, forecastQuery: forecast, places: places.data?.places ?? [], placesQuery: places };
  const pick = { selected, setSelected };
  const dense = tab === 'weather' || tab === 'budget';
  // Plan, map and assistant share the screen when there is room, so a change in one shows in the others.
  const asking = wide && (tab === 'ask' || (roomy && askOpen && !dense));
  const closeAsk = (): void => { setAskOpen(false); if (tab === 'ask') void navigate(`/trip/${trip.id}`, { viewTransition: true }); };
  const page = (
    <>
      <header className="trip-head">
        <Cover place={trip.destination} rain={wet ? 0.65 : 0} />
        <div className="trip-title">
          <h1>{trip.destination.name}</h1>
          <p>{formatDate(first)}{trip.days.length > 1 && ` to ${formatDate(trip.days.at(-1)?.date ?? first)}`}, {trip.people} {trip.people === 1 ? 'person' : 'people'}. {trip.source === 'sample' ? 'Sample trip.' : trip.source === 'ai' ? 'Planned with AI from mapped places.' : 'Planned from map data.'}</p>
        </div>
        <dl className="facts">
          <div className={wet ? 'warn' : ''}><dt>Rain</dt><dd>{wet ? `${wet} ${wet === 1 ? 'stop' : 'stops'} at risk` : days.length ? 'Stops are dry' : forecast.loading ? 'Checking' : 'No forecast'}</dd></div>
          <div className={money.over ? 'warn' : ''}><dt>Budget</dt><dd>{money.over ? `${formatMoney(money.over)} over` : `${formatMoney(trip.budget - money.forecast)} spare`}</dd></div>
        </dl>
        <div className="trip-tools">
          <button type="button" className="icon" onClick={() => setSharing(true)} aria-label="Share" title="Share"><ShareNetwork /></button>
          <button type="button" className="icon" onClick={download} aria-label="Add to calendar" title="Add to calendar"><CalendarPlus /></button>
          <button type="button" className="icon wide-only" onClick={() => print()} aria-label="Print" title="Print"><Printer /></button>
        </div>
      </header>
      <nav className="tabs" aria-label="Trip">
        {TABS.map(([path, name, Icon]) => <NavLink key={path} end viewTransition to={`/trip/${trip.id}${path && `/${path}`}`} onClick={() => { if (path === 'ask') setAskOpen(true); }}><Icon aria-hidden="true" /><span>{name}</span></NavLink>)}
      </nav>
      {rehearsal && <p className="rehearsal" role="status"><span>Rain rehearsal on day {rehearsal.day + 1}. This rain is made up, so you can practise. {rehearsedDay && atRisk(rehearsedDay, days.find((f) => f.date === rehearsedDay.date)).length === 0 ? 'No stop gets wet at this hour. Move the rain in Weather.' : 'Changes you accept are real and can be undone.'}</span><button type="button" className="link" onClick={() => setRehearsal(null)}>Stop rehearsal</button></p>}
      {(tab === '' || (wide && tab === 'ask')) && <PlanTab {...shared} {...pick} withMap={!wide} />}
      {tab === 'map' && <MapTab {...shared} {...pick} withMap={!wide} />}
      {tab === 'weather' && <WeatherTab {...shared} rehearsal={rehearsal} setRehearsal={setRehearsal} />}
      {tab === 'budget' && <BudgetTab trip={trip} />}
      {tab === 'ask' && !wide && <AskTab trip={trip} forecast={days} places={shared.places} />}
      {sharing && <ShareDialog trip={trip} onClose={() => setSharing(false)} />}
    </>
  );
  if (!wide) return <main id="main" className={`trip${tab === '' ? ' open' : ''}`}>{page}</main>;
  return (
    <main id="main" className={`studio${asking ? ' asking' : ''}${dense ? ' dense' : ''}`}>
      {asking && <section className="studio-ask" aria-label="Assistant"><AskTab trip={trip} forecast={days} places={shared.places} onClose={closeAsk} onPick={(i, id) => { setDayIndex(i); setSelected(id); }} /></section>}
      <div className="studio-panel trip" ref={panel}>{page}</div>
      <section className="studio-map" aria-label="Map of the day"><MapStage key={index} {...shared} {...pick} stepper /></section>
    </main>
  );
};

export const TripPage = () => {
  const { id, tab = '' } = useParams();
  const trip = useTrip(id);
  if (!trip) return <main id="main" className="page narrow"><h1>This trip is not in this browser</h1><p>Trips are saved where they were made. Open it on that device and use Share to send it here.</p><p><Link className="button" to="/trips">Open your trips</Link></p></main>;
  return <Workspace key={trip.id} trip={trip} tab={TABS.some(([t]) => t === tab) ? tab : ''} />;
};
