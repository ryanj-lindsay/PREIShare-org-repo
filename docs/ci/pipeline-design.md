# PREIshare PR CI — Pipeline Design

## Purpose

This is the plain-language design for automated checks on every pull request to the PREIshare dashboard. It is the **source of truth for the GitHub Actions workflow** we write next (`.github/workflows/pr-ci.yml`). It does **not** deploy anything and does **not** replace human review.

Inputs: `docs/ci/pr-pain-and-goals.md` (why), `docs/ci/ci-concepts-notes.md` (vocabulary and the "CI washing" traps to avoid), `docs/ci/project-ci-inventory.md` (what actually runs). Every command below comes from the inventory. Anything the inventory marked MISSING is a **gap**, not a step.

## Trigger

- **Event:** `pull_request`, for PRs **targeting `main`** (types: opened, synchronize, reopened, which is the default). Every push to a PR branch re-runs the checks.
- **Also:** `push` to `main`, so the branch Vercel deploys to Production always has a recorded result, even for direct pushes. That covers the pain "broken code reaches `main` and Production."
- **Also:** `workflow_dispatch` (a manual "Run workflow" button), for re-checking without a new commit.
- **Concurrency:** a newer push to the same PR cancels the older run, so the PR shows the result for the latest code only.
- **Goal:** every proposed change gets the same install → check → build loop *before* anyone discusses merging. (Pain: "No cloud check runs on a PR.")

## Ordered stages (happy path)

One job, `checks`, on `ubuntu-latest`, with a 10-minute timeout. The stages run in this order:

1. **Checkout**: fetch the PR's code so the runner has the proposed changes.
2. **Setup Node**: Node **22**. The repo pins no version (inventory: no `engines`, no `.nvmrc`); 22 is what we verified with and what the seed workflow already uses. (Pain: "works on my machine.")
3. **Install dependencies**: `npm ci`, a clean install exactly from `package-lock.json`. It fails if the lockfile and `package.json` disagree.
4. **Lint**: **gap**. No lint script or tool exists. The design includes a clearly labeled "Lint: not configured yet" note step so the gap is visible on every run. It must not pretend to pass anything.
5. **Typecheck**: `npm run typecheck`. Cheaper than a build and gives clearer errors, so it runs first. (Pain: "checks depend on memory.")
6. **Test**: **gap**. No test runner or script exists. Same treatment as lint: a visible "not configured yet" note.
7. **Build**: `npm run build`. Proves the TanStack Start client, server, and Nitro output still build, the same build Vercel runs after merge. It catches server-only code leaking into the browser bundle. (Pain: "broken code reaches `main` and Production.")

**Order changes from the scaffold, with reasons:**
- Lint and test are gaps, so their slots are placeholders, not checks.
- Typecheck runs before build because it takes about 5 s, while a build takes about 6 s and gives noisier errors. Both run in the same job, so `node_modules` is installed once.

## Commands / scripts (from inventory)

| Stage | Script or command (from `project-ci-inventory.md`) | Required on PR |
| --- | --- | --- |
| Install | `npm ci` | **Yes** |
| Lint | **gap**: no `lint` script (MISSING) | No (shown as "not configured") |
| Typecheck | `npm run typecheck` (`tsc --noEmit -p tsconfig.typecheck.json`) | **Yes** |
| Test | **gap**: no `test` script (MISSING) | No (shown as "not configured") |
| Build | `npm run build` (`vite build`) | **Yes** |

**Deliberately not used:**
- `npm run typecheck:errors` always fails on purpose (teaching fixture). It is never a gate.
- `npm run generate-routes` writes a different route tree than the build. It would create false "uncommitted changes."
- `dev` and `preview` are not checks.

## Failure policy

- Any required stage failing (install, typecheck, build) fails the job: a **red X** on the PR naming the failed step. The steps after it don't run.
- No `continue-on-error: true` and no `|| true` on required gates.
- The lint/test "not configured" notes only print a message. They can't fail, and they are clearly labeled as notes, not checks, so a green run never implies lint or tests passed.
- A run that hits the 10-minute timeout counts as a failure.
- Humans still decide the merge. CI only reports whether the automated gates passed. Making this check *required* in branch protection is a person's decision in GitHub settings, not something the workflow does.

## Caching intent

- Cache npm's download cache keyed on `package-lock.json` (built into `actions/setup-node` with `cache: npm`), so repeat PRs install faster. `npm ci` still installs fresh `node_modules` every time.
- Don't cache `node_modules`, `.output/`, or `.tanstack/` build output across runs, because stale output could hide a real break.
- The exact action settings land in the YAML; this records only the intent.

## Environment and secrets

- **No secrets in this workflow.** The inventory verified that install, typecheck, and build all pass with **no `.env` at all**, since Supabase values are only read when the app runs.
- `permissions: contents: read`: the job can read code and nothing else. It can't comment, push, merge, or touch deployments.
- PRs from forks get no secrets anyway. This design works the same for them, which matters because the team uses forks.
- The service-role key, DB password, and Vercel tokens never appear in CI. `VITE_SUPABASE_*` placeholders aren't needed either.

## Out of scope (this design)

- **No production deploy**, and no Vercel preview deploy from CI. Vercel's own Git integration keeps deploying `main`.
- **No live Supabase mutations:** no migrations, no seed script (it stays manual-only in `seed-property-embeddings.yml`), no calls to the `embed` function or the live search API.
- **No merge, approval, auto-fix commits, or AI decisions.** Merge approval stays with humans; AI review prompts (a later step) only assist them.
- Adding lint or test tooling (ESLint, Vitest). That's follow-up work; the design reserves their slots.
- Deno checking of `supabase/functions/`, end-to-end and browser tests, and performance tests.

## How each gate maps to a pain

| Gate | Pain it addresses (`pr-pain-and-goals.md`) |
| --- | --- |
| Runs on every `pull_request` | No cloud check runs on a PR |
| `npm ci` on Node 22 | "Works on my machine" installs |
| `npm run typecheck` | Checks depend on memory, especially for AI-written changes |
| `npm run build` | Broken code reaches `main` and Production |
| Red X with the step name on the PR | Reviewers redo machine work |
| Lint/test "not configured" notes | No lint or test scripts exist yet (the gap stays visible) |
| Read-only, no secrets, no merge | No line between machine and human judgment |

## Open questions (for later, not blocking the YAML)

- Which lint and test tools should the team adopt, and who owns adding the `lint` / `test` scripts?
- Should the `PR CI / checks` check become a required status check on `main`? (A repo-admin setting.)
- Should we pin Node in `package.json` `engines` so local, CI, and Vercel can't drift?
