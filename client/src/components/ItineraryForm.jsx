import React, { useState } from 'react'
import { generateItinerary, saveItinerary, getApiErrorMessage } from '../api'

const INTERESTS = ['food', 'culture', 'adventure', 'relax', 'nature']

export default function ItineraryForm({ onResult, signedIn }) {
  const [destination, setDestination] = useState('')
  const [days, setDays] = useState(3)
  const [budget, setBudget] = useState(100)
  const [people, setPeople] = useState(1)
  const [interests, setInterests] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(null)

  const toggleInterest = (i) => {
    setInterests((prev) => (prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]))
  }

  const buildPayload = () => ({
    destination: destination.trim(),
    days: Number(days),
    budget: Number(budget),
    people: Number(people),
    interests,
  })

  const submit = async (e) => {
    e.preventDefault()
    if (loading || saving) return
    setLoading(true)
    setNotice(null)
    try {
      const data = await generateItinerary(buildPayload())
      onResult(data)
    } catch (err) {
      console.error(err)
      setNotice({
        type: 'error',
        message: getApiErrorMessage(err, 'Could not generate an itinerary. Please check the server and try again.'),
      })
    } finally {
      setLoading(false)
    }
  }

  const save = async () => {
    if (loading || saving) return
    setSaving(true)
    setNotice(null)
    try {
      const data = await saveItinerary(buildPayload())
      onResult(data.generated)
      setNotice({
        type: 'success',
        message: `Saved! Itinerary ID: ${data.id}. You can load it again from the "Load saved itinerary" panel.`,
      })
    } catch (err) {
      console.error(err)
      setNotice({
        type: 'error',
        message:
          err?.response?.status === 401
            ? 'Sign in to save trips, then press Save again.'
            : getApiErrorMessage(err, 'Could not save the itinerary. Please try again.'),
      })
    } finally {
      setSaving(false)
    }
  }

  const busy = loading || saving

  return (
    <form className="itinerary-form" onSubmit={submit} aria-busy={busy}>
      <label>
        Destination
        <input
          type="text"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder="e.g. Lisbon"
          maxLength={100}
          required
        />
      </label>

      <label>
        Days
        <input type="number" min="1" max="30" value={days} onChange={(e) => setDays(e.target.value)} />
      </label>

      <label>
        Budget (per person)
        <input type="number" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </label>

      <label>
        People
        <input type="number" min="1" max="50" value={people} onChange={(e) => setPeople(e.target.value)} />
      </label>

      <div className="interests">
        {INTERESTS.map(i => (
          <label key={i} className="interest">
            <input type="checkbox" checked={interests.includes(i)} onChange={() => toggleInterest(i)} /> {i}
          </label>
        ))}
      </div>

      <div className="buttons">
        <button type="submit" className="btn-primary" disabled={busy}>
          {loading ? 'Generating…' : 'Generate'}
        </button>
        <button type="button" onClick={save} className="btn-secondary" disabled={busy || !destination.trim()}>
          {saving ? 'Saving…' : signedIn ? 'Save' : 'Sign in to save'}
        </button>
      </div>

      {loading && <p className="notice notice-info" role="status">Generating your itinerary…</p>}
      {saving && <p className="notice notice-info" role="status">Saving your itinerary…</p>}
      {notice && (
        <p className={`notice notice-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
          {notice.message}
        </p>
      )}
    </form>
  )
}
