import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Store } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link to="/" className="flex min-h-11 items-center gap-2.5" aria-label="DeliveryAce home">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
              <span className="font-display text-lg leading-none text-primary-foreground">D</span>
            </span>
            <span className="font-display text-xl tracking-tight">DeliveryAce</span>
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/shop">Browse stores</Link>
          </Button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-md text-center" role="status" aria-label="Page not found">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Error 404</p>
          <h1 className="mt-4 font-display text-5xl leading-none tracking-tight sm:text-6xl">Page not found</h1>
          <p className="mt-5 text-muted-foreground">
            The address{" "}
            <code className="break-all rounded bg-muted px-1.5 py-0.5 text-sm text-foreground">{location.pathname}</code>{" "}
            doesn't exist or may have moved.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild className="min-h-11">
              <Link to="/">
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Return home
              </Link>
            </Button>
            <Button variant="outline" asChild className="min-h-11">
              <Link to="/shop">
                <Store className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Browse stores
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NotFound;
