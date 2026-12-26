import type { Map as MapGl } from 'maplibre-gl';
import { useEffect, useRef, type RefObject } from 'react';
import type { Point, Stop } from '../../shared/types';
import { PlacePhoto } from '../ui/Photo';
import { arrange, type Box } from './arrange';

const SIZE = { w: 200, h: 58 };

/** A photo, name and time beside each pin. Tags never cover a pin or each other; one with no room waits until you zoom in. */
export const PinTags = ({ map, stops, order, wet, selected, onSelect }: { map: RefObject<MapGl | null>; stops: (Stop & Point)[]; order: Stop[]; wet: Set<string>; selected?: string | undefined; onSelect: (id: string) => void }) => {
  const box = useRef<HTMLDivElement>(null);
  const select = useRef(onSelect);
  useEffect(() => { select.current = onSelect; }, [onSelect]);
  useEffect(() => {
    const m = map.current;
    const el = box.current;
    if (!m || !el) return;
    const last = new Map<string, number>();
    const place = (): void => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      // Kept clear: the zoom buttons, and the card of the chosen stop.
      const taken: Box[] = [{ x: w - 64, y: 0, w: 64, h: 150 }, ...(selected ? [{ x: 0, y: 0, w: 300, h: 290 }] : [])];
      const points = stops.map((s) => ({ id: s.id, first: wet.has(s.id), ...m.project([s.lon, s.lat]) }));
      const placed = arrange(points.map(({ id, x, y, first }) => ({ id, x, y, first })), SIZE, { w, h }, taken, last);
      for (const tag of el.children as HTMLCollectionOf<HTMLElement>) {
        const at = tag.dataset.id === selected ? undefined : placed.get(tag.dataset.id ?? '');
        tag.classList.toggle('away', !at);
        if (at) tag.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
      }
    };
    place();
    m.on('move', place);
    m.on('resize', place);
    const onClick = (e: MouseEvent): void => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id;
      if (id) select.current(id);
    };
    el.addEventListener('click', onClick);
    return () => { m.off('move', place); m.off('resize', place); el.removeEventListener('click', onClick); };
  }, [map, stops, wet, selected]);
  // The pins themselves are the buttons for keyboards and screen readers.
  return (
    <div ref={box} className="pin-tags" aria-hidden="true">
      {stops.map((s) => (
        <div key={s.id} data-id={s.id} className={`pin-tag away${wet.has(s.id) ? ' wet' : ''}`}>
          <PlacePhoto subject={{ ...s, name: s.title }} small credit={false} />
          <span><b>{s.title}</b><span>Stop {order.findIndex((o) => o.id === s.id) + 1}, {s.start}{wet.has(s.id) ? ', rain' : ''}</span></span>
        </div>
      ))}
    </div>
  );
};
