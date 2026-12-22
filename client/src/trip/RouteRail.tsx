import { Warning } from '@phosphor-icons/react'
import type { TripDay } from './types'
import { formatShortDate } from './format'

interface RouteRailProps {
  days: TripDay[]
  selectedDay: number
  onSelect: (day: number) => void
  rainyDay: number | null
  ready: boolean
}

export default function RouteRail({ days, selectedDay, onSelect, rainyDay, ready }: RouteRailProps) {
  const count = days.length
  if (count === 0) return null
  const firstX = 50 / count
  const lastX = 100 - firstX
  const points = days.map((_, i) => `${firstX + ((lastX - firstX) * i) / Math.max(count - 1, 1)},2`).join(' ')
  const summary =
    `Route with ${count} day stops. ` +
    days
      .map((d) => `Day ${d.day}${d.day === rainyDay ? ', rain warning' : ''}`)
      .join('; ') +
    '.'

  return (
    <nav className={`rail${ready ? ' is-ready' : ''}`} aria-label="Trip days">
      <svg className="rail-line" viewBox="0 0 100 4" preserveAspectRatio="none" role="img" aria-label={summary}>
        <polyline className="rail-track" points={points} pathLength={1} />
        <polyline className="rail-progress" points={points} pathLength={1} />
      </svg>
      <ol className="rail-stops">
        {days.map((d) => {
          const selected = d.day === selectedDay
          const rainy = d.day === rainyDay
          return (
            <li key={d.day} className="rail-stop">
              <button
                type="button"
                className={`rail-btn${selected ? ' is-selected' : ''}${rainy ? ' is-rainy' : ''}`}
                aria-pressed={selected}
                onClick={() => onSelect(d.day)}
              >
                <span className="rail-marker">
                  <span className="rail-num" aria-hidden="true">{String(d.day).padStart(2, '0')}</span>
                  {rainy && (
                    <span className="rail-warn" aria-hidden="true">
                      <Warning size={12} weight="fill" />
                    </span>
                  )}
                </span>
                <span className="rail-label">Day {d.day}</span>
                <span className="sr-only">
                  , {formatShortDate(d.date)}
                  {rainy ? ', rain warning' : ''}, {d.activities.length}{' '}
                  {d.activities.length === 1 ? 'activity' : 'activities'}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
