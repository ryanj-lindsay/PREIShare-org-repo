# PREIshare Investor Dashboard — Requirements Brief

Author: Ryan Lindsay
Sprint 3, Topic 2 — AI-assisted dashboard components and responsive layout

This brief is the scope contract for every prompt and review in this topic. It builds on the Topic 1 client brief (`docs/investor-dashboard-brief.md`) and keeps the same four investor areas.

## Client story

PREIshare needs an investor-facing dashboard shell: a clear home base where investors can eventually see portfolio metrics, recent activity, and navigation into deeper tools. This sprint delivers a **demoable shell** built from reusable React components with TanStack Start file-based routing. Every number on screen is placeholder (mock) data.

## Primary actor

**Investor** — a PREIshare member who signs in (later) to check on their real-estate investments. They are not a finance expert; they want plain answers fast.

### First-visit goals

1. See at a glance how their portfolio is doing: total invested, current value, active investments, open deals.
2. See a short portfolio snapshot and their most recent activity without clicking anywhere.
3. Move to Portfolio, Deals, or Profile from one consistent navigation.
4. Do all of this on a phone as easily as on a laptop.

## Dashboard layout regions

| Region | What it holds | Notes |
| --- | --- | --- |
| Header | PREIshare branding, the current page title, a "Mock data" badge, an investor placeholder | Top of every dashboard page |
| Navigation | Links to Home, Portfolio, Deals, Profile | Sidebar on desktop; a menu button on phone and tablet |
| Metrics | Four metric cards: total invested, current value, active investments, open deals | Top of the main content on the home page |
| Activity | Recent activity list (newest first) | Main content on the home page, beside or below the portfolio snapshot |
| Main content | The current page: home widgets, or the Portfolio / Deals / Profile page | Changes with the URL; header and navigation stay put |

## Screens (routes)

| Screen | URL | Purpose |
| --- | --- | --- |
| Dashboard home | `/dashboard` | Metrics, portfolio snapshot, recent activity |
| Portfolio | `/dashboard/portfolio` | Table of holdings (mock) |
| Deals | `/dashboard/deals` | List of open deals (mock) |
| Profile | `/dashboard/profile` | Read-only investor profile card (mock) |

## Must-have (this sprint)

- A shared dashboard shell (header + navigation + main content) around every `/dashboard` page.
- Desktop sidebar navigation and a phone/tablet menu with the same four links.
- Home page composed from reusable widgets: metric cards, portfolio snapshot, recent activity.
- Placeholder content clearly labeled as mock data on screen.
- Empty-state messages when a list has nothing in it (never a blank panel or "undefined").
- Responsive layout checked at about 375 px (phone), 768 px (tablet), and 1280 px (desktop).

## Later (not this sprint)

- Sign-in, investor accounts, and permissions (authentication).
- Live portfolio, deals, and activity data from Supabase/PostgreSQL; pgvector property search.
- Investing, payments, transfers, or document signing.
- Editing the profile, notifications, settings pages.
- Charts and chart libraries; admin tools.
- Automated tests and GitHub Actions CI.

## Success criteria (demo checks)

Each one is a yes/no check in a browser, with mock data only:

1. Opening `/dashboard` shows the shell with all four regions visible: header, navigation, metrics, and activity.
2. The header shows "PREIshare", the current page title, and a "Mock data — not live" badge on every dashboard page.
3. The home page shows four metric cards, a portfolio snapshot, and a recent activity list.
4. Clicking Home, Portfolio, Deals, and Profile opens `/dashboard`, `/dashboard/portfolio`, `/dashboard/deals`, and `/dashboard/profile` inside the same shell, and the current link is highlighted.
5. At 375 px the sidebar is hidden, a labeled menu button opens and closes the navigation, and the page never scrolls sideways.
6. At 768 px and 1280 px the layout has no overlapping or clipped content; at 1280 px the sidebar is always visible.
7. Every placeholder figure or name is labeled as mock data on screen.
8. A widget given an empty list shows a friendly empty-state message.

## Open questions

- Will the investor placeholder in the header become the signed-in investor's name once authentication lands?
- Should "Recent activity" get its own page later, or stay a home-page widget?
