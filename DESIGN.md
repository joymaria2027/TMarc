# DESIGN.md

DeliveryAce's design system. Read this before building or changing UI.

Direction: **Manifest**. A warm paper surface, ink for structure, one vermilion
stamp for action, ledger green for money. It should read like a well-kept
operation, not a logistics dashboard and not a magazine.

## North star

Warm, precise, unhurried (PRODUCT.md). The tool disappears into the task. Every
screen answers: what is this, what can I do, what happens next.

Never ship: hero-metric tiles, identical icon+heading+text card grids, gradient
text, decorative glass, side-stripe accent borders, emoji status icons,
`window.confirm` for money or access, toast-only validation.

## Color

Tokens live in `src/index.css`; use them, never raw hex in new markup.

| Token | Role | Why |
|---|---|---|
| `background` | bone paper ground | warm without going pink; holds long reading |
| `foreground` | warm ink | 14:1+ on paper; hierarchy comes from size, not tint |
| `primary` | vermilion stamp | reserved for the one action or state that matters |
| `accent` | ledger green | money that landed, approval, success |
| `destructive` | clay red | only for irreversible or failed |
| `warning` | amber | pending, needs a look |
| `sidebar` | ink shell | the dark frame around the paper (nav, hero bands) |

Rules:
- One stamp per view. If two things are vermilion, neither reads as the action.
- Emphasis is contrast with neighbors, not more color. Default values are muted;
  non-default values earn ink.
- Check every text/background pair at 4.5:1 (3:1 for >=24px or bold >=18.66px).
  The probe in the audit notes is the fast check.
- Dark mode is a real mode: same roles, not an inversion of the light values.

## Typography

- Display: Instrument Serif, regular weight only. Headlines, numbers that carry
  a screen, brand moments. Never long body copy.
- Sans: Geist. Everything else.
- Mono: Geist Mono. Labels, counts, codes, receipt rows, timestamps. It is a
  functional voice, never a costume kicker on a serif headline.
- Body line length 65-75ch. Money and counts are `tabular-nums`, right-aligned
  in tables.

## Layout and edges

- Every element should touch at least two edges (the page, a section rule, a
  card, the baseline of the thing above it). When a block feels off, find the
  edge it is floating away from.
- Lists that carry data are lists, not cards: one container, hairline rules
  between rows, content aligned to shared columns.
- Cards only for commerce objects and genuinely raised surfaces. Never nest
  cards.
- Density where it earns: tables for finance, audit and queues; cards for shop
  and overview.
- 44px minimum touch targets on rider, customer and mobile surfaces.

## Surfaces and elevation

- Borders before shadows. A raised surface uses the shadow tokens
  (`--shadow-sm/md/lg`), a grouped surface uses a hairline border.
- Radius comes from `--radius` (0.375rem). No mixed radii in one component.
- Ink panels carry a faint diagonal texture (`repeating-linear-gradient`,
  opacity <= 0.14), never a decorative blur alone.

## Motion

- Purpose first: state change, spatial consistency, feedback, or preventing a
  jarring swap. If it only looks cool and is seen often, drop it.
- Enter with `cubic-bezier(0.23, 1, 0.32, 1)` (ease-out), 150-250ms for UI.
  Modals and drawers may reach 500ms. Exits are faster than entrances.
- Never animate from `scale(0)`; never animate `ease-in` for UI; never animate
  keyboard-initiated actions.
- One entrance per container, never a stagger on every card in a grid.
- `prefers-reduced-motion`: keep opacity fades, drop movement.

## Component grammar

- Buttons: one verb per action, 44px minimum. Press feedback via the `press`
  class (scale 0.97). Primary = the one next action.
- Steppers: numbered stamps with a connecting rule; completed steps get a check,
  the active step gets the ring, future steps stay muted.
- Receipts: mono rows, dashed dividers, a stamped state in the corner. Use for
  summaries the user will trust (session, settlement, order).
- Status: text + icon + color, never color alone. Announce changes in a live
  region.
- Empty states: say what is empty, why it matters, and the one action to fill
  it.

## Reference principles

Distilled from the UI teardown library (Grubhub, Bringg, Seamless, Starship, Fura,
Rinse), the three UI-craft videos and their transcripts. They are defaults, not laws.

**Data display**
- Straight chart lines, never smoothed curves; add gridlines and markers on small
  charts. Always a time axis, and a timeframe switcher when space is tight.
- Show the previous period as a gray comparison line with a legend. Never fade out
  the most recent data.
- In list cards: item name large, metadata small below, key number right-aligned in
  a distinct color. Use from→to icons instead of the words, when the pair is the point.
- Tables earn hierarchy from size, position and color, not just rows. A thumbnail
  makes scanning faster when the row is about a thing.

**Interaction**
- Every action answers: buttons get default, hover, pressed, disabled and loading;
  inputs get focus, error and warning.
- Fetching shows a skeleton or spinner; a finished action shows success. Prefer a
  micro-interaction ("copied" chip) to a silent state change.
- The UI should signify how it works (selected container, dimmed inactive, tooltip),
  not explain itself in prose. Keep the active nav state obvious.

**Forms**
- Labels above inputs, always visible. Realistic example values in placeholders or
  helper text. Name the form's purpose and link the alternate path (signin ↔ signup).

**Hierarchy and type**
- The most important thing is near the top, bigger, more contrasted. Don't delete
  context to simplify: money, invoice and reference detail is what makes the product
  legible.
- One sans for UI (Geist). Tighten large type to about -2% tracking and 110-120%
  line height. Dense dashboards rarely need more than 24px. Icon size matches the
  line height of its text.
- Group what belongs together; separate groups with space, not borders.

**Layout**
- White space before grids. Spacing on a 4px scale. Grids where content repeats.
- Mobile tab bar: do not elevate a "create" action above the tabs people use; align
  icons, enlarge tap area, make the active state obvious.
- Chips are chips: thinner than a button, generous horizontal padding, never the
  primary CTA color.

**Color and motion**
- Start from one brand color: lighten it for surfaces, darken it for text, and the
  rest of the ramp follows. Reserve saturated color for meaning.
- Dark mode depth comes from a lighter surface, not shadows.
- Animate with intent: the goal is attention to what changed, not complexity.

## Verification loop

Before calling a UI change done:
1. Scroll the page at 1440x900 and 390x844, every section, not just the first screen.
2. Probe horizontal overflow (`scrollWidth > clientWidth`) and console errors.
3. Probe contrast on every rendered text node.
4. Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
5. If a domain rule or shared symbol moved, query the graph (`graphify explain X`)
   and refresh it with `graphify update .`.
