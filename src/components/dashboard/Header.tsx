import type { ReactNode } from 'react'

export interface HeaderProps {
  /** Heading for the current page, from navConfig. */
  title: string
  /** Who is signed in (the sponsor's email), or a demo label when none is given. */
  investorLabel?: string
  /** Optional controls on the right of the bar, such as the mobile menu button. */
  actions?: ReactNode
  /** Show the "Mock data — not live" badge (pages that still use sample data). Defaults to true. */
  mockData?: boolean
}

/** First letters of up to two words, for the placeholder avatar: "Demo Investor" → "DI". */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

/**
 * Dashboard top bar: PREIshare branding, the current page's heading, a reminder that every
 * figure on the mock widgets is sample data, and who is signed in.
 */
export default function Header({ title, investorLabel = 'Demo investor', actions, mockData = true }: HeaderProps) {
  return (
    // relative z-30: the header (and MobileNav's open menu inside it) must stack above the
    // page content below; without it the menu's links sit under the cards and cannot be tapped.
    <header className="island-shell relative z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
      <div className="min-w-0">
        <p className="island-kicker m-0">PREIshare investor dashboard</p>
        <h1 className="m-0 text-2xl font-bold text-[var(--sea-ink)]">{title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {mockData ? (
          <span className="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1 text-xs font-semibold text-[var(--sea-ink-soft)]">
            Mock data — not live
          </span>
        ) : null}
        <span
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--chip-line)] px-2 py-1 text-xs font-semibold text-[var(--sea-ink-soft)]"
          title="Signed in as"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--chip-bg)] text-[0.65rem] text-[var(--sea-ink)]"
          >
            {initials(investorLabel)}
          </span>
          <span className="truncate">{investorLabel}</span>
        </span>
        {actions}
      </div>
    </header>
  )
}
