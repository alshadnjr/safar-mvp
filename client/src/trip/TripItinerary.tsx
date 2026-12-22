import { useCallback, useEffect, useState } from 'react'
import { ArrowClockwise, Lock, MapPin, Moon, Sun, Warning } from '@phosphor-icons/react'
import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './trip.css'
import type { ReplanHistoryEntry, ReplanProposal, Trip, TripDay } from './types'
import { loadTripSlice, readSliceState } from './fixture'
import { formatFetchedAt, formatMoney, formatShortDate, formatTripDates } from './format'
import { getRainDay } from './weather'
import RouteRail from './RouteRail'
import TripPhoto from './TripPhoto'
import WeatherStrip from './WeatherStrip'
import TripMap from './TripMap'
import BudgetPanel from './BudgetPanel'
import ReplanSheet from './ReplanSheet'

type Status = 'loading' | 'error' | 'ready'
type Tab = 'timeline' | 'map' | 'budget'
type Theme = 'light' | 'dark'

const THEME_KEY = 'safar-theme'

function useTheme() {
  const [theme, setTheme] = useState<Theme | null>(() => {
    const stored = window.localStorage.getItem(THEME_KEY)
    return stored === 'light' || stored === 'dark' ? stored : null
  })
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )

  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme
    else delete document.documentElement.dataset.theme
  }, [theme])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const resolved: Theme = theme ?? (systemDark ? 'dark' : 'light')
  const toggle = useCallback(() => {
    const next: Theme = resolved === 'dark' ? 'light' : 'dark'
    window.localStorage.setItem(THEME_KEY, next)
    setTheme(next)
  }, [resolved])

  return { resolved, toggle }
}

function applyProposal(days: TripDay[], proposal: ReplanProposal): TripDay[] {
  const changes = new Map(proposal.changes.map((c) => [c.activityId, c]))
  return days.map((d) => ({
    ...d,
    activities: d.activities.map((a) => {
      const change = changes.get(a.id)
      if (!change || a.locked) return a
      return {
        ...a,
        title: change.replacement.title,
        description: change.replacement.description,
        category: change.replacement.category,
        place: change.replacement.place,
        source: 'replan' as const,
      }
    }),
  }))
}

export default function TripItinerary() {
  const { resolved: theme, toggle: toggleTheme } = useTheme()
  const [status, setStatus] = useState<Status>('loading')
  const [attempt, setAttempt] = useState(0)
  const [trip, setTrip] = useState<Trip | null>(null)
  const [selectedDay, setSelectedDay] = useState(1)
  const [tab, setTab] = useState<Tab>('timeline')
  const [proposal, setProposal] = useState<ReplanProposal | null>(null)
  const [history, setHistory] = useState<ReplanHistoryEntry[]>([])
  const [undoData, setUndoData] = useState<{ days: TripDay[]; history: ReplanHistoryEntry[] } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    setTrip(null)
    const state = readSliceState(window.location.search)
    loadTripSlice(state, controller.signal)
      .then((loaded) => {
        setTrip(loaded)
        setHistory([])
        setUndoData(null)
        const rain = getRainDay(loaded.weather, loaded.days)
        setSelectedDay(rain?.tripDay.day ?? loaded.days[0]?.day ?? 1)
        setStatus('ready')
        setAnnouncement(
          rain
            ? `${loaded.title} loaded. Rain forecast on day ${rain.tripDay.day}.`
            : `${loaded.title} loaded.`,
        )
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setStatus('error')
        setAnnouncement('Could not load this trip.')
      })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const day = trip?.days.find((d) => d.day === selectedDay) ?? null
  const rainInfo = trip ? getRainDay(trip.weather, trip.days) : null
  const rainyDay = rainInfo?.tripDay.day ?? null

  function handleSelectDay(dayNumber: number) {
    setSelectedDay(dayNumber)
    setAnnouncement(`Day ${dayNumber} selected.`)
  }

  function handleAccept(next: ReplanProposal) {
    if (!trip) return
    setUndoData({ days: structuredClone(trip.days), history: [...history] })
    const nextDays = applyProposal(trip.days, next)
    setTrip({ ...trip, days: nextDays })
    const entry: ReplanHistoryEntry = {
      forecastSource: next.forecastSource,
      scenarioId: next.scenarioId,
      acceptedAt: new Date().toISOString(),
      summary: next.changes.map((c) => `${c.before} → ${c.after}`),
    }
    setHistory((h) => [...h, entry])
    setProposal(null)
    setSelectedDay(next.changes[0]?.day ?? selectedDay)
    const message =
      next.forecastSource === 'demo'
        ? 'Replan accepted using a demo forecast.'
        : next.forecastSource === 'sample'
          ? 'Replan accepted using the sample forecast.'
          : 'Replan accepted.'
    setToast(message)
    setAnnouncement(`${message} You can undo.`)
  }

  function handleUndo() {
    if (!trip || !undoData) return
    setTrip({ ...trip, days: undoData.days })
    setHistory(undoData.history)
    setUndoData(null)
    setToast('Replan undone.')
    setAnnouncement('Replan undone. The earlier plan is back.')
  }

  const nextThemeLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'

  return (
    <div className="trip-app">
      <a className="skip-link" href="#trip-main">
        Skip to itinerary
      </a>

      <div className="topbar">
        <span className="brand">Safar</span>
        <nav className="crumb" aria-label="Breadcrumb">
          <span>My Trips</span>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">
            {trip ? `${trip.destination.name}, ${formatTripDates(trip.startDate, trip.endDate)}` : 'Trip'}
          </span>
        </nav>
        <button type="button" className="icon-btn" aria-label={nextThemeLabel} title={nextThemeLabel} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
        </button>
      </div>

      <main id="trip-main" className="trip-main" aria-busy={status === 'loading'}>
        {status === 'loading' && (
          <div className="skeleton" role="status" aria-label="Loading trip">
            <div className="sk sk-photo" />
            <div className="sk sk-rail" />
            <div className="sk-grid">
              <div className="sk sk-block" />
              <div className="sk sk-block sk-tall" />
              <div className="sk sk-block" />
            </div>
            <p className="sk-label">Loading trip…</p>
          </div>
        )}

        {status === 'error' && (
          <div className="error-card" role="alert">
            <h1>Could not load this trip</h1>
            <p>Check your connection and try again. Nothing in your plan has changed.</p>
            <button type="button" className="btn btn-primary" onClick={() => setAttempt((n) => n + 1)}>
              <ArrowClockwise size={18} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && trip && (
          <>
            <TripPhoto trip={trip} />

            <div className="trip-grid" data-tab={tab}>
              <aside className="panel panel-rail" aria-label="Weather and trip notes">
                <WeatherStrip trip={trip} onReviewReplan={setProposal} />
                <section className="notes" aria-labelledby="notes-heading">
                  <h2 id="notes-heading" className="eyebrow">
                    Trip notes
                  </h2>
                  {trip.source === 'sample' && (
                    <p className="source-tag">
                      <span className="chip">Sample plan</span> Itinerary and costs are sample data for this slice.
                    </p>
                  )}
                  {history.length === 0 ? (
                    <p className="band-body">No replans accepted yet.</p>
                  ) : (
                    <ul className="history">
                      {history.map((h, i) => (
                        <li key={`${h.acceptedAt}-${i}`}>
                          <span className={`chip ${h.forecastSource === 'demo' ? 'chip-demo' : ''}`}>
                            {h.forecastSource === 'demo'
                              ? 'Demo forecast: not real weather'
                              : h.forecastSource === 'sample'
                                ? 'Sample forecast'
                                : 'Real forecast'}
                          </span>
                          <span className="history-time">
                            Accepted {formatFetchedAt(h.acceptedAt, trip.weather.timezone)} (
                            {trip.weather.timezone.replace('Europe/', '')} time)
                          </span>
                          <ul className="history-summary">
                            {h.summary.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </aside>

              <RouteRail
                days={trip.days}
                selectedDay={selectedDay}
                onSelect={handleSelectDay}
                rainyDay={rainyDay}
                ready={status === 'ready'}
              />

              <div className="tabs" role="tablist" aria-label="Trip sections">
                {(
                  [
                    ['timeline', 'Timeline'],
                    ['map', 'Map'],
                    ['budget', 'Budget'],
                  ] as [Tab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`tab-${id}`}
                    aria-selected={tab === id}
                    aria-controls={`panel-${id}`}
                    className={`tab${tab === id ? ' is-active' : ''}`}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <section
                id="panel-timeline"
                className="panel panel-timeline"
                role="tabpanel"
                aria-labelledby="tab-timeline"
                data-mobile-hidden={tab !== 'timeline'}
              >
                {day ? (
                  <>
                    <div className="day-head">
                      <h2>Day {day.day}</h2>
                      <span className="date-chip">{formatShortDate(day.date)}</span>
                    </div>
                    {rainyDay === day.day && (
                      <p className="rain-note">
                        <Warning size={16} weight="fill" aria-hidden="true" />
                        Rain forecast this day. Outdoor stops may need replanning.
                      </p>
                    )}
                    {day.activities.length === 0 ? (
                      <div className="empty-day">
                        <svg viewBox="0 0 120 40" aria-hidden="true" className="empty-line">
                          <line x1="10" y1="20" x2="110" y2="20" pathLength={1} />
                          <circle cx="10" cy="20" r="4" />
                          <circle cx="110" cy="20" r="4" />
                        </svg>
                        <p className="empty-title">Nothing planned for Day {day.day} yet</p>
                        <p className="band-body">Activities you add will appear here along the day route.</p>
                      </div>
                    ) : (
                      <ol className="stops">
                        {day.activities.map((a) => (
                          <li key={a.id} className={`stop-card${a.source === 'replan' ? ' is-replanned' : ''}`}>
                            <span className="stop-time mono">{a.time ?? 'Any time'}</span>
                            <div className="stop-body">
                              <h3>{a.title}</h3>
                              <p className="stop-place">
                                <MapPin size={16} aria-hidden="true" />
                                <span>{a.place.name}</span>
                                {typeof a.place.lat !== 'number' && (
                                  <span className="no-coords"> · coordinates not set</span>
                                )}
                              </p>
                              <p className="stop-desc">{a.description}</p>
                              <p className="stop-meta">
                                <span className="chip">{a.category}</span>
                                <span className="mono">Est {formatMoney(a.estimatedCost, trip.currency)}</span>
                                {typeof a.actualCost === 'number' && (
                                  <span className="mono">Actual {formatMoney(a.actualCost, trip.currency)}</span>
                                )}
                                {a.locked && (
                                  <span className="chip chip-lock">
                                    <Lock size={14} aria-hidden="true" /> Locked
                                  </span>
                                )}
                                {a.source === 'replan' && <span className="chip chip-replan">Updated by replan</span>}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </>
                ) : (
                  <div className="empty-day">
                    <p className="empty-title">No days in this trip yet</p>
                  </div>
                )}
              </section>

              <section
                id="panel-map"
                className="panel panel-map"
                role="tabpanel"
                aria-labelledby="tab-map"
                data-mobile-hidden={tab !== 'map'}
              >
                <h2 className="eyebrow">Map</h2>
                <TripMap trip={trip} selectedDay={selectedDay} />
                <p className="map-hint">Approx. route: dashed between days, solid for the selected day.</p>
              </section>

              <section
                id="panel-budget"
                className="panel panel-budget"
                role="tabpanel"
                aria-labelledby="tab-budget"
                data-mobile-hidden={tab !== 'budget'}
              >
                <BudgetPanel trip={trip} />
              </section>
            </div>
          </>
        )}
      </main>

      {proposal && trip && (
        <ReplanSheet
          proposal={proposal}
          forecastFetchedAt={trip.weather.fetchedAt}
          timezone={trip.weather.timezone}
          onAccept={handleAccept}
          onClose={() => setProposal(null)}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          {undoData && (
            <button type="button" className="btn btn-quiet toast-undo" onClick={handleUndo}>
              Undo
            </button>
          )}
        </div>
      )}

      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
    </div>
  )
}
