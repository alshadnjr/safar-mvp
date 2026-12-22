import React, { useState } from 'react'
import { getItinerary, getApiErrorMessage } from '../api'

export default function LoadItinerary({ onLoad }) {
  const [id, setId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async (e) => {
    e.preventDefault()
    const trimmed = id.trim()
    if (!trimmed) {
      setError('Enter a saved itinerary id.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await getItinerary(trimmed)
      onLoad(data)
    } catch (err) {
      console.error(err)
      setError(getApiErrorMessage(err, 'Could not load the saved itinerary. Check the id and try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel">
      <h2 className="panel-title">Load saved itinerary</h2>
      <form className="panel-form" onSubmit={load}>
        <label>
          Itinerary ID
          <input
            type="text"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="Paste a saved itinerary id"
            autoComplete="off"
          />
        </label>
        <button type="submit" className="btn-secondary" disabled={loading || !id.trim()}>
          {loading ? 'Loading…' : 'Load itinerary'}
        </button>
      </form>

      {loading && <p className="notice notice-info" role="status">Loading saved itinerary…</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
    </section>
  )
}
