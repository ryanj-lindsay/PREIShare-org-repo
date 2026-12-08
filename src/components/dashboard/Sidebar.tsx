import NavItems from '../layout/NavItems'

/**
 * Desktop navigation: PREIshare branding and the four dashboard links in a column beside
 * the page. Shown from the lg breakpoint (1024 px) up; smaller screens use MobileNav.
 */
export default function Sidebar() {
  return (
    <aside className="island-shell hidden rounded-2xl p-4 lg:sticky lg:top-24 lg:block lg:self-start">
      <p className="island-kicker mb-1">PREIshare</p>
      <p className="mb-4 text-sm font-semibold text-[var(--sea-ink)]">Investor dashboard</p>
      <nav aria-label="Dashboard" className="dashboard-nav">
        <NavItems />
      </nav>
    </aside>
  )
}
