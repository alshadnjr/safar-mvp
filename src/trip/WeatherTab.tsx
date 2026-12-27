import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { atRisk, describeRisk, rehearsalHour, riskFor } from '../../shared/rain';
import { addDays, formatDate } from '../../shared/time';
import { DayScene } from '../scene/DayScene';
import { HourPlayer } from '../scene/HourPlayer';
import { DayStrip, spanOf } from '../ui/DayStrip';
import { Problem } from '../ui/bits';
import { DayPicker, type TabProps } from './shared';

interface Props extends TabProps { rehearsal: { day: number; from: number } | null; setRehearsal: (r: { day: number; from: number } | null) => void }

export const WeatherTab = ({ trip, dayIndex, setDayIndex, forecast, forecastQuery, rehearsal, setRehearsal }: Props) => {
  const span = useMemo(() => spanOf(trip.days), [trip.days]);
  const focus = trip.days[dayIndex];
  const focusForecast = forecast.find((x) => x.date === focus?.date);
  return (
    <div className="weather">
      <DayPicker trip={trip} dayIndex={dayIndex} setDayIndex={setDayIndex} forecast={forecast} />
      {focus && focusForecast && <HourPlayer key={focus.date} day={focus} forecast={focusForecast} />}
      <h2>Rain against your hours</h2>
      <p className="lede">Taller bars mean rain is more likely. Solid bars are hours SAFAR treats as wet: a chance of 55% or more with real rainfall, or thunder.</p>
      {forecastQuery.loading && <p className="hint" role="status">Loading the forecast</p>}
      {forecastQuery.error && <Problem retry={forecastQuery.retry}>{forecastQuery.error.message}</Problem>}
      {trip.days.map((d, i) => {
        const f = forecast.find((x) => x.date === d.date);
        const risky = atRisk(d, f);
        const temps = f?.hours.map((h) => Math.round(h.temp)) ?? [];
        const low = Math.min(...temps);
        const high = Math.max(...temps);
        return (
          <section key={d.date} className="weather-day" aria-label={`Day ${i + 1}`}>
            <header><h3>Day {i + 1}, {formatDate(d.date)}</h3><p>{f ? `${low === high ? high : `${low} to ${high}`}\u00b0C, ${f.hours.reduce((n, h) => n + h.mm, 0).toFixed(1)} mm of rain` : forecastQuery.data ? `Forecast opens around ${formatDate(addDays(d.date, -14))}` : ''}</p></header>
            <div className="day-visual"><DayScene day={d} forecast={f} span={span} labels={false} /><DayStrip day={d} forecast={f} span={span} /></div>
            {risky.length > 0 && <ul className="weather-risk">{risky.map((s) => { const r = riskFor(s, f); return <li key={s.id}><b>{s.title}</b> {r && describeRisk(r)}</li>; })}</ul>}
            {risky.length > 0 && <Link className="link" to={`/trip/${trip.id}`} viewTransition onClick={() => setDayIndex(i)}>See the options for day {i + 1}</Link>}
          </section>
        );
      })}
      <section className="rehearse" aria-labelledby="rehearse-title">
        <h3 id="rehearse-title">Rain rehearsal</h3>
        <p>Put made-up rain on a day to see what SAFAR would offer. It is always labelled, and it never replaces the real forecast for other days.</p>
        <div className="row-fields">
          <label>Day<select value={rehearsal?.day ?? ''} onChange={(e) => { const day = trip.days[Number(e.target.value)]; setRehearsal(e.target.value === '' || !day ? null : { day: Number(e.target.value), from: rehearsalHour(day) }); }}><option value="">Off</option>{trip.days.map((d, i) => <option key={d.date} value={i}>Day {i + 1}</option>)}</select></label>
          {rehearsal && <label>Three hours of rain from {String(rehearsal.from).padStart(2, '0')}:00<input type="range" min={6} max={20} value={rehearsal.from} aria-valuetext={`${rehearsal.from}:00`} onChange={(e) => setRehearsal({ ...rehearsal, from: Number(e.target.value) })} /></label>}
        </div>
      </section>
      {forecastQuery.data && <p className="hint">Forecast by <a href="https://open-meteo.com/">Open-Meteo</a>, loaded {new Date(forecastQuery.data.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}. Forecasts change, most of all in the monsoon.</p>}
    </div>
  );
};
