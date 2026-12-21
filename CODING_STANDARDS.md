# Coding standards

Rules the verify gate does not enforce.

## Typecheck trap

A bare `npx tsc --noEmit` at the repo root exits 0 without checking a single
file: the root `tsconfig.json` sets `"files": []` and delegates through project
references. That silence shipped three runtime crashes — see `plans/001-*.md`.

## Lint ratchet

The ratchet's thresholds and overrides live in `eslint.config.js`.
`@typescript-eslint/no-explicit-any` and the shadcn rules are deliberately
`warn` — a permanently-red gate would mask new defects, and the shadcn rules are
mid-measurement; leave shadcn warnings alone.

## Money ledger

- `supabase/migrations/**` — the ledger; ledger math lives here only.
- `src/lib/moneyGuards.ts` — client-side money guards.
- `src/lib/guardedWrite.ts` — the required wrapper for client-side writes.
- `docs/settlement-net-revenue.md` — prose only, describing the
  `credit_wallets_on_settlement` net-income formula at `20260520120446`. When
  it disagrees with the SQL, the SQL wins and the doc is the bug.

## File-size hook

`.githooks/pre-commit` rejects staged files over **5,000 tokens** (`bytes / 4` =
20,000 bytes). It measures the staged blob for changed files only, so a pure
rename passes and old over-budget files pass until edited. Skip list and
thresholds live in `scripts/check-file-size.sh`; on failure the hook prints
per-extension split steps.

- Enable in a clone: `git config core.hooksPath .githooks` (`npm install` runs
  it via `prepare`).
- Check before staging: `npm run check:file-size -- <path>`
