import type { CSSProperties } from 'react';
import { isWet, riskFor } from '../../shared/rain';
import { endOf, sortStops, toMinutes } from '../../shared/time';
import type { Day, DayForecast } from '../../shared/types';

interface Props {
  day: Day;
  forecast?: DayForecast | undefined;
  size?: 'mini' | 'full';
  selected?: string | undefined;
  onSelect?: (id: string) => void;
  /** Same hours for every strip on a page, so days can be compared. */
  span?: [number, number];
}

export const spanOf = (days: Day[]): [number, number] => {
  const stops = days.flatMap((d) => d.stops);
  const from = Math.min(8, ...stops.map((s) => Math.floor(toMinutes(s.start) / 60)));
  const to = Math.max(20, ...stops.map((s) => Math.ceil(endOf(s) / 60)));
  return [from, Math.min(24, to)];
};

/** Rain and stops on one axis of hours. The idea the whole product hangs on. */
export const DayStrip = ({ day, forecast, size = 'full', selected, onSelect, span }: Props) => {
  const [from, to] = span ?? spanOf([day]);
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const place = (minutes: number): string => `${((minutes / 60 - from) / (to - from)) * 100}%`;
  return (
    <div className={`strip strip-${size}`} style={{ '--hours': hours.length } as CSSProperties}>
      <div className="strip-rain" aria-hidden="true">
        {hours.map((hour) => {
          const h = forecast?.hours.find((x) => x.hour === hour);
          return <i key={hour} title={h ? `${h.chance}% at ${hour}:00` : undefined} className={h && isWet(h) ? 'wet' : ''} style={{ transform: `scaleY(${(h?.chance ?? 0) / 100})` }} />;
        })}
      </div>
      <div className="strip-stops">
        {/* Rendered in id order so a stop keeps its element, and slides, when times change. */}
        {[...day.stops].sort((a, b) => a.id.localeCompare(b.id)).map((stop) => {
          const risk = riskFor(stop, forecast);
          const number = sortStops(day.stops).findIndex((s) => s.id === stop.id) + 1;
          const props = {
            className: `block ${risk ? 'risk' : ''} ${stop.change ? 'changed' : ''} ${selected === stop.id ? 'on' : ''}`,
            style: { left: place(toMinutes(stop.start)), width: `${(stop.minutes / 60 / (to - from)) * 100}%` },
          };
          const inside = size === 'full' && <><b>{number}</b><span>{stop.title}</span></>;
          return onSelect
            ? <button key={stop.id} type="button" {...props} onClick={() => onSelect(stop.id)} title={`${stop.start} ${stop.title}`} aria-label={`${stop.start} ${stop.title}${risk ? ', at risk of rain' : ''}`}>{inside}</button>
            : <div key={stop.id} {...props}>{inside}</div>;
        })}
      </div>
      {size === 'full' && <div className="strip-hours" aria-hidden="true">{hours.map((h) => <span key={h}>{h % 2 === from % 2 ? String(h).padStart(2, '0') : ''}</span>)}</div>}
    </div>
  );
};
