import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import StorefrontLayout from "@/components/StorefrontLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { validateWholesaleApplication, type Errors } from "./merchantGroup.helpers";

interface Application {
  id: string; business_name: string; phone: string | null; address: string | null;
  approval_status: string; rejection_reason: string | null;
}

export default function WholesaleApplyPage() {
  const { user, loading: authLoading } = useAuth();
  const [app, setApp] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!user) { setLoading(false); return; }
    const { data } = await (supabase.from("wholesalers" as any)
      .select("id,business_name,phone,address,approval_status,rejection_reason")
      .eq("user_id", user.id).maybeSingle() as any);
    setApp((data as any) ?? null);
    setLoading(false);
  };
  useEffect(() => { if (!authLoading) load(); }, [user, authLoading]);

  const submit = async () => {
    if (!user) return;
    const errs = validateWholesaleApplication({ businessName });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    const { error } = await (supabase.from("wholesalers" as any).insert({
      user_id: user.id, business_name: businessName.trim(), phone: phone || null, address: address || null,
    }) as any);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Application submitted for review");
    load();
  };

  // Content-first: the signed-out page is a static card needing no session,
  // so a pending auth renders it immediately. Only the signed-in branch waits
  // on its application fetch (which itself waits for the session via load()).
  if (!user) {
    return (
      <StorefrontLayout>
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Wholesale
              </p>
              <h1 className="mt-3 max-w-xl font-display text-4xl leading-[1.05] tracking-tight md:text-5xl">
                Become a wholesale buyer
              </h1>
              <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
                Buy in bulk from local Merchants at wholesale prices. Minimum quantities are
                shown on every product before you add it.
              </p>
              <ol className="mt-8 border-t">
                {[
                  ["01", "Wholesale prices", "Every approved product shows its bulk price across the shop."],
                  ["02", "Minimum quantities", "Each product says how many you need, before you commit."],
                  ["03", "One application", "A person reviews it. Approved prices appear on your next visit."],
                ].map(([n, title, body]) => (
                  <li key={n} className="flex gap-4 border-b py-4">
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">{n}</span>
                    <div className="min-w-0">
                      <p className="font-medium">{title}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <aside aria-label="Get wholesale access">
              <div className="border bg-card p-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  Get access
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Create an account or sign in to apply for wholesale pricing.
                </p>
                <div className="mt-5 grid gap-2">
                  <Button asChild className="min-h-11">
                    <Link to="/auth?as=wholesaler&tab=signup&next=/wholesale">Create account</Link>
                  </Button>
                  <Button variant="outline" asChild className="min-h-11">
                    <Link to="/auth?as=wholesaler&tab=signin&next=/wholesale">Sign in</Link>
                  </Button>
                </div>
                <p className="mt-5 border-t pt-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
                  Already approved? Sign in and prices appear automatically.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  if (loading) {
    return <StorefrontLayout><p className="text-muted-foreground" role="status">Loading wholesale account…</p></StorefrontLayout>;
  }

  return (
    <StorefrontLayout>
      <div className="max-w-lg mx-auto space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-2xl tracking-tight">Wholesale account</h1>
        </div>

        {app ? (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base">{app.business_name}</CardTitle>
              <Badge className="text-xs" variant={app.approval_status === "approved" ? "default" : app.approval_status === "rejected" ? "destructive" : "secondary"}>
                {app.approval_status === "approved" ? "Approved" : app.approval_status === "rejected" ? "Declined" : "Pending review"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {app.phone && <p className="text-muted-foreground">{app.phone}</p>}
              {app.address && <p className="text-muted-foreground">{app.address}</p>}
              {app.approval_status === "pending" && (
                <p className="text-muted-foreground" role="status">We are reviewing your application. Wholesale prices appear as soon as it is approved.</p>
              )}
              {app.approval_status === "rejected" && (
                <p className="text-destructive">Declined{app.rejection_reason ? `: ${app.rejection_reason}` : ""}</p>
              )}
              {app.approval_status === "approved" && (
                <>
                  <p className="text-muted-foreground">Wholesale prices are now shown across the shop.</p>
                  <Button asChild><Link to="/shop">Start buying</Link></Button>
                </>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader><CardTitle className="text-base">Apply for wholesale pricing</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="wholesale-business">Business name *</Label>
                <Input
                  id="wholesale-business"
                  required
                  aria-required="true"
                  autoComplete="organization"
                  aria-invalid={!!errors.businessName}
                  aria-describedby={errors.businessName ? "wholesale-business-error" : undefined}
                  value={businessName}
                  onChange={e => setBusinessName(e.target.value)}
                />
                {errors.businessName && <p id="wholesale-business-error" className="text-xs text-destructive">{errors.businessName}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wholesale-phone">Phone</Label>
                <Input id="wholesale-phone" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wholesale-address">Business address</Label>
                <Textarea id="wholesale-address" autoComplete="street-address" value={address} onChange={e => setAddress(e.target.value)} />
              </div>
              <Button className="w-full" disabled={saving} onClick={submit}>
                {saving ? "Submitting…" : "Submit application"}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </StorefrontLayout>
  );
}
