import { useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { riskFor } from '../../shared/rain';
import { sortStops, toMinutes } from '../../shared/time';
import type { Day, DayForecast } from '../../shared/types';
import { ridgeAt } from './draw';
import { dayScene } from './inputs';
import { Scene } from './Scene';

interface Props {
  day: Day;
  forecast?: DayForecast | undefined;
  span: [number, number];
  selected?: string | undefined;
  onSelect?: (id: string) => void;
  /** Makes the rain something you can pick up. Hours are where the shower starts. */
  drag?: { from: number; length: number; min: number; max: number; onChange: (from: number) => void };
  labels?: boolean;
  clear?: number;
}
const pad = (n: number): string => `${String(n).padStart(2, '0')}:00`;

/** The day as a landscape. Left is morning. Rain falls only over the hours it is forecast for. */
export const DayScene = ({ day, forecast, span, selected, onSelect, drag, labels = true, clear = 0 }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  const [from, to] = span;
  const input = useMemo(() => ({ ...dayScene(forecast, span), clear }), [forecast, span, clear]);
  const grab = useRef(0);
  const hourAt = (x: number): number => {
    const r = box.current?.getBoundingClientRect();
    return r ? from + ((x - r.left) / r.width) * (to - from) : from;
  };
  const move = (hour: number): void => drag?.onChange(Math.min(drag.max, Math.max(drag.min, Math.round(hour))));
  const onKey = (e: KeyboardEvent): void => {
    if (!drag) return;
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -3, PageUp: 3 }[e.key];
    const to_ = e.key === 'Home' ? drag.min : e.key === 'End' ? drag.max : step ? drag.from + step : undefined;
    if (to_ === undefined) return;
    e.preventDefault();
    move(to_);
  };
  return (
    <div ref={box} className={`day-scene ${labels ? '' : 'bare'}`}>
      <Scene input={input} />
      {drag && (
        <div className="cloud-grip" role="slider" tabIndex={0} aria-label="Move the rain" aria-valuemin={drag.min} aria-valuemax={drag.max} aria-valuenow={drag.from} aria-valuetext={`Rain from ${pad(drag.from)} to ${pad(drag.from + drag.length)}`}
          style={{ top: `${clear * 100}%`, left: `${((drag.from - from) / (to - from)) * 100}%`, width: `${(drag.length / (to - from)) * 100}%` }}
          onKeyDown={onKey}
          onPointerDown={(e: PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); grab.current = hourAt(e.clientX) - drag.from; }}
          onPointerMove={(e: PointerEvent<HTMLDivElement>) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(hourAt(e.clientX) - grab.current); }}>
          <span>Drag the rain</span>
        </div>
      )}
      <div className="scene-pins" style={{ top: `${clear * 100}%` }}>
        {[...day.stops].sort((a, b) => a.id.localeCompare(b.id)).map((s) => {
          const x = Math.min(0.97, Math.max(0.03, (toMinutes(s.start) / 60 + s.minutes / 120 - from) / (to - from)));
          const wet = Boolean(riskFor(s, forecast));
          const number = sortStops(day.stops).findIndex((o) => o.id === s.id) + 1;
          const props = { className: `scene-pin${wet ? ' wet' : ''}${selected === s.id ? ' on' : ''}`, style: { left: `${x * 100}%`, top: `${ridgeAt(2, x) * 100}%` } };
          const inside = <><b>{number}</b>{labels && <span>{s.title}</span>}</>;
          return onSelect
            ? <button key={s.id} type="button" {...props} onClick={() => onSelect(s.id)} aria-label={`${s.start} ${s.title}${wet ? ', at risk of rain' : ''}`}>{inside}</button>
            : <div key={s.id} {...props}>{inside}</div>;
        })}
      </div>
    </div>
  );
};
