import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, MapPin, Receipt, Store, Truck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "dg.onboarding.v1";
const DRAFT_KEY = "dg.onboarding.draft.v1";

/**
 * Transcript-style onboarding (slices 01–02).
 * Step 1 doors → Step 2 JTBD insight → Step 3 personalization (max 2
 * inputs, each visibly reused) → Step 4 ready with role activation CTA.
 * Answers persist to localStorage so slice 03 can personalize day-1.
 */
const DOORS = [
  { role: "rider", label: "I ride", hint: "Accept offers with one tap.", icon: Truck },
  { role: "merchant", label: "I run deliveries", hint: "See every Rider on one live map.", icon: Store },
  { role: "customer", label: "I order", hint: "Order from local Merchants.", icon: User },
  { role: "wholesaler", label: "I buy in bulk", hint: "Apply for wholesale pricing.", icon: Receipt },
] as const;

type Role = (typeof DOORS)[number]["role"];

const ROLE_CONTENT: Record<
  Role,
  {
    pain: string;
    insight: string;
    cta: string;
    ctaLabel: string;
    detailLabel: string;
    detailPlaceholder: string;
    aside: string;
  }
> = {
  rider: {
    pain: "Jobs get lost in chat threads.",
    insight: "One-tap Accept puts the route, the Customer, and the tariff on one screen.",
    cta: "/rider",
    ctaLabel: "Start riding",
    detailLabel: "Your vehicle",
    detailPlaceholder: "Bicycle, motorbike…",
    aside: "Your day, in one queue: offers, route, tariff.",
  },
  merchant: {
    pain: "Customers keep asking “where is my Rider?”.",
    insight: "A live map shows every Rider, so the “where are you?” calls stop.",
    cta: "/deliveries/new",
    ctaLabel: "Create a delivery",
    detailLabel: "Store name",
    detailPlaceholder: "Your store or operation",
    aside: "Products, orders and riders on one board.",
  },
  customer: {
    pain: "You never know when an order will arrive.",
    insight: "Follow the Rider to your door with a live ETA.",
    cta: "/shop",
    ctaLabel: "Order now",
    detailLabel: "Your neighbourhood",
    detailPlaceholder: "Where should riders meet you?",
    aside: "Shop local, then watch the rider come to you.",
  },
  wholesaler: {
    pain: "Retail prices eat your margin.",
    insight: "Approval unlocks wholesale prices across the shop.",
    cta: "/wholesale",
    ctaLabel: "Apply now",
    detailLabel: "Business name",
    detailPlaceholder: "Your registered business",
    aside: "Bulk pricing, minimum quantities, one application.",
  },
};

const VALID_ROLES = new Set<string>(DOORS.map((d) => d.role));

const STEP_LABELS = ["Who you are", "What changes", "Your details", "Ready"];

/** Numbered stepper: a line to follow, a stamp for where you are. */
function StepProgress({ step }: { step: number }) {
  return (
    <div
      role="progressbar"
      aria-label={`Step ${step} of 4`}
      aria-valuemin={1}
      aria-valuemax={4}
      aria-valuenow={step}
      className="flex items-center gap-2"
    >
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className="flex flex-1 items-center gap-2">
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] tabular-nums",
              n < step && "border-primary bg-primary text-primary-foreground",
              n === step && "border-primary text-primary",
              n > step && "border-border text-muted-foreground"
            )}
          >
            {n < step ? <Check className="h-3 w-3" aria-hidden="true" /> : n}
          </span>
          <span className={cn("hidden text-xs sm:block", n === step ? "text-foreground" : "text-muted-foreground")}>
            {STEP_LABELS[n - 1]}
          </span>
          {n < 4 && <span className={cn("h-px flex-1", n < step ? "bg-primary" : "bg-border")} />}
        </span>
      ))}
    </div>
  );
}

/** One shell for every step: brand, exit, progress, content, and a quiet aside. */
function Shell({
  step,
  aside,
  children,
}: {
  step: number;
  aside: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b">
        <div className="container mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex min-h-11 items-center gap-2.5" aria-label="DeliveryAce home">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
              <span className="font-display text-base leading-none text-primary-foreground">D</span>
            </span>
            <span className="font-display text-lg tracking-tight">DeliveryAce</span>
          </Link>
          {step < 4 && (
            <Link
              to="/"
              className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Skip
            </Link>
          )}
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="container mx-auto max-w-5xl px-4 py-10 md:py-16">
        <StepProgress step={step} />
        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Step {step} of 4
            </p>
            {children}
          </div>
          <aside className="hidden lg:block" aria-label="What this step does">
            <div className="relative overflow-hidden rounded-lg bg-sidebar px-6 py-8 text-sidebar-foreground">
              <div
                className="absolute inset-0 opacity-[0.09]"
                aria-hidden="true"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(115deg, transparent 0 3px, hsl(var(--sidebar-foreground) / 0.2) 4px, transparent 5px)",
                }}
              />
              <div className="relative">{aside}</div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function Onboarding() {
  const [params] = useSearchParams();
  const rawRole = params.get("role") ?? "";
  const role: Role | null = VALID_ROLES.has(rawRole) ? (rawRole as Role) : null;
  const [stage, setStage] = useState<"insight" | "details" | "ready">("insight");
  const [zone, setZone] = useState("");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    let draft: { stage?: unknown; zone?: unknown; detail?: unknown } | null = null;
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object" && parsed.role === rawRole) draft = parsed;
    } catch {
      draft = null;
    }
    setStage(draft?.stage === "details" ? "details" : "insight");
    setZone(typeof draft?.zone === "string" ? draft.zone : "");
    setDetail(typeof draft?.detail === "string" ? draft.detail : "");
  }, [rawRole]);

  // Draft-persist mid-flow answers; drop the draft once completed.
  useEffect(() => {
    if (!role) return;
    try {
      if (stage === "ready") {
        window.localStorage.removeItem(DRAFT_KEY);
      } else {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ role, stage, zone, detail }));
      }
    } catch {
      /* private-mode: flow still completes */
    }
  }, [role, stage, zone, detail]);

  if (!role) {
    return (
      <Shell
        step={1}
        aside={
          <>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">
              Welcome
            </p>
            <p className="mt-4 font-display text-2xl leading-tight">
              Four doors. Pick the one that sounds like your day.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-sidebar-foreground/70">
              Riders, merchants, finance and customers share one platform. Your answer only
              decides where we start you.
            </p>
          </>
        }
      >
        <h1 className="mt-3 font-display text-3xl tracking-tight md:text-4xl">
          How will you use DeliveryAce?
        </h1>
        <div
          role="group"
          aria-label="Choose how you will use DeliveryAce"
          className="mt-8 border-t"
        >
          {DOORS.map((door, i) => (
            <Link
              key={door.role}
              to={`/welcome?role=${door.role}`}
              className="group flex min-h-[64px] items-center gap-4 border-b py-4 pr-2 transition-colors hover:bg-muted/50"
            >
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                0{i + 1}
              </span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <door.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{door.label}</span>
                <span className="block text-sm text-muted-foreground">{door.hint}</span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </Shell>
    );
  }

  const content = ROLE_CONTENT[role];
  const roleLabel = DOORS.find((d) => d.role === role)?.label ?? role;

  if (stage === "insight") {
    return (
      <Shell
        step={2}
        aside={
          <>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">
              What changes
            </p>
            <p className="mt-4 font-display text-2xl leading-tight">{content.aside}</p>
            <p className="mt-4 text-sm leading-relaxed text-sidebar-foreground/70">
              You picked “{roleLabel}”. The next two steps take under a minute.
            </p>
          </>
        }
      >
        <h1 className="mt-3 font-display text-3xl tracking-tight md:text-4xl">{content.pain}</h1>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">{content.insight}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button onClick={() => setStage("details")} size="lg" className="min-h-12">
            Continue
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
          <Link
            to="/welcome"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Back
          </Link>
        </div>
      </Shell>
    );
  }

  if (stage === "details") {
    return (
      <Shell
        step={3}
        aside={
          <>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">
              Why ask
            </p>
            <p className="mt-4 font-display text-2xl leading-tight">
              Two answers, reused immediately.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-sidebar-foreground/70">
              Your zone sets the first screen you land on, and the second answer is the
              detail a rider or merchant needs first. Nothing else is collected here.
            </p>
          </>
        }
      >
        <h1 className="mt-3 font-display text-3xl tracking-tight md:text-4xl">
          Make your first session yours.
        </h1>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
          Two quick answers. Your home screen uses them right away.
        </p>
        <form
          className="mt-8 max-w-md space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              window.localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({ role, zone, detail })
              );
            } catch {
              /* private-mode: flow still completes */
            }
            setStage("ready");
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="onboarding-zone" className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              Which zone?
            </Label>
            <Input
              id="onboarding-zone"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              autoComplete="address-level2"
              placeholder="Serrekunda, Banjul…"
              className="h-11"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="onboarding-detail">{content.detailLabel}</Label>
            <Input
              id="onboarding-detail"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder={content.detailPlaceholder}
              className="h-11"
            />
          </div>
          <Button type="submit" size="lg" className="min-h-12 w-full">
            See my session
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        </form>
      </Shell>
    );
  }

  return (
    <Shell
      step={4}
      aside={
        <>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">
            Anytime
          </p>
          <p className="mt-4 font-display text-2xl leading-tight">
            You can change any of this later.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-foreground/70">
            Zone, role and store details live in Settings. Start with one small win.
          </p>
        </>
      }
    >
      <h1 className="mt-3 font-display text-3xl tracking-tight md:text-4xl">
        Your first session is ready
      </h1>
      <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
        {zone || detail
          ? `Set for ${[detail, zone].filter(Boolean).join(" · ")}. Start with one ${
              role === "rider"
                ? "Offer"
                : role === "merchant"
                  ? "Delivery"
                  : role === "wholesaler"
                    ? "application"
                    : "Order"
            }.`
          : "Start with one small win. The rest can wait."}
      </p>

      {/* Receipt: what we kept, echoed back in the product's own voice */}
      <div className="mt-8 max-w-sm border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3 font-mono text-[11px] uppercase tracking-[0.18em]">
          <span>DeliveryAce</span>
          <span className="text-muted-foreground">First session</span>
        </div>
        <dl className="px-4 py-1 font-mono text-sm">
          {[
            ["Role", roleLabel],
            ["Zone", zone || "Not set"],
            [content.detailLabel, detail || "Not set"],
          ].map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 border-b border-dashed py-2.5 last:border-0">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="truncate text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-center justify-between border-t px-4 py-3">
          <span className="font-mono text-xs text-muted-foreground">No payment due</span>
          <span className="-rotate-3 border-2 border-primary px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
            Ready
          </span>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Button asChild size="lg" className="min-h-12">
          <Link to={content.cta}>
            {content.ctaLabel}
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <Link
          to="/welcome"
          className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Start over
        </Link>
      </div>
    </Shell>
  );
}
