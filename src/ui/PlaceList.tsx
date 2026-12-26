import { useMemo, useState, type ReactNode } from 'react';
import { kmBetween } from '../../shared/geo';
import type { Interest, Kind, Place, Point, Setting } from '../../shared/types';
import { PlacePhoto } from './Photo';
import { KIND_ICON, KIND_NAME, SETTING_NAME } from './bits';

const FACE: Partial<Record<Interest, string>> = { history: 'History', nature: 'Nature', art: 'Art', faith: 'Faith', crafts: 'Crafts', family: 'Family', views: 'Views' };

/** Faceted list. Each count is what you would get by choosing that filter next. */
export const PlaceList = ({ places, centre, action, cards = false }: { cards?: boolean; places: Place[]; centre: Point; action: (place: Place) => ReactNode }) => {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind | null>(null);
  const [setting, setSetting] = useState<Setting | null>(null);
  const [interest, setInterest] = useState<Interest | null>(null);
  const [limit, setLimit] = useState(25);
  const match = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (p: Place, f: { kind: Kind | null; setting: Setting | null; interest: Interest | null }): boolean =>
      (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)) && (!f.kind || p.kind === f.kind) && (!f.setting || p.setting === f.setting) && (!f.interest || p.interests.includes(f.interest));
  }, [query]);
  const now = { kind, setting, interest };
  const shown = places.filter((p) => match(p, now));
  const count = (change: Partial<typeof now>): number => places.filter((p) => match(p, { ...now, ...change })).length;
  const chip = (name: string, on: boolean, n: number, toggle: () => void) => (n > 0 || on) && <button key={name} type="button" className="chip" aria-pressed={on} onClick={() => { toggle(); setLimit(25); }}>{name}<span className="n">{n}</span></button>;
  const filtered = Boolean(query || kind || setting || interest);
  return (
    <div className="places">
      <div className="filters">
        <label className="sr" htmlFor="place-filter">Filter places by name</label>
        <input id="place-filter" type="search" placeholder="Filter by name or type" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="chips" role="group" aria-label="Setting">{(['indoor', 'outdoor', 'mixed'] as const).map((s) => chip(SETTING_NAME[s], setting === s, count({ setting: s }), () => setSetting(setting === s ? null : s)))}</div>
        <div className="chips" role="group" aria-label="Type">{(['sight', 'food', 'shop'] as const).map((k) => chip(KIND_NAME[k], kind === k, count({ kind: k }), () => setKind(kind === k ? null : k)))}</div>
        <div className="chips" role="group" aria-label="Interest">{(Object.keys(FACE) as Interest[]).map((i) => chip(FACE[i] ?? i, interest === i, count({ interest: i }), () => setInterest(interest === i ? null : i)))}</div>
      </div>
      <p className="count" role="status">{shown.length} of {places.length} places{filtered && <button type="button" className="link" onClick={() => { setQuery(''); setKind(null); setSetting(null); setInterest(null); }}>Clear filters</button>}</p>
      <ul className={cards ? 'place-cards' : 'place-list'}>
        {shown.slice(0, limit).map((p) => {
          const Icon = KIND_ICON[p.kind];
          return (
            <li key={p.id}>
              {cards ? <PlacePhoto subject={p} /> : <Icon aria-hidden="true" />}
              <div><b>{p.name}</b><span>{p.category}, {SETTING_NAME[p.setting].toLowerCase()}, {kmBetween(centre, p).toFixed(1)} km from centre</span>{p.hours && <span>Listed hours: {p.hours}</span>}{p.website && <a href={p.website} target="_blank" rel="noreferrer">Website</a>}</div>
              {action(p)}
            </li>
          );
        })}
      </ul>
      {shown.length > limit && <button type="button" className="button quiet" onClick={() => setLimit(limit + 25)}>Show more</button>}
      {shown.length === 0 && <p>No place fits all of these filters.</p>}
    </div>
  );
};
