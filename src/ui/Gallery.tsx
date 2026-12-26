import { CloudRain } from '@phosphor-icons/react';
import { useState } from 'react';
import type { Stop } from '../../shared/types';
import { PlacePhoto } from './Photo';

/** A row of photos where the open one takes the room. Hover, focus or tap opens a panel. */
export const Gallery = ({ stops, wet, selected, onSelect }: { stops: Stop[]; wet?: Set<string>; selected?: string | undefined; onSelect?: (id: string) => void }) => {
  const [hover, setHover] = useState<string>();
  const open = hover ?? selected ?? stops[0]?.id;
  return (
    <ul className="gallery" onMouseLeave={() => setHover(undefined)}>
      {stops.map((s, i) => (
        <li key={s.placeId ?? s.id} className={open === s.id ? 'open' : ''} onMouseEnter={() => setHover(s.id)}>
          <PlacePhoto subject={{ ...s, name: s.title }} credit={open === s.id} />
          <button type="button" aria-expanded={open === s.id} onFocus={() => setHover(s.id)} onClick={() => { setHover(s.id); onSelect?.(s.id); }}>
            <span className="gallery-n">{i + 1}</span>
            <span className="gallery-text"><b>{s.title}</b><span className="mono">{s.start}</span></span>
            {wet?.has(s.id) && <CloudRain aria-label="At risk of rain" />}
          </button>
        </li>
      ))}
    </ul>
  );
};
