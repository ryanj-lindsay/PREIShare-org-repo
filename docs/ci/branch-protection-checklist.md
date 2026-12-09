# Branch protection checklist (PREIshare PR CI)

## Purpose

This connects the automated green/red signal from `.github/workflows/pr-ci.yml` to merge policy on `main`, the branch Vercel deploys to Production. It's a handoff for **maintainers with admin access** to the repo. Contributors without admin rights can still read it to understand why a PR can't be merged yet.

**This sprint documents readiness only.** Nobody changes repository settings as part of the CI work; an admin decides when to turn these on.

Sources: `docs/ci/pipeline-design.md` (what the gate checks), `docs/ci/pr-pain-and-goals.md` (why: "broken code reaches `main` and Production"), `docs/ci/ci-scripts-notes.md` (how to reproduce a failure).

## Readiness: is the check trustworthy yet?

- [x] Workflow **PR CI** (`.github/workflows/pr-ci.yml`) runs on `pull_request` to `main` (types: opened, synchronize, reopened), so every new commit on a PR re-runs it.
- [x] One job, **`checks`**, runs `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build`. None of these steps uses `continue-on-error`.
- [x] No secrets are needed, so the check works the same for PRs from forks (the team works from forks).
- [x] Outdated PR runs are cancelled by `concurrency`, so the latest commit's result is the one shown.
- [x] Runs #1–#3 on `main` (commits `14f8c97`, `e313026`, `5684bc7`) all **completed successfully**, in about 13–22 s each.
- [ ] Prove a **red** run on a real PR (a deliberate type error) and a **green** re-run after the fix. (Next sprint step: CI verification.)
- [ ] The check has run green on at least one PR, so GitHub lists it in the status-check search box. GitHub only offers checks it has seen recently.

## Status check to require

In GitHub: **Settings → Branches → Add branch protection rule** (or **Rules → Rulesets → New branch ruleset**) for branch **`main`**:

| Setting | Value | Why |
| --- | --- | --- |
| Require a pull request before merging | **On** | Changes reach `main` only through a PR, where CI and people can see them |
| Required approvals | **1** (at least) | A human reviewer is the merge authority |
| Dismiss stale approvals when new commits are pushed | **On** | An approval covers the code that was reviewed, not later commits |
| Require status checks to pass before merging | **On** | Red CI blocks the merge button |
| Required check name | **`checks`** (shown on PRs as **"PR CI / checks"**) | The `checks` job in `pr-ci.yml`. It's the job name, not the workflow file name, that you pick |
| Require branches to be up to date before merging | **On** | The check must pass against the latest `main`, not an old base |
| Do not allow bypassing the above settings | **On** (or limit bypass to named admins, for emergencies) | Keeps "just this once" pushes from skipping CI |
| Allow force pushes / deletions on `main` | **Off** | Protects Production history |

If the job's `name:` in `pr-ci.yml` is ever renamed, update the required check here **and** in GitHub settings at the same time, or every PR will wait forever for a check that never reports.

## Humans stay in charge

- **CI green ≠ approved.** The required check proves only that install, lint, typecheck, tests, and build pass. A person still reviews the design, Supabase RLS policies and grants, migrations, auth/session code, and secrets and env handling, then approves or requests changes.
- **A person clicks merge** and is accountable for it, even when everything is green. A reviewer may hold a green PR.
- **AI review must never auto-merge or approve.** AI prompts (`docs/ci/ai-pr-review-prompts.md`) can summarize a diff and flag risks for the human reviewer. No bot or AI account should count as a required approval, and auto-merge should not be enabled for AI-generated PRs.
- **Red means stop.** Read the failing step's log, fix the code, push, and wait for green. Don't use admin bypass to merge a red PR.

## Do NOT require yet

| Check | Why not now |
| --- | --- |
| `Seed property embeddings` workflow | Manual-only data job that writes to the live database with the service-role key. It isn't a PR check |
| Vercel Preview deployment status | Vercel's own app reports it; previews can fail for account or limit reasons unrelated to the code. Treat it as information, not a gate |
| Any future optional or experimental job (e2e browser tests, coverage %, Deno check of `supabase/functions`) | Not written yet. Require a new job only after it has run reliably green on several PRs |
| `typecheck:errors` | Fails on purpose (teaching fixture). Never a gate |
| CODEOWNERS review | No `CODEOWNERS` file exists yet. Add one first if the team wants owners for `supabase/migrations/` |

## How to verify after an admin turns it on

1. Open a small PR into `main` and confirm **"PR CI / checks"** appears as *Required* in the PR's checks box.
2. Push a commit with a deliberate type error, and confirm the check goes red and the merge button is blocked.
3. Fix it, push, and confirm the check goes green. Merging still requires one approval.
4. Confirm a direct `git push` to `main` is refused (unless the person is on the bypass list).

## Notes for this repo

- The team contributes from forks to the upstream org repo (`EdTechForLearning/PREIShare-org-repo`). Each repo needs its **own** rule. The workflow file travels with the code, but branch protection is a per-repo setting.
- Pushes to `main` also run PR CI, so `main` keeps a green/red history. `main` runs queue instead of cancelling each other, so every commit that reaches Production gets a result.
