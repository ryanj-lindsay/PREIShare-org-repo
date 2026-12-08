# PREIshare dashboard — responsive QA checklist

**Tester:** Ryan Lindsay (checks run with an AI coding agent driving a headless Chromium browser)
**Date:** 2026-12-08
**App URL tested:** http://localhost:3000/dashboard (production build served locally with `node .output/server/index.mjs`), plus `/dashboard/portfolio`, `/dashboard/deals`, `/dashboard/profile`
**Build / branch:** `main`, after commit e17abcd (home page composed from the dashboard widgets)

## Breakpoints used

| Name | Width | How to set |
|---------|--------|-------------------------------------|
| Mobile | 375px | Browser viewport 375 × 900 |
| Tablet | 768px | Browser viewport 768 × 900 |
| Desktop | 1280px | Browser viewport 1280 × 900 |

Each check was measured in the page, not eyeballed only: horizontal scroll (`scrollWidth > clientWidth`), element visibility, card columns from their on-screen positions, widget overflow, tap-target heights, keyboard Tab order, and full-page screenshots at each width. Light and dark themes were both looked at for the open mobile menu.

---

## Mobile (~375px)

| ID | Check | Status (Pass/Fail) | Symptom / notes | Fix notes (prompt + files) |
|----|--------|--------------------|-----------------|----------------------------|
| M1 | No horizontal page scroll | Pass | No sideways scroll on home, portfolio, deals, or profile, with the menu open or closed | — |
| M2 | Header remains visible and usable | Pass | Title, "Mock data — not live" badge, investor placeholder, and menu button wrap onto three short rows | — |
| M3 | Desktop sidebar is hidden or off-canvas (not permanently covering content) | Pass | Sidebar not shown below 1024 px | — |
| M4 | MobileNav or menu control is visible | Pass | "Menu" button in the header, 40 px tall after cycle 1 | Cycle 1 |
| M5 | Menu opens and closes navigation links | Pass (after fixes) | First pass: the open menu was cut off past the left edge of the screen and the cards showed through it. Now opens with Home, Portfolio, Deals, Profile fully on screen; closes with "Close menu" and after picking a page | Cycles 2 and 3 |
| M6 | Main content readable without pinched text | Pass | Smallest text in the main area is 12 px (hint lines); body text 14 px+ | — |
| M7 | Metric cards stack in a single column (or intentional narrow grid) | Pass | 1 column | — |
| M8 | PortfolioSummary does not overflow or clip | Pass | No overflow; full width card | — |
| M9 | RecentActivity list wraps; no cut-off timestamps/labels | Pass | Long descriptions wrap; every date is visible | — |
| M10 | Empty-state messaging (if shown) is fully visible | Pass (not shown) | Current mock data has items, so no empty state renders; the empty-state lines are plain wrapping paragraphs in PortfolioSummary and RecentActivity | — |

## Tablet (~768px)

| ID | Check | Status (Pass/Fail) | Symptom / notes | Fix notes (prompt + files) |
|----|--------|--------------------|-----------------|----------------------------|
| T1 | No horizontal page scroll | Pass | All four dashboard pages | — |
| T2 | Navigation pattern matches plan (sidebar, rail, or menu—not both fighting) | Pass | Menu button only, no sidebar, as the architecture doc plans for 768–1023 px | — |
| T3 | Header + content spacing not cramped | Pass (after fix) | First pass: opening the menu made the header taller and pushed the page down 50 px. Fixed; header is two rows, page stays put | Cycle 1 |
| T4 | Metric cards use a sensible 2-column (or planned) layout | Pass | 2 columns | — |
| T5 | PortfolioSummary and RecentActivity share space without overlap | Pass | Stacked, full width, 24 px gap, no overlap | — |
| T6 | Touch targets / click targets large enough to use | Pass (after fix) | Menu button was 38 px tall; now 40 px. Menu links 40 px | Cycle 1 |

## Desktop (~1280px)

| ID | Check | Status (Pass/Fail) | Symptom / notes | Fix notes (prompt + files) |
|----|--------|--------------------|-----------------|----------------------------|
| D1 | Sidebar visible and usable per architecture | Pass | 224 px left column; links navigate; current page marked with `aria-current="page"` | — |
| D2 | MobileNav hidden or not duplicating full sidebar awkwardly | Pass | Menu button hidden from 1024 px up | — |
| D3 | Main region has comfortable padding/margins | Pass | 24 px gap from the sidebar; content column 800 px | — |
| D4 | Metric cards align in a multi-column row as planned | Pass | 4 columns in one row | — |
| D5 | PortfolioSummary + RecentActivity sit in intended regions | Pass | Side by side, equal widths, below the metric row | — |
| D6 | Long labels/numbers do not break the header or sidebar width | Pass | Sidebar fixed at 14rem; metric values and activity text wrap instead of widening cards | — |

## Cross-cutting issues

| ID | Check | Status | Notes |
|----|--------|--------|-------|
| X1 | Focus order / keyboard: menu and links reachable | Pass | Tab reaches the skip link, then the menu button (mobile/tablet) or all four sidebar links (desktop); after Enter opens the menu, the next Tab lands on "Home" |
| X2 | No layout jump when opening/closing mobile menu | Pass (after fix) | Was 42 px (375) and 50 px (768); now 0 px at both | 
| X3 | Stacking order: important metrics appear before low-priority lists on small screens | Pass | Metric cards render above the snapshot and activity at every width |

## Targeted fix log (one row per prompt cycle)

| Cycle | Breakpoint | File(s) touched | Prompt summary (one sentence) | Result after re-test |
|-------|------------|-----------------|-------------------------------|----------------------|
| 1 | 375 and 768 | `src/components/dashboard/MobileNav.tsx` | Give the menu button a fixed width and a 40 px minimum height so the "Menu" ↔ "Close menu" label change cannot rewrap the header and push the page down. | Layout jump 42/50 px → 0 px; button 38 → 40 px tall (M4, T3, T6, X2 pass) |
| 2 | 375 | `src/components/dashboard/MobileNav.tsx` | Anchor the open menu panel to the full width of the header instead of the button's right edge, so it cannot run off the left side of a narrow screen. | All four links fully on screen at 375 and 768 px (M5 pass) |
| 3 | 375 and 768 | `src/components/dashboard/MobileNav.tsx`, `src/styles/dashboard.css` | Give the open menu panel an opaque background (`--foam`) so the cards behind it do not show through the links. | Solid panel in light and dark themes; links readable (M5 pass) |

Earlier, during step 9, the open menu sat underneath the metric cards and could not be clicked; that was fixed then in `Header.tsx` (`relative z-30`), and this pass re-confirmed it.

`src/components/dashboard/AppShell.tsx`, `Sidebar.tsx`, and `src/routes/dashboard/index.tsx` needed no changes.

## Known limitations (optional)

- Checks ran in headless Chromium only; Safari and Firefox were not tested this sprint.
- The empty states (M10) were reviewed in code, not on screen, because the mock data always has items.
- The site-wide header above the dashboard still shows the starter "TanStack Start" branding (already noted in `docs/verification-checklist.md`); it is outside the dashboard shell.

## Sign-off

- [x] Critical mobile checks M1–M7 pass
- [x] Critical tablet checks T1–T5 pass
- [x] Critical desktop checks D1–D5 pass
- [x] Fix log filled for every change made during QA
- [x] Touched components still match the architecture (no accidental full rewrite)

**Ready for stakeholder handoff draft:** Yes
