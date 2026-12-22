import React from 'react'

const CATEGORY_CLASS = {
  food: 'cat-food',
  activities: 'cat-activities',
  transport: 'cat-transport',
  misc: 'cat-misc',
}

export default function BudgetBar({ itinerary }) {
  const categories = itinerary?.budgetBreakdown?.categories || {}
  const categoryEntries = Object.entries(categories)
  const categorySum = categoryEntries.reduce((sum, [, value]) => sum + (Number(value) || 0), 0)
  const total = Number(itinerary?.budgetBreakdown?.totalBudget ?? itinerary?.totalBudget) || categorySum

  return (
    <div className="budget-bar">
      <div className="budget-label">Total Budget: ${total}</div>
      {total > 0 && categoryEntries.length > 0 ? (
        <div className="budget-bars" role="img" aria-label="Budget breakdown by category">
          {categoryEntries.map(([key, rawValue]) => {
            const value = Number(rawValue) || 0
            const pct = (value / total) * 100
            if (pct <= 0) return null
            return (
              <div
                key={key}
                className={`budget-segment ${CATEGORY_CLASS[key] || 'cat-other'}`}
                style={{ width: `${pct}%` }}
                title={`${key}: $${value} (${pct.toFixed(0)}%)`}
              >
                {pct >= 10 && <span className="seg-label">{key}</span>}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="budget-empty">
          {total > 0 ? 'No category breakdown available' : 'No budget allocated'}
        </div>
      )}
    </div>
  )
}
