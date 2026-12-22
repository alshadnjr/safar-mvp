import type { Trip } from './types'
import { formatMoney } from './format'

interface BudgetPanelProps {
  trip: Trip
}

export default function BudgetPanel({ trip }: BudgetPanelProps) {
  const { totalBudget, categories } = trip.budgetBreakdown
  const planned = Object.values(categories).reduce((a, b) => a + b, 0)
  const actual = trip.days
    .flatMap((d) => d.activities)
    .reduce((sum, a) => sum + (typeof a.actualCost === 'number' ? a.actualCost : 0), 0)
  const plannedPct = totalBudget > 0 ? Math.min(100, Math.round((planned / totalBudget) * 100)) : 0

  return (
    <section className="budget" aria-labelledby="budget-heading">
      <h2 id="budget-heading" className="eyebrow">
        Budget
      </h2>
      <dl className="budget-totals">
        <div>
          <dt>Planned</dt>
          <dd className="budget-planned">
            {formatMoney(planned, trip.currency)}{' '}
            <span className="budget-of">of {formatMoney(totalBudget, trip.currency)}</span>
          </dd>
        </div>
        <div>
          <dt>Actual</dt>
          <dd>{formatMoney(actual, trip.currency)} recorded</dd>
        </div>
      </dl>

      <div
        className="budget-bar"
        role="img"
        aria-label={`${plannedPct}% of the ${formatMoney(totalBudget, trip.currency)} budget planned`}
      >
        <div className="budget-bar-fill" style={{ transform: `scaleX(${planned / totalBudget})` }} />
      </div>

      <ul className="budget-cats">
        {Object.entries(categories).map(([label, amount]) => (
          <li key={label}>
            <span className="budget-cat-name">{label}</span>
            <span className="budget-cat-amount">{formatMoney(amount, trip.currency)}</span>
            <span className="budget-cat-track" aria-hidden="true">
              <span
                className="budget-cat-fill"
                style={{ transform: `scaleX(${totalBudget > 0 ? amount / totalBudget : 0})` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="budget-note">Shown in {trip.currency}.</p>
    </section>
  )
}
