import { z } from 'zod';
import { addDays, daysBetween } from '../../shared/time.js';
import type { DayForecast, ForecastResponse, Point } from '../../shared/types.js';
import { createCache, fetchJson } from '../upstream.js';

const cache = createCache<ForecastResponse>(30 * 60_000);
/** Open-Meteo forecasts 16 days, today included. */
const REACH = 15;

const num = z.array(z.number().nullable());
const schema = z.object({ hourly: z.object({ time: z.array(z.string()), temperature_2m: num, precipitation_probability: num, precipitation: num, weather_code: num, cloud_cover: num }) });

export const getForecast = (point: Point, from: string, count: number, today = new Date().toISOString().slice(0, 10)): Promise<ForecastResponse> =>
  cache(`${point.lat.toFixed(2)},${point.lon.toFixed(2)},${from},${count},${today}`, async () => {
    const dates = Array.from({ length: count }, (_, i) => addDays(from, i));
    // One day of slack each side, because the server clock is UTC and the trip is not.
    const covered = dates.filter((d) => daysBetween(today, d) >= -1 && daysBetween(today, d) <= REACH - 1);
    const fetchedAt = new Date().toISOString();
    const first = covered[0];
    const last = covered[covered.length - 1];
    if (!first || !last) return { days: [], missing: dates, fetchedAt };

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lon}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,cloud_cover&timezone=auto&start_date=${first}&end_date=${last}`;
    const { hourly } = schema.parse(await fetchJson('Open-Meteo', url));
    const byDate = new Map<string, DayForecast>();
    hourly.time.forEach((time, i) => {
      const [date = '', clock = ''] = time.split('T');
      const chance = hourly.precipitation_probability[i];
      const mm = hourly.precipitation[i];
      const temp = hourly.temperature_2m[i];
      if (chance == null || mm == null || temp == null) return;
      const day = byDate.get(date) ?? { date, hours: [] };
      day.hours.push({ hour: Number(clock.slice(0, 2)), chance, mm, temp, thunder: (hourly.weather_code[i] ?? 0) >= 95, cloud: hourly.cloud_cover[i] ?? 0 });
      byDate.set(date, day);
    });
    const days = dates.flatMap((d) => byDate.get(d) ?? []);
    return { days, missing: dates.filter((d) => !byDate.has(d)), fetchedAt };
  });
