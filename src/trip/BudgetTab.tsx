import { useState } from 'react';
import { summarise } from '../../shared/budget';
import { formatDate, formatMoney, sortStops } from '../../shared/time';
import type { Stop, Trip } from '../../shared/types';
import { mapStop } from '../lib/edits';
import { changeTrip } from '../lib/store';
import { KIND_NAME } from '../ui/bits';

/** Saves when you leave the field, so a half-typed number is never counted. */
const Amount = ({ value, label, onSave, placeholder }: { value: number | null; label: string; onSave: (n: number | null) => void; placeholder?: string }) => {
  const [text, setText] = useState(value === null ? '' : String(value));
  const [last, setLast] = useState(value);
  if (last !== value) {
    setLast(value);
    setText(value === null ? '' : String(value));
  }
  const save = (): void => {
    const n = text.trim() === '' ? null : Number(text);
    if (n !== null && (!Number.isFinite(n) || n < 0 || n > 10_000_000)) return setText(value === null ? '' : String(value));
    if (n !== value) onSave(n);
  };
  return <input className="amount mono" type="text" inputMode="decimal" aria-label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, ''))} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
};

export const BudgetTab = ({ trip }: { trip: Trip }) => {
  const b = summarise(trip);
  const scale = Math.max(b.budget, b.forecast, 1);
  const pay = (s: Stop, spent: number | null): void => changeTrip(trip.id, (t) => mapStop(t, s.id, (x) => ({ ...x, spent })), spent === null ? `Cleared ${s.title}` : `Logged ${formatMoney(spent)} for ${s.title}`);
  return (
    <div className="budget">
      <h2>{b.over ? `Heading ${formatMoney(b.over)} over budget` : `On track, with ${formatMoney(b.budget - b.forecast)} to spare`}</h2>
      <p className="lede">{formatMoney(b.spent)} paid so far. Estimates for everything else bring the trip to {formatMoney(b.forecast)}, or {formatMoney(b.forecast / trip.people)} each.</p>
      <div className={b.over ? 'meter over' : 'meter'} role="img" aria-label={`${formatMoney(b.spent)} paid, ${formatMoney(b.forecast)} expected, budget ${formatMoney(b.budget)}`}>
        <i className="expected" style={{ transform: `scaleX(${b.forecast / scale})` }} /><i className="paid" style={{ transform: `scaleX(${b.spent / scale})` }} /><b style={{ left: `${(b.budget / scale) * 100}%` }} />
      </div>
      <ul className="legend"><li className="paid">Paid</li><li className="expected">Still to pay, estimated</li><li className="limit">Budget</li></ul>
      <label className="budget-total">Total budget, rupees<Amount label="Total budget" value={trip.budget} onSave={(n) => changeTrip(trip.id, (t) => ({ ...t, budget: n ?? 0 }), 'Budget updated')} /></label>
      <p className="hint">Beds and long-distance transport are not booked by SAFAR. Add them as stops to count them here.</p>
      {b.trim.length > 0 && <section className="trim"><h3>Where you could cut</h3><ul>{b.trim.map((t) => <li key={t.id}>{t.title} on day {t.day}, {formatMoney(t.cost)}</li>)}</ul></section>}
      <table className="kinds"><caption>By type</caption><thead><tr><th scope="col">Type</th><th scope="col">Estimate</th><th scope="col">Paid</th></tr></thead><tbody>{b.byKind.map((k) => <tr key={k.kind}><th scope="row">{KIND_NAME[k.kind]}</th><td className="mono">{formatMoney(k.planned)}</td><td className="mono">{formatMoney(k.spent)}</td></tr>)}</tbody></table>
      {trip.days.map((d, i) => (
        <table key={d.date} className="spend"><caption>Day {i + 1}, {formatDate(d.date)}</caption>
          <thead><tr><th scope="col">Stop</th><th scope="col">Estimate</th><th scope="col">Paid</th></tr></thead>
          <tbody>{sortStops(d.stops).map((s) => <tr key={s.id}><th scope="row">{s.title}</th><td className="mono">{formatMoney(s.cost)}</td><td><Amount label={`Paid for ${s.title}`} placeholder="Not yet" value={s.spent} onSave={(n) => pay(s, n)} /></td></tr>)}</tbody>
          <tfoot><tr><th scope="row">Total</th><td className="mono">{formatMoney(b.byDay[i]?.planned ?? 0)}</td><td className="mono">{formatMoney(b.byDay[i]?.spent ?? 0)}</td></tr></tfoot>
        </table>
      ))}
    </div>
  );
};
