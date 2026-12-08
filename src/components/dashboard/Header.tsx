import type { ReactNode } from 'react'

export interface HeaderProps {
  /** Heading for the current page, from navConfig. */
  title: string
  /**
   * Name shown in the investor placeholder. Demo UI only: there is no sign-in yet,
   * so this is a label, not a real session.
   */
  investorLabel?: string
  /** Optional controls on the right of the bar, such as the mobile menu button. */
  actions?: ReactNode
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
 * figure is mock data, and a placeholder for the investor who will be signed in later.
 */
export default function Header({ title, investorLabel = 'Demo investor', actions }: HeaderProps) {
  return (
    // relative z-30: the header (and MobileNav's open menu inside it) must stack above the
    // page content below; without it the menu's links sit under the cards and cannot be tapped.
    <header className="island-shell relative z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
      <div className="min-w-0">
        <p className="island-kicker m-0">PREIshare investor dashboard</p>
        <h1 className="m-0 text-2xl font-bold text-[var(--sea-ink)]">{title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1 text-xs font-semibold text-[var(--sea-ink-soft)]">
          Mock data — not live
        </span>
        <span
          className="inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] px-2 py-1 text-xs font-semibold text-[var(--sea-ink-soft)]"
          title="Placeholder — sign-in is not built yet"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--chip-bg)] text-[0.65rem] text-[var(--sea-ink)]"
          >
            {initials(investorLabel)}
          </span>
          {investorLabel}
        </span>
        {actions}
      </div>
    </header>
  )
}
