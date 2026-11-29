import React from 'react'

export default function ItineraryCard({ day }) {
  return (
    <div className="day-card">
      <h3>Day {day.day}</h3>
      <ul>
        {day.activities.map((a, idx) => (
          <li key={idx} className="activity">
            <div className="time">{a.time}</div>
            <div className="meta">
              <div className="title">{a.title}</div>
              <div className="desc">{a.description}</div>
            </div>
            <div className="cost">${a.estimatedCost}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}
