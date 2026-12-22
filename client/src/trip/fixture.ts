import type { Activity, DemoScenario, ReplanChange, ReplanProposal, Trip, TripDay } from './types'

function activity(a: Activity): Activity {
  return a
}

const days: TripDay[] = [
  {
    day: 1,
    date: '2027-03-12',
    activities: [
      activity({
        id: 'a1',
        time: '09:30',
        title: 'Pastéis de Belém breakfast',
        description: 'Warm custard tarts straight from the oven before the queue builds.',
        category: 'Food',
        place: { name: 'Pastéis de Belém', address: 'Rua de Belém 84, Lisbon', lat: 38.6975, lon: -9.2032 },
        estimatedCost: 1200,
        actualCost: 1150,
        locked: false,
        source: 'ai',
      }),
      activity({
        id: 'a2',
        time: '11:30',
        title: 'Jerónimos Monastery',
        description: 'Manueline cloister and the nave, then a short walk along the riverfront.',
        category: 'Sightseeing',
        place: { name: 'Jerónimos Monastery', address: 'Praça do Império, Lisbon', lat: 38.6979, lon: -9.2063 },
        estimatedCost: 2400,
        actualCost: 1050,
        locked: true,
        source: 'ai',
      }),
    ],
  },
  {
    day: 2,
    date: '2027-03-13',
    activities: [
      activity({
        id: 'a3',
        time: '08:30',
        title: 'Train to Sintra and Pena Palace',
        description: 'Train from Rossio, then the park gates up to the palace terraces.',
        category: 'Sightseeing',
        place: { name: 'Pena Palace, Sintra', address: 'Estrada da Pena, Sintra', lat: 38.7876, lon: -9.3905 },
        estimatedCost: 5200,
        actualCost: 4400,
        locked: false,
        source: 'ai',
      }),
      activity({
        id: 'a4',
        time: '14:00',
        title: 'Quinta da Regaleira',
        description: 'Gardens, grotto and the initiation well. Mostly outdoors.',
        category: 'Sightseeing',
        place: { name: 'Quinta da Regaleira, Sintra', address: 'Rua Barbosa du Bocage, Sintra', lat: 38.7964, lon: -9.396 },
        estimatedCost: 2800,
        locked: false,
        source: 'ai',
      }),
    ],
  },
  {
    day: 3,
    date: '2027-03-14',
    activities: [
      activity({
        id: 'a5',
        time: '10:00',
        title: 'Tram 28 through Graça',
        description: 'Board at Martim Moniz and ride the hill route to Graça.',
        category: 'Sightseeing',
        place: { name: 'Martim Moniz tram stop', address: 'Largo Martim Moniz, Lisbon', lat: 38.7167, lon: -9.1333 },
        estimatedCost: 800,
        actualCost: 600,
        locked: false,
        source: 'ai',
      }),
      activity({
        id: 'a6',
        time: '13:00',
        title: 'Time Out Market lunch',
        description: 'Market stalls under one roof; pick two stalls and share.',
        category: 'Food',
        place: { name: 'Time Out Market', address: 'Av. 24 de Julho 49, Lisbon', lat: 38.7071, lon: -9.1459 },
        estimatedCost: 3200,
        actualCost: 3400,
        locked: false,
        source: 'ai',
      }),
      activity({
        id: 'a7',
        time: '16:30',
        title: 'Sunset at Senhora do Monte',
        description: 'The highest viewpoint in the city, ten minutes uphill from Graça.',
        category: 'Sightseeing',
        place: { name: 'Miradouro da Senhora do Monte', lat: 38.7192, lon: -9.1327 },
        estimatedCost: 0,
        locked: false,
        source: 'ai',
      }),
    ],
  },
  {
    day: 4,
    date: '2027-03-15',
    activities: [
      activity({
        id: 'a8',
        time: '09:00',
        title: 'Cascais coastal walk',
        description: 'Train to Cascais, then the seafront path toward Boca do Inferno.',
        category: 'Sightseeing',
        place: { name: 'Cascais marina', address: 'Cascais', lat: 38.6968, lon: -9.4207 },
        estimatedCost: 1800,
        actualCost: 1200,
        locked: false,
        source: 'ai',
      }),
      activity({
        id: 'a9',
        time: '12:30',
        title: 'Seafood lunch by the marina',
        description: 'Grilled fish and a jug of green wine looking over the boats.',
        category: 'Food',
        place: { name: 'Marina de Cascais', lat: 38.6926, lon: -9.4204 },
        estimatedCost: 4200,
        locked: false,
        source: 'ai',
      }),
    ],
  },
  {
    day: 5,
    date: '2027-03-16',
    activities: [
      activity({
        id: 'a10',
        time: '10:00',
        title: 'Souvenir shopping on Rua Augusta',
        description: 'Tiles, tinned fish and a pastel de nata for the road.',
        category: 'Shopping',
        place: { name: 'Rua Augusta, Baixa', address: 'Rua Augusta, Lisbon' },
        estimatedCost: 3000,
        actualCost: 1800,
        locked: false,
        source: 'ai',
      }),
      activity({
        id: 'a11',
        time: '13:00',
        title: 'Airport transfer',
        description: 'Metro to Aeroporto, about 25 minutes from Baixa.',
        category: 'Transport',
        place: { name: 'Lisbon Airport (LIS)', lat: 38.7742, lon: -9.1342 },
        estimatedCost: 1500,
        actualCost: 900,
        locked: false,
        source: 'ai',
      }),
    ],
  },
]

export const demoTrip: Trip = {
  id: 'sample-lisbon',
  title: 'Lisbon, 5 days',
  destination: { name: 'Lisbon', displayName: 'Lisbon, Portugal', lat: 38.7223, lon: -9.1393 },
  startDate: '2027-03-12',
  endDate: '2027-03-16',
  people: 2,
  budgetPerPerson: 40000,
  currency: 'INR',
  source: 'sample',
  days,
  budgetBreakdown: {
    totalBudget: 80000,
    categories: {
      Stay: 22000,
      Flights: 24000,
      Food: 7500,
      Sightseeing: 6000,
      Transport: 2500,
    },
  },
  photo: {
    commonsPage: 'https://commons.wikimedia.org/w/index.php?curid=58388136',
    imageUrl: '/photos/lisbon-panorama-1280.jpg',
    thumbUrl: '/photos/lisbon-panorama-1280.jpg',
    author: 'Mariordo (Mario Roberto Durán Ortiz)',
    authorUrl: 'https://commons.wikimedia.org/wiki/User:Mariordo',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  weather: {
    source: 'open-meteo',
    fetchedAt: '2027-03-10T09:10:00Z',
    timezone: 'Europe/Lisbon',
    days: [
      { date: '2027-03-12', precipitationMm: 0, probability: 10, tempMin: 11, tempMax: 17, weatherCode: 1 },
      { date: '2027-03-13', precipitationMm: 24, probability: 85, tempMin: 9, tempMax: 14, weatherCode: 63 },
      { date: '2027-03-14', precipitationMm: 0.4, probability: 20, tempMin: 10, tempMax: 16, weatherCode: 2 },
      { date: '2027-03-15', precipitationMm: 0, probability: 10, tempMin: 11, tempMax: 18, weatherCode: 1 },
      { date: '2027-03-16', precipitationMm: 0, probability: 5, tempMin: 12, tempMax: 19, weatherCode: 0 },
    ],
  },
}

const sintraSwap: ReplanChange[] = [
  {
    activityId: 'a3',
    day: 2,
    date: '2027-03-13',
    before: 'Train to Sintra and Pena Palace',
    after: 'Calouste Gulbenkian Museum',
    reason: 'Indoor for heavy rain',
    replacement: {
      title: 'Calouste Gulbenkian Museum',
      description: 'Indoor galleries and a covered garden walk; about 20 minutes by metro.',
      category: 'Sightseeing',
      place: { name: 'Calouste Gulbenkian Museum', address: 'Av. de Berna 45A, Lisbon', lat: 38.7369, lon: -9.154 },
    },
  },
  {
    activityId: 'a4',
    day: 2,
    date: '2027-03-13',
    before: 'Quinta da Regaleira',
    after: 'National Tile Museum',
    reason: 'Indoor for heavy rain',
    replacement: {
      title: 'National Tile Museum',
      description: 'Azulejo panels from the 15th century onward, inside a former convent.',
      category: 'Sightseeing',
      place: { name: 'National Tile Museum', address: 'Rua da Madre de Deus 4, Lisbon', lat: 38.7246, lon: -9.1146 },
    },
  },
]

export const demoScenarios: DemoScenario[] = [
  {
    id: 'rain-day-2',
    label: 'Rain on day 2',
    description: 'Heavy rain on 13 Mar; outdoor Sintra stops swapped for indoor Lisbon museums.',
    weatherDays: demoTrip.weather.days.map((d) =>
      d.date === '2027-03-13' ? { ...d, precipitationMm: 30, probability: 90, weatherCode: 65 } : d,
    ),
    changes: sintraSwap,
  },
]

// A real forecast is turned into a proposal only when it shows rain on a day
// the plan keeps outdoors. No rain, no proposal.
export function realReplanProposal(forecast: Trip['weather']): ReplanProposal | null {
  const rainyDay = forecast.days.find(
    (d) => d.date === '2027-03-13' && (d.precipitationMm >= 5 || d.probability >= 60),
  )
  if (!rainyDay) return null
  return { forecastSource: 'open-meteo', weatherDays: forecast.days, changes: sintraSwap }
}

export type SliceState = 'ready' | 'loading' | 'error' | 'empty' | 'nophoto' | 'calm'

export function readSliceState(search: string): SliceState {
  const value = new URLSearchParams(search).get('state')
  if (value === 'loading' || value === 'error' || value === 'empty' || value === 'nophoto' || value === 'calm') {
    return value
  }
  return 'ready'
}

function cloneTrip(): Trip {
  return structuredClone(demoTrip)
}

// Small async fixture loader. The state comes from the URL query (`?state=`),
// so every slice state can be opened without a debug panel on the page.
export async function loadTripSlice(state: SliceState, signal?: AbortSignal): Promise<Trip> {
  if (state === 'loading') {
    return new Promise<Trip>((_, reject) => {
      signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    })
  }
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, 600)
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })
  if (state === 'error') {
    throw new Error('Could not load this trip.')
  }
  const trip = cloneTrip()
  if (state === 'empty') {
    trip.days = trip.days.map((d) => ({ ...d, activities: [] }))
  }
  if (state === 'nophoto') {
    trip.photo = null
  }
  if (state === 'calm') {
    trip.weather = {
      ...trip.weather,
      days: trip.weather.days.map((d) => ({
        ...d,
        precipitationMm: 0,
        probability: Math.min(d.probability, 15),
        weatherCode: 1,
      })),
    }
  }
  return trip
}
