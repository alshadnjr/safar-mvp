import type { Forecast, TripDay, WeatherDay } from './types'

// Precipitation or a high chance of it is what the warning band is for.
// Anything below this is reported as "Forecast looks calm".
const RAIN_MM = 5
const RAIN_PROBABILITY = 60

export function getRainDay(forecast: Forecast, tripDays: TripDay[]): { weather: WeatherDay; tripDay: TripDay } | null {
  let worst: { weather: WeatherDay; tripDay: TripDay } | null = null
  for (const weather of forecast.days) {
    const rainy = weather.precipitationMm >= RAIN_MM || weather.probability >= RAIN_PROBABILITY
    if (!rainy) continue
    const tripDay = tripDays.find((d) => d.date === weather.date)
    if (!tripDay) continue
    if (!worst || weather.precipitationMm > worst.weather.precipitationMm) {
      worst = { weather, tripDay }
    }
  }
  return worst
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear'
  if (code === 1) return 'Mainly clear'
  if (code === 2) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code === 45 || code === 48) return 'Fog'
  if (code >= 51 && code <= 57) return 'Drizzle'
  if (code >= 61 && code <= 67) return 'Rain'
  if (code >= 71 && code <= 77) return 'Snow'
  if (code >= 80 && code <= 82) return 'Showers'
  if (code >= 95) return 'Thunderstorm'
  return 'Mixed'
}
