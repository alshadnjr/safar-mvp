import { useState } from 'react'
import { Flask, Warning } from '@phosphor-icons/react'
import type { ReplanProposal, Trip } from './types'
import { demoScenarios, realReplanProposal } from './fixture'
import { formatDayMonth, formatFetchedAt, formatShortDate } from './format'
import { getRainDay } from './weather'

interface WeatherStripProps {
  trip: Trip
  onReviewReplan: (proposal: ReplanProposal) => void
}

export default function WeatherStrip({ trip, onReviewReplan }: WeatherStripProps) {
  const [demoOpen, setDemoOpen] = useState(false)
  const rain = getRainDay(trip.weather, trip.days)
  const realProposal = realReplanProposal(trip.weather)
  const fetched = formatFetchedAt(trip.weather.fetchedAt, trip.weather.timezone)
  const isSample = trip.weather.source === 'sample'

  return (
    <section className="weather" aria-labelledby="weather-heading">
      <h2 id="weather-heading" className="eyebrow">
        Weather
      </h2>

      {isSample && (
        <p className="source-tag">
          <span className="chip">Sample forecast</span> Made-up weather for this sample trip, not a real forecast.
        </p>
      )}

      {rain ? (
        <div className="band band-warning">
          <Warning size={18} weight="fill" aria-hidden="true" />
          <div>
            <p className="band-title">
              Rain, {Math.round(rain.weather.precipitationMm)} mm on {formatShortDate(rain.weather.date)}
            </p>
            <p className="band-body">
              Day {rain.tripDay.day}: {rain.weather.probability}% chance, {Math.round(rain.weather.tempMin)}–
              {Math.round(rain.weather.tempMax)} °C.
            </p>
            {realProposal && (
              <button type="button" className="btn btn-primary" onClick={() => onReviewReplan(realProposal)}>
                Review replan
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="band band-calm">
          <p className="band-title">Forecast looks calm</p>
          <p className="band-body">No rain expected {formatTripSpan(trip)}.</p>
        </div>
      )}

      <p className="weather-fetched">
        {isSample
          ? `Sample forecast: made-up weather, not a real Open-Meteo forecast. Times shown in ${trip.weather.timezone.replace('Europe/', '')} time.`
          : `Open-Meteo forecast fetched ${fetched} (${trip.weather.timezone.replace('Europe/', '')} time).`}
      </p>

      {!demoOpen ? (
        <button type="button" className="btn btn-quiet" aria-expanded={false} onClick={() => setDemoOpen(true)}>
          <Flask size={18} aria-hidden="true" />
          See replanning with a demo forecast
        </button>
      ) : (
        <div className="demo-panel" role="group" aria-labelledby="demo-heading">
          <p id="demo-heading" className="demo-label">
            <Flask size={16} aria-hidden="true" /> Demo forecast: sample data, not real weather
          </p>
          <p className="band-body">
            Switches the weather to a made-up scenario so replanning can be shown when the sample forecast is calm.
            Nothing here is a real forecast.
          </p>
          {demoScenarios.map((scenario) => (
            <div key={scenario.id} className="demo-scenario">
              <p className="demo-scenario-title">{scenario.label}</p>
              <p className="band-body">{scenario.description}</p>
              <p className="demo-days">
                {scenario.weatherDays.map((d) => (
                  <span key={d.date}>
                    {formatDayMonth(d.date)}: {Math.round(d.precipitationMm)} mm
                  </span>
                ))}
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  onReviewReplan({
                    forecastSource: 'demo',
                    scenarioId: scenario.id,
                    weatherDays: scenario.weatherDays,
                    changes: scenario.changes,
                  })
                }
              >
                Preview demo replan
              </button>
            </div>
          ))}
          <button type="button" className="btn btn-quiet" onClick={() => setDemoOpen(false)}>
            Turn off demo forecast
          </button>
        </div>
      )}
    </section>
  )
}

function formatTripSpan(trip: Trip): string {
  return `${formatDayMonth(trip.startDate)}–${formatDayMonth(trip.endDate)}`
}
