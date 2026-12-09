# PREIshare Sprint 6 — Stakeholder Handoff

**Audience:** PREIshare product owners, tech leads, and reviewers
**Sprint goal:** Continuous integration on every pull request, plus AI-assisted review that does not replace human judgment
**Date:** 2026-12-09
**Author:** Ryan

---

## Executive summary

Every pull request into `main` now gets an automatic **"PR CI / checks"** run on GitHub. Within about 30 seconds it installs the project cleanly, then lints, typechecks, runs the unit tests, and builds the app, and it shows a green check or a red X naming the step that failed. We proved it on a real PR: a deliberate type error turned the check red, and the fix turned it green. People still decide what gets merged. The check doesn't deploy, uses no secrets, and AI review prompts only help reviewers read changes faster. **One decision is still needed:** a repo admin should turn on branch protection so a red check actually blocks the merge button.

---

## 1. Client story recap (why we did this)

Before this sprint, nothing ran in the cloud when someone opened a pull request. Installing, typechecking, and building happened only if the author remembered to do it on their own laptop, and results differed between machines. Broken code could land on `main`, which Vercel automatically deploys to the live site. Reviewers who wanted to know "does this even build?" had to pull the branch and try it themselves. (`docs/ci/pr-pain-and-goals.md`)

**What changed:** One GitHub Actions workflow (`.github/workflows/pr-ci.yml`) runs the same five checks on every pull request, on a clean machine, in the same order every time. We designed it on paper first (`docs/ci/pipeline-design.md`), using only scripts that really exist in the project (`docs/ci/project-ci-inventory.md`). **Humans still decide** whether a change is right for the product and whether it gets merged.

---

## 2. What is automated on every pull request

Workflow **PR CI**, job **`checks`**. It runs on every pull request into `main` (when opened, on every new push, and when reopened), on every push to `main`, and on demand.

| Stage | What runs | Where defined |
| --- | --- | --- |
| Install | `npm ci`: clean install exactly from `package-lock.json`, Node 22 | `pr-ci.yml` step "Install dependencies (npm ci)" |
| Lint | `npm run lint` (ESLint: TypeScript + React hooks rules) | step "Lint (npm run lint)"; `eslint.config.js` |
| Typecheck | `npm run typecheck` (TypeScript compiler, no output) | step "Typecheck (npm run typecheck)" |
| Test | `npm run test` (Vitest, 17 unit tests, single run) | step "Test (npm run test)"; `src/**/*.test.ts` |
| Build | `npm run build` (the same app build Vercel does) | step "Build (npm run build)" |

How to reproduce any step locally, in the same order: `docs/ci/ci-scripts-notes.md`.

**How to read the result:** **Green ✓** means all five passed and a human can now review the substance. It is not an approval. **Red ✗** means the PR page shows the failed step and its error, and later steps are skipped. Fix the PR and push again; don't skip the check.

**What CI does *not* do (by design):**
- Does not deploy anything. Vercel keeps deploying `main` on its own.
- Does not touch Supabase: no database, no migrations, no seed script.
- Does not use or print any secret. It only has read access to the code.
- Does not approve, merge, or judge product/UX decisions, and does not replace reading the diff.

---

## 3. What humans still decide

| Decision | Owner | Why it stays human |
| --- | --- | --- |
| Approve / request changes / merge | Reviewer / maintainer | CI proves the checks ran, not that the change is right |
| Supabase security: row-level security policies, grants, who can read what | Reviewer (with tech lead for schema changes) | CI never connects to the database. A policy can compile and still leak data |
| Migrations and their order | Tech lead | They are applied by hand; whether existing data survives is a judgment call |
| Secret and env configuration (Supabase keys, DB password, Vercel env) | Maintainer | Credentials live in Vercel, Supabase, and GitHub settings, never in the workflow file, a PR, or an AI chat |
| Using AI review prompts, and what to do with their output | Reviewer | AI can miss context or be wrong; it's a reading aid |
| Enabling required status checks (branch protection) | Repo admin | It's a repository setting, not something the YAML can do |
| Accepting or fixing a failing / flaky check | Tech lead | Fix or quarantine it with a plan; never "just disable CI" |

**AI-assisted review boundary:** `docs/ci/ai-pr-review-prompts.md` gives reviewers three copy-paste prompts: a diff summary, PREIshare-specific risk flags (auth, Supabase data access, migrations, secrets), and questions for the human reviewer. Every prompt forbids the AI from saying "approve," "LGTM," or "safe to merge," or claiming CI results. Reviewers must never paste `.env` values or keys into an assistant. **Only a person merges.**

---

## 4. Turning on required checks (for a repo admin)

Follow **`docs/ci/branch-protection-checklist.md`**. In short, for branch `main`:

1. Require a pull request before merging, with **at least 1 human approval** (and dismiss stale approvals on new commits).
2. Require status checks to pass, and pick **`checks`** (shown as "PR CI / checks"). GitHub now knows it, because it has run on a PR (#2).
3. Require branches to be up to date, block force pushes, and don't allow bypassing.
4. **Do not** require the manual "Seed property embeddings" workflow, Vercel preview status, or `typecheck:errors` (it fails on purpose).
5. Verify with the four steps at the end of the checklist (open a PR, see "Required", break it, fix it).

The team works from forks, so each repo (each fork and the upstream org repo) needs its own rule.

---

## 5. Known limits and risks (honest scope)

| Limit | Impact | Recommended next action |
| --- | --- | --- |
| **Branch protection is not on yet** | A red PR can still be merged by hand, and a direct push to `main` is only checked after it lands | Admin enables the rule in §4 |
| **Secrets / private env** | CI has no Supabase keys by design, so nothing that needs a live project runs in PR CI | Keep it that way for PRs. If integration tests are wanted, use a separate test project with GitHub Secrets that fork PRs can't reach; never commit `.env` |
| **Supabase / external services** | RLS policies, migrations, the `match_properties` search function, and the `embed` Edge Function are **not** tested by CI; only humans review them | Decide next sprint whether a local Supabase (Docker) job for migrations + RLS tests is worth it |
| **Thin test suite** | 17 unit tests cover the embedding, search, and nav helpers only; pages and server functions are untested | Add tests for listing/property validation and server functions next |
| **Flaky tests** | None seen yet in 8 runs (tests are offline and stub the network). If a flaky test appears, a random red X erodes trust | Quarantine or fix flakes, and track them in an issue; don't disable the workflow or add `continue-on-error` |
| **Local vs CI script drift** | If someone changes a script name or Node version locally, CI and laptops can disagree | Keep `package.json` scripts and `docs/ci/ci-scripts-notes.md` in sync; consider pinning Node 22 in `package.json` `engines` |
| **AI review accuracy** | Tried on one small diff only; AI may misjudge severity (it rated a hard compile error "MEDIUM") | Keep treating CI as the source of truth and AI as hints |

---

## 6. Verification snapshot

From `docs/ci/e2e-verification-log.md` (2026-12-09):

- **PR opened / workflow triggered:** yes. PR #2 (throwaway, closed without merging) triggered PR CI run **#6** on `opened` and run **#7** on `synchronize`.
- **Expected step order observed:** yes. Checkout → Node 22 → `npm ci` → Lint → Typecheck → Test → Build.
- **Failure experiment:** yes. A deliberate type error turned run #6 **red at Typecheck**, with Test and Build skipped and the error shown on the PR. The revert turned run #7 **green**.
- **Clean local mirror:** a fresh clone with no `.env` passed all five commands (17/17 tests).
- **Fix cycles:** 3 (a real lint finding fixed; the red→green loop; GitHub's Node 20 deprecation warning fixed by moving to `checkout@v5` / `setup-node@v5`, with run #8 green and no warnings).
- **AI review trial:** Prompt 2 on the PR #2 diff flagged the 384-dimension contract with no approval wording; a person closed the PR.
- **Blockers:** none for using CI today. Branch protection awaits an admin decision.
- **Gate credibility:** **Credible with gaps** (see §5).

---

## 7. Artifact index (Sprint 6 CI)

| File | What it is |
| --- | --- |
| `docs/ci/pr-pain-and-goals.md` | The problem, goals, human boundaries, and success signals |
| `docs/ci/ci-concepts-notes.md` | Plain-language CI vocabulary and "CI washing" non-examples |
| `docs/ci/project-ci-inventory.md` | What the repo can run headless vs needs secrets vs stays human |
| `docs/ci/pipeline-design.md` | The pipeline design the workflow implements |
| `.github/workflows/pr-ci.yml` | The workflow itself (job `checks`) |
| `eslint.config.js`, `vitest.config.ts`, `src/**/*.test.ts` | Lint and unit-test setup added this sprint |
| `docs/ci/ci-scripts-notes.md` | Every command CI runs and how to reproduce it locally |
| `docs/ci/branch-protection-checklist.md` | Admin steps to make the check required |
| `docs/ci/ai-pr-review-prompts.md` | AI review prompt pack (advisory only) |
| `docs/ci/e2e-verification-log.md` | Evidence that it all works, plus known gaps |

---

## 8. Next sprint follow-ups (concrete)

1. **Admin: enable branch protection on `main`** requiring `checks` and 1 approval (checklist §"Status check to require"), then run its 4-step verification and note the result in the verification log.
2. **Add tests for `validateProperty` and the listing form schema** (`src/routes/dashboard/properties.new.tsx`, `src/lib/listings/schema.ts`). Move `validateProperty` into `src/lib/` so it can be tested without the route.
3. **Pin Node 22** in `package.json` (`"engines": { "node": "22.x" }`) and add `.nvmrc`, so local, CI, and Vercel can't drift.
4. **Rename the Sprint 5 migrations** so their filenames sort after the Sprint 4 ones, then prototype a CI job that runs `supabase start` + migrations against a throwaway database (no production keys).
5. **Add a `deno check supabase/functions/embed/index.ts` step** once the team agrees to install Deno in CI.
6. **Add a CODEOWNERS file** so changes to `supabase/migrations/` and `src/lib/auth/` automatically request the tech lead's review.
7. **Watch for concurrency cancellation** on the next PR with quick back-to-back pushes, and record it in the verification log.
