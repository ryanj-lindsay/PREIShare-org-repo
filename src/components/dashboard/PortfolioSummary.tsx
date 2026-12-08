import type { ReactNode } from 'react'
import type { Holding } from '../../data/mock-dashboard'
import { formatUsd } from '../../lib/format'

export interface PortfolioSummaryProps {
  /** The investor's holdings. Today the page passes MOCK_HOLDINGS; an empty list shows the empty state. */
  holdings: readonly Holding[]
  /** Optional content under the snapshot, such as a link to the full Portfolio page. */
  footer?: ReactNode
}

/**
 * A short snapshot of the portfolio: how many properties are held and their current value
 * by property type. Presentational only: no data fetching and no navigation of its own.
 */
export default function PortfolioSummary({ holdings, footer }: PortfolioSummaryProps) {
  const byType = new Map<string, number>()
  for (const holding of holdings) {
    byType.set(holding.propertyType, (byType.get(holding.propertyType) ?? 0) + holding.currentValue)
  }

  return (
    <section className="island-shell rounded-2xl p-5" aria-labelledby="portfolio-summary-heading">
      <h2 id="portfolio-summary-heading" className="mb-3 mt-0 text-lg font-semibold text-[var(--sea-ink)]">
        Portfolio snapshot
      </h2>
      {holdings.length === 0 ? (
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
          You don't hold any properties yet. Your holdings will appear here once you invest.
        </p>
      ) : (
        <>
          <p className="mb-3 mt-0 text-sm text-[var(--sea-ink-soft)]">
            {holdings.length} {holdings.length === 1 ? 'property' : 'properties'}, current value by type:
          </p>
          <ul className="m-0 list-none space-y-2 p-0">
            {[...byType].map(([type, value]) => (
              <li key={type} className="flex justify-between gap-4 text-sm">
                <span className="text-[var(--sea-ink)]">{type}</span>
                <span className="font-semibold text-[var(--sea-ink)]">{formatUsd(value)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {footer ? <div className="mt-4">{footer}</div> : null}
    </section>
  )
}
