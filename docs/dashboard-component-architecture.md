# PREIshare Dashboard Component Architecture

The blueprint for the dashboard components built in Sprint 3, Topic 2. Later steps treat this file as the source of truth for component names, props, file paths, and responsive behavior.

Inputs: `docs/preishare-dashboard-requirements.md` (actor, regions, success criteria) and `docs/dashboard-routing-plan.md` (URLs and route files). This is a plan only; no implementation code.

## Component inventory

All seven components live in `src/components/dashboard/`, one component per file, default export, typed props.

| Component | File | One job | Parent | Children |
| --- | --- | --- | --- | --- |
| AppShell | `AppShell.tsx` | The page frame: arranges header, navigation, and the main content area for every `/dashboard` page | `src/routes/dashboard/route.tsx` (layout route) | Header, Sidebar, MobileNav, the current page (`children`) |
| Header | `Header.tsx` | Top bar: PREIshare branding, current page title, "Mock data" badge, investor placeholder | AppShell | — |
| Sidebar | `Sidebar.tsx` | Desktop navigation: the four dashboard links, always visible on wide screens | AppShell | Nav links |
| MobileNav | `MobileNav.tsx` | Phone/tablet navigation: a menu button that opens and closes the same four links | AppShell | Nav links |
| MetricCard | `MetricCard.tsx` | One labeled figure (for example "Current value: $203,000") | Dashboard home (`src/routes/dashboard/index.tsx`) | — |
| PortfolioSummary | `PortfolioSummary.tsx` | Short portfolio snapshot: value by property type, link to the Portfolio page | Dashboard home | — |
| RecentActivity | `RecentActivity.tsx` | List of the investor's latest events, newest first | Dashboard home | — |

Shared pieces that stay where they are:

- `src/components/layout/navConfig.ts` — the single list of nav labels, paths, and page titles. Sidebar, MobileNav, and Header all read from it.
- `src/components/layout/NavItems.tsx` — renders the links from `navConfig` (used by Sidebar and MobileNav).
- `src/data/mock-dashboard.ts` — all `MOCK_*` sample data. Only route files import it; widgets receive data through props.

Topic 1's `src/components/layout/AppShell.tsx`, `Header.tsx`, and `Sidebar.tsx` and `src/components/dashboard/StatsCard.tsx` are replaced by the components above as each step lands, so there is one version of each piece.

## Props (beginner level)

| Component | Prop | Type in plain words | Required? |
| --- | --- | --- | --- |
| AppShell | `children` | The page to show in the main area | Yes |
| Header | `title` | Text: the current page's heading | Yes |
| Header | `investorLabel` | Text: who the placeholder says is signed in (default "Investor") | No |
| Sidebar | — | No props; reads links from `navConfig` | — |
| MobileNav | — | No props; keeps its own open/closed state | — |
| MetricCard | `label` | Text: what the figure is | Yes |
| MetricCard | `value` | Text: the figure, already formatted (for example "$203,000") | Yes |
| MetricCard | `hint` | Text: short context under the figure | No |
| PortfolioSummary | `holdings` | List of holdings (property, type, current value…) | Yes (may be empty) |
| RecentActivity | `items` | List of activity items (date, description, optional amount) | Yes (may be empty) |

Rules: widgets never fetch data and never hard-code investor figures inside the component; any sample data comes from `MOCK_*` constants passed in as props.

## Layout regions (diagram in words)

```text
AppShell (frame)
├── Sidebar ............ left column, desktop only
└── content column
    ├── Header ......... top bar (branding, title, Mock data badge, investor placeholder)
    │   └── MobileNav .. menu button + dropdown links, phone/tablet only
    └── main ........... the current page via <Outlet /> from the layout route
        └── (home page) MetricCard ×4 → PortfolioSummary + RecentActivity
```

AppShell is the only component that knows about regions; the home page only fills `main`.

## Responsive behavior

| Width | Navigation | Header | Home widgets |
| --- | --- | --- | --- |
| Mobile (< 768 px, tested at 375 px) | Sidebar hidden. MobileNav shows a "Menu" button; tapping it opens the four links below the header, and it reads "Close menu" while open. | Title and badges wrap onto two lines if needed | Metric cards in one column; PortfolioSummary above RecentActivity |
| Tablet (768–1023 px, tested at 768 px) | Same as mobile: MobileNav menu, no sidebar, so content keeps the full width | One line | Metric cards in two columns; snapshot and activity stacked |
| Desktop (≥ 1024 px, tested at 1280 px) | Sidebar always visible in a left column; MobileNav hidden | One line | Metric cards in four columns (two at 1024–1279 px); snapshot and activity side by side |

The page never scrolls sideways at any width; wide tables scroll inside their own panel. The menu closes itself when the investor picks a page.

## Dashboard home composition

`src/routes/dashboard/index.tsx` renders, in order:

1. A one-line note that every figure is mock data.
2. Four MetricCards: Total invested, Current value, Active investments, Open deals.
3. PortfolioSummary (holdings) and RecentActivity (items), each showing a friendly empty-state message when its list is empty.

## Out of scope

- New routes or nav destinations beyond Home, Portfolio, Deals, Profile (see `docs/dashboard-routing-plan.md`)
- Sign-in forms, auth state, or a real signed-in user (the header shows a placeholder only)
- Live data: Supabase, loaders, server functions, or fetching inside components
- Chart libraries, settings panels, notifications, theming changes, new dependencies
