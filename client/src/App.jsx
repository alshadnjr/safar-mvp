import React, { useState } from 'react'
import ItineraryForm from './components/ItineraryForm'
import ItineraryCard from './components/ItineraryCard'

export default function App() {
  const [itinerary, setItinerary] = useState(null)

  return (
    <div className="app-root">
      <header className="app-header">Safar (MVP)</header>
      <main className="app-main">
        <ItineraryForm onResult={setItinerary} />

        {itinerary && (
          <section className="itinerary-section">
            <h2>Itinerary for {itinerary.destination}</h2>
            <div className="budget-bar">
              <div className="budget-label">Total Budget: ${itinerary.totalBudget}</div>
              <div className="budget-bars">
                {Object.entries(itinerary.budgetBreakdown.categories || {}).map(([k, v]) => (
                  <div key={k} className="budget-segment" style={{flex: v}} title={`${k}: $${v}`}>
                    <span className="seg-label">{k}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="days-grid">
              {itinerary.days.map((day) => (
                <ItineraryCard key={day.day} day={day} />
              ))}
            </div>
          </section>
        )}
      </main>
      <footer className="app-footer">Dark themed, mobile-responsive demo</footer>
    </div>
  )
}
