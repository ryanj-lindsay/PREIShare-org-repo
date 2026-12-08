/** The URLs of the dashboard areas that appear in the navigation. */
export type DashboardPath =
  | '/dashboard'
  | '/dashboard/portfolio'
  | '/dashboard/deals'
  | '/dashboard/profile'
  | '/dashboard/listings'
  | '/dashboard/properties'

/** One dashboard area: what the link says, where it goes, and the heading its page shows. */
export interface NavItem {
  /** Short link text in the sidebar. */
  label: string
  /** Route the link opens. */
  path: DashboardPath
  /** Page heading in the dashboard header and in the browser tab. */
  title: string
}

/**
 * The single list of dashboard destinations. NavItems builds the sidebar links from it
 * and the Header takes its title from it, so labels, paths, and titles never drift apart.
 */
export const navConfig: readonly NavItem[] = [
  { label: 'Home', path: '/dashboard', title: 'Your dashboard' },
  { label: 'Portfolio', path: '/dashboard/portfolio', title: 'Your portfolio' },
  { label: 'Deals', path: '/dashboard/deals', title: 'Open deals' },
  { label: 'Profile', path: '/dashboard/profile', title: 'Your profile' },
  { label: 'Listings', path: '/dashboard/listings', title: 'Your property listings' },
  { label: 'Properties', path: '/dashboard/properties', title: 'Your properties' },
]

/** Headings for dashboard pages that are not nav destinations themselves. */
const extraTitles: Record<string, string> = {
  '/dashboard/listings/new': 'New property listing',
  '/dashboard/properties/new': 'Add a property',
}

/** The nav item for a URL path (a trailing slash is ignored), or undefined if it is not a dashboard page. */
export function findNavItem(pathname: string): NavItem | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return navConfig.find((item) => item.path === path)
}

/** Heading for any dashboard URL: its nav item's title, or a known sub-page's title. */
export function pageTitle(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return findNavItem(path)?.title ?? extraTitles[path] ?? 'Investor dashboard'
}

/** Browser tab title for a dashboard page, for example "Open deals · PREIshare". */
export function documentTitle(path: DashboardPath): string {
  return `${findNavItem(path)?.title ?? 'Investor dashboard'} · PREIshare`
}
