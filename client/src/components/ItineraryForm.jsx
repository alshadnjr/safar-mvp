import React, { useState } from 'react'
import axios from 'axios'

const INTERESTS = ['food', 'culture', 'adventure', 'relax', 'nature']

export default function ItineraryForm({ onResult }) {
  const [destination, setDestination] = useState('')
  const [days, setDays] = useState(3)
  const [budget, setBudget] = useState(100)
  const [people, setPeople] = useState(1)
  const [interests, setInterests] = useState([])
  const [saving, setSaving] = useState(false)

  const toggleInterest = (i) => {
    setInterests((prev) => (prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]))
  }

  const submit = async (e) => {
    e.preventDefault()
    try {
      const payload = { destination, days: Number(days), budget: Number(budget), people: Number(people), interests }
      const res = await axios.post('http://localhost:4000/api/itinerary', payload)
      onResult(res.data)
    } catch (err) {
      console.error(err)
      alert('Request failed. Ensure the server is running on port 4000')
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const payload = { destination, days: Number(days), budget: Number(budget), people: Number(people), interests }
      const res = await axios.post('http://localhost:4000/api/itinerary/save', payload)
      onResult(res.data.generated)
      alert('Saved with id: ' + res.data.id)
    } catch (err) {
      console.error(err)
      alert('Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="itinerary-form" onSubmit={submit}>
      <label>
        Destination
        <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="e.g. Lisbon" required />
      </label>

      <label>
        Days
        <input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} />
      </label>

      <label>
        Budget (per person)
        <input type="number" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </label>

      <label>
        People
        <input type="number" min="1" value={people} onChange={(e) => setPeople(e.target.value)} />
      </label>

      <div className="interests">
        {INTERESTS.map(i => (
          <label key={i} className="interest">
            <input type="checkbox" checked={interests.includes(i)} onChange={() => toggleInterest(i)} /> {i}
          </label>
        ))}
      </div>

      <div className="buttons">
        <button type="submit" className="btn-primary">Generate</button>
        <button type="button" onClick={save} className="btn-secondary" disabled={saving || !destination}>Save</button>
      </div>
    </form>
  )
}
