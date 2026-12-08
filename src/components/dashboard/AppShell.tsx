import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useRouterState } from '@tanstack/react-router'
import Sidebar from '../layout/Sidebar'
import { findNavItem } from '../layout/navConfig'
import Header from './Header'

export interface AppShellProps {
  /** The current dashboard page, rendered in the main content area. */
  children: ReactNode
}

/**
 * Page frame for every /dashboard page: the sidebar region on the left, and a content
 * column with the Header on top and the current page in <main>.
 */
export default function AppShell({ children }: AppShellProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const title = findNavItem(pathname)?.title ?? 'Investor dashboard'
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  return (
    <div className="dashboard-shell page-wrap px-4 pb-10 pt-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-6">
      <a href="#dashboard-main" className="dashboard-skip-link">
        Skip to content
      </a>
      {/* Sidebar region: the Topic 1 sidebar until the dashboard Sidebar and MobileNav replace it. */}
      <Sidebar id="dashboard-sidebar" open={menuOpen} />
      <div className="min-w-0">
        <Header
          title={title}
          actions={
            <button
              type="button"
              className="dashboard-menu-button inline-flex items-center gap-2 rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-2 text-sm font-semibold text-[var(--sea-ink)]"
              aria-expanded={menuOpen}
              aria-controls="dashboard-sidebar"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? 'Close menu' : 'Menu'}
            </button>
          }
        />
        <main id="dashboard-main" tabIndex={-1} className="mt-6 focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  )
}
