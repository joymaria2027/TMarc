import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/finance";
import { guardedWrite } from "@/lib/guardedWrite";
import { toast } from "sonner";

interface AffiliateRow {
  id: string;
  user_id: string;
  display_name: string;
  status: string;
  created_at: string;
}
interface WalletRow { id: string; party_id: string | null; balance: number }
interface CommissionRow { affiliate_id: string; commission_amount: number; status: string }

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export default function AffiliatesPage() {
  const [affiliates, setAffiliates] = useState<AffiliateRow[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [commissions, setCommissions] = useState<CommissionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [a, w, c] = await Promise.all([
      supabase.from("affiliates").select("*").order("created_at", { ascending: false }),
      supabase.from("wallets").select("id,party_id,balance").eq("party_type", "affiliate"),
      supabase.from("affiliate_commissions").select("affiliate_id,commission_amount,status").eq("status", "credited"),
    ]);
    setAffiliates((a.data ?? []) as AffiliateRow[]);
    setWallets((w.data ?? []) as WalletRow[]);
    setCommissions((c.data ?? []) as CommissionRow[]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const balanceByAffiliate = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of wallets) if (w.party_id) map.set(w.party_id, Number(w.balance));
    return map;
  }, [wallets]);

  const earnedByAffiliate = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of commissions) map.set(c.affiliate_id, (map.get(c.affiliate_id) ?? 0) + Number(c.commission_amount));
    return map;
  }, [commissions]);

  const setStatus = async (row: AffiliateRow, status: "active" | "suspended") => {
    const { error } = await guardedWrite(
      supabase.from("affiliates").update({ status }).eq("id", row.id),
      { context: `Could not ${status === "active" ? "reactivate" : "suspend"} ${row.display_name}` },
    );
    if (error) return;
    toast.success(status === "active" ? "Affiliate reactivated" : "Affiliate suspended");
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Affiliates</h1>
        <p className="text-muted-foreground">Everyone promoting products, their wallets and earnings.</p>
      </div>

      {loading ? (
        <p role="status" className="text-muted-foreground">Loading affiliates…</p>
      ) : affiliates.length === 0 ? (
        <Card><CardContent className="p-8 text-center"><p className="text-muted-foreground">No affiliates yet.</p></CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Affiliate</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Wallet</TableHead>
                  <TableHead className="text-right">Commission earned</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {affiliates.map(a => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <p className="font-medium">{a.display_name || "Affiliate"}</p>
                      <p className="text-xs text-muted-foreground">{a.user_id}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.status === "active" ? "default" : "destructive"} className="capitalize">{a.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(balanceByAffiliate.get(a.id) ?? 0)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(earnedByAffiliate.get(a.id) ?? 0)}</TableCell>
                    <TableCell className="text-muted-foreground">{dateFmt.format(new Date(a.created_at))}</TableCell>
                    <TableCell className="text-right">
                      {a.status === "active" ? (
                        <Button size="sm" variant="outline" onClick={() => void setStatus(a, "suspended")}>Suspend</Button>
                      ) : (
                        <Button size="sm" onClick={() => void setStatus(a, "active")}>Reactivate</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
