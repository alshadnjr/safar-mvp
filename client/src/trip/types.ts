export type CurrencyCode = 'INR' | 'USD'

export type ActivityCategory = 'Food' | 'Sightseeing' | 'Transport' | 'Shopping' | 'Stay'

export type ActivitySource = 'ai' | 'sample' | 'user' | 'replan'

export interface Place {
  name: string
  address?: string
  lat?: number
  lon?: number
}

export interface Activity {
  id: string
  time?: string
  title: string
  description: string
  category: ActivityCategory
  place: Place
  estimatedCost: number
  actualCost?: number
  locked: boolean
  source: ActivitySource
}

export interface TripDay {
  day: number
  date: string
  activities: Activity[]
}

export interface TripPhoto {
  commonsPage: string
  imageUrl: string
  thumbUrl: string
  author: string
  authorUrl: string
  licence: string
  licenceUrl: string
}

export interface WeatherDay {
  date: string
  precipitationMm: number
  probability: number
  tempMin: number
  tempMax: number
  weatherCode: number
}

export type ForecastSource = 'open-meteo' | 'sample' | 'demo'

export interface Forecast {
  source: Exclude<ForecastSource, 'demo'>
  fetchedAt: string
  timezone: string
  days: WeatherDay[]
}

export interface DemoScenario {
  id: string
  label: string
  description: string
  weatherDays: WeatherDay[]
  changes: ReplanChange[]
}

export interface ReplanChange {
  activityId: string
  day: number
  date: string
  before: string
  after: string
  reason: string
  replacement: {
    title: string
    description: string
    category: ActivityCategory
    place: Place
  }
}

export interface Trip {
  id: string
  title: string
  destination: { name: string; displayName: string; lat?: number; lon?: number }
  startDate: string
  endDate: string
  people: number
  budgetPerPerson: number
  currency: CurrencyCode
  source: 'ai' | 'sample'
  days: TripDay[]
  budgetBreakdown: { totalBudget: number; categories: Record<string, number> }
  photo: TripPhoto | null
  weather: Forecast
}

export interface ReplanProposal {
  forecastSource: ForecastSource
  scenarioId?: string
  weatherDays: WeatherDay[]
  changes: ReplanChange[]
}

export interface ReplanHistoryEntry {
  forecastSource: ForecastSource
  scenarioId?: string
  acceptedAt: string
  summary: string[]
}
