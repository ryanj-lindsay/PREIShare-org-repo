import { Link, createFileRoute } from '@tanstack/react-router'
import MetricCard from '../../components/dashboard/MetricCard'
import PortfolioSummary from '../../components/dashboard/PortfolioSummary'
import RecentActivity from '../../components/dashboard/RecentActivity'
import { documentTitle } from '../../components/layout/navConfig'
import { MOCK_ACTIVITY, MOCK_DEALS, MOCK_HOLDINGS } from '../../data/mock-dashboard'
import { formatUsd } from '../../lib/format'

export const Route = createFileRoute('/dashboard/')({
  head: () => ({ meta: [{ title: documentTitle('/dashboard') }] }),
  component: DashboardHomePage,
})

/**
 * Dashboard home: renders inside the /dashboard layout's AppShell, so it holds page content
 * only. Every figure comes from the MOCK_* constants until live data is wired up.
 */
function DashboardHomePage() {
  const holdings = MOCK_HOLDINGS
  const totalInvested = holdings.reduce((sum, holding) => sum + holding.invested, 0)
  const currentValue = holdings.reduce((sum, holding) => sum + holding.currentValue, 0)
  const activeCount = holdings.filter((holding) => holding.status === 'Active').length
  const hasHoldings = holdings.length > 0

  return (
    <div className="space-y-6">
      <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
        Sample figures for a mock investor — not a live balance. Real numbers arrive once PREIshare
        connects your account.
      </p>

      <section aria-label="Portfolio at a glance" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total invested"
          value={hasHoldings ? formatUsd(totalInvested) : '—'}
          hint={hasHoldings ? 'Across every holding' : 'No investments yet'}
        />
        <MetricCard
          label="Current value"
          value={hasHoldings ? formatUsd(currentValue) : '—'}
          hint={hasHoldings ? 'Latest quarterly estimate' : 'Shown after your first investment'}
        />
        <MetricCard
          label="Active investments"
          value={String(activeCount)}
          hint={`${holdings.length} ${holdings.length === 1 ? 'holding' : 'holdings'} in total`}
        />
        <MetricCard
          label="Open deals"
          value={String(MOCK_DEALS.length)}
          hint={MOCK_DEALS.length > 0 ? 'Taking investments now' : 'No deals open right now'}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <PortfolioSummary
          holdings={holdings}
          footer={
            <Link to={hasHoldings ? '/dashboard/portfolio' : '/dashboard/deals'} className="text-sm font-semibold">
              {hasHoldings ? 'See every holding' : 'Browse open deals'}
            </Link>
          }
        />
        <RecentActivity items={MOCK_ACTIVITY} />
      </div>
    </div>
  )
}
