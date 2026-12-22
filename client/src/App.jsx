import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ItineraryForm from './components/ItineraryForm'
import ItineraryCard from './components/ItineraryCard'
import BudgetBar from './components/BudgetBar'
import LocalExperiences from './components/LocalExperiences'
import LoadItinerary from './components/LoadItinerary'
import { getCurrentUser, logout } from './api'

// Accepts either a generated itinerary or a saved document (which nests the
// generated result under `generated`) and returns a renderable itinerary.
function normalizeItinerary(doc) {
  if (!doc || typeof doc !== 'object') return null
  if (doc.generated && typeof doc.generated === 'object') {
    const g = doc.generated
    return {
      ...g,
      destination: g.destination || doc.destination,
      days: Array.isArray(g.days) ? g.days : [],
      budgetBreakdown: g.budgetBreakdown || { totalBudget: g.totalBudget || 0, categories: {} },
    }
  }
  return {
    ...doc,
    days: Array.isArray(doc.days) ? doc.days : [],
    budgetBreakdown: doc.budgetBreakdown || { totalBudget: doc.totalBudget || 0, categories: {} },
  }
}

export default function App() {
  const [itinerary, setItinerary] = useState(null)
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then((current) => {
        if (active) setUser(current)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setAuthChecked(true)
      })
    return () => {
      active = false
    }
  }, [])

  const showItinerary = (data) => setItinerary(normalizeItinerary(data))

  const signOut = async () => {
    try {
      await logout()
    } catch {
      // The local session state is cleared either way.
    }
    setUser(null)
    setItinerary(null)
  }

  return (
    <div className="app-root">
      <header className="app-header">
        <span className="app-brand">Safar (MVP)</span>
        <span className="account">
          {authChecked && user && (
            <>
              <span className="account-email">{user.email}</span>
              <button type="button" className="link-button" onClick={signOut}>
                Sign out
              </button>
            </>
          )}
          {authChecked && !user && (
            <Link className="account-link" to="/login">
              Sign in
            </Link>
          )}
        </span>
      </header>
      <main className="app-main">
        <ItineraryForm onResult={showItinerary} signedIn={Boolean(user)} />

        <div className="tools-grid">
          <LocalExperiences />
          <LoadItinerary onLoad={showItinerary} signedIn={Boolean(user)} />
        </div>

        {itinerary && (
          <section className="itinerary-section">
            <h2>Itinerary for {itinerary.destination}</h2>
            <BudgetBar itinerary={itinerary} />

            <div className="days-grid">
              {itinerary.days.map((day, idx) => (
                <ItineraryCard key={day.day ?? idx} day={day} />
              ))}
            </div>
          </section>
        )}
      </main>
      <footer className="app-footer">Dark themed, mobile-responsive demo</footer>
    </div>
  )
}
