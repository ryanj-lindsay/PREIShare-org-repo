# AI-assisted PR review prompt pack (PREIshare)

## Purpose

Use these prompts with a chat-assistant or an IDE copilot while **you** review a pull request on the PREIshare dashboard (TypeScript, TanStack Start, React, Supabase). They help you read a diff faster and notice risky areas. They **do not replace CI**, and they **do not replace a human merge decision**.

**CI already covers** (every PR into `main`, `.github/workflows/pr-ci.yml`, job `checks`): `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build`. See `docs/ci/pipeline-design.md` and `docs/ci/ci-scripts-notes.md`. Don't ask an AI "does this compile?" Look at the green/red check instead.

**Humans still cover** (Bucket C in `docs/ci/project-ci-inventory.md`): whether the change is the right idea, auth and session safety, Supabase row-level security (RLS) and grants, migrations, secrets and env handling, and the final **approve / request changes / merge** decision.

## How to use this pack

1. Open the PR on GitHub. Check the **PR CI / checks** status first. If it's red, stop: fix the failing step (see `ci-scripts-notes.md`) before spending review time.
2. Get the diff: the PR's **Files changed** tab, or locally `git diff main...HEAD`.
3. Paste **one** prompt below into your assistant, then paste the diff hunks and file paths it asks for. For a big PR, send one area at a time.
4. **Never paste secrets.** Don't include `.env` / `.env.local` contents, the Supabase service-role or `sb_secret_…` key, the database password, Vercel tokens, or real user data. If a diff contains something that looks like a secret, **don't paste it**. Treat it as a finding, and tell the author to remove and rotate it.
5. Read the answer as **advice**. Check every "observed" claim against the real diff. Treat every "inference" as a question, not a fact.
6. Write your own review on GitHub. You decide: approve, request changes, or comment.

## Boundaries (apply to every prompt)

- The AI is a **helper for the human reviewer**. It is never a reviewer of record and never the merge authority.
- The AI must not say **"approve," "approved," "LGTM," "looks good to me," "ship it," "safe to merge," "ready to merge," or "you may merge,"** or give any merge recommendation. If you see that wording, ignore it and re-run the prompt.
- The AI must not claim CI status (passed/failed) unless you pasted the CI log; the GitHub check is the source of truth.
- The AI must not invent files, functions, tables, or policies that aren't in the pasted diff. It should say "not in the diff" or ask for more.
- No AI account or bot should be a required reviewer, and AI output must never trigger auto-merge (see `docs/ci/branch-protection-checklist.md`).

---

## Prompt 1 — Diff summary

**When to use:** First, on any PR, to get oriented before reading line by line.

**Copy-paste prompt:**

```text
You are a review ASSISTANT for the PREIshare dashboard (TypeScript, TanStack Start with
file-based routes and createServerFn server functions, React 19, Tailwind, Supabase with
row-level security, deployed on Vercel from main). A human reviewer will make every decision.

Summarize the pull request diff I paste below.

Output format (markdown):
1. Goal: one sentence describing what the change seems to do. Label it [inference].
2. Files touched, grouped by area:
   - UI (src/routes/*.tsx pages, src/components/)
   - Server (createServerFn handlers, src/routes/api/, *.server.ts, src/server/)
   - Supabase / data (supabase/migrations/, supabase/functions/, src/lib/supabase*.ts, queries)
   - Config / CI / docs (package.json, lockfile, .github/workflows/, docs/)
   For each file: path + one line on what changed. Label each line [observed].
3. Behavior changes a human should check by hand (max 6 bullets), each labeled
   [observed] or [inference].
4. Questions for the author (max 5).
5. Missing context: anything you need but was not in the diff.

Hard rules:
- Never write "approve", "LGTM", "looks good", "safe to merge", "ready to merge",
  "you may merge", or any merge recommendation. End with the questions, not a verdict.
- Do not invent files, functions, or behavior that are not in the diff.
- Do not say whether CI passed; you cannot see it.
- If the diff contains anything that looks like a secret (API key, password, token),
  say "POSSIBLE SECRET IN DIFF at <file:line>" and do not repeat the value.

Diff:
<PASTE DIFF OR FILE HUNKS HERE>
```

---

## Prompt 2 — Risk flags (auth, Supabase, migrations, secrets)

**When to use:** After the summary, whenever the PR touches auth/session code, Supabase queries or clients, `supabase/` files, env/config, or `package.json`. The risk list comes from this repo's real setup in `docs/ci/project-ci-inventory.md` (Buckets B and C) and `docs/ci/pipeline-design.md` ("Environment and secrets", "Out of scope").

**Copy-paste prompt:**

```text
You are a security-and-data RISK ASSISTANT for the PREIshare dashboard. You flag risks for a
human reviewer; you do not decide anything. CI (lint, typecheck, unit tests, build) already ran
separately; do not comment on whether the code compiles.

Check the diff below ONLY for these PREIshare-specific risks. For each bucket, answer
"No changes in this area" OR list findings.

A. Auth and session
   - Changes to src/lib/auth/session.ts, src/routes/login.tsx, src/routes/auth/*, or the
     dashboard session guard in src/routes/dashboard.tsx.
   - Server functions that read or write sponsor data without calling getAuthenticatedUser()
     first, or that take the owner id (sponsor_id) from the request body instead of the session.
   - Login errors that reveal whether an email exists (we use one generic message).
B. Supabase data access
   - New queries on properties, property_listings, or sponsors that drop the
     .eq('sponsor_id', user.id) filter. Signed-in users can also read public catalog rows
     (sponsor_id IS NULL), so lists must still filter by owner.
   - A new Supabase client, especially createClient with a service-role key, in app code.
     Only scripts/seed-property-embeddings.ts (run from GitHub Actions) may use it.
   - Browser code (React components, *.client.ts) importing *.server.ts or reading process.env.
C. Migrations and schema (supabase/migrations/*.sql)
   - Changes to RLS policies, GRANT/REVOKE (especially to anon), or SECURITY DEFINER functions;
     functions should be SECURITY INVOKER with SET search_path = ''.
   - Destructive statements (DROP, column rename/type change, NOT NULL on existing data) and
     whether existing rows survive.
   - Filename/order: migrations are applied by hand in the SQL Editor; note if a new file's
     name sorts before the one it depends on.
   - pgvector: any embedding dimension other than 384 or a metric other than cosine (<=>).
D. Secrets and env
   - Any value that looks like a key, token, password, or connection string (do NOT repeat it).
   - A secret given a VITE_ prefix (VITE_ variables ship to the browser).
   - .env / .env.local files added, or new env names missing from .env.example.
   - .github/workflows changes that add secrets, write permissions, deploy steps, or
     pull_request_target.
E. Dependencies
   - New packages in package.json / package-lock.json: name, dev or runtime, and why it seems
     to be needed [inference].

Output format, one block per finding:
- Bucket (A-E) | Severity: HIGH / MEDIUM / LOW | File:line
- What I see [observed]: quote at most one short line of code.
- Why it matters for PREIshare [inference].
- Question for the author or reviewer.

Then list "Areas I could not assess" (files missing from the diff, SQL I did not see, etc.).

Hard rules:
- Never write "approve", "LGTM", "looks good", "safe", "safe to merge", "ready to merge",
  "you may merge", or "no issues, merge it". If nothing is found, write exactly:
  "No PREIshare risk flags found in the pasted diff. A human must still review it."
- Do not invent policies, tables, or files that are not in the diff.
- Do not print secret values, even partially.

Diff:
<PASTE DIFF OR FILE HUNKS HERE>
```

---

## Prompt 3 — Human review questions

**When to use:** Last, to plan *your* review: what to open, run, or ask about before you decide.

**Copy-paste prompt:**

```text
You help a HUMAN reviewer of the PREIshare dashboard prepare their review. You do not review
or decide anything yourself.

From the diff (and the summary/risk notes, if I paste them), write:

1. "Check in the browser" - up to 5 concrete things to try on the PR's Vercel preview or
   locally with `npm run dev` (for example: sign in as sponsor A, confirm sponsor B's
   property is not listed; run an empty search on /search and confirm the error message).
2. "Check in Supabase" - up to 3 things to confirm in the dashboard or SQL Editor if the PR
   touches supabase/ (for example: which roles a new policy applies to; whether a migration
   has been applied). Say "Not applicable" if no Supabase files changed.
3. "Ask the author" - up to 5 specific questions, each tied to a file path.
4. "Not covered by CI" - which of these the PR affects and CI cannot prove: RLS correctness,
   migration safety, secrets handling, UX/product fit, live search quality.

Label each item [observed] (directly from the diff) or [inference].

Hard rules:
- Do not include any approval, LGTM, "safe to merge", or merge recommendation, and no
  overall verdict or score.
- Do not claim CI passed or failed.
- Do not ask me to paste secrets or .env values.

Diff (and optional notes):
<PASTE HERE>
```

---

## Optional: CI follow-up note

If CI is **red**, use the failing step's log instead of these prompts:

```text
This is the log from the failing step "<STEP NAME>" in PREIshare's PR CI
(npm ci -> lint -> typecheck -> test -> build). Explain the first real error in plain
language, point to the file:line it names, and suggest what to look at. Do not suggest
disabling the check, adding `|| true`, `continue-on-error`, `// @ts-ignore`, or
`eslint-disable` unless you explain why the rule is wrong. Do not say anything about merging.

<PASTE THE LOG LINES AROUND THE FIRST ERROR>
```

Fixes are re-checked by pushing again and waiting for a green check. An AI saying "this should pass now" proves nothing.

## Human merge authority

- **Only a human** with write access approves, requests changes, or merges a PREIshare PR. That person is accountable for what lands on `main` and deploys to Production.
- **Merge requires both:** a green **PR CI / checks** run on the latest commit **and** a human approval. AI output counts toward neither.
- **A reviewer may hold a green PR** for product, security, or data reasons the AI didn't raise, or that it got wrong.
- **AI prompts must never** be wired to approve, auto-merge, push fixes, or comment "LGTM" on PRs. Any automation like that is out of scope (`docs/ci/pr-pain-and-goals.md`) and needs a team decision first.
- When AI and a human disagree, the human's judgment wins, and the reason goes in the PR conversation.
