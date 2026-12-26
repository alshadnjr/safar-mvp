import { isWet } from '../../shared/rain';
import type { DayForecast, HourForecast } from '../../shared/types';

type Look = 'sun' | 'cloud' | 'rain' | 'storm';
export const LOOK_NAME: Record<Look, string> = { sun: 'Mostly clear', cloud: 'Cloudy', rain: 'Rain', storm: 'Thunderstorms' };
export const lookOf = (hours: HourForecast[]): Look => hours.some((h) => h.thunder) ? 'storm' : hours.some(isWet) ? 'rain' : hours.reduce((n, h) => n + h.cloud, 0) / Math.max(1, hours.length) > 60 ? 'cloud' : 'sun';

/** Small moving picture of the day between 8 and 20. */
export const WeatherGlyph = ({ forecast, hour }: { forecast?: DayForecast | undefined; hour?: HourForecast | undefined }) => {
  const hours = hour ? [hour] : forecast?.hours.filter((h) => h.hour >= 8 && h.hour < 20) ?? [];
  if (!hours.length) return null;
  const look = lookOf(hours);
  return (
    <svg className={`glyph ${look}`} viewBox="0 0 48 40" width="42" height="35" role="img" aria-label={LOOK_NAME[look]}>
      {look === 'sun' && <g className="glyph-sun"><circle cx="24" cy="20" r="8" /><g className="rays">{Array.from({ length: 8 }, (_, i) => <path key={i} d="M24 6v-4" transform={`rotate(${i * 45} 24 20)`} />)}</g></g>}
      {look !== 'sun' && <path className="glyph-cloud" d="M13 26a7 7 0 0 1 0-14 10 10 0 0 1 19-2 8 8 0 0 1 3 16Z" />}
      {(look === 'rain' || look === 'storm') && <g className="glyph-rain"><path d="M16 30l-2 5" /><path d="M24 30l-2 5" /><path d="M32 30l-2 5" /></g>}
      {look === 'storm' && <path className="glyph-bolt" d="M26 18l-5 8h5l-2 7" />}
    </svg>
  );
};
