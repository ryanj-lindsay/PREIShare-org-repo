import type { ReactNode } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { findNavItem } from '../layout/navConfig'
import Header from './Header'
import MobileNav from './MobileNav'
import Sidebar from './Sidebar'

export interface AppShellProps {
  /** The current dashboard page, rendered in the main content area. */
  children: ReactNode
}

/**
 * Page frame for every /dashboard page. Desktop: Sidebar on the left, Header and the page on
 * the right. Phone and tablet: no sidebar; the Header carries MobileNav's Menu button instead.
 */
export default function AppShell({ children }: AppShellProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const title = findNavItem(pathname)?.title ?? 'Investor dashboard'

  return (
    <div className="dashboard-shell page-wrap px-4 pb-10 pt-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-6">
      <a href="#dashboard-main" className="dashboard-skip-link">
        Skip to content
      </a>
      <Sidebar />
      <div className="min-w-0">
        <Header title={title} actions={<MobileNav />} />
        <main id="dashboard-main" tabIndex={-1} className="mt-6 focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  )
}
