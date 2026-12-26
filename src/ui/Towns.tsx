import { useMemo } from 'react';
import { isWet } from '../../shared/rain';
import { localToday } from '../../shared/time';
import type { DayForecast, Destination } from '../../shared/types';
import { api, useQuery } from '../lib/api';
import { FEATURED } from '../lib/featured';
import { sized } from './Photo';
import { WeatherGlyph } from './WeatherGlyph';

const pad = (n: number): string => `${String(n).padStart(2, '0')}:00`;
/** Daytime only, because that is when people are out. */
export const dayInWords = (day: DayForecast): { text: string; wetHours: number } => {
  const hours = day.hours.filter((h) => h.hour >= 7 && h.hour < 21);
  const wet = hours.filter(isWet);
  if (!hours.length) return { text: '', wetHours: 99 };
  const high = `Up to ${Math.round(Math.max(...hours.map((h) => h.temp)))}\u00b0`;
  const first = wet[0]?.hour ?? 0;
  const last = (wet.at(-1)?.hour ?? 0) + 1;
  return { wetHours: wet.length, text: !wet.length ? `${high}, dry all day` : wet.length === last - first ? `${high}, rain ${pad(first)} to ${pad(last)}` : `${high}, showers from ${pad(first)}` };
};

/** Towns as large photos with today's forecast, driest first. */
export const Towns = ({ onPick }: { onPick: (d: Destination) => void }) => {
  const today = localToday();
  const { data } = useQuery(`towns ${today}`, () => Promise.all(FEATURED.map((f) => api.forecast(f, today, 1).then((r) => r.days[0], () => undefined))));
  const towns = useMemo(() => FEATURED.map((town, i) => ({ town, day: data?.[i] })).map((x) => ({ ...x, words: x.day ? dayInWords(x.day) : undefined })).sort((a, b) => (a.words?.wetHours ?? 99) - (b.words?.wetHours ?? 99)), [data]);
  return (
    <ul className="towns">
      {towns.map(({ town, day, words }) => (
        <li key={town.name}>
          <button type="button" onClick={() => onPick({ name: town.name, region: town.region, lat: town.lat, lon: town.lon })}>
            <img src={sized(town.photo, 960)} alt="" width={town.photo.width} height={town.photo.height} loading="lazy" />
            <span className="town-text"><b>{town.name}</b><span>{words?.text || town.region}</span></span>
            {day && <WeatherGlyph forecast={day} />}
          </button>
        </li>
      ))}
    </ul>
  );
};
