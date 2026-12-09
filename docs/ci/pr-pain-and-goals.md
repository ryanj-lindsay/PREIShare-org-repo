# PREIshare PR pain points and Sprint 6 CI goals

The shared source of truth for this sprint's CI work. Later docs (`pipeline-design.md`, `project-ci-inventory.md`, the workflow, and the AI review prompts) should not contradict it.

## Client need (in my own words)

Right now a pull request on PREIshare is only as safe as the person who opened it remembered to be. Nothing in the cloud installs the project, typechecks it, or builds it when a PR is opened, so broken TypeScript or a page that won't build can land on `main`, and `main` is what Vercel puts in front of real users. We want GitHub to run the same install → typecheck → build checks on every PR, every time, and show a clear pass or fail on the PR. People still decide whether the change is a good idea and whether it gets merged.

## Current PR pain points

- **No cloud check runs on a PR.** The repo's only workflow (`.github/workflows/seed-property-embeddings.yml`) is a manual data-seeding job. Opening or updating a PR runs nothing.
- **Checks depend on memory.** `npm ci`, `npm run typecheck`, and `npm run build` only happen if the author runs them locally, and it's easy to skip them under deadline pressure or when an AI agent made the change.
- **"Works on my machine" installs.** A teammate with an old `node_modules` folder or a different Node version can pass locally while a clean install would fail.
- **Broken code reaches `main` and Production.** Vercel deploys `main` automatically. In Sprint 5, a server-only import leaked into the browser bundle, and only the Vercel build caught it, *after* the push.
- **Reviewers redo machine work.** A reviewer who wants to know "does this even build?" has to pull the branch and run it, instead of spending that time on design, data, and security questions.
- **No lint or test scripts exist yet.** `package.json` has `typecheck`, `typecheck:errors`, and `build`, but no `lint` and no `test`, so those checks can't be automated until the scripts exist.
- **No written line between machine and human judgment.** Nothing says which checks a robot owns, what a human must still judge (Supabase RLS, migrations, secrets), or what an AI review assistant may and may not say.

## Automated CI goals (machines should do these on every PR)

- Run on every pull request opened or updated against `main` (and on pushes to `main`).
- Install dependencies from `package-lock.json` in a clean environment (`npm ci`) on a pinned Node version.
- Run the TypeScript typecheck (`npm run typecheck`).
- Build the TanStack Start / React dashboard (`npm run build`) without real secrets.
- Run lint and tests **once those scripts exist**. Until then the workflow says plainly that they are skipped, rather than pretending they passed.
- Fail the PR check with a readable message when any required step fails, and show which step failed.

## Human review stays in charge

- A person approves or requests changes on every PR. A green check is not an approval.
- A person judges product and UX fit, Supabase row-level security, migrations, auth and session code, and anything touching secrets or `.env` files.
- A person decides whether to merge, even when CI is green, and may hold a green PR.
- AI review prompts only summarize, flag risks, and suggest questions. An AI never approves, says "LGTM," or tells anyone they may merge. The human who merges is accountable.
- Secrets (Supabase service-role key, database password) and Production settings in Vercel and Supabase stay outside PR automation and are managed by people.

## Out of scope for this sprint (do not solve in the goals brief)

- Deploying to Production from a PR workflow. Vercel already deploys `main`; CI only checks.
- Any automatic or AI-driven merge, approval, or auto-fix commits.
- Giving CI real Supabase keys, or running migrations or the seed script from PR checks.
- End-to-end browser tests, load or performance testing, and visual regression.
- New app features unrelated to CI quality.

## Success signals

- Opening or updating a PR against `main` starts **one** CI workflow, visible in the PR's Checks section within a minute or so.
- Its steps run in order: install → typecheck → build (then lint/test once they exist), and a failure stops the run at the step that broke.
- A deliberately broken PR (for example, a TypeScript type error) shows a **red** check with the failing step and error message on the PR page, with no need to "try it locally."
- A fixed PR turns the same check **green** without anyone touching settings.
- `docs/ci/ai-pr-review-prompts.md` exists, and none of its prompts can produce "approve," "LGTM," or "merge" wording.
- A short handoff explains what is automated, what humans own, and what is still missing (lint, tests).
