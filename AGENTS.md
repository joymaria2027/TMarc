# AGENTS.md

Delivery Guardian — an order-delivery and settlement platform for merchants,
riders, and wallets. React + Vite + Supabase. This file is authoritative for
this repo; the parent-directory `CLAUDE.md` describing GamProp/Expo is stale.

## Verify gate

Run in order from the repo root; a change is done only when all four exit 0.
A step you could not run is not a pass. CI runs the same four on every PR
(`.github/workflows/ci.yml`).

1. `npm test`
2. `npm run lint` — 0 errors; warnings may go down, never up (the ratchet).
3. `npm run typecheck` — 0 errors. The only typecheck command: a bare
   `npx tsc --noEmit` at the repo root compiles nothing.
4. `npm run build`

Run the exact commands; a narrower command does not satisfy a step.

## Read before you touch

Read the matching doc before the first edit in that area; it holds the rules
and context the gate does not enforce.

| Branch | Read first |
|---|---|
| **Any code change** — types, lint, money, file size | `CODING_STANDARDS.md` |
| **`supabase/**` or tests** — outside the gate: edge functions, migrations, the Deno settlement test | `docs/testing.md` |
| **UI** — pages, components, styling | `DESIGN.md` |
| **Domain terms** — merchant, rider, wallet, settlement | `CONTEXT.md` |
| **Issues, triage, domain-doc layout** | `docs/agents/` |
| **Decision rationale** — why the system is shaped this way | `docs/adr/` |
