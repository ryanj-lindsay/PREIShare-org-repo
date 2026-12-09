# CI concepts notes — PREIshare dashboard

Plain-language notes that link the pains in `docs/ci/pr-pain-and-goals.md` to CI ideas, so the inventory, design, and workflow steps that follow use the same words. Concepts only; no workflow YAML here.

## In my own words

**Continuous integration (CI)**
CI means a shared robot runs the same setup and quality checks every time someone proposes a change. For us that's every pull request into `main`. We find out within minutes whether the change still installs, typechecks, and builds, *before* it reaches `main` and Vercel ships it to Production.

**Pipeline / workflow**
A pipeline is the ordered recipe of automatic steps. GitHub calls the file that holds it a *workflow* (a YAML file in `.github/workflows/`). For PREIshare the recipe is roughly: get the code → set up Node → `npm ci` → `npm run typecheck` → `npm run build` (then lint and test once those scripts exist). People write the recipe. A fresh cloud machine (a *runner*) follows it the same way every time.

**Green check vs red X**
- **Green ✓**: every required step passed. It means "the basics are proven, a human can now spend review time on the real questions." It is *not* an approval and not permission to merge without reading.
- **Red ✗**: at least one step failed, and the PR page shows which one. Don't merge. A person reads the error, fixes it, pushes again, and waits for green.
- **Yellow / pending**: still running. That isn't a pass yet either.

**Why every pull request (for PREIshare)**
Our pains are checks that depend on memory, "works on my machine" installs, broken code reaching `main` (which auto-deploys to Vercel), and reviewers re-running builds by hand. Running one pipeline on *every* PR, including small docs PRs and changes an AI agent wrote, gives everyone the same signal. A check that runs only "when someone remembers" would just bring back the problem we're fixing.

## Pain → CI idea map

| Pain (from `pr-pain-and-goals.md`) | CI idea |
| --- | --- |
| No cloud check runs on a PR | A workflow triggered by `pull_request` runs automatically when a PR is opened or updated |
| Checks depend on memory (typecheck/build skipped under pressure) | The same steps run every time; nobody has to remember them |
| "Works on my machine" installs | Clean runner, `npm ci` from `package-lock.json`, one pinned Node version |
| Broken code reaches `main` and Production | Checks run *before* merge; a red X is visible on the PR (and can later be made required) |
| Reviewers redo machine work | Reviewers check the green/red result first and spend their time on design, RLS, migrations, secrets |
| No lint or test scripts yet | CI says honestly that lint/test are "not configured yet" instead of faking a pass; adding them is follow-up work |
| No line between machine and human judgment | CI owns install/typecheck/build; humans own approval and merge; AI prompts only assist humans |

## Non-examples ("CI washing") — not real CI

1. **Only building on my laptop.** The proof stays on one machine with its own `node_modules` and Node version. Teammates and the PR never see it.
2. **Merging because an AI comment said "LGTM."** An AI reading a diff can't run `npm run build`. It is a reviewer's helper, not a pipeline result and not a merge decision.
3. **A workflow file that never triggers on `pull_request`.** Our existing `seed-property-embeddings.yml` is manual-only (`workflow_dispatch`). It is real automation, but it is not CI, because opening a PR never runs it.
4. **Running checks only on `main` after merge.** By then Vercel may already have deployed the broken commit. The feedback arrives too late.
5. **A step that can't fail**, such as `npm run lint || true`, or an `echo "tests passed"` when no tests exist. The check is always green, so the green means nothing.
6. **Relying on the Vercel Preview build as our CI.** It catches build errors, but it doesn't typecheck the whole repo, and teammates can't easily see it or require it as a PR check we control.

## What I will demand from later agent-written YAML (preview)

- Triggers on `pull_request` to `main` (and `push` to `main`), not only manual clicks.
- Clear, separately named steps in order: checkout → Node setup → `npm ci` → typecheck → build, then lint/test when they exist.
- Any failing step fails the job (red X). No `|| true`, no `continue-on-error` on required checks.
- No real secrets in the PR workflow: the build must work with placeholder public env values. Least-privilege `permissions: contents: read`.
- Nothing that merges, approves, deploys, or runs migrations or the seed.

## Open questions for inventory/design steps

- Exactly which scripts exist in `package.json` today, and which are safe in CI? (`typecheck`, `build`, and the intentional-failure `typecheck:errors`, which must *not* be a CI gate)
- Which Node version should CI pin to match Vercel and local dev?
- Does `npm run build` need `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` at build time, and are placeholder values enough?
- Should the CI check become a *required* status check on `main` (a branch protection setting a person controls)?
- When do we add a real `lint` and `test` script, and which tools (ESLint? Vitest?) does the team agree on?
