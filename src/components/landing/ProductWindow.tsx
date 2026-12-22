import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Bike, CheckCircle2, MapPin, Package, Truck, Users, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getProductPublicUrl } from "@/lib/productImage";

/* ---------------------------------------------------------------------------
 * The dispatch window: a small, honest picture of the product's core loop.
 * Decorative markup, so the whole window is aria-hidden.
 * ------------------------------------------------------------------------- */

export function DispatchCard() {
  const railIcons = [MapPin, Truck, Users, Wallet];
  return (
    <div aria-hidden="true" className="w-full overflow-hidden rounded-xl border border-sidebar-border bg-sidebar-accent/60 shadow-lg backdrop-blur">
      {/* Window chrome */}
      <div className="flex items-center justify-between border-b border-sidebar-border px-3 py-2">
        <span className="flex gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sidebar-foreground/20" />
          <span className="h-2 w-2 rounded-full bg-sidebar-foreground/20" />
          <span className="h-2 w-2 rounded-full bg-sidebar-foreground/20" />
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-sidebar-foreground/50">
          DeliveryAce · Dispatch
        </span>
        <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[hsl(var(--sidebar-primary))]">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[hsl(var(--sidebar-primary))]" />
          Live
        </span>
      </div>

      <div className="flex">
        {/* Mini rail */}
        <div className="hidden w-12 shrink-0 flex-col items-center gap-2 border-r border-sidebar-border py-3 sm:flex">
          {railIcons.map((Icon, i) => (
            <span key={i} className={i === 0
              ? "rounded-md bg-sidebar-primary/15 p-1.5 text-[hsl(var(--sidebar-primary))]"
              : "rounded-md p-1.5 text-sidebar-foreground/40"}>
              <Icon className="h-4 w-4" />
            </span>
          ))}
          <span className="mt-auto h-6 w-6 rounded-full bg-sidebar-primary/20" />
        </div>

        {/* Main panel */}
        <div className="min-w-0 flex-1 space-y-3 p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/60">
              Live dispatch
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-accent-foreground">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[hsl(var(--accent))]" />
              3 riders nearby
            </span>
          </div>

          {/* Mini map: grid texture, one route, pickup and dropoff pins */}
          <div className="relative h-36 rounded-lg bg-sidebar-accent overflow-hidden">
            <div className="absolute inset-0 opacity-40" style={{
              backgroundImage:
                'linear-gradient(hsl(var(--sidebar-border)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--sidebar-border)) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }} />
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 320 144" fill="none" preserveAspectRatio="none">
              <path
                d="M20 124 C 96 110, 130 58, 208 62 S 296 40, 304 24"
                stroke="hsl(var(--sidebar-primary))"
                strokeWidth="2.5"
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
              <circle cx="20" cy="124" r="6" fill="hsl(var(--sidebar-primary))" />
              <circle cx="304" cy="24" r="6" fill="hsl(var(--accent))" />
            </svg>
            <div className="absolute top-3 right-3 rounded-md bg-card/90 px-2 py-1 text-[11px] text-foreground shadow-sm">
              <span className="flex items-center gap-1">
                <Bike className="h-3 w-3 text-primary" />
                ETA 12 min
              </span>
            </div>
            <div className="absolute bottom-3 left-3 rounded-md bg-card/90 px-2 py-1 text-[11px] text-foreground shadow-sm tabular-nums">
              DG-1042 · D 85.00
            </div>
          </div>

          {/* Two queue rows: enough to read the product, not a fake dashboard */}
          <div className="space-y-2">
            <QueueRow name="Fatou J." area="Serrekunda" status="In transit" tone="live" />
            <QueueRow name="Lamin B." area="Banjul" status="Delivered" tone="done" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <MiniStat label="Delivered" value="142" />
            <MiniStat label="On time" value="96%" />
            <MiniStat label="Settled" value="D 8,410" />
          </div>
        </div>
      </div>
    </div>
  );
}

function QueueRow({ name, area, status, tone }: {
  name: string;
  area: string;
  status: string;
  tone: "live" | "done";
}) {
  return (
    <div className="flex items-center justify-between rounded-md bg-sidebar-accent px-2.5 py-2">
      <span className="text-xs text-sidebar-foreground">
        <span className="font-medium">{name}</span>
        <span className="text-sidebar-foreground/60"> · {area}</span>
      </span>
      <span className={
        tone === "live"
          ? "inline-flex items-center gap-1 text-[11px] text-[hsl(var(--sidebar-primary))]"
          : "inline-flex items-center gap-1 text-[11px] text-[hsl(var(--accent))]"
      }>
        {tone === "live"
          ? <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[hsl(var(--sidebar-primary))]" />
          : <CheckCircle2 className="h-3 w-3" />}
        {status}
      </span>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-card/85 px-2 py-1.5 text-center">
      <p className="text-[10px] uppercase tracking-wide text-foreground/60">{label}</p>
      <p className="font-display text-sm text-foreground tabular-nums">{value}</p>
    </div>
  );
}

interface RailProduct {
  id: string;
  name: string;
  price: number | string;
  image_path: string | null;
  merchants?: { name: string } | null;
}

/**
 * Icebug webshop rail: mono kicker + SHOP ALL, Prev/Next controls, flat
 * tiles with hairline dividers, hover zoom. Progressive: the landing's
 * static first paint is untouched; the rail fills in when the catalog
 * query resolves and is omitted entirely on empty or error.
 */
export function ProductRail() {
  const [products, setProducts] = useState<RailProduct[]>([]);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase
          .from("products")
          .select("id,name,price,image_path,merchants(name)")
          .eq("approval_status", "approved")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(8);
        if (!cancelled && data) setProducts(data as unknown as RailProduct[]);
      } catch {
        // Empty page beats a broken page.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (products.length === 0) return null;

  const scroll = (dir: 1 | -1) => {
    const strip = stripRef.current;
    if (!strip) return;
    strip.scrollBy({ left: dir * strip.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section aria-label="Fresh from the stores" className="border-b">
      <div className="container mx-auto flex items-baseline justify-between gap-3 px-4 pb-6 pt-14">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Fresh from the stores{" "}
          <Link to="/shop" className="text-foreground underline underline-offset-4 hover:no-underline">Shop all</Link>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label="Previous products"
            className="flex h-11 w-11 items-center justify-center border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label="Next products"
            className="flex h-11 w-11 items-center justify-center border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref={stripRef}
        data-rail-strip
        className="flex snap-x snap-mandatory overflow-x-auto border-t"
      >
        {products.map((p) => (
          <Link
            key={p.id}
            to={`/shop/p/${p.id}`}
            className="group relative w-60 shrink-0 snap-start border-r p-4"
          >
            <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-muted/40">
              {getProductPublicUrl(p.image_path) ? (
                <img
                  src={getProductPublicUrl(p.image_path)!}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="h-full w-full object-contain p-3 transition-transform duration-200 ease-out [@media(hover:hover)]:group-hover:scale-[1.04]"
                />
              ) : (
                <Package className="h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
              )}
              <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/85 opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3">
              <p className="truncate text-sm font-medium leading-snug group-hover:underline group-hover:underline-offset-4">{p.name}</p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                {p.merchants?.name && (
                  <p className="truncate text-xs text-muted-foreground">{p.merchants.name}</p>
                )}
                <p className="ml-auto shrink-0 font-display text-base tabular-nums">D {Number(p.price).toFixed(2)}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
