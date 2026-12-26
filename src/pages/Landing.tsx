import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { applyProposal, atRisk, proposeChanges, rehearsalForecast } from '../../shared/rain';
import { sortStops } from '../../shared/time';
import { sampleDays, samplePlaces, sampleTrip } from '../lib/sample';
import { saveTrip } from '../lib/store';
import { DayStrip } from '../ui/DayStrip';
import { Logo } from '../ui/Logo';

const LENGTH = 3;
const pad = (n: number): string => `${String(n).padStart(2, '0')}:00`;
const list = (names: string[]): string => names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const RainDemo = () => {
  const [day] = useState(() => sampleDays()[0] as NonNullable<ReturnType<typeof sampleDays>[0]>);
  const [from, setFrom] = useState(14);
  const [fixed, setFixed] = useState(false);
  const { forecast, risky, after, proposals } = useMemo(() => {
    const forecast = rehearsalForecast(day.date, from, from + LENGTH);
    const proposals = proposeChanges(day, forecast, samplePlaces);
    return { forecast, risky: atRisk(day, forecast), proposals, after: proposals.reduce((d, p) => applyProposal(d, p, 'Rain'), day) };
  }, [day, from]);
  const shown = fixed ? after : day;
  const names = risky.map((s) => s.title);
  return (
    <section className="demo" aria-label="Try it: move the rain">
      <div className="demo-rain">
        <label htmlFor="rain">Move the rain</label>
        <input id="rain" type="range" min={8} max={17} value={from} aria-valuetext={`Rain from ${pad(from)} to ${pad(from + LENGTH)}`} onChange={(e) => { setFrom(Number(e.target.value)); setFixed(false); }} />
        <output htmlFor="rain" className="mono">{pad(from)} to {pad(from + LENGTH)}</output>
      </div>
      <DayStrip day={shown} forecast={forecast} span={[8, 20]} />
      <div className="demo-result">
        <div aria-live="polite">
          {names.length === 0 && <p>Every outdoor stop stays dry. Nothing needs to change.</p>}
          {names.length > 0 && !fixed && <p><b>{list(names)}</b> would get wet.</p>}
          {names.length > 0 && fixed && proposals.map((p) => (
            <p key={p.stopId}>
              {p.type === 'trade' && <><b>{p.title}</b> moves to {p.start} and trades places with {p.withTitle}.</>}
              {p.type === 'swap' && <><b>{p.title}</b> becomes {p.place.name}{p.km !== null && `, ${p.km < 1 ? 'under 1' : Math.round(p.km)} km away`}.</>}
              {p.type === 'none' && <><b>{p.title}</b> has no dry option, so it stays for you to decide.</>}
            </p>
          ))}
        </div>
        {names.length > 0 && <button type="button" className="button" onClick={() => setFixed(!fixed)}>{fixed ? 'Show the original day' : 'Fix this day'}</button>}
      </div>
      <details className="demo-list"><summary>This day as a list</summary><ol>{sortStops(shown.stops).map((s) => <li key={s.id}><span className="mono">{s.start}</span> {s.title}</li>)}</ol></details>
    </section>
  );
};

const STEPS = [
  { title: 'Start with places that exist', body: 'Tell SAFAR where, when, who and how much. It looks up mapped places around you and builds each day from those, keeping a day to one part of town.' },
  { title: 'See the rain on your own hours', body: 'The hourly forecast sits on the same line as your stops. You do not read a weather report and guess. You see which stop is under it.' },
  { title: 'Change only what gets wet', body: 'SAFAR first tries trading times, so you still see everything. If that cannot work it suggests an indoor place nearby. You accept each change, and you can undo it.' },
];

const Walkthrough = () => {
  const [step, setStep] = useState(0);
  const root = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.step));
    }, { rootMargin: '-45% 0px -45% 0px' });
    root.current?.querySelectorAll('[data-step]').forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, []);
  const { day, after, forecast } = useMemo(() => {
    const d = sampleDays()[1] as NonNullable<ReturnType<typeof sampleDays>[1]>;
    const f = rehearsalForecast(d.date, 10, 13);
    return { day: d, forecast: f, after: proposeChanges(d, f, samplePlaces).reduce((x, p) => applyProposal(x, p, 'Rain'), d) };
  }, []);
  const shown = step === 2 ? after : day;
  const wet = new Set(step === 0 ? [] : atRisk(shown, forecast).map((s) => s.id));
  return (
    <section className="walk" aria-labelledby="walk-title">
      <h2 id="walk-title">How a day changes</h2>
      <div className="walk-grid">
        <ol ref={root}>
          {STEPS.map((s, i) => <li key={s.title} data-step={i} className={i === step ? 'on' : ''}><h3>{s.title}</h3><p>{s.body}</p></li>)}
        </ol>
        <div className="walk-view" aria-hidden="true">
          <DayStrip day={shown} forecast={step === 0 ? undefined : forecast} span={[8, 20]} />
          <ul className="walk-list">
            {sortStops(shown.stops).map((s) => <li key={s.id} className={wet.has(s.id) ? 'risk' : s.change ? 'changed' : ''}><span className="mono">{s.start}</span><b>{s.title}</b><span>{wet.has(s.id) ? 'Under the rain' : s.change && step === 2 ? `Was ${s.change.from}` : ''}</span></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
};

export const Landing = () => {
  const navigate = useNavigate();
  return (
    <main id="main" className="landing">
      <section className="hero">
        <h1>Your plan moves when the rain does</h1>
        <p>SAFAR plans your trip hour by hour, checks every outdoor stop against the forecast, and offers a dry way through the day.</p>
        <p className="actions"><Link className="button" to="/new">Plan a trip</Link><button type="button" className="button quiet" onClick={() => { saveTrip(sampleTrip()); void navigate('/trip/sample'); }}>Open the sample trip</button></p>
      </section>
      <RainDemo />
      <Walkthrough />
      <section className="sources" aria-labelledby="sources-title">
        <div><h2 id="sources-title">Where everything comes from</h2><p>If a source is down, SAFAR tells you and keeps working with what it has. It never fills a gap with something made up.</p></div>
        <table>
          <thead><tr><th scope="col">What you see</th><th scope="col">Source</th><th scope="col">Good to know</th></tr></thead>
          <tbody>
            <tr><th scope="row">Places</th><td>OpenStreetMap</td><td>Mapped by people who live there. Big towns are covered best.</td></tr>
            <tr><th scope="row">Rain by the hour</th><td>Open-Meteo</td><td>Reaches about two weeks ahead. Later dates say so.</td></tr>
            <tr><th scope="row">Travel times</th><td>TomTom or OSRM</td><td>Traffic shows only when it is live. Estimates are labelled.</td></tr>
            <tr><th scope="row">Costs</th><td>Estimates</td><td>Log what you pay and the total corrects itself.</td></tr>
            <tr><th scope="row">Your trips</th><td>This browser</td><td>No account. Nothing is stored on a server.</td></tr>
          </tbody>
        </table>
      </section>
      <section className="closing"><h2>Where are you going?</h2><p><Link className="button" to="/new">Plan a trip</Link></p></section>
      <footer><Logo /><p>Built for Smart India Hackathon. Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Weather by <a href="https://open-meteo.com/">Open-Meteo</a>.</p></footer>
    </main>
  );
};
