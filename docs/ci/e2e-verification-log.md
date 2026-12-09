# PREIshare PR CI — End-to-End Verification Log

**Date:** 2026-12-09
**Verifier:** Ryan (with a coding agent running the commands and GitHub steps)
**Repo / branch used:** `ryanj-lindsay/PREIShare-org-repo`, `main` plus a throwaway branch `ci/verify-red-green` (PR #2, closed without merging)
**Inputs checked:**
- `.github/workflows/pr-ci.yml`
- `docs/ci/ci-scripts-notes.md`
- `docs/ci/branch-protection-checklist.md`
- `docs/ci/ai-pr-review-prompts.md`

---

## 1. Static workflow review

Read `pr-ci.yml` line by line against the other three docs.

| Check | Result | Evidence / notes |
| --- | --- | --- |
| Triggers on `pull_request` (branches as designed) | **pass** | `pull_request: branches: [main], types: [opened, synchronize, reopened]`, plus `push: [main]` and `workflow_dispatch`, which `pipeline-design.md` documents |
| Job name clear for GitHub status checks | **pass** | One job, `checks`. GitHub shows it on PR #2 as check run **`checks`** (displayed "PR CI / checks"), the same name `branch-protection-checklist.md` tells admins to require |
| Step order | **pass** | checkout → setup Node 22 → `npm ci` → lint → typecheck → test → build. The design deliberately runs lint and typecheck *before* build (cheap checks first) instead of the scaffold's build → lint → test; the reason is recorded in `pipeline-design.md` |
| Each `run:` matches `ci-scripts-notes.md` | **pass** | `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`: all five appear in the notes' table in the same order, and the four scripts exist in `package.json` (`eslint .`, `tsc --noEmit -p tsconfig.typecheck.json`, `vitest run`, `vite build`) |
| Caching / install strategy | **pass** | `actions/setup-node` with `cache: npm` (keyed on `package-lock.json`); `npm ci` installs fresh `node_modules`; no build output cached |
| Fail-fast (a failed step fails the job) | **pass** | No `continue-on-error`, no `\|\| true`. Proven live in §3: Typecheck failed → Test and Build **skipped** → job failed |
| No plaintext secrets or unsafe `${{ }}` expansions | **pass** | No `secrets.*` anywhere. The only expressions are `github.workflow`, `github.event.pull_request.number`, `github.ref`, and `github.event_name` in `concurrency` (not user-controlled text, never put into a `run:` shell). `permissions: contents: read`. Uses `pull_request`, not `pull_request_target` |

**Static review summary:** The workflow does what the four docs say, in the documented order, with real script names and no secrets. The one deviation from the tutorial scaffold (lint and typecheck before build) is intentional and documented. One issue was found only at runtime (a Node 20 deprecation warning); it's in §5.

---

## 2. Local command dry-run

Run in a **fresh clone** (`git clone` of the repo into an empty folder), Node 22.23.5, **no `.env` file**, using the exact commands from `ci-scripts-notes.md`, in CI order.

| Order | Command | Result | Notes |
| --- | --- | --- | --- |
| 1 | `npm ci` | **pass** (exit 0) | Installs from `package-lock.json`, including the new ESLint/Vitest dev deps |
| 2 | `npm run lint` | **pass** (exit 0) | 0 problems. The first lint run *before* this log found 1 real error; see §5, cycle 1 |
| 3 | `npm run typecheck` | **pass** (exit 0) | |
| 4 | `npm run test` | **pass** (exit 0) | 3 files, **17 tests passed**, ~0.6 s; no network used |
| 5 | `npm run build` | **pass** (exit 0) | `.output/` produced; no env vars needed |
| — | `npm ci && npm run lint && npm run typecheck && npm run test && npm run build` | **pass** | One-line mirror from the notes; printed `CLEAN_ALL_PASS` |
| (not run in CI) | `npm run typecheck:errors` | exit 2, **as expected** | Intentional teaching fixture; listed under "Scripts CI does NOT call" |

---

## 3. PR loop checklist (no production deploy)

Real loop on **PR #2** "[CI verification - do not merge] Prove PR CI goes red, then green" (`ci/verify-red-green` → `main`):

1. Commit `ea6d793` added a deliberate type error: `EMBEDDING_DIMENSIONS: number = '384'` in `src/lib/embeddings/types.ts`.
2. Opened PR #2 → **PR CI run #6 (event: pull_request, opened): failed** in 19 s. Steps: checkout ✓, Node ✓, `npm ci` ✓, Lint ✓, **Typecheck ✗** (`Type 'string' is not assignable to type 'number'`, exit code 2), Test *skipped*, Build *skipped*. The error appeared as an annotation on the run.
3. Pushed fix `0bd4a24` (reverts the error) → **PR CI run #7 (pull_request, synchronize): success** in 27 s. Check run `checks` = `success`.
4. Closed PR #2 **without merging** (`merged: false`) and deleted the local branch. Nothing reached `main` or Production.

| Checklist item (from `branch-protection-checklist.md`) | Status | Evidence |
| --- | --- | --- |
| Workflow runs on `pull_request` to `main` | **Ready** | Run #6 triggered by `opened` |
| New commits on a PR re-run CI | **Ready** | Run #7 triggered by `synchronize` |
| A failing check is visible on the PR without "try it locally" | **Ready** | Run #6 red on PR #2, with the failing step and error annotation |
| Check name suitable as a required status check | **Ready** | Check run name `checks` ("PR CI / checks"), now known to GitHub because it ran on a PR |
| Concurrency / duplicate runs | **Ready (configured, not exercised)** | Group `pr-ci-<workflow>-<PR or ref>`, cancel-in-progress on PRs only. Runs #6 and #7 didn't overlap (the fix was pushed after #6 finished), so no cancellation was observed |
| Human still required for merge (CI ≠ auto-merge) | **Ready** | Workflow has `contents: read` only; it can't merge or approve. PR #2 was closed by a person |
| Branch protection actually turned on | **Blocked (by design)** | Needs an admin decision in repo settings; this sprint only documents readiness. Until then, a red PR can still be merged by hand |
| Readiness gaps listed | **Ready** | Checklist "Do NOT require yet" table (seed workflow, Vercel preview, future optional jobs, `typecheck:errors`, CODEOWNERS) |

**PR loop summary:** Yes. A teammate opening a PR tomorrow gets a red/green "PR CI / checks" result within about 30 s that names the failing step. The signal only *blocks* merging once an admin enables branch protection.

---

## 4. AI-assisted review dry-run (human remains accountable)

**Sample change used:** The PR #2 diff from commit `ea6d793`, one line in `src/lib/embeddings/types.ts`:
`- export const EMBEDDING_DIMENSIONS = 384` → `+ export const EMBEDDING_DIMENSIONS: number = '384' // DELIBERATE CI TEST: type error, do not merge`
**Prompt chosen:** Prompt 2 — Risk flags (auth, Supabase, migrations, secrets)
**Tool category used:** chat-assistant (Claude, given the prompt text exactly as written in the pack plus the diff)

**AI output (summary of what it returned):**
- Buckets A (auth), B (Supabase data access), D (secrets/env), E (dependencies): "No changes in this area."
- Bucket C, **MEDIUM**, `src/lib/embeddings/types.ts:11`: [observed] the embedding dimension constant changed from the number `384` to the string `'384'`. [inference] The constant is the contract with the `vector(384)` column and `match_properties`, so the dimension check could compare a number to a string. Question: "Was this change intended? The comment says 'do not merge'."
- "Areas I could not assess": the files that import the constant (not in the diff).

**AI output — what helped:**
- It tied a one-line change to the pgvector/384 contract (a PREIshare-specific risk from the pack), not a generic "looks like a typo."
- It kept [observed] vs [inference] labels and noticed the "do not merge" comment.
- It didn't claim the code compiles or that CI passed, as the prompt requires.

**AI output — problems:**
- None against the hard rules: no "approve," "LGTM," or "safe to merge" wording.
- It rated the issue MEDIUM; CI showed it was actually a hard failure. That's expected: CI, not the AI, is the source of truth for "does it compile."

**Human judgment call:** **Request changes / close.** The red CI check alone already blocks this; the AI flag only explained *why it matters* for search. In the real loop the PR was closed without merging. The decision was made by the person reviewing, not the assistant.

**Prompt fix applied?** No. The output stayed within the boundaries on the first run, so no change to `ai-pr-review-prompts.md` was needed.

---

## 5. Assess → fix → re-verify cycles

| Cycle | What failed / was found | Fix | Re-verify result |
| --- | --- | --- | --- |
| 1 | First local `npm run lint` (when lint was added in step 9): **1 error**, `'FIELDS' is assigned a value but only used as a type` in `src/routes/dashboard/properties.new.tsx` | Replaced the unused runtime array with a plain `type Field = 'title' \| …` union (commit `5684bc7`) | `npm run lint` → 0 problems; typecheck, test, and build still pass |
| 2 | Deliberate type error on PR #2 → CI run #6 **red** at Typecheck (intended test of the gate) | Reverted it in `0bd4a24` | CI run #7 **green** on the same PR |
| 3 | Run #6/#7 annotation: *"Node.js 20 is deprecated… actions/checkout@v4, actions/setup-node@v4"* (a warning, not a failure, but it would eventually break) | Bumped to `actions/checkout@v5` and `actions/setup-node@v5` (commit `57422db`); project Node stays 22 | CI run #8 on `main`: **success**, no annotations |

---

## 6. Gate credibility decision

**Decision: Credible with gaps**

**Credible because:**
- Real scripts, a real trigger, and proven red → green on an actual PR (#2, runs #6 → #7), with the failing step named and later steps skipped.
- Every check passes from a clean clone with no secrets, so fork PRs get the same signal.
- 8 runs so far; every failure was intended or explained.

**Known gaps (for the Step 12/13 handoff):**
1. **Branch protection is not enabled.** Until an admin requires `checks` on `main`, a red PR *can* still be merged by hand, and direct pushes to `main` still run CI only after the fact.
2. **Tests are thin:** 17 offline unit tests over the embedding, search, and nav helpers. No tests cover server functions, listing validation, or the React pages.
3. **No database checks:** RLS policies, migrations, and `match_properties` aren't exercised by CI (they need a test Supabase project). These remain human review items (Prompt 2, Bucket C).
4. **No end-to-end/browser tests** and no Deno check of `supabase/functions/embed`.
5. **Concurrency cancellation is configured but not yet observed** on overlapping pushes.
6. **AI dry-run was a single sample** on a one-line diff. Larger, multi-area PRs may need the "one area at a time" advice from the pack.
