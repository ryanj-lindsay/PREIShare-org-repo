import type { ReactNode } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { pageTitle } from '../layout/navConfig'
import Header from './Header'
import MobileNav from './MobileNav'
import Sidebar from './Sidebar'

export interface AppShellProps {
  /** The current dashboard page, rendered in the main content area. */
  children: ReactNode
  /** Who is signed in, shown in the header (the sponsor's email). */
  investorLabel?: string
  /** Signs the sponsor out; shows a Sign out button in the header when given. */
  onSignOut?: () => void
}

/**
 * Page frame for every /dashboard page. Desktop: Sidebar on the left, Header and the page on
 * the right. Phone and tablet: no sidebar; the Header carries MobileNav's Menu button instead.
 */
export default function AppShell({ children, investorLabel, onSignOut }: AppShellProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const title = pageTitle(pathname)
  // Listings and properties come from Postgres; the other dashboard pages still show MOCK_* data.
  const showsMockData =
    !pathname.startsWith('/dashboard/listings') && !pathname.startsWith('/dashboard/properties')

  return (
    <div className="dashboard-shell page-wrap px-4 pb-10 pt-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-6">
      <a href="#dashboard-main" className="dashboard-skip-link">
        Skip to content
      </a>
      <Sidebar />
      <div className="min-w-0">
        <Header
          title={title}
          investorLabel={investorLabel}
          mockData={showsMockData}
          actions={
            <>
              {onSignOut ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-10 rounded-xl border border-[var(--chip-line)] px-3 py-2 text-sm font-semibold text-[var(--sea-ink)]"
                >
                  Sign out
                </button>
              ) : null}
              <MobileNav />
            </>
          }
        />
        <main id="dashboard-main" tabIndex={-1} className="mt-6 focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  )
}
