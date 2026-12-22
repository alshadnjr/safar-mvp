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

// WMO weather interpretation codes, as documented by Open-Meteo.
const WMO_TEXT: Record<number, string> = {
  0: 'Clear',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Slight showers',
  81: 'Moderate showers',
  82: 'Violent showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
}

export function describeWeatherCode(code: number): string {
  return WMO_TEXT[code] ?? 'Mixed'
}
