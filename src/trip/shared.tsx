import type { useForecast, usePlaces } from '../lib/api';
import { atRisk } from '../../shared/rain';
import { formatDate } from '../../shared/time';
import type { DayForecast, Place, Trip } from '../../shared/types';
import { DayStrip, spanOf } from '../ui/DayStrip';
import { WeatherGlyph } from '../ui/WeatherGlyph';

export interface TabProps {
  trip: Trip;
  dayIndex: number;
  setDayIndex: (index: number) => void;
  forecast: DayForecast[];
  forecastQuery: ReturnType<typeof useForecast>;
  places: Place[];
  placesQuery: ReturnType<typeof usePlaces>;
}

export const DayPicker = ({ trip, dayIndex, setDayIndex, forecast }: Pick<TabProps, 'trip' | 'dayIndex' | 'setDayIndex' | 'forecast'>) => {
  const span = spanOf(trip.days);
  return (
    <div className="day-picker" role="group" aria-label="Day">
      {trip.days.map((d, i) => {
        const f = forecast.find((x) => x.date === d.date);
        const n = atRisk(d, f).length;
        return (
          <button key={d.date} type="button" aria-pressed={i === dayIndex} onClick={() => setDayIndex(i)}>
            <span className="day-top"><span className="day-name"><b>Day {i + 1}</b> {formatDate(d.date)}</span><WeatherGlyph forecast={f} /></span>
            <DayStrip day={d} forecast={f} size="mini" span={span} />
            {n > 0 && <span className="day-risk">{n} at risk</span>}
          </button>
        );
      })}
    </div>
  );
};
