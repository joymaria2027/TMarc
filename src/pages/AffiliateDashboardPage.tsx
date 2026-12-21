import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, Copy, HandCoins, Link2, Wallet } from "lucide-react";
import StorefrontLayout from "@/components/StorefrontLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/finance";
import { buildAffiliateUrl, commissionPerUnit, sellingPrice } from "@/lib/affiliate";
import { getProductPublicUrl } from "@/lib/productImage";
import { guardedWrite } from "@/lib/guardedWrite";
import { toast } from "sonner";

interface Affiliate {
  id: string;
  user_id: string;
  display_name: string;
  status: string;
  created_at: string;
}

interface AffiliateProduct {
  id: string;
  name: string;
  price: number;
  image_path: string | null;
  discount_type: string | null;
  discount_value: number;
  affiliate_commission_type: string | null;
  affiliate_commission_value: number;
  merchants?: { name: string } | null;
}

interface Commission {
  id: string;
  product_id: string | null;
  base_amount: number;
  commission_amount: number;
  status: string;
  created_at: string;
  products?: { name: string } | null;
}

interface WalletRow { id: string; balance: number }
interface TxRow { id: string; type: string; amount: number; description: string; created_at: string }

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export default function AffiliateDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null);
  const [products, setProducts] = useState<AffiliateProduct[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [wallet, setWallet] = useState<WalletRow | null>(null);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [announcement, setAnnouncement] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data: productRows } = await supabase
      .from("products")
      .select("id,name,price,image_path,discount_type,discount_value,affiliate_commission_type,affiliate_commission_value,merchants(name)")
      .eq("approval_status", "approved")
      .eq("is_active", true)
      .gt("affiliate_commission_value", 0)
      .order("name");
    setProducts((productRows ?? []) as unknown as AffiliateProduct[]);

    if (!user) {
      setAffiliate(null);
      setLoading(false);
      return;
    }

    const { data: affRow } = await supabase
      .from("affiliates")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    const aff = (affRow ?? null) as Affiliate | null;
    setAffiliate(aff);
    if (!aff) {
      setLinks({});
      setCommissions([]);
      setWallet(null);
      setTransactions([]);
      setLoading(false);
      return;
    }

    const [linksRes, commRes, walletRes] = await Promise.all([
      supabase.from("affiliate_links").select("product_id,code").eq("affiliate_id", aff.id),
      supabase
        .from("affiliate_commissions")
        .select("id,product_id,base_amount,commission_amount,status,created_at,products(name)")
        .eq("affiliate_id", aff.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("wallets")
        .select("id,balance")
        .eq("party_type", "affiliate")
        .eq("party_id", aff.id)
        .maybeSingle(),
    ]);

    const linkMap: Record<string, string> = {};
    for (const l of linksRes.data ?? []) linkMap[l.product_id] = l.code;
    setLinks(linkMap);
    setCommissions((commRes.data ?? []) as unknown as Commission[]);

    const w = (walletRes.data ?? null) as WalletRow | null;
    setWallet(w);
    if (w) {
      const { data: txRows } = await supabase
        .from("wallet_transactions")
        .select("id,type,amount,description,created_at")
        .eq("wallet_id", w.id)
        .order("created_at", { ascending: false })
        .limit(20);
      setTransactions((txRows ?? []) as TxRow[]);
    } else {
      setTransactions([]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const join = async () => {
    if (!user) return;
    const name = displayName.trim() || user.email?.split("@")[0] || "Affiliate";
    setJoining(true);
    const { error } = await guardedWrite(
      supabase.from("affiliates").insert({ user_id: user.id, display_name: name }),
      { context: "Could not join the affiliate program" },
    );
    setJoining(false);
    if (error) return;
    toast.success("You are in the affiliate program");
    setAnnouncement("You joined the affiliate program.");
    await load();
  };

  const copyLink = async (product: AffiliateProduct) => {
    const { data, error } = await supabase.rpc("get_or_create_affiliate_link", { _product_id: product.id });
    if (error || !data) {
      toast.error(error?.message ?? "Could not create your link");
      return;
    }
    const url = buildAffiliateUrl(window.location.origin, product.id, data);
    setLinks(prev => ({ ...prev, [product.id]: data }));
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Affiliate link copied");
      setAnnouncement(`Affiliate link for ${product.name} copied.`);
    } catch {
      // Clipboard can be blocked; the readonly input below still exposes the URL.
      toast.info("Copy the link from the field");
    }
  };

  const earningsByProduct = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    for (const c of commissions) {
      if (c.status !== "credited" || !c.product_id) continue;
      const cur = map.get(c.product_id) ?? { amount: 0, count: 0 };
      cur.amount += Number(c.commission_amount);
      cur.count += 1;
      map.set(c.product_id, cur);
    }
    return map;
  }, [commissions]);

  const totalEarned = commissions
    .filter(c => c.status === "credited")
    .reduce((s, c) => s + Number(c.commission_amount), 0);

  return (
    <StorefrontLayout>
      <div aria-live="polite" role="status" className="sr-only">{announcement}</div>
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Affiliate program</p>
          <h1 className="font-display text-3xl md:text-4xl tracking-tight">Share a product. Earn on every sale.</h1>
          <p className="text-muted-foreground max-w-2xl">
            Every product with a commission has a link that carries your id. When someone buys through it,
            your commission lands in your wallet after the customer pays.
          </p>
        </header>

        {authLoading || loading ? (
          <p role="status" className="text-muted-foreground">Loading the affiliate program…</p>
        ) : !user ? (
          <Card>
            <CardContent className="p-6 space-y-3">
              <p className="font-medium">Sign in to join the affiliate program.</p>
              <Button asChild><Link to="/auth?as=customer&tab=signin">Sign in</Link></Button>
            </CardContent>
          </Card>
        ) : !affiliate ? (
          <Card>
            <CardHeader><CardTitle>Join the affiliate program</CardTitle></CardHeader>
            <CardContent className="space-y-4 max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="affiliate-name">Display name</Label>
                <Input
                  id="affiliate-name"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder={user.email?.split("@")[0] || "Your name"}
                />
                <p className="text-xs text-muted-foreground">Shown to merchants whose products you promote.</p>
              </div>
              <Button onClick={join} disabled={joining} className="min-h-11">
                {joining ? "Joining…" : "Join and get links"}
              </Button>
            </CardContent>
          </Card>
        ) : affiliate.status === "suspended" ? (
          <Card>
            <CardContent className="p-6 space-y-2">
              <Badge variant="destructive">Suspended</Badge>
              <p className="font-medium">Your affiliate account is suspended.</p>
              <p className="text-sm text-muted-foreground">Existing earnings stay in your wallet. Contact support if you think this is a mistake.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <section aria-label="Your affiliate wallet" className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardContent className="p-5 space-y-1">
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" aria-hidden="true" />Wallet balance</p>
                  <p className="font-display text-3xl tabular-nums">{formatMoney(wallet?.balance ?? 0)}</p>
                  <Link to="/wallet" className="text-xs underline underline-offset-4 text-muted-foreground hover:text-foreground">
                    Manage wallet and withdrawals
                  </Link>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5 space-y-1">
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5"><HandCoins className="h-3.5 w-3.5" aria-hidden="true" />Commission earned</p>
                  <p className="font-display text-3xl tabular-nums">{formatMoney(totalEarned)}</p>
                  <p className="text-xs text-muted-foreground">From {commissions.length} credited sale{commissions.length === 1 ? "" : "s"}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5 space-y-1">
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />Status</p>
                  <p className="font-display text-3xl capitalize">{affiliate.status}</p>
                  <p className="text-xs text-muted-foreground">Member since {dateFmt.format(new Date(affiliate.created_at))}</p>
                </CardContent>
              </Card>
            </section>

            <section aria-label="Products you can promote" className="space-y-3">
              <div className="flex items-end justify-between gap-3 border-b pb-2">
                <h2 className="font-display text-2xl">Products you can promote</h2>
                <span className="text-xs text-muted-foreground tabular-nums">{products.length} with commission</span>
              </div>
              {products.length === 0 ? (
                <p className="text-sm text-muted-foreground" role="status">No product offers a commission yet. Check back soon.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {products.map(p => {
                    const perSale = commissionPerUnit(p);
                    const salePrice = sellingPrice(p);
                    const code = links[p.id];
                    const url = code ? buildAffiliateUrl(window.location.origin, p.id, code) : null;
                    const imageUrl = getProductPublicUrl(p.image_path);
                    const earned = earningsByProduct.get(p.id);
                    return (
                      <Card key={p.id}>
                        <CardContent className="p-4 flex gap-3">
                          <div className="h-16 w-16 shrink-0 rounded-md bg-muted/50 overflow-hidden flex items-center justify-center">
                            {imageUrl
                              ? <img src={imageUrl} alt="" aria-hidden="true" className="h-full w-full object-contain p-1" loading="lazy" />
                              : <Link2 className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-medium truncate">{p.name}</p>
                                <p className="text-xs text-muted-foreground truncate">{p.merchants?.name ?? "Store"}</p>
                              </div>
                              <Badge variant="secondary" className="shrink-0 tabular-nums">
                                Earn {formatMoney(perSale)}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              Sells for {formatMoney(salePrice)}
                              {Number(p.discount_value) > 0 && (
                                <span className="line-through ml-1.5">{formatMoney(Number(p.price))}</span>
                              )}
                            </p>
                            {earned && (
                              <p className="text-xs text-primary tabular-nums">
                                You earned {formatMoney(earned.amount)} from {earned.count} sale{earned.count === 1 ? "" : "s"}
                              </p>
                            )}
                            <div className="flex gap-2 flex-wrap">
                              <Button size="sm" onClick={() => void copyLink(p)} className="min-h-9">
                                <Copy className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                                {code ? "Copy link" : "Get link"}
                              </Button>
                              {url && (
                                <Input
                                  readOnly
                                  value={url}
                                  aria-label={`Affiliate link for ${p.name}`}
                                  className="flex-1 min-w-48 h-9"
                                  onFocus={e => e.currentTarget.select()}
                                />
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>

            <section aria-label="Commission history" className="space-y-3">
              <h2 className="font-display text-2xl border-b pb-2">Commission history</h2>
              {commissions.length === 0 ? (
                <p className="text-sm text-muted-foreground" role="status">No commissions yet. Share a link to get started.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Sale</TableHead>
                      <TableHead className="text-right">You earned</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {commissions.slice(0, 50).map(c => (
                      <TableRow key={c.id}>
                        <TableCell className="max-w-56 truncate">{c.products?.name ?? "Product"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(Number(c.base_amount))}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(Number(c.commission_amount))}</TableCell>
                        <TableCell className="capitalize">{c.status}</TableCell>
                        <TableCell className="text-muted-foreground">{dateFmt.format(new Date(c.created_at))}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>

            <section aria-label="Wallet activity" className="space-y-3">
              <h2 className="font-display text-2xl border-b pb-2">Wallet activity</h2>
              {transactions.length === 0 ? (
                <p className="text-sm text-muted-foreground" role="status">No wallet activity yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map(t => (
                      <TableRow key={t.id}>
                        <TableCell className="max-w-88 truncate">{t.description}</TableCell>
                        <TableCell className="capitalize">{t.type}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(Number(t.amount))}</TableCell>
                        <TableCell className="text-muted-foreground">{dateFmt.format(new Date(t.created_at))}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>
          </>
        )}
      </div>
    </StorefrontLayout>
  );
}
