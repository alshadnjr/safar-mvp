import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Activity, Trip } from './types'

interface TripMapProps {
  trip: Trip
  selectedDay: number
}

interface LocatedStop {
  activity: Activity
  day: number
  lat: number
  lon: number
}

function collectStops(trip: Trip): LocatedStop[] {
  const stops: LocatedStop[] = []
  for (const d of trip.days) {
    for (const a of d.activities) {
      if (typeof a.place.lat === 'number' && typeof a.place.lon === 'number') {
        stops.push({ activity: a, day: d.day, lat: a.place.lat, lon: a.place.lon })
      }
    }
  }
  return stops
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function FitRoute({ stops, fitRequest, pointsKey }: { stops: LocatedStop[]; fitRequest: number; pointsKey: string }) {
  const map = useMap()

  useEffect(() => {
    if (stops.length === 0) return
    const bounds = L.latLngBounds(stops.map((s) => [s.lat, s.lon] as [number, number]))
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 13, animate: !prefersReducedMotion() })
    // stops is derived from pointsKey; refit only when the stop set or the button changes.
  }, [map, pointsKey, fitRequest])

  return null
}

function KeepSized() {
  const map = useMap()
  useEffect(() => {
    const el = map.getContainer()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(el)
    return () => observer.disconnect()
  }, [map])
  return null
}

export default function TripMap({ trip, selectedDay }: TripMapProps) {
  const stops = useMemo(() => collectStops(trip), [trip])
  const pointsKey = useMemo(() => stops.map((s) => `${s.lat},${s.lon}`).join('|'), [stops])
  const [tilesLoaded, setTilesLoaded] = useState(false)
  const [tileError, setTileError] = useState(false)
  const [fitRequest, setFitRequest] = useState(0)

  if (stops.length === 0) {
    return (
      <div className="map-empty">
        <svg viewBox="0 0 120 40" aria-hidden="true" className="map-empty-line">
          <polyline points="8,30 38,14 66,26 94,10 114,20" pathLength={1} />
          <circle cx="8" cy="30" r="4" />
          <circle cx="38" cy="14" r="4" />
          <circle cx="66" cy="26" r="4" />
          <circle cx="94" cy="10" r="4" />
        </svg>
        <p className="map-empty-title">No located stops</p>
        <p className="band-body">Add a location to a stop to see it on the map and route line.</p>
      </div>
    )
  }

  const center: [number, number] = [
    stops.reduce((sum, s) => sum + s.lat, 0) / stops.length,
    stops.reduce((sum, s) => sum + s.lon, 0) / stops.length,
  ]
  const selectedStops = stops.filter((s) => s.day === selectedDay)
  const allPoints = stops.map((s) => [s.lat, s.lon] as [number, number])
  const osmLink = `https://www.openstreetmap.org/?mlat=${center[0].toFixed(4)}&mlon=${center[1].toFixed(4)}#map=12/${center[0].toFixed(4)}/${center[1].toFixed(4)}`

  return (
    <div className="map-frame">
      <MapContainer
        center={center}
        zoom={11}
        scrollWheelZoom={false}
        className="map-canvas"
        attributionControl={true}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{
            load: () => setTilesLoaded(true),
            tileerror: () => setTileError(true),
          }}
        />
        <KeepSized />
        <FitRoute stops={stops} fitRequest={fitRequest} pointsKey={pointsKey} />
        <Polyline
          positions={allPoints}
          pathOptions={{ className: 'route-line', weight: 3, opacity: 1, dashArray: '6 8' }}
        />
        {selectedStops.length > 1 && (
          <Polyline
            positions={selectedStops.map((s) => [s.lat, s.lon] as [number, number])}
            pathOptions={{ className: 'route-line route-line--active', weight: 4, opacity: 1 }}
          />
        )}
        {stops.map((s) => (
          <CircleMarker
            key={s.activity.id}
            center={[s.lat, s.lon]}
            radius={s.day === selectedDay ? 9 : 6}
            pathOptions={{
              className: s.day === selectedDay ? 'stop-marker stop-marker--active' : 'stop-marker',
              weight: s.day === selectedDay ? 3 : 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              Day {s.day} · {s.activity.title}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>

      {!tilesLoaded && !tileError && <p className="map-status" role="status">Loading map…</p>}

      {tileError && (
        <div className="map-error" role="alert">
          <p className="band-title">Map tiles could not load</p>
          <p className="band-body">The route line and stops are still listed in the itinerary.</p>
          <a className="btn btn-secondary" href={osmLink} target="_blank" rel="noopener noreferrer">
            Open this area in OpenStreetMap
          </a>
        </div>
      )}

      <button
        type="button"
        className="glass-btn"
        onClick={() => setFitRequest((n) => n + 1)}
        aria-label="Fit route on map"
      >
        Fit route
      </button>
    </div>
  )
}
