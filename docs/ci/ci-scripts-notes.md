# CI scripts notes — PREIshare dashboard

Every command the PR workflow (`.github/workflows/pr-ci.yml`, "PR CI") runs, how to run the same thing on your machine, and what CI deliberately does **not** check. If this file and the YAML ever disagree, the YAML is what runs; fix this file.

## Package manager

- CI uses: **npm** (Node **22**, via `actions/setup-node@v4` with `cache: npm`)
- Lockfile: **`package-lock.json`**. CI installs with `npm ci`, which refuses to run if the lockfile and `package.json` disagree. If CI fails at install, run `npm install` locally and commit the updated lockfile.

## Scripts CI calls (in workflow order)

| # | Workflow step name | Command CI runs | What it is (from `package.json`) | Typical time |
| --- | --- | --- | --- | --- |
| 1 | Install dependencies (npm ci) | `npm ci` | (npm built-in) clean install from `package-lock.json` | ~5 s (with cache) |
| 2 | Lint (npm run lint) | `npm run lint` | `eslint .` using `eslint.config.js` | ~2 s |
| 3 | Typecheck (npm run typecheck) | `npm run typecheck` | `tsc --noEmit -p tsconfig.typecheck.json` | ~5 s |
| 4 | Test (npm run test) | `npm run test` | `vitest run`: one run, **not watch mode**, of `src/**/*.test.ts` | ~1 s |
| 5 | Build (npm run build) | `npm run build` | `vite build` (TanStack Start client + server + Nitro) | ~6 s |

Any step failing stops the job and turns the PR check red at that step. No step uses `continue-on-error`, and none needs secrets or `.env` values.

## Reproduce CI locally (same order)

From the repo root, with Node 22:

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
```

Or, to stop at the first failure just like CI:

```bash
npm ci && npm run lint && npm run typecheck && npm run test && npm run build
```

Tips:
- **CI is red but it passes for you?** Run `npm ci` (not `npm install`), so you test exactly the lockfile, and check `node -v` is 22.
- **Lint failure:** the log shows `file:line:col  error  message  rule-name`. Fix the code. Only change `eslint.config.js` if the team agrees the rule is wrong for us.
- **Test failure:** run `npx vitest` (watch mode) locally to re-run as you edit. CI always uses `vitest run`.
- **Build-only failure** (typecheck passed): often a server-only import (`*.server.ts`, `process.env` secrets) reaching browser code. Read the first error in the log.

## What the checks cover

- **Lint:** ESLint recommended rules + typescript-eslint recommended + React `rules-of-hooks` (error) and `exhaustive-deps` (warning). No formatting or style rules. Ignores generated `src/routeTree.gen.ts`, the intentional-error fixture, Deno code in `supabase/functions/`, and build output.
- **Tests (17, offline):**
  - `src/lib/embeddings/generate.test.ts`: embedded-text format, the 384-dimension check, and the `empty_input`, `input_too_long`, `missing_api_key`, `dimension_mismatch`, and `provider_error` paths. `fetch` is stubbed, so there's no real network.
  - `src/lib/property-search.test.ts`: empty/too-long query rejected; query embedded and `match_properties` called with a clamped top-K; results best-first; embedding failure reported as an error, not as empty results. A fake Supabase client is used.
  - `src/components/layout/navConfig.test.ts`: unique nav paths; path lookup.

## Scripts CI does NOT call (on purpose)

| Script | Why not in CI |
| --- | --- |
| `typecheck:errors` | Teaching fixture: **fails on purpose** (exit 2). It would make every PR red |
| `generate-routes` | `tsr generate` writes a different route tree than `vite build` does, which would cause false "changed files" |
| `dev`, `preview` | Long-running servers, not checks |
| `scripts/seed-property-embeddings.ts` | Writes to the live database with the service-role key. Manual-only workflow, never on PRs |

## Intentional gaps

- **No end-to-end / browser test suite in CI** (no Playwright or Cypress). Pages, auth flows, and the live search are checked by people and in the verification docs.
- **No tests against a real Supabase database** (no migrations, RLS, or `match_properties` in CI). That needs a test project or local Supabase, which is Bucket B in `project-ci-inventory.md`.
- **No Deno check** of `supabase/functions/embed`.
- **No coverage threshold and no formatting (Prettier) gate.**
- **No deploy step.** Vercel deploys `main` on its own.
- A green check means these five steps passed. It does **not** mean the change is approved; people review and decide the merge.
