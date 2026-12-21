## Verify

Run all four; a change is done only when all four exit 0. CI runs the same
steps (`.github/workflows/ci.yml`).

| Command | What it proves |
|---|---|
| `npm test` | Vitest suite under jsdom |
| `npm run lint` | `eslint .` — 0 errors |
| `npm run typecheck` | `tsc --noEmit -p tsconfig.app.json` — 0 errors |
| `npm run build` | Vite production build |

`npm run typecheck` is the only typecheck command; the root-tsconfig trap
behind that rule is in `CODING_STANDARDS.md`.

## Code standards

Read `CODING_STANDARDS.md` before changing code. It is the reference home for:

- the root-tsconfig trap
- the lint ratchet (warnings may go down, never up)
- where money logic lives
- the file-size pre-commit hook

## Read before you touch

- `supabase/**` — read `docs/testing.md` first: edge functions, migrations,
  and the Deno settlement test run under none of the verify commands.
- Issues and PRDs — `docs/agents/issue-tracker.md`: local markdown under
  `.scratch/`.
- Triage roles — `docs/agents/triage-labels.md`: needs-triage, needs-info,
  ready-for-agent, ready-for-human, wontfix.
- Domain docs — `docs/agents/domain.md`: single-context layout, one
  `CONTEXT.md` + `docs/adr/` at repo root.
