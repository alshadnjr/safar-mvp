import { Pause, Play } from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import { isWet } from '../../shared/rain';
import { endOf, toMinutes } from '../../shared/time';
import type { Day, DayForecast } from '../../shared/types';
import { WeatherGlyph } from '../ui/WeatherGlyph';
import { hourScene } from './inputs';
import { Scene } from './Scene';

const pad = (n: number): string => `${String(n).padStart(2, '0')}:00`;

/** Step through a day's weather. Light, cloud and rain follow the forecast for that hour. */
export const HourPlayer = ({ day, forecast }: { day: Day; forecast: DayForecast }) => {
  const [hour, setHour] = useState(() => forecast.hours.find((h) => h.hour >= 7 && isWet(h))?.hour ?? 9);
  const [playing, setPlaying] = useState(false);
  const now = forecast.hours.find((h) => h.hour === hour);
  const stop = day.stops.find((s) => toMinutes(s.start) < (hour + 1) * 60 && endOf(s) > hour * 60);
  const input = useMemo(() => hourScene(now, hour + 0.5), [now, hour]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setHour((h) => { if (h >= 22) { setPlaying(false); return h; } return h + 1; }), 1100);
    return () => clearInterval(timer);
  }, [playing]);
  return (
    <div className="hour-player">
      <Scene input={input} />
      <div className="hour-now">
        <WeatherGlyph hour={now} />
        <p className="hour-temp">{now ? `${Math.round(now.temp)}\u00b0` : ''}</p>
        <p><b className="mono">{pad(hour)}</b> {now && `${now.chance}% chance of rain${now.mm >= 0.1 ? `, ${now.mm.toFixed(1)} mm` : ''}`}<br />{stop ? `At ${stop.title}` : 'Between stops'}</p>
      </div>
      <div className="hour-controls">
        <button type="button" className="icon solid" aria-label={playing ? 'Pause' : 'Play the day'} onClick={() => { if (!playing && hour >= 22) setHour(6); setPlaying(!playing); }}>{playing ? <Pause weight="fill" /> : <Play weight="fill" />}</button>
        <label className="sr" htmlFor={`hour-${day.date}`}>Hour</label>
        <input id={`hour-${day.date}`} type="range" min={5} max={22} value={hour} aria-valuetext={pad(hour)} onChange={(e) => { setPlaying(false); setHour(Number(e.target.value)); }} />
      </div>
    </div>
  );
};
