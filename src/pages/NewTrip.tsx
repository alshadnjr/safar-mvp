import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { addDays, daysBetween, formatDate, formatMoney, localToday } from '../../shared/time';
import { INTERESTS, type Destination, type Interest, type Pace, type PlanRequest } from '../../shared/types';
import { api, RequestError, usePlaces } from '../lib/api';
import { planFromSentence } from '../lib/chat';
import { glide } from '../lib/motion';
import { saveTrip } from '../lib/store';
import { toast } from '../lib/toast';
import { CLOSING_PHOTO, FEATURED } from '../lib/featured';
import { DestinationSearch } from '../ui/DestinationSearch';
import { Cover, sized } from '../ui/Photo';
import { Problem, Segmented, Stepper } from '../ui/bits';

type Draft = Omit<PlanRequest, 'destination'> & { destination: Destination | null };
const KEY = 'safar.draft';
const INTEREST_NAME: Record<Interest, string> = { history: 'History', nature: 'Nature', food: 'Food', crafts: 'Crafts and markets', art: 'Art', faith: 'Temples and faith', views: 'Views', family: 'With children' };
const QUESTIONS = ['Where are you going?', 'When?', 'Who is going, and how fast?', 'What can you spend?', 'What do you enjoy?'];

const fresh = (): Draft => ({ destination: null, startDate: addDays(localToday(), 1), days: 3, people: 2, pace: 'steady', interests: [], budget: 12000 });
const load = (): Draft => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Draft | null;
    return saved && saved.startDate >= localToday() ? { ...fresh(), ...saved } : fresh();
  } catch {
    return fresh();
  }
};

/** The whole trip in one sentence, for people who would rather say it than answer questions. */
const Describe = ({ onTrip }: { onTrip: (id: string) => void }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const go = async (): Promise<void> => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setProblem('');
    try {
      const made = await planFromSentence(/\b(plan|trip|itinerary)\b/i.test(text) ? text : `Plan a trip: ${text}`, text);
      if (made && 'trip' in made) return onTrip(made.trip.id);
      setProblem(made ? `No town called ${made.missing} was found. Check the spelling.` : 'Name a town, such as "3 days in Hampi".');
    } catch (error) {
      setProblem(error instanceof RequestError ? error.message : 'The plan could not be built. Try again.');
    }
    setBusy(false);
  };
  return (
    <div className="describe">
      <label htmlFor="describe">Or say it in one sentence</label>
      <div><input id="describe" type="text" autoComplete="off" maxLength={300} placeholder="3 days in Hampi from 18 July for 4 people" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void go(); } }} /><button type="button" className="button" disabled={!text.trim() || busy} onClick={() => void go()}>{busy ? 'Planning' : 'Plan it'}</button></div>
      {busy && <div className="working"><i /></div>}
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
};

export const NewTrip = () => {
  const navigate = useNavigate();
  // A town chosen on another page arrives here, so the first question is already answered.
  const { state: given } = useLocation() as { state: Partial<Pick<Draft, 'startDate' | 'days'>> & { destination?: Destination } | null };
  const [draft, setDraft] = useState(() => ({ ...load(), ...given }));
  const [step, setStep] = useState(given?.destination ? 1 : 0);
  const [state, setState] = useState<'asking' | 'building'>('asking');
  const [problem, setProblem] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const set = (change: Partial<Draft>): void => setDraft((d) => ({ ...d, ...change }));
  // Looking places up while the other questions are answered makes the final wait shorter.
  const places = usePlaces(draft.destination ?? undefined);

  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* A draft is a convenience. */ }
  }, [draft]);
  useEffect(() => { if (step > 0) title.current?.focus(); }, [step]);

  const reach = daysBetween(localToday(), draft.startDate);
  const valid = [draft.destination !== null, draft.startDate >= localToday(), true, draft.budget >= 0 && Number.isFinite(draft.budget), true][step];
  const last = step === QUESTIONS.length - 1;

  const build = async (): Promise<void> => {
    if (!draft.destination) return setStep(0);
    setState('building');
    setProblem('');
    try {
      const { trip, note, caution } = await api.plan({ ...draft, destination: draft.destination });
      saveTrip(trip);
      try { sessionStorage.removeItem(KEY); } catch { /* Same as above. */ }
      if (caution ?? note) toast([caution, note].filter(Boolean).join(' '));
      void navigate(`/trip/${trip.id}`, { replace: true, viewTransition: true });
    } catch (error) {
      setProblem(error instanceof RequestError ? error.message : 'The plan could not be built. Try again.');
      setState('asking');
    }
  };

  const view = draft.destination ? <Cover key={draft.destination.name} place={draft.destination} /> : <Cover place={FEATURED[0] as Destination} photo={CLOSING_PHOTO} />;
  if (state === 'building') return (
    <main id="main" className="ask" aria-busy="true">
      {view}
      <div className="ask-body"><h1>Planning {draft.destination?.name}</h1><p role="status">Choosing from {places.data ? `${places.data.places.length} mapped places` : 'mapped places nearby'} and ordering {draft.days === 1 ? 'your day' : `${draft.days} days`}. This can take up to a minute.</p><div className="working"><i /></div></div>
    </main>
  );
  return (
    <main id="main" className="ask">
      {view}
      <div className="progress" role="progressbar" aria-label="Questions" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step + 1}><i style={{ transform: `scaleX(${(step + 1) / QUESTIONS.length})` }} /></div>
      <form className="ask-body" onSubmit={(e) => { e.preventDefault(); if (!valid) return; if (last) void build(); else glide(() => setStep(step + 1)); }}>
        <h1 ref={title} tabIndex={-1}>{QUESTIONS[step]}</h1>
        {step === 0 && <><DestinationSearch label="Destination" placeholder="Any town in India" value={draft.destination} onPick={(destination) => set({ destination })} autoFocus />
          {draft.destination && <p className="hint" role="status">{places.loading ? `Looking up places around ${draft.destination.name}` : places.data ? `${places.data.places.length} mapped places around ${draft.destination.name}` : places.error?.message}</p>}</>}
        {step === 0 && !draft.destination && <Describe onTrip={(id) => void navigate(`/trip/${id}/ask`, { replace: true, viewTransition: true })} />}
        {step === 0 && !draft.destination && <div className="suggest"><p className="hint">Or start with one of these</p><ul>{FEATURED.slice(0, 6).map((f) => <li key={f.name}><button type="button" onClick={() => { set({ destination: { name: f.name, region: f.region, lat: f.lat, lon: f.lon } }); setStep(1); }}><img src={sized(f.photo, 330)} alt="" width={f.photo.width} height={f.photo.height} />{f.name}</button></li>)}</ul></div>}
        {step === 1 && <div className="row-fields">
          <label>First day<input type="date" value={draft.startDate} min={localToday()} onChange={(e) => e.target.value && set({ startDate: e.target.value })} /></label>
          <div className="field"><span>Days</span><Stepper label="Days" value={draft.days} min={1} max={14} onChange={(days) => set({ days })} /></div>
          <p className="hint">{formatDate(draft.startDate)} to {formatDate(addDays(draft.startDate, draft.days - 1))}. {reach + draft.days <= 15 ? 'The hourly forecast covers these dates.' : `The hourly forecast for day 1 opens around ${formatDate(addDays(draft.startDate, -14), { day: 'numeric', month: 'short' })}.`}</p>
        </div>}
        {step === 2 && <div className="row-fields">
          <div className="field"><span>People</span><Stepper label="People" value={draft.people} min={1} max={30} onChange={(people) => set({ people })} /></div>
          <div className="field"><span>Pace</span><Segmented<Pace> label="Pace" value={draft.pace} onChange={(pace) => set({ pace })} options={[{ value: 'slow', label: 'Slow, 3 stops' }, { value: 'steady', label: 'Steady, 5 stops' }, { value: 'full', label: 'Full, 7 stops' }]} /></div>
        </div>}
        {step === 3 && <div className="row-fields">
          <label>Total for the group, in rupees<input type="number" inputMode="numeric" min={0} step={500} value={Number.isNaN(draft.budget) ? '' : draft.budget} onChange={(e) => set({ budget: e.target.valueAsNumber })} /></label>
          <p className="hint">{Number.isFinite(draft.budget) && `About ${formatMoney(draft.budget / draft.people / draft.days)} per person per day. `}SAFAR plans around half of this for stops and leaves the rest for beds and transport.</p>
        </div>}
        {step === 4 && <fieldset className="picks"><legend className="hint">Pick any that fit, or skip.</legend>{INTERESTS.map((i) => <label key={i}><input type="checkbox" checked={draft.interests.includes(i)} onChange={() => set({ interests: draft.interests.includes(i) ? draft.interests.filter((x) => x !== i) : [...draft.interests, i] })} /><span>{INTEREST_NAME[i]}</span></label>)}</fieldset>}
        {problem && <Problem>{problem}</Problem>}
        <div className="ask-actions">
          {step > 0 && <button type="button" className="button quiet" onClick={() => glide(() => setStep(step - 1))}>Back</button>}
          <button type="submit" className="button" disabled={!valid}>{last ? 'Build the plan' : 'Continue'}</button>
        </div>
      </form>
    </main>
  );
};
