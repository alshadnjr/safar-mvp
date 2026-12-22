import React, { useState } from 'react'
import { getLocalExperiences, getApiErrorMessage } from '../api'

export default function LocalExperiences() {
  const [destination, setDestination] = useState('')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const search = async (e) => {
    e.preventDefault()
    const trimmed = destination.trim()
    if (!trimmed) {
      setError('Enter a destination to find local experiences.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await getLocalExperiences(trimmed)
      setResults(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error(err)
      setResults(null)
      setError(getApiErrorMessage(err, 'Could not load local experiences. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel">
      <h2 className="panel-title">Local experiences</h2>
      <form className="panel-form" onSubmit={search}>
        <label>
          Destination
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g. Lisbon"
            maxLength={100}
          />
        </label>
        <button type="submit" className="btn-secondary" disabled={loading}>
          {loading ? 'Searching…' : 'Find experiences'}
        </button>
      </form>

      {loading && <p className="notice notice-info" role="status">Searching local experiences…</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {results && !loading && (
        results.length === 0 ? (
          <p className="muted">No local experiences found for that destination.</p>
        ) : (
          <ul className="experiences-list">
            {results.map((place, idx) => (
              <li key={`${place.name}-${idx}`} className="experience">
                <div className="exp-head">
                  <span className="exp-name">{place.name}</span>
                  {place.category && <span className="exp-category">{place.category}</span>}
                </div>
                {place.address && <div className="exp-address">{place.address}</div>}
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  )
}
