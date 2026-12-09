# PREIshare dashboard — CI project inventory

## Purpose

This lists what the PREIshare dashboard repo can run automatically on a GitHub-hosted runner for pull requests, what needs secrets or outside services, and what stays with humans. It answers the open questions at the end of `docs/ci/ci-concepts-notes.md` and the pains in `docs/ci/pr-pain-and-goals.md` ("checks depend on memory," "works on my machine," "broken code reaches `main` and Production").

**Downstream pipeline design must use only the package manager and script names found here.** Anything not listed is MISSING, not assumed.

How this was checked (2026-12-09): I read `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.env.example`, `.github/workflows/`, and `supabase/`. Then I made a **fresh clone with no `.env` file** and ran `npm ci`, `npm run typecheck`, `npm run build`, and `npm run typecheck:errors` to see what really passes on a clean machine.

## Repo facts

- **Package manager:** `npm`
- **Lockfile present:** `package-lock.json` (no `pnpm-lock.yaml` or `yarn.lock`, so there's no conflict)
- **Node version:** not pinned (no `engines` in `package.json`, no `.nvmrc` / `.node-version`). The clean run used Node **22**, which is also what `.github/workflows/seed-property-embeddings.yml` uses. CI should pin 22.
- **Node/TypeScript app signals:** `package.json` (`"type": "module"`), `tsconfig.json` (strict, `noEmit`, `moduleResolution: bundler`), `tsconfig.typecheck.json`, `src/`
- **Framework signals:** React 19 + TanStack Start/Router (`@tanstack/react-start` in `package.json`; `tanstackStart()` and `nitro()` plugins in `vite.config.ts`; file routes in `src/routes/`; generated `src/routeTree.gen.ts`), Tailwind v4 (`@tailwindcss/vite`), Supabase JS (`@supabase/supabase-js`, `@supabase/ssr`)
- **Test runner:** none found (no vitest, jest, or test files)
- **Lint tool:** none found (no ESLint or Prettier dependency or config)
- **Existing workflows:** `.github/workflows/seed-property-embeddings.yml`, a manual-only (`workflow_dispatch`) job that writes to the live database with secrets. **Not CI** and must stay out of PR checks.

## Scripts discovered in package.json

| Script name | Exact command (from package.json) | Role |
| --- | --- | --- |
| `dev` | `vite dev --port 3000` | local dev server (not a check) |
| `generate-routes` | `tsr generate` | regenerate route tree (not a check; see note below) |
| `build` | `vite build` | build |
| `preview` | `vite preview` | serve a finished build locally (not a check) |
| `typecheck` | `tsc --noEmit -p tsconfig.typecheck.json` | typecheck (the real gate) |
| `typecheck:errors` | `tsc --noEmit -p tsconfig.json` | **teaching fixture: expected to FAIL** (see Bucket C) |

Install command (not a script): `npm ci`, which installs exactly what `package-lock.json` says.

Missing common checks:
- typecheck: **present** (`typecheck`)
- build: **present** (`build`)
- lint: **MISSING**
- test: **MISSING**

> **Update (step 9):** lint and test are no longer MISSING. `lint` = `eslint .` (ESLint + typescript-eslint + react-hooks, config in `eslint.config.js`) and `test` = `vitest run` (Vitest, config in `vitest.config.ts`) were added as dev-only dependencies. Both are headless-safe (Bucket A) and verified in a clean clone. The table above is kept as the original snapshot. See `docs/ci/ci-scripts-notes.md` for the current list.

## Bucket A — Headless-safe on GitHub-hosted runners

Each of these needs only a clean checkout, the lockfile install, and public tooling. All were verified in a fresh clone **without any `.env` file**.

1. **`npm ci`** → install. Clean install from `package-lock.json`, which fixes "works on my machine." Clean run: exit 0, about 5 s.
2. **`npm run typecheck`** → typecheck. Catches type errors across `src/`, `scripts/`, and `data` imports before review. It excludes `supabase/functions` (Deno code) and the intentional-error fixture. Clean run: exit 0.
3. **`npm run build`** → build. Proves the TanStack Start app (client, server, and Nitro output) still builds, the same build Vercel will run on `main`. It catches server-only imports leaking into the browser bundle, which bit us in an earlier sprint. **It needs no env vars at build time**: Supabase values are read when the app runs (`process.env` / `import.meta.env` inside functions). Clean run: exit 0.

Order for this repo: **install → typecheck → build**. Typecheck goes first because it's faster and its errors are easier to read than bundler errors. Lint and test slot in after typecheck once they exist.

Whole sequence time on a clean clone: about 15 s (plus runner startup).

## Bucket B — Needs secrets, env, or external services

Do **not** put these in the first PR CI job.

| Check or step | Why it is not headless-safe | What would be required later |
| --- | --- | --- |
| Seed script `scripts/seed-property-embeddings.ts` (and its workflow) | Writes to the live Supabase database with `SUPABASE_SERVICE_ROLE_KEY`, which bypasses RLS. PRs from forks must never get it | Stays manual-only. A safe CI version would be a `--dry-run` against a separate test project with its own secrets |
| Calling the `embed` Edge Function | Needs network access to the live Supabase project and the public key; it costs compute and is flaky to depend on | Mock `generateEmbedding` in unit tests once a test runner exists |
| Applying `supabase/migrations/*.sql` | Needs a database (the live project, or a local Supabase in Docker) and the DB password. The Sprint 5 filenames also sort *before* the Sprint 4 ones they change (see `docs/pgvector-setup-plan.md`) | A local `supabase start` job against a throwaway DB, after renaming the migrations into the right order |
| Hitting `/api/properties/search` or any page that reads data | Needs `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` pointing at a real project, plus seeded data | Preview-deploy smoke tests, or an end-to-end test against a test project |
| Deploying to Vercel | Vercel already deploys `main` with its own env vars; a deploy token in CI adds risk | Leave deploys to Vercel's Git integration (out of scope this sprint) |
| `supabase/functions/embed/index.ts` typecheck | Deno code (uses `Deno.serve`, the `Supabase.ai` global); the app's `tsc` config excludes it | A `deno check` step if the team adds Deno to CI |

No secret values appear in this repo or this file. `.env.example` holds placeholders only.

## Bucket C — Human judgment (not a green/red check)

- **Approve or request changes, and decide to merge.** A green check only says "the basics pass."
- **Supabase security review:** RLS policies, grants, `security invoker` functions, what `anon` can read. CI can't tell whether a policy is *correct*, only whether the app compiles.
- **Migrations:** whether a schema change is safe for existing data, and the order it must be applied in.
- **Secrets and env:** that nothing secret got a `VITE_` prefix, and that no key was committed or logged.
- **Product/UX correctness:** whether the dashboard and search results make sense to a user.
- **AI review output:** read it as hints for the human reviewer; it never replaces the checks above or a person's decision.
- **`npm run typecheck:errors` is not a gate.** It intentionally fails (exit 2) because `src/fixtures/invalid-listings.errors.ts` holds a teaching example of type errors. A human reads its output when studying types. Putting it in CI would make every PR red.

## Notes and hazards for the pipeline design

- **Route tree:** `vite build` regenerates `src/routeTree.gen.ts` with the TanStack Start type registration. `npm run generate-routes` (`tsr generate`) writes a slightly *different* file (it drops that registration). So CI should **not** run `generate-routes` and fail on "uncommitted changes."
- **`.output/`** is build output; CI doesn't need to upload it.
- **`node_modules` cache:** `actions/setup-node` with `cache: npm` keys on `package-lock.json` (already used in the seed workflow).
- Use **`permissions: contents: read`**. CI needs no secrets and no write access.

## Feeds into

`docs/ci/pipeline-design.md` (next step) should use exactly: `npm ci` → `npm run typecheck` → `npm run build`, on Node 22, with lint and test marked "not configured yet" until scripts exist.
