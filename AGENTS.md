# Delivery Guardian

Order delivery, dispatch, and settlement; React + Vite + Supabase. This file is
authoritative; parent-directory instructions for GamProp/Expo are stale.

## Verify gate

Run in CI order from the repo root; done means all four exit 0, and a skipped
step is not a pass. Run the exact commands; a narrower run does not satisfy a
step.

1. `npm run lint` — 0 errors; warnings may go down, never up (the ratchet).
2. `npm run typecheck` — 0 errors. The only typecheck command: a bare
   `npx tsc --noEmit` at the repo root compiles nothing.
3. `npm test`
4. `npm run build`

## Read before you touch

Read the matching doc before the first edit in that area.

| Branch | Read first |
|---|---|
| Any code change | `CODING_STANDARDS.md` |
| `supabase/**` or tests | `docs/testing.md` |
| UI | `DESIGN.md` |
| Domain terms | `CONTEXT.md` |
| Issues, triage, or domain-doc layout | `docs/agents/` |
| Decision rationale | `docs/adr/` |
