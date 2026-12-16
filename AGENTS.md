# Kalling: rules for every AI that works in this repo

Read this file before every task. It applies to Claude Code, Codex, and any other AI.
Karan (chulkara) owns the product and approves every merge. You build; he decides.

## What Kalling is
An AI-native brokerage for $1M to $5M HVAC companies in New Jersey and New York (up to $8M in revenue when an
owner wants Kalling to run the sale; letters aim at $1M to $5M). Agents do the
grunt work, people confirm. "The Apple of business brokerage": frictionless for owners who are not
technical, without compromising security, legality or diligence. The app lives in `demo/`.
The product record (strategy, ideas by priority, shipped updates) is the Google Doc
"Kalling Master Document". Karan or Claude updates it; you do not need access to it.

## Hard rules
1. Never merge, deploy, apply a database migration, activate public intake, or change anything
   outside this repo without Karan's explicit approval in the conversation.
2. Never auto-send or auto-approve. Anything that reaches an owner, buyer, lender or anyone outside
   the firm is a draft that a named person approves.
3. Fictional data only. No real owners, buyers, emails, phone numbers or financials in code,
   fixtures, tests or screenshots.
4. Models stay local (Ollama: `gemma4:12b` by default for real jobs, `qwen3:4b` as the fallback while it is not
   installed, `qwen3:8b|14b` optional; `qwen3.5:9b`, `gemma4:e4b`, `granite4.2:8b` on the test sets in `demo/evals/`
   only, with fictional data; see `demo/lib/agentProtocol.ts`). No paid APIs,
   no cloud model calls, no new third-party services.
5. No service-role keys or secrets in the browser or the repo. Database access goes through
   row-level security and `security definer` functions with explicit permission checks.
6. Numbers are computed in code, never written by a model. Every figure an owner or buyer sees
   must trace to a source (document and page, or a named input).
7. Write `-`, never `--`, in any user-facing text.
8. Plain words for owners: sentence case, no jargon, say what happens next.

## Before the first real owner (Karan, Dec 1)
Everything below costs money or adds a service, so it waits for Karan's go-ahead. It is tracked in the "Kalling
Growth Plan" Google Doc under "Before the first real owner". Whenever Karan mentions SOC 2, security reviews, a real
owner who wants to sell, a real buyer, or real documents, remind him of this list before doing the work:
- Supabase Pro (about $25 a month) in a separate production project in a US region: no pausing, daily backups.
- A dedicated Mac mini (32 to 64 GB) for the agents, always on, with FileVault on.
- An attorney: NJ and NY licensing, fees from both sides, outreach rules, how long owner files are kept.
- Later: a cloud model only under a no-retention, no-training agreement; SOC 2 (Supabase Team plan) when buyers or
  lenders ask; point-in-time recovery and an off-site backup copy.
Free, and done or to keep doing: two-step sign-in on Supabase, GitHub and Google; real owner files only in the
portal's private storage, never email or Drive; the worker clears a job's working copy once Kalling has the result;
new models tried on fictional test sets only; FileVault on the Mac.

## Lanes: who works where
- Claude Code works on branches named `claude/<feature>-<yyyymmdd>`.
- Codex works on branches named `codex/<feature>-<yyyymmdd>`.
- Never commit to another AI's branch, and never to `main`. One feature per branch and PR.
- Before starting, claim the item in `BUILD_BOARD.md` (owner, branch, status `Building`) in your
  first commit. If an item is already claimed, stop and say so.
- If your work must touch a file another open PR is changing, say so in your PR description.

## Definition of done (before asking Karan to merge)
Run from `demo/`:
- `npx tsc --noEmit -p .` passes.
- `npm test` passes (unit and database permission tests).
- `npm run build` passes.
- With the dev server running (`npm run dev -- --host 127.0.0.1 --port 4173`): `npm run e2e`,
  `npm run e2e:seller`, `npm run e2e:execution`, `npm run e2e:sample`, `npm run e2e:matches`,
  `npm run e2e:ask`, `npm run e2e:sourcing`, `npm run e2e:owner` pass, plus any new e2e you added.
- New logic has unit tests; new screens are checked at 390px wide with no sideways scroll.
- Database changes: a new file in `demo/production/migrations/` plus PGlite tests in
  `demo/production/tests/` that prove who can and cannot read and write. Karan applies it by hand
  in the Supabase SQL Editor; write the exact steps in the PR.
- `BUILD_BOARD.md` row updated to `In review` with the PR number.
- The PR description says what changed for owners, buyers or advisors, what was checked, and
  anything Karan must do.

## Reviewing the other AI's PR
When Karan asks you to review a PR from the other lane, read the diff and report only real
problems: bugs, permission or privacy leaks, broken rules above, missing tests. Post findings as a
PR comment or in the conversation. Do not push to their branch.

## Commits and PRs
- Commit messages end with your own attribution line (for example `Co-Authored-By:` for Claude).
- Keep PRs to one feature. Stacked PRs are fine if each is labelled "Stacked on #N".
