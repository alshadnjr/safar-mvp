import { useEffect, useState } from 'react'
import type { Trip } from './types'
import { formatMoney, formatTripDates } from './format'

interface TripPhotoProps {
  trip: Trip
}

export default function TripPhoto({ trip }: TripPhotoProps) {
  const [failed, setFailed] = useState(false)
  const photo = trip.photo

  useEffect(() => {
    setFailed(false)
  }, [photo?.imageUrl])

  const showFallback = !photo || failed
  const budgetTotal = Object.values(trip.budgetBreakdown.categories).reduce((a, b) => a + b, 0)

  return (
    <header className={`trip-header${showFallback ? ' is-fallback' : ''}`}>
      {showFallback ? (
        <div className="photo-fallback" role="img" aria-label="No credited photo available">
          <svg viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden="true">
            <polyline points="10,44 70,22 130,36 190,16 250,32 310,14" pathLength={1} />
            <circle cx="10" cy="44" r="5" />
            <circle cx="70" cy="22" r="5" />
            <circle cx="130" cy="36" r="5" />
            <circle cx="190" cy="16" r="5" />
            <circle cx="250" cy="32" r="5" />
            <circle cx="310" cy="14" r="5" />
          </svg>
          <p>No credited photo available</p>
        </div>
      ) : (
        photo && (
          <img
            className="photo-img"
            src={photo.imageUrl}
            alt={`Panoramic view over the Alfama rooftops and the Tagus in ${trip.destination.name}`}
            width={1280}
            height={338}
            onError={() => setFailed(true)}
          />
        )
      )}

      <div className="photo-text">
        <div className="trip-heading">
          <h1>{trip.title}</h1>
          <p className="trip-meta">
            <span>{formatTripDates(trip.startDate, trip.endDate)}</span>
            <span aria-hidden="true">·</span>
            <span>{trip.people} people</span>
            <span aria-hidden="true">·</span>
            <span>Budget {formatMoney(budgetTotal, trip.currency)}</span>
          </p>
        </div>
        {!showFallback && photo && (
          <p className="photo-credit">
            Photo:{' '}
            <a href={photo.authorUrl} rel="noopener noreferrer" target="_blank">
              {photo.author}
            </a>{' '}
            /{' '}
            <a href={photo.licenceUrl} rel="noopener noreferrer" target="_blank">
              {photo.licence}
            </a>{' '}
            /{' '}
            <a href={photo.commonsPage} rel="noopener noreferrer" target="_blank">
              Wikimedia Commons
            </a>
          </p>
        )}
      </div>
    </header>
  )
}
