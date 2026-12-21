# Testing

`AGENTS.md` holds the verify gate. This file covers what it misses:
`supabase/**`, the Deno settlement test, and the migration-text pattern's
limits.

## What does NOT run

### `supabase/**` is outside both the test glob and every tsconfig

`vitest.config.ts` sets:

```ts
include: ["src/**/*.{test,spec}.{ts,tsx}"]
```

`tsconfig.app.json` sets `"include": ["src"]`. Nothing covers `supabase/`.

That leaves the Deno edge functions **neither typechecked nor tested** by any
command in this repo — with one partial exception, below. The gap includes:

| File | Why it matters |
|---|---|
| `supabase/functions/modempay-webhook/index.ts` | The only unauthenticated, publicly reachable, money-moving endpoint (`supabase/config.toml` sets `verify_jwt = false` for it). Its entire authentication is one HMAC check. |
| `supabase/functions/_shared/modempay.ts` | That HMAC check plus the order-submit / merchant-wallet-credit path. **Partially covered — see below.** |
| `supabase/functions/modempay-webhook-replay/index.ts` | Admin-gated operator endpoint. |
| `supabase/functions/settlement-e2e/index.test.ts` | **A real Deno test** that exercises the actual settlement money math. It is not run by `npm test` and **has no runner script.** |

#### The one file that IS typechecked

`supabase/functions/_shared/modempay.ts` is the exception: because
`src/lib/__tests__/modempaySignatureGate.test.ts` imports it, TypeScript pulls
it into the app program (`src/deno-edge-functions.d.ts` declares its `Deno`
global). It is **one file**, **typechecked only** (unit tests and text-grep
assert its behaviour), covering the shared module, not the entry points.
`modempay-webhook/index.ts` and `modempay-webhook-replay/index.ts` remain
completely unchecked, as does `supabase/migrations/**`.

#### The settlement-e2e gap

`settlement-e2e/index.test.ts` is the only test that would execute the
settlement math rather than assert on its source text. It cannot simply join
the Vitest glob: it runs on **Deno**, not Node/jsdom, and needs a **reachable
database** plus a **`service_role`** key. It is therefore deliberately **not**
wired into the per-PR CI job. Wiring it needs a real decision (Deno CI image,
ephemeral Postgres or a nightly staging run, secret handling) and is tracked as
follow-up. Until then, settlement math changes are verified only by
migration-text tests plus the Vitest suite — read the next section before
trusting that.

## The migration-text test pattern

Test files under `src/` read source or migration files off disk with
`fs.readFileSync` and assert on their **text**, rather than executing any SQL.
Canonical example: `src/lib/__tests__/modempayWebhookDedup.test.ts`.

```ts
const read = (p: string) => fs.readFileSync(path.resolve(__dirname, p), "utf-8");
expect(shared).toContain('await setStatus("invalid_signature"');
```

Two shapes appear repeatedly:

- **"contains" assertions** — a specific line or call exists somewhere.
- **ordering assertions** — `indexOf` positions prove a guard runs before a
  mutation, e.g. fail-closed signature rejection stays ahead of duplicate
  handling.

This pattern is a **change-detector**, not a contract test: it proves the
source still contains the string you care about, not that:

- the code runs, or the branch is reachable;
- the SQL parses, applies, or produces the intended rows;
- the surrounding logic is correct.

The missing `settlement-e2e` runner leaves money-path coverage thinner than
the test count suggests. Porting these to assertions against a throwaway
Postgres is high-value follow-up — new infrastructure and flake surface, not a baseline change.
