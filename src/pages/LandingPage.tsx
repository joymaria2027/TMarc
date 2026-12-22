import { Link } from "react-router-dom";
import { ArrowRight, Bike, CheckCircle2, MapPin, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion";
import ThemeToggle from "@/components/ThemeToggle";
import { usePrefersDark } from "@/hooks/usePrefersDark";
import { DispatchCard, ProductRail } from "@/components/landing/ProductWindow";
import { DoorTile, Step, RiderMock, ManagerMock, FinanceMock } from "@/components/landing/AudienceDoors";

/**
 * Public marketing page at "/", built as a market street rather than a
 * generic SaaS page: a moody dispatch window in the hero (starship's
 * photographic confidence, ffr's product honesty), a real catalogue rail
 * (grubhub/seamless card grammar), three audience rows each with its own
 * product moment, committed split doors, and a closing statement over a
 * route line. Copy stays short; every section earns its place.
 */
export default function LandingPage() {
  // Mount the mode-aware hook so the footer toggle applies on this page.
  usePrefersDark();

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      {/* Split nav: audience anchors left, logo center, utilities right */}
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="container mx-auto grid h-14 grid-cols-[auto_1fr_auto] items-center gap-3 px-4 md:grid-cols-[1fr_auto_1fr]">
          <nav aria-label="Audience" className="hidden md:flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <a href="#riders" className="hover:text-foreground">For riders</a>
            <a href="#managers" className="hover:text-foreground">For managers</a>
            <a href="#finance" className="hover:text-foreground">For finance</a>
          </nav>

          <Link to="/" className="flex items-center gap-2.5 md:justify-center" aria-label="DeliveryAce home">
            <span className="h-8 w-8 rounded-md bg-primary flex items-center justify-center">
              <span className="font-display text-lg text-primary-foreground leading-none">D</span>
            </span>
            <span className="font-display text-xl tracking-tight">DeliveryAce</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/shop">Order delivery</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/wholesale">Wholesale</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/auth?tab=signup">Start free</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* Hero: the pitch on the left, the product window on the right */}
        <section className="relative overflow-hidden border-b bg-sidebar text-sidebar-foreground">
          <div className="absolute inset-0" aria-hidden="true">
            <img
              src="/landing/hero-evening-rain.webp"
              alt=""
              className="h-full w-full object-cover object-[62%_50%]"
            />
            {/* Ink scrims: the headline sits on the dark left, the window on the warm right. */}
            <div className="absolute inset-0 bg-gradient-to-r from-sidebar via-sidebar/85 to-sidebar/30" />
            <div className="absolute inset-0 bg-gradient-to-t from-sidebar via-sidebar/20 to-sidebar/60" />
          </div>

          <div className="relative container mx-auto grid items-center gap-12 px-4 py-16 md:py-20 lg:min-h-[84vh] lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
            <div className="text-center lg:text-left">
              <p className="rise font-mono text-[11px] uppercase tracking-[0.2em] text-sidebar-foreground/70">
                Evening rain · Serrekunda
              </p>
              <h1 className="rise rise-1 mt-5 font-display text-5xl md:text-6xl xl:text-7xl leading-[1.02] tracking-tight">
                Track every delivery. Settle every dalasi.
              </h1>
              <p className="rise rise-2 mx-auto mt-6 max-w-md text-base md:text-lg text-sidebar-foreground/80 leading-relaxed lg:mx-0">
                DeliveryAce runs dispatch, GPS tracking, and settlement for delivery
                teams across The Gambia.
              </p>

              <div className="rise rise-3 mt-9 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
                <Link
                  to="/auth?tab=signup"
                  className="press inline-flex min-h-[44px] items-center gap-2 border border-sidebar-foreground/60 px-6 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-sidebar-foreground transition-colors hover:bg-sidebar-foreground/10"
                >
                  Start here
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/shop"
                  className="press inline-flex min-h-[44px] items-center border-b border-sidebar-foreground/40 px-1 pb-0.5 font-mono text-[11px] uppercase tracking-[0.2em] text-sidebar-foreground/80 transition-colors hover:text-sidebar-foreground"
                >
                  Order a delivery
                </Link>
              </div>
              <p className="rise rise-4 mt-5 text-sm text-sidebar-foreground/70">
                Free to join, set up in minutes.
              </p>
            </div>

            <div className="rise rise-4 mx-auto w-full max-w-xl lg:mx-0">
              <DispatchCard />
            </div>
          </div>
        </section>

        {/* Statement break: the quiet line between loud sections */}
        <section className="border-b bg-background">
          <div className="container mx-auto px-4 py-16 text-center">
            <Reveal>
              <p className="mx-auto max-w-xl font-display text-2xl md:text-3xl tracking-tight text-foreground/90">
                Every kilometre, every dalasi, accounted for.
              </p>
            </Reveal>
          </div>
        </section>

        {/* Live product proof: the marketplace is real and shoppable now */}
        <ProductRail />

        {/* Webshop rhythm: full-bleed banner, then the audience rail */}
        <section className="relative overflow-hidden border-b bg-sidebar text-sidebar-foreground">
          <div className="absolute inset-0 opacity-[0.06]" aria-hidden="true" style={{
            backgroundImage:
              'repeating-linear-gradient(105deg, hsl(var(--sidebar-foreground)) 0 1px, transparent 1px 11px)',
          }} />
          <div className="absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-primary/15 blur-3xl" aria-hidden="true" />
          <div className="relative container mx-auto px-4 pb-10 pt-20 md:pt-28">
            <Reveal>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">
                One platform, three jobs
              </p>
              <h2 className="mt-4 max-w-lg font-display text-4xl md:text-5xl leading-[1.05] tracking-tight">
                Three jobs. One map.
              </h2>
            </Reveal>
          </div>
        </section>

        {/* The rail: one card per audience, each with its own product moment */}
        <section className="border-b bg-background">
          <div className="container mx-auto px-4 py-12">
            <Reveal>
              <ol className="flex snap-x gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
                <Step id="riders" audience="For riders" icon={<Bike className="h-5 w-5" />} title="Riders accept" mock={<RiderMock />}>
                  A job lands, one tap accepts it. The route, the customer, the tariff,
                  all in one screen built for a gloved thumb.
                </Step>
                <Step id="managers" audience="For managers" icon={<MapPin className="h-5 w-5" />} title="Managers watch" mock={<ManagerMock />}>
                  Every rider on one live map. Spot a stalled delivery before the
                  customer calls about it.
                </Step>
                <Step id="finance" audience="For finance" icon={<Receipt className="h-5 w-5" />} title="Finance settles" mock={<FinanceMock />}>
                  Distances, tariffs, and payouts reconcile themselves. Close the books
                  while the day is still fresh.
                </Step>
              </ol>
            </Reveal>
          </div>
        </section>

        {/* Objections: exactly three, ordered by how often they come up */}
        <section className="border-y bg-muted/40">
          <div className="container mx-auto px-4 py-16 md:py-20">
            <Reveal>
              <h2 className="font-display text-3xl md:text-4xl tracking-tight max-w-lg">
                Fair questions
              </h2>
              <ul className="mt-8 grid gap-6 max-w-3xl">
              <Objection icon={<MapPin className="h-4 w-4" />}>
                Our riders already have a WhatsApp group. DeliveryAce gives every
                rider one live map to follow, so nobody has to ask where anyone is.
              </Objection>
              <Objection icon={<CheckCircle2 className="h-4 w-4" />}>
                You can run one delivery through it today. Most teams move their
                whole operation over within a week.
              </Objection>
              <Objection icon={<Receipt className="h-4 w-4" />}>
                Joining is free. We charge a small fee per settled delivery, so the
                software pays for itself out of work you already have.
              </Objection>
              </ul>
            </Reveal>
          </div>
        </section>

        {/* Doors: two committed panels, paper and ink */}
        <section className="border-b bg-background">
          <div className="container mx-auto px-4 pb-10 pt-16 md:pb-12 md:pt-20">
            <Reveal className="grid overflow-hidden border md:grid-cols-2">
              <DoorTile
                kicker="You run deliveries"
                statement="Take your operation from WhatsApp threads to one live map."
                cta="Start free"
                href="/auth?tab=signup"
                primary
              />
              <DoorTile
                kicker="You need something moved"
                statement="Order from local stores and follow the rider to your door."
                cta="Order a delivery"
                href="/shop"
                tone="ink"
              />
            </Reveal>
            <p className="mt-8 text-sm text-muted-foreground">
              Sell instead?{" "}
              <Link to="/sell" className="text-foreground underline underline-offset-4 hover:no-underline">Turn your kitchen into orders</Link>
            </p>
          </div>
        </section>

        {/* Promise: kicker, triad statement, small aside */}
        <section className="border-b bg-background">
          <Reveal className="container mx-auto grid gap-10 px-4 py-20 md:grid-cols-[1.4fr_1fr] md:py-24">
            <div className="space-y-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Our promise to you
              </p>
              <h2 className="max-w-xl font-display text-4xl md:text-5xl leading-[1.05] tracking-tight">
                Fair fees. Live tracking. Money settled the day it's earned.
              </h2>
            </div>
            <p className="self-end font-mono text-[11px] leading-relaxed tracking-wide text-muted-foreground md:justify-self-end md:max-w-xs">
              The money arrives when we said it would. That is the whole promise,
              and everything else on this page exists to keep it.
            </p>
          </Reveal>
        </section>

        {/* Values band: full-bleed ink, kicker + statement + outlined link */}
        <section className="relative overflow-hidden border-b bg-sidebar text-sidebar-foreground">
          <div className="absolute inset-0 opacity-[0.06]" aria-hidden="true" style={{
            backgroundImage:
              'repeating-linear-gradient(105deg, hsl(var(--sidebar-foreground)) 0 1px, transparent 1px 11px)',
          }} />
          <div className="relative container mx-auto px-4 py-24 md:py-32">
            <Reveal>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60">
                Who comes first
              </p>
              <div className="mt-10 flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
                <h2 className="max-w-xl font-display text-4xl md:text-5xl leading-[1.05] tracking-tight">
                  Riders first. Then the merchants. Then us.
                </h2>
                <a
                  href="#finance"
                  className="press inline-flex min-h-[44px] items-center border border-sidebar-foreground/60 px-6 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-sidebar-foreground transition-colors hover:bg-sidebar-foreground/10"
                >
                  See how settlement works
                </a>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Closing CTA: the route line runs the width, the type lands on it */}
        <section className="relative overflow-hidden bg-sidebar text-sidebar-foreground">
          <div className="absolute inset-0" aria-hidden="true">
            <img
              src="/landing/closing-market-blue-hour.webp"
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-sidebar/55" />
            <div className="absolute inset-0 bg-gradient-to-t from-sidebar via-sidebar/35 to-sidebar/65" />
          </div>
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            viewBox="0 0 1440 420"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M-40 330 C 220 300, 300 150, 560 180 S 900 300, 1120 210 S 1380 120, 1480 60" stroke="hsl(var(--sidebar-primary))" strokeWidth="2" strokeDasharray="8 8" />
            <circle cx="560" cy="180" r="7" fill="hsl(var(--sidebar-primary))" />
            <circle cx="1120" cy="210" r="7" fill="hsl(var(--accent))" />
          </svg>
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-primary/15 to-transparent pointer-events-none" />
          <div className="relative container mx-auto px-4 py-24 md:py-32 text-center space-y-8">
            <Reveal>
              <h2 className="mx-auto max-w-2xl font-display text-4xl md:text-5xl xl:text-6xl leading-[1.05] tracking-tight">
                Today's deliveries, accounted for by tonight.
              </h2>
            </Reveal>
            <div className="flex justify-center">
              <Link
                to="/auth?tab=signup"
                className="press inline-flex min-h-[48px] items-center gap-2 border border-sidebar-foreground/60 px-8 py-2.5 font-mono text-xs uppercase tracking-[0.2em] text-sidebar-foreground transition-colors hover:bg-sidebar-foreground/10"
              >
                Start here
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Mega footer: link columns, blurb, theme toggle, © line */}
      <footer className="border-t bg-card text-card-foreground">
        <div className="container mx-auto grid gap-10 px-4 py-14 md:grid-cols-[1fr_1fr_1fr_1.4fr]">
          <FooterCol title="Product">
            <Link to="/shop" className="hover:underline underline-offset-4">Order delivery</Link>
            <Link to="/sell" className="hover:underline underline-offset-4">Sell</Link>
            <Link to="/wholesale" className="hover:underline underline-offset-4">Wholesale</Link>
            <Link to="/auth?tab=signup" className="hover:underline underline-offset-4">Start free</Link>
          </FooterCol>
          <FooterCol title="Company">
            <a href="#riders" className="hover:underline underline-offset-4">For riders</a>
            <a href="#managers" className="hover:underline underline-offset-4">For managers</a>
            <a href="#finance" className="hover:underline underline-offset-4">For finance</a>
          </FooterCol>
          <FooterCol title="Legal">
            <Link to="/privacy" className="hover:underline underline-offset-4">Privacy policy</Link>
            <a href="mailto:support@deliveryace.example" className="hover:underline underline-offset-4">Contact</a>
          </FooterCol>
          {/* Theme toggle stays legible in both footer palettes */}
          <div className="space-y-5">
            <p className="font-display text-2xl leading-snug tracking-tight">
              Run one delivery through it today.
            </p>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              Most teams move their whole operation over within a week.
            </p>
            <Button asChild size="sm" className="min-h-[44px] press">
              <Link to="/auth?tab=signup">Start free</Link>
            </Button>
            <ThemeToggle />
          </div>
        </div>
        <div className="border-t">
          <div className="container mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <p>Same-day settlement · WCAG AA · Gambia-built</p>
            <p>© DeliveryAce {new Date().getFullYear()}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Footer link column with a mono uppercase heading. */
function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
      <nav aria-label={title} className="flex flex-col items-start gap-2 text-sm">
        {children}
      </nav>
    </div>
  );
}

/** Objection bullet with a check, matching the auth panel language. */
function Objection({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden="true" className="mt-0.5 h-7 w-7 shrink-0 rounded-md bg-primary/10 flex items-center justify-center text-primary">
        {icon}
      </span>
      <span className="text-sm md:text-base leading-relaxed text-foreground/90 max-w-xl">{children}</span>
    </li>
  );
}

