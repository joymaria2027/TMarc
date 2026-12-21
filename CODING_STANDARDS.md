# Coding standards

Reference for code rules. Read before changing code; `CLAUDE.md` holds the
verify gate.

## Typecheck: the root-tsconfig trap

`npm run typecheck` is the only typecheck command. A bare `npx tsc --noEmit`
at the repo root exits 0 without checking a single file: the root
`tsconfig.json` sets `"files": []` because it uses project references
(`tsconfig.app.json`, `tsconfig.node.json`). That silence shipped three
`ReferenceError` crashes and a hook-order crash — see `plans/001-*.md`.

## Lint ratchet

`npx eslint .` reports 0 errors. Warnings may go down, never up.

- `@typescript-eslint/no-explicit-any` — ratcheted from `error` to `warn` so a
  permanently-red gate would not mask new defects.
- `shadcn/no-arbitrary-values` / `shadcn/no-restyle` — deliberately `warn` as
  part of an in-flight measurement effort (`.scratch/shadcn-lint-adoption`);
  leave these warnings alone.

## Where money logic lives

- `supabase/migrations/**` — the real ledger. Nothing in `src/` computes money
  the ledger also computes.
- `src/lib/moneyGuards.ts` — client-side money guards.
- `src/lib/guardedWrite.ts` — the **required** wrapper for client-side writes.
- `docs/settlement-net-revenue.md` — **prose only:** a readable description of
  the `credit_wallets_on_settlement` net-income formula, pointing at
  `20260520120446`. Not code, not tested, not authoritative. When it disagrees
  with the SQL, the SQL wins and the doc is the bug.

Ledger math lives only in `supabase/migrations/**`; keep any mirror out of
`src/`.

## File-size limit (pre-commit hook)

`.githooks/pre-commit` rejects staged files over **5,000 tokens**
(`bytes / 4` = 20,000 bytes). It measures the staged blob (not the working
tree), only for files whose content changed, so a pure rename passes.
Lockfiles, codegen (`src/components/ui/**`, `src/integrations/supabase/types.ts`),
vendored code (`.claude/**`), build output, binaries/media, snapshots,
`.scratch/` notes, and append-only `supabase/migrations/**` are skipped; on
failure the hook prints per-extension steps for splitting the file.

- Enable in a clone: `git config core.hooksPath .githooks` (`npm install` does
  this via the `prepare` script).
- Check before staging: `npm run check:file-size -- src/pages/Page.tsx`
- Rules, thresholds, and ignore list: `scripts/check-file-size.sh`.
- Existing over-budget files are not flagged until they are edited again.
