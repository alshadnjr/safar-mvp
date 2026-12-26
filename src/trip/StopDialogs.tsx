import { useState } from 'react';
import { newId } from '../../shared/planner';
import { formatDate, sortStops } from '../../shared/time';
import { KINDS, SETTINGS, stopSchema, type Kind, type Setting, type Stop, type Trip } from '../../shared/types';
import { addPlace, freeSlot, mapDay } from '../lib/edits';
import { changeTrip } from '../lib/store';
import { Dialog, KIND_NAME, Problem, SETTING_NAME } from '../ui/bits';
import { PlacePhoto } from '../ui/Photo';
import { PlaceList } from '../ui/PlaceList';
import type { TabProps } from './shared';

const Fields = ({ stop, set }: { stop: Stop; set: (change: Partial<Stop>) => void }) => (
  <>
    <label>Name<input required maxLength={160} value={stop.title} onChange={(e) => set({ title: e.target.value })} /></label>
    <div className="pair">
      <label>Starts<input type="time" required value={stop.start} onChange={(e) => set({ start: e.target.value })} /></label>
      <label>Minutes<input type="number" required min={15} max={720} step={15} value={stop.minutes || ''} onChange={(e) => set({ minutes: e.target.valueAsNumber || 0 })} /></label>
    </div>
    <div className="pair">
      <label>Type<select value={stop.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>{KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}</select></label>
      <label>Rain cover<select value={stop.setting} onChange={(e) => set({ setting: e.target.value as Setting })}>{SETTINGS.map((s) => <option key={s} value={s}>{SETTING_NAME[s]}</option>)}</select></label>
    </div>
    <div className="pair">
      <label>Estimate, rupees<input type="number" min={0} inputMode="numeric" value={Number.isNaN(stop.cost) ? '' : stop.cost} onChange={(e) => set({ cost: e.target.valueAsNumber })} /></label>
      <label>Paid, rupees<input type="number" min={0} inputMode="numeric" placeholder="Not paid yet" value={stop.spent ?? ''} onChange={(e) => set({ spent: e.target.value === '' ? null : e.target.valueAsNumber })} /></label>
    </div>
    {stop.hours && <p className="hint">Listed hours: {stop.hours}</p>}
    <label>Note<textarea rows={2} maxLength={400} value={stop.note} onChange={(e) => set({ note: e.target.value })} /></label>
  </>
);
const tidy = (stop: Stop): Stop | null => {
  const parsed = stopSchema.safeParse({ ...stop, title: stop.title.trim(), cost: Number.isNaN(stop.cost) ? 0 : stop.cost });
  return parsed.success ? parsed.data : null;
};

export const StopEditor = ({ trip, dayIndex, stop, onClose }: { trip: Trip; dayIndex: number; stop: Stop; onClose: () => void }) => {
  const [draft, setDraft] = useState(stop);
  const [target, setTarget] = useState(dayIndex);
  const [bad, setBad] = useState(false);
  const save = (): void => {
    const next = tidy(draft);
    if (!next) return setBad(true);
    changeTrip(trip.id, (t) => mapDay(mapDay(t, dayIndex, (d) => ({ ...d, stops: d.stops.filter((s) => s.id !== stop.id) })), target, (d) => ({ ...d, stops: sortStops([...d.stops, next]) })), target === dayIndex ? `Saved ${next.title}` : `Moved ${next.title} to day ${target + 1}`);
    onClose();
  };
  return (
    <Dialog title="Edit stop" onClose={onClose}>
      <PlacePhoto subject={{ ...stop, name: stop.title }} />
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Fields stop={draft} set={(c) => setDraft((d) => ({ ...d, ...c }))} />
        {trip.days.length > 1 && <label>Day<select value={target} onChange={(e) => setTarget(Number(e.target.value))}>{trip.days.map((d, i) => <option key={d.date} value={i}>Day {i + 1}, {formatDate(d.date)}</option>)}</select></label>}
        {bad && <Problem>Check the time, length and amounts.</Problem>}
        <div className="dialog-actions">
          <button type="button" className="button quiet danger" onClick={() => { changeTrip(trip.id, (t) => mapDay(t, dayIndex, (d) => ({ ...d, stops: d.stops.filter((s) => s.id !== stop.id) })), `Removed ${stop.title}`); onClose(); }}>Remove stop</button>
          <button type="submit" className="button">Save stop</button>
        </div>
      </form>
    </Dialog>
  );
};

export const AddStop = ({ trip, dayIndex, places, placesQuery, onClose }: TabProps & { onClose: () => void }) => {
  const day = trip.days[dayIndex];
  const [own, setOwn] = useState(false);
  const [bad, setBad] = useState(false);
  const [draft, setDraft] = useState<Stop>(() => ({ id: newId(), title: '', start: day ? freeSlot(day) : '10:00', minutes: 60, kind: 'other', setting: 'indoor', note: '', cost: 0, spent: null }));
  const used = new Set(trip.days.flatMap((d) => d.stops.map((s) => s.placeId)));
  if (own) return (
    <Dialog title="Add your own stop" onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const next = tidy(draft);
        if (!next) return setBad(true);
        changeTrip(trip.id, (t) => mapDay(t, dayIndex, (d) => ({ ...d, stops: sortStops([...d.stops, next]) })), `Added ${next.title}`);
        onClose();
      }}>
        <Fields stop={draft} set={(c) => setDraft((d) => ({ ...d, ...c }))} />
        {bad && <Problem>Check the name, time and amounts.</Problem>}
        <div className="dialog-actions"><button type="button" className="button quiet" onClick={() => setOwn(false)}>Back to places</button><button type="submit" className="button">Add stop</button></div>
      </form>
    </Dialog>
  );
  return (
    <Dialog title={`Add to day ${dayIndex + 1}`} onClose={onClose} wide>
      <p><button type="button" className="link" onClick={() => setOwn(true)}>Write in your own stop</button> for a hotel, a train or a friend's house.</p>
      {placesQuery.loading && <p className="hint" role="status">Looking up places</p>}
      {placesQuery.error && <Problem retry={placesQuery.retry}>{placesQuery.error.message}</Problem>}
      {places.length > 0 && <PlaceList places={places.filter((p) => !used.has(p.id))} centre={trip.destination} action={(p) => <button type="button" className="button small quiet" aria-label={`Add ${p.name}`} onClick={() => { addPlace(trip.id, dayIndex, p); onClose(); }}>Add</button>} />}
    </Dialog>
  );
};
