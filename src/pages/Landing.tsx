import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { hasPoint } from '../../shared/geo';
import { applyProposal, atRisk, isWet, proposeChanges, rehearsalForecast } from '../../shared/rain';
import { addDays, localToday, sortStops } from '../../shared/time';
import type { Day, Destination, RouteLeg } from '../../shared/types';
import { api, useQuery, useRoute } from '../lib/api';
import { CLOSING_PHOTO, FEATURED } from '../lib/featured';
import { calm } from '../lib/motion';
import { sampleDays, samplePlaces, sampleTrip } from '../lib/sample';
import { saveTrip } from '../lib/store';
import { DayScene } from '../scene/DayScene';
import { PlayBar, usePlayback } from '../trip/PlayBar';
import { DayStrip } from '../ui/DayStrip';
import { DestinationSearch } from '../ui/DestinationSearch';
import { Gallery } from '../ui/Gallery';
import { Logo } from '../ui/Logo';
import { Cover, sized } from '../ui/Photo';
import { Towns } from '../ui/Towns';
import { LOOK_NAME, lookOf, WeatherGlyph } from '../ui/WeatherGlyph';

gsap.registerPlugin(ScrollTrigger);
const TripMap = lazy(() => import('../trip/TripMap').then((m) => ({ default: m.TripMap })));
const LENGTH = 3;
const SPAN: [number, number] = [8, 20];
const NO_LEGS: RouteLeg[] = [];
const list = (names: string[]): string => names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const sampleDay = (index: number): Day => sampleDays()[index] as Day;

const indiaHour = (): number => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date()));

const Hero = () => {
  const navigate = useNavigate();
  const [at, setAt] = useState(0);
  const [pretend, setPretend] = useState(false);
  const place = FEATURED[at] as (typeof FEATURED)[number];
  const { data } = useQuery(`now ${place.name}`, () => api.forecast(place, localToday(), 1));
  const now = data?.days[0]?.hours.find((h) => h.hour === indiaHour());
  const raining = Boolean(now && isWet(now));
  const [where, setWhere] = useState<Destination | null>(null);
  const [first, setFirst] = useState(() => addDays(localToday(), 1));
  const [days, setDays] = useState(3);
  const go = (destination: Destination): void => void navigate('/new', { state: { destination, startDate: first, days }, viewTransition: true });
  return (
    <section className="hero" aria-label="Plan a trip in India">
      <Cover place={place} photo={place.photo} rain={pretend ? 0.9 : raining ? 0.6 : 0} />
      <div className="hero-panel">
        <h1 aria-label="Your plan moves when the rain does">{['Your plan moves', 'when the rain does'].map((line) => <span key={line} className="line" aria-hidden="true"><span>{line}</span></span>)}</h1>
        <p className="hero-lede">Name any town in India. SAFAR builds each day from real places, checks every outdoor stop against the hourly forecast, and finds a dry way through.</p>
        <form className="hero-form" onSubmit={(e) => { e.preventDefault(); go(where ?? place); }}>
          <DestinationSearch label="Where are you going?" placeholder="Any town in India" value={where} onPick={setWhere} />
          <label>First day<input type="date" value={first} min={localToday()} onChange={(e) => { if (e.target.value) setFirst(e.target.value); }} /></label>
          <label>Days<select value={days} onChange={(e) => setDays(Number(e.target.value))}>{Array.from({ length: 14 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
          <p className="actions"><button type="submit" className="button">Plan {(where ?? place).name}</button><button type="button" className="button quiet" onClick={() => { saveTrip(sampleTrip()); void navigate('/trip/sample', { viewTransition: true }); }}>Open the sample trip</button></p>
        </form>
      </div>
      <div className="hero-side">
        <div className="hero-now">
          {now && <WeatherGlyph hour={pretend ? { ...now, chance: 95, mm: 4, thunder: false } : now} />}
          <p aria-live="polite"><b>{place.name}{now && `, ${Math.round(now.temp)}\u00b0`}</b><span>{pretend ? 'Pretend rain' : now ? `${LOOK_NAME[lookOf([now])]} right now` : place.region}</span></p>
          <button type="button" className="chip" aria-pressed={pretend} onClick={() => setPretend(!pretend)}>{pretend ? 'Stop the rain' : 'Make it rain'}</button>
        </div>
        <div className="hero-picks" role="group" aria-label="Show another place">
          {FEATURED.map((f, i) => <button key={f.name} type="button" aria-pressed={i === at} aria-label={f.name} onClick={() => setAt(i)}><img src={sized(f.photo, 330)} alt="" width={f.photo.width} height={f.photo.height} /><span>{f.name}</span></button>)}
        </div>
      </div>
    </section>
  );
};

const RainDemo = () => {
  const [day] = useState(() => sampleDay(0));
  const [from, setFrom] = useState(14);
  const [fixed, setFixed] = useState(false);
  const { forecast, risky, after, proposals } = useMemo(() => {
    const forecast = rehearsalForecast(day.date, from, from + LENGTH);
    const proposals = proposeChanges(day, forecast, samplePlaces);
    return { forecast, risky: atRisk(day, forecast), proposals, after: proposals.reduce((d, p) => applyProposal(d, p, 'Rain'), day) };
  }, [day, from]);
  const names = risky.map((s) => s.title);
  return (
    <section className="demo" aria-label="Move the rain and watch the day change">
      <div className="section-head"><h2>Take hold of the rain</h2><p>Left is morning, right is evening. Drag the shower across the day and see which stop it lands on. SAFAR trades times first, so you still see everything.</p></div>
      <DayScene day={fixed ? after : day} forecast={forecast} span={SPAN} drag={{ from, length: LENGTH, min: 8, max: 17, onChange: (h) => { if (h !== from) { setFrom(h); setFixed(false); } } }} />
      <div className="demo-result">
        <DayStrip day={fixed ? after : day} forecast={forecast} span={SPAN} />
        <div className="result-row">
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
      </div>
    </section>
  );
};

const RouteShow = () => {
  const [day] = useState(() => sampleDay(0));
  const [near, setNear] = useState(false);
  const [selected, setSelected] = useState<string>();
  const box = useRef<HTMLElement>(null);
  const stops = useMemo(() => sortStops(day.stops).filter(hasPoint), [day]);
  const forecast = useMemo(() => rehearsalForecast(day.date, 14, 17), [day]);
  const wet = useMemo(() => new Set(atRisk(day, forecast).map((s) => s.id)), [day, forecast]);
  // The map library is large, so it waits until someone scrolls this far.
  const route = useRoute(near ? stops : []);
  const play = usePlayback(stops, route.data?.legs ?? NO_LEGS);
  useEffect(() => {
    if (!box.current) return;
    const watch = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setNear(true); watch.disconnect(); } }, { rootMargin: '300px' });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  return (
    <section ref={box} className="route-show" aria-labelledby="route-title">
      <div className="section-head"><h2 id="route-title">Watch the day drive itself</h2><p>Every stop and road on one map. Press play to follow the day from the first stop to the last.</p></div>
      <div className="map-stage">
        {near && route.data ? <Suspense fallback={<div className="map-frame"><div className="map" /></div>}><TripMap stops={stops} order={stops} route={route.data} centre={stops[0] ?? { lat: 12.3, lon: 76.65 }} selected={selected} wet={wet} onSelect={setSelected} traveller={play.moment} tilted compact /></Suspense> : <div className="map-frame"><div className="map" />{route.error && <p className="map-note">{route.error.message}</p>}</div>}
        <PlayBar play={play} stops={stops} forecast={forecast} />
      </div>
    </section>
  );
};

export const Landing = () => {
  const navigate = useNavigate();
  const root = useRef<HTMLElement>(null);
  const [gallery] = useState(() => sampleDays().flatMap((d) => d.stops).filter((s) => ['s1', 's4', 's6', 's7', 's9', 's10'].includes(s.id)));
  useLayoutEffect(() => {
    if (calm()) return;
    const lenis = new Lenis({ lerp: 0.12, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number): void => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    const context = gsap.context(() => {
      gsap.from('.hero .line > span', { yPercent: 110, duration: 0.9, ease: 'power3.out', stagger: 0.09 });
            // The photos widen into place as they arrive, and are never hidden if the script stops.
      gsap.fromTo('.gallery', { scaleX: 0.9 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top 95%', end: 'top 45%', scrub: true } });
      for (const box of ['.hero', '.closing']) gsap.fromTo(`${box} .cover`, { yPercent: box === '.hero' ? 0 : -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: box, start: box === '.hero' ? 'top top' : 'top bottom', end: 'bottom top', scrub: true } });
    }, root);
    return () => {
      context.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
  return (
    <main id="main" className="landing" ref={root}>
      <Hero />
      <RainDemo />
      <section className="dry" aria-labelledby="dry-title">
        <div className="section-head"><h2 id="dry-title">Where is it dry today?</h2><p>Seven places to start, driest first, from the latest forecast. Pick one, or name any other town above.</p></div>
        <Towns onPick={(destination) => void navigate('/new', { state: { destination }, viewTransition: true })} />
      </section>
      <section className="see" aria-labelledby="see-title">
        <div className="section-head"><h2 id="see-title">Two days in Mysuru</h2><p>These are the real places in the sample trip, photographed by people who went. Your own trip is filled the same way, for whichever town you name.</p></div>
        <Gallery stops={gallery} />
      </section>
      <RouteShow />
      <section className="sources" aria-labelledby="sources-title">
        <div><h2 id="sources-title">Where everything comes from</h2><p>If a source is down, SAFAR tells you and keeps working with what it has. It never fills a gap with something made up.</p></div>
        <table>
          <thead><tr><th scope="col">What you see</th><th scope="col">Source</th><th scope="col">Good to know</th></tr></thead>
          <tbody>
            <tr><th scope="row">Places</th><td>OpenStreetMap</td><td>Mapped by people who live there. Big towns are covered best.</td></tr>
            <tr><th scope="row">Photos</th><td>Wikimedia Commons</td><td>Matched to the exact place, and credited. With no photo, you see the spot from above.</td></tr>
            <tr><th scope="row">Rain by the hour</th><td>Open-Meteo</td><td>Reaches about two weeks ahead. Later dates say so.</td></tr>
            <tr><th scope="row">Travel times</th><td>TomTom or OSRM</td><td>Traffic shows only when it is live. Estimates are labelled.</td></tr>
            <tr><th scope="row">Costs</th><td>Estimates</td><td>Log what you pay and the total corrects itself.</td></tr>
            <tr><th scope="row">Your trips</th><td>This browser</td><td>No account. Nothing is stored on a server.</td></tr>
          </tbody>
        </table>
      </section>
      <section className="closing"><Cover place={FEATURED[0] as (typeof FEATURED)[number]} photo={CLOSING_PHOTO} /><div className="closing-panel"><h2>Where are you going?</h2><p>Five questions, then a plan you can change.</p><p><Link className="button" to="/new" viewTransition>Plan a trip</Link></p></div></section>
      <footer><Logo /><p>Built for Smart India Hackathon. Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Weather by <a href="https://open-meteo.com/">Open-Meteo</a>.</p></footer>
    </main>
  );
};
