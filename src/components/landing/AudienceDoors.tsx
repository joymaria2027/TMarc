import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** One self-segmentation door. `ink` is the committed dark half. */
export function DoorTile({ kicker, statement, cta, href, primary = false, tone = "paper" }: {
  kicker: string;
  statement: string;
  cta: string;
  href: string;
  primary?: boolean;
  tone?: "paper" | "ink";
}) {
  const ink = tone === "ink";
  return (
    <div className={cn(
      "relative flex flex-col items-start gap-5 p-8 md:p-12",
      ink ? "overflow-hidden bg-sidebar text-sidebar-foreground" : "bg-card"
    )}>
      {ink && (
        <div className="absolute inset-0" aria-hidden="true">
          <img
            src="/landing/doors-parcel-handoff.webp"
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-sidebar/70" />
          <div className="absolute inset-0 bg-gradient-to-r from-sidebar via-sidebar/70 to-sidebar/25" />
        </div>
      )}
      <div className="relative flex flex-col items-start gap-5">
        <p className={cn(
          "font-mono text-[11px] uppercase tracking-[0.18em]",
          ink ? "text-sidebar-foreground/60" : "text-muted-foreground"
        )}>{kicker}</p>
        <p className="max-w-md font-display text-3xl md:text-4xl leading-[1.08] tracking-tight">{statement}</p>
        {primary ? (
          <Link
            to={href}
            className="press inline-flex min-h-[44px] items-center gap-2 bg-primary px-6 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {cta}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <div className="space-y-2">
            <Link
              to={href}
              className={cn(
                "press inline-flex min-h-[44px] items-center border px-6 py-2 font-mono text-[11px] uppercase tracking-[0.2em] transition-colors",
                ink
                  ? "border-sidebar-foreground/60 text-sidebar-foreground hover:bg-sidebar-foreground/10"
                  : "border-foreground/40 text-foreground hover:bg-foreground/5"
              )}
            >
              {cta}
            </Link>
            <p className={cn("text-xs", ink ? "text-sidebar-foreground/60" : "text-muted-foreground")}>
              Buying in bulk?{" "}
              <Link to="/wholesale" className={cn("underline underline-offset-4", ink ? "hover:text-sidebar-foreground" : "hover:text-foreground")}>
                Wholesale pricing
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** One audience card: label, icon, title, one plain sentence, one product moment. */
export function Step({ id, audience, icon, title, mock, children }: {
  id: string;
  audience: string;
  icon: React.ReactNode;
  title: string;
  mock: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li id={id} className="rise flex w-72 shrink-0 snap-start flex-col gap-4 rounded-lg border bg-card p-5 scroll-mt-24 md:w-auto">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">{audience}</p>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center text-primary">
          {icon}
        </span>
        <h3 className="font-display text-2xl tracking-tight">{title}</h3>
      </div>
      <p className="text-muted-foreground leading-relaxed">{children}</p>
      <div className="mt-auto">{mock}</div>
    </li>
  );
}

/* ---------------------------------------------------------------------------
 * Product moments: three small, decorative screens, one per audience.
 * They are aria-hidden: the sentence beside each one carries the meaning.
 * ------------------------------------------------------------------------- */

export function RiderMock() {
  return (
    <div aria-hidden="true" className="rounded-lg border bg-background p-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">New offer</span>
        <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent">D 85.00</span>
      </div>
      <p className="mt-2 text-sm font-medium">Banjul → Serrekunda</p>
      <p className="text-xs text-muted-foreground">4.2 km · 1 parcel</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <span className="rounded-md bg-primary px-2 py-1.5 text-center text-[11px] font-medium text-primary-foreground">Accept</span>
        <span className="rounded-md border px-2 py-1.5 text-center text-[11px] text-muted-foreground">Decline</span>
      </div>
    </div>
  );
}

export function ManagerMock() {
  return (
    <div aria-hidden="true" className="relative h-[104px] overflow-hidden rounded-lg border bg-background">
      <div className="absolute inset-0 opacity-60" style={{
        backgroundImage: 'linear-gradient(hsl(var(--border)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--border)) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }} />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 260 104" fill="none" preserveAspectRatio="none">
        <path d="M16 86 C 70 74, 92 40, 140 44 S 220 26, 244 16" stroke="hsl(var(--primary))" strokeWidth="2" strokeDasharray="6 5" strokeLinecap="round" />
        <circle cx="16" cy="86" r="5" fill="hsl(var(--primary))" />
        <circle cx="140" cy="44" r="5" fill="hsl(var(--accent))" />
        <circle cx="244" cy="16" r="5" fill="hsl(var(--accent))" />
      </svg>
      <span className="absolute left-2 top-2 rounded bg-card/90 px-1.5 py-0.5 text-[10px] shadow-sm">3 riders live</span>
    </div>
  );
}

export function FinanceMock() {
  const rows = [
    ["Tina J.", "D 1,545.00"],
    ["Ayo", "D 1,512.50"],
    ["Ida S.", "D 180.00"],
  ];
  return (
    <div aria-hidden="true" className="rounded-lg border bg-background">
      <div className="flex items-center justify-between border-b px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        <span>Payout</span><span>Net</span>
      </div>
      {rows.map(([name, amount]) => (
        <div key={name} className="flex items-center justify-between border-b px-3 py-1.5 text-xs last:border-0">
          <span>{name}</span>
          <span className="tabular-nums">{amount}</span>
        </div>
      ))}
      <div className="flex items-center justify-between px-3 py-1.5 text-xs">
        <span className="text-muted-foreground">Total</span>
        <span className="font-medium tabular-nums">D 3,237.50</span>
      </div>
    </div>
  );
}

