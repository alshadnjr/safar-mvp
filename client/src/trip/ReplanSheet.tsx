import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Flask, Warning, X } from '@phosphor-icons/react'
import type { ReplanProposal } from './types'
import { formatFetchedAt, formatShortDate } from './format'

interface ReplanSheetProps {
  proposal: ReplanProposal
  forecastFetchedAt: string
  timezone: string
  onAccept: (proposal: ReplanProposal) => void
  onClose: () => void
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

export default function ReplanSheet({
  proposal,
  forecastFetchedAt,
  timezone,
  onAccept,
  onClose,
}: ReplanSheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = dialogRef.current
    const first = dialog?.querySelector<HTMLElement>(FOCUSABLE)
    ;(first ?? dialog)?.focus()
    return () => {
      previous?.focus?.()
    }
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const dialog = dialogRef.current
    if (!dialog) return
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
    )
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (event.shiftKey && active === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const isDemo = proposal.forecastSource === 'demo'
  const isSample = proposal.forecastSource === 'sample'

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="replan-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 id="replan-title">Replan proposal</h2>
          <button type="button" className="icon-btn" aria-label="Close replan proposal" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {isDemo ? (
          <p className="provenance provenance-demo">
            <Flask size={18} aria-hidden="true" />
            <span>
              <strong>Demo forecast: sample data, not real weather.</strong> This proposal is a demonstration, not a
              weather forecast.
            </span>
          </p>
        ) : isSample ? (
          <p className="provenance">
            <Flask size={18} aria-hidden="true" />
            <span>
              <strong>Sample forecast: made-up weather, not a real forecast.</strong> This proposal uses sample
              weather for this sample trip.
            </span>
          </p>
        ) : (
          <p className="provenance">
            <Warning size={18} aria-hidden="true" />
            <span>
              Based on the real Open-Meteo forecast fetched {formatFetchedAt(forecastFetchedAt, timezone)} (
              {timezone.replace('Europe/', '')} time).
            </span>
          </p>
        )}

        <ul className="replan-changes">
          {proposal.changes.map((c) => (
            <li key={c.activityId}>
              <p className="replan-day">
                Day {c.day} · {formatShortDate(c.date)}
              </p>
              <p className="replan-swap">
                <span className="replan-before">{c.before}</span>
                <span aria-hidden="true"> → </span>
                <span className="sr-only"> replaced by </span>
                <span className="replan-after">{c.after}</span>
              </p>
              <p className="band-body">{c.reason}</p>
            </li>
          ))}
        </ul>

        <p className="band-body">
          Locked stops stay as they are. You can undo right after accepting.
        </p>

        <div className="sheet-actions">
          <button type="button" className="btn btn-primary" onClick={() => onAccept(proposal)}>
            Accept replan
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Keep current plan
          </button>
        </div>
      </div>
    </div>
  )
}
