import { useEffect, useId, useState } from 'react';
import { api, RequestError } from '../lib/api';
import type { Destination } from '../../shared/types';

/** Combobox following the ARIA list autocomplete pattern. */
export const DestinationSearch = ({ value, onPick, label, autoFocus = false, placeholder = 'Town or region' }: { placeholder?: string; value: Destination | null; onPick: (d: Destination | null) => void; label: string; autoFocus?: boolean }) => {
  const id = useId();
  const [text, setText] = useState(value?.name ?? '');
  const [found, setFound] = useState<{ query: string; results: Destination[]; problem?: string }>({ query: '', results: [] });
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const query = text.trim();
  const searching = open && query.length >= 2 && query !== value?.name;

  useEffect(() => {
    if (!searching) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      api.destinations(query, stop.signal).then(
        ({ results }) => { setFound({ query, results }); setActive(0); },
        (error: unknown) => { if (!stop.signal.aborted) setFound({ query, results: [], problem: error instanceof RequestError ? error.message : 'Search failed.' }); },
      );
    }, 220);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [query, searching]);

  const ready = searching && found.query === query;
  const results = ready ? found.results : [];
  const pick = (d: Destination): void => { setText(d.name); setOpen(false); onPick(d); };
  return (
    <div className="combo">
      <label htmlFor={id} className="sr">{label}</label>
      {/* Focus lands here because this is the only question on the screen. */}
      <input id={id} type="text" role="combobox" autoFocus={autoFocus} autoComplete="off" spellCheck={false} placeholder={placeholder} value={text}
        aria-expanded={results.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={results[active] ? `${id}-${active}` : undefined}
        onChange={(e) => { setText(e.target.value); setOpen(true); if (value) onPick(null); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!results.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % results.length); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + results.length) % results.length); }
          if (e.key === 'Enter' && results[active]) { e.preventDefault(); e.stopPropagation(); pick(results[active]); }
          if (e.key === 'Escape') setOpen(false);
        }} />
      {results.length > 0 && (
        <ul id={`${id}-list`} role="listbox" aria-label="Matches">
          {results.map((d, i) => (
            <li key={`${d.lat},${d.lon}`} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); pick(d); }}>
              <b>{d.name}</b><span>{d.region}</span>
            </li>
          ))}
        </ul>
      )}
      {searching && <p className="hint" role="status">{!ready ? 'Searching' : found.problem ?? (results.length ? '' : `No town called "${query}". Check the spelling or try a larger place nearby.`)}</p>}
    </div>
  );
};
