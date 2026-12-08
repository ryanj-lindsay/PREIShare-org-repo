# PREIshare Investor Dashboard — Stakeholder Handoff

Author: Ryan Lindsay
Date: 2026-12-08
Sprint 3, Topic 2 — AI-assisted dashboard components and responsive layout

A short summary for PREIshare stakeholders and whoever builds the next sprint: what you can demo today, how it maps to the requirements, what was decided, what is not built yet, and what should come next. Every number in the dashboard today is **mock data**.

## Demo today

Live at `/dashboard` on the PREIshare Production site (also `npm run dev`, then http://localhost:3000/dashboard).

1. Open `/dashboard`. The shell shows a header ("PREIshare investor dashboard", the page title, a "Mock data — not live" badge, and a "Demo investor" placeholder), navigation, and the home page: four metric cards (total invested, current value, active investments, open deals), a portfolio snapshot, and a recent activity list.
2. On a laptop, use the left sidebar to open Portfolio, Deals, and Profile; the current page's link is highlighted.
3. Narrow the window to phone width. The sidebar disappears and a **Menu** button opens the same four links; picking one closes the menu.
4. Point out the "Sample figures for a mock investor" note: nothing is connected to real accounts or a database.

## Requirements traceability

Criteria copied from `docs/preishare-dashboard-requirements.md`.

| # | Success criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Opening `/dashboard` shows the shell with all four regions visible: header, navigation, metrics, and activity. | Met | `src/routes/dashboard/route.tsx` wraps pages in `AppShell`; `src/routes/dashboard/index.tsx` renders `MetricCard` ×4 and `RecentActivity` |
| 2 | The header shows "PREIshare", the current page title, and a "Mock data — not live" badge on every dashboard page. | Met | `src/components/dashboard/Header.tsx`, title from `src/components/layout/navConfig.ts` |
| 3 | The home page shows four metric cards, a portfolio snapshot, and a recent activity list. | Met | `MetricCard`, `PortfolioSummary`, `RecentActivity` composed in `src/routes/dashboard/index.tsx` |
| 4 | Clicking Home, Portfolio, Deals, and Profile opens `/dashboard`, `/dashboard/portfolio`, `/dashboard/deals`, and `/dashboard/profile` inside the same shell, and the current link is highlighted. | Met | `Sidebar` and `MobileNav` share `NavItems`; QA rows D1, M5 in `docs/responsive-qa-checklist.md` |
| 5 | At 375 px the sidebar is hidden, a labeled menu button opens and closes the navigation, and the page never scrolls sideways. | Met | QA rows M1, M3–M5 (after fix cycles 1–3) |
| 6 | At 768 px and 1280 px the layout has no overlapping or clipped content; at 1280 px the sidebar is always visible. | Met | QA rows T1–T6, D1–D6 |
| 7 | Every placeholder figure or name is labeled as mock data on screen. | Met | Header badge, home-page note; all data from `MOCK_*` constants in `src/data/mock-dashboard.ts` |
| 8 | A widget given an empty list shows a friendly empty-state message. | Partial | Empty-state text exists in `PortfolioSummary` and `RecentActivity` (and the home page swaps money cards to "—"), but mock data always has items, so it was checked in code, not on screen (QA row M10) |

## Decisions made

- **Nested file-based routes** (`docs/dashboard-routing-plan.md`): the `/dashboard` layout lives at `src/routes/dashboard/route.tsx` beside its index and child pages; the old flat `src/routes/dashboard.tsx` was replaced. No routes were added beyond Home, Portfolio, Deals, Profile.
- **Layout vs page split**: the layout route owns the shell; `index.tsx` and the child pages own only their content, so there is never a second header or sidebar.
- **Seven components in `src/components/dashboard/`** (`docs/dashboard-component-architecture.md`): AppShell, Header, Sidebar, MobileNav, MetricCard, PortfolioSummary, RecentActivity, each with one job and typed props.
- **One nav list**: Sidebar, MobileNav, and the Header title all read `navConfig.ts`, so labels and paths cannot drift apart.
- **Breakpoints**: sidebar from 1024 px up; the Menu button below that, including tablets, so content keeps the full width.
- **Presentational widgets**: widgets never fetch data or navigate; pages pass them `MOCK_*` data, which a later sprint swaps for live data without redesigning them.

## Known limitations

- **All data is mock.** No Supabase/PostgreSQL connection, loaders, or server functions yet.
- **No sign-in.** The header's "Demo investor" is a placeholder label, not a real account; anyone can open `/dashboard`.
- Empty states were reviewed in code only (criterion 8, QA row M10).
- Responsive QA ran in headless Chromium; Safari and Firefox were not tested.
- The site-wide header above the dashboard still shows the starter "TanStack Start" branding.
- No automated tests or CI.
- Some Topic 1 docs (`docs/dashboard-ia.md`, `docs/architecture-decisions.md`, `docs/sprint3-handoff.md`) still name the old `src/routes/dashboard.tsx` and `src/components/layout/` shell files; this handoff and the Topic 2 docs reflect the current code.

## Recommended next sprint work

1. **Supabase Auth**: add sign-in and guard the `/dashboard` layout route; replace the "Demo investor" placeholder with the signed-in investor's name.
2. **Live data**: load holdings, deals, activity, and profile from Supabase/PostgreSQL in route loaders or server functions and pass them to the existing widgets in place of `MOCK_*`; keep the widgets presentational.
3. **Empty and loading states on screen**: test each widget with an empty list and a loading state once data is real (closes criterion 8).
4. **Re-run responsive QA** with real data lengths, and add Safari and Firefox.
5. **GitHub Actions CI**: run `npm run typecheck` and `npm run build` on every pull request.
6. Update the Topic 1 docs to the new file paths, and rebrand the site-wide header.

## Artifact index

| Artifact | Path |
| --- | --- |
| Requirements brief | `docs/preishare-dashboard-requirements.md` |
| Routing plan | `docs/dashboard-routing-plan.md` |
| Component architecture | `docs/dashboard-component-architecture.md` |
| Responsive QA checklist | `docs/responsive-qa-checklist.md` |
| Dashboard layout route (live entry point) | `src/routes/dashboard/route.tsx` |
| Dashboard home route (live entry point) | `src/routes/dashboard/index.tsx` |
| Dashboard components | `src/components/dashboard/` |
| Navigation list | `src/components/layout/navConfig.ts` |
| Mock data | `src/data/mock-dashboard.ts` |
