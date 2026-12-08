import { useEffect, useId, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import NavItems from '../layout/NavItems'

/**
 * Phone and tablet navigation: a Menu button that opens and closes the same four links the
 * desktop Sidebar shows. Hidden from the lg breakpoint (1024 px) up. The menu closes itself
 * when the investor picks a page.
 */
export default function MobileNav() {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  return (
    <div className="relative lg:hidden">
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-xl border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-2 text-sm font-semibold text-[var(--sea-ink)]"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? 'Close dashboard menu' : 'Open dashboard menu'}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
          <path fill="currentColor" d="M3 5h14v2H3zm0 4h14v2H3zm0 4h14v2H3z" />
        </svg>
        {open ? 'Close menu' : 'Menu'}
      </button>
      {open ? (
        <nav
          id={menuId}
          aria-label="Dashboard"
          className="dashboard-nav island-shell absolute right-0 top-full z-40 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-2xl p-3"
        >
          <NavItems />
        </nav>
      ) : null}
    </div>
  )
}
