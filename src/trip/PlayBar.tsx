import { Pause, Play } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isWet } from '../../shared/rain';
import { endOf, toClock, toMinutes } from '../../shared/time';
import type { DayForecast, Point, RouteLeg, Stop } from '../../shared/types';
import { calm } from '../lib/motion';
import { WeatherGlyph } from '../ui/WeatherGlyph';
import { momentAt, type Moment } from './journey';

/** Runs the plan against the clock so you can watch the day happen on the map. */
export const usePlayback = (stops: (Stop & Point)[], legs: RouteLeg[]) => {
  const first = stops[0];
  const last = stops.at(-1);
  const start = first ? toMinutes(first.start) : 0;
  const end = last ? endOf(last) : 0;
  const [minute, setMinute] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const clock = useRef(start);
  useEffect(() => {
    if (!playing) return;
    if (calm()) {
      // Whole steps instead of a glide.
      const timer = setInterval(() => { clock.current = Math.min(end, clock.current + 30); setMinute(clock.current); if (clock.current >= end) setPlaying(false); }, 900);
      return () => clearInterval(timer);
    }
    let frame = 0;
    let before = performance.now();
    const run = (now: number): void => {
      const travelling = momentAt(clock.current, stops, legs)?.travelling;
      // Visits pass quickly and drives slowly, because the drives are what you came to see.
      clock.current = Math.min(end, clock.current + ((now - before) / 1000) * (travelling ? 9 : 55));
      before = now;
      setMinute(clock.current);
      if (clock.current >= end) setPlaying(false);
      else frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [playing, end, stops, legs]);
  const moment = useMemo(() => (minute === null ? null : momentAt(minute, stops, legs)), [minute, stops, legs]);
  return {
    start, end, minute, playing, moment,
    seek: (m: number) => { clock.current = m; setPlaying(false); setMinute(m); },
    toggle: () => { if (!playing && (minute === null || minute >= end)) { clock.current = start; setMinute(start); } setPlaying(!playing); },
  };
};

export const PlayBar = ({ play, stops, forecast }: { play: ReturnType<typeof usePlayback>; stops: Stop[]; forecast?: DayForecast | undefined }) => {
  const minute = play.minute ?? play.start;
  const hour = forecast?.hours.find((h) => h.hour === Math.floor(minute / 60));
  const text = (m: Moment | null): string => {
    if (!m) return 'Watch the day play out along the route';
    return m.travelling ? `Driving to ${stops[m.stop + 1]?.title ?? 'the next stop'}` : `At ${stops[m.stop]?.title ?? ''}`;
  };
  return (
    <div className="play-bar">
      <button type="button" className="icon solid" onClick={play.toggle} aria-label={play.playing ? 'Pause' : 'Play the day'}>{play.playing ? <Pause weight="fill" /> : <Play weight="fill" />}</button>
      <div className="play-text"><b className="mono">{toClock(minute)}</b><span>{text(play.moment)}{play.moment && hour && isWet(hour) ? ', in the rain' : ''}</span></div>
      {hour && <WeatherGlyph hour={hour} />}
      <input type="range" min={play.start} max={play.end} step={5} value={Math.round(minute)} aria-label="Time of day" aria-valuetext={toClock(minute)} onChange={(e) => play.seek(Number(e.target.value))} />
    </div>
  );
};
