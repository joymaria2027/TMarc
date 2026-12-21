import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";

/**
 * CHANGE-DETECTOR, NOT AN EXECUTED CONTRACT.
 *
 * There is no database in CI, so this asserts on the migration source text
 * (same convention as paymentSecurityGuards.test.ts). It proves the money rule
 * is still written down, not that Postgres enforces it.
 */
const sql = fs.readFileSync(
  path.resolve(__dirname, "../../../supabase/migrations/20261221000001_affiliate_program.sql"),
  "utf-8",
);

describe("affiliate program migration contract", () => {
  it("adds discount and commission settings to products with range guards", () => {
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS discount_type TEXT");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS discount_value NUMERIC(12,2) NOT NULL DEFAULT 0");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS affiliate_commission_type TEXT");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS affiliate_commission_value NUMERIC(12,2) NOT NULL DEFAULT 0");
    expect(sql).toContain("products_discount_percent_range");
    expect(sql).toContain("products_affiliate_commission_percent_range");
  });

  it("defines one server-side selling price used to validate snapshots", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.product_selling_price(");
    expect(sql).toContain("_discount_type = 'percent' THEN ROUND(_price * (1 - LEAST(COALESCE(_discount_value, 0), 100) / 100), 2)");
    expect(sql).toContain("_discount_type = 'amount'  THEN ROUND(_price - COALESCE(_discount_value, 0), 2)");
  });

  it("creates affiliates, links and the commission ledger with RLS", () => {
    for (const table of ["affiliates", "affiliate_links", "affiliate_commissions"]) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }
    expect(sql).toContain("UNIQUE (affiliate_id, product_id)");
    expect(sql).toContain("order_item_id UUID NOT NULL UNIQUE");
  });

  it("keeps commissions server-written: clients can only read", () => {
    expect(sql).toContain("GRANT SELECT ON public.affiliate_commissions TO authenticated;");
    expect(sql).not.toContain("GRANT INSERT ON public.affiliate_commissions");
    expect(sql).not.toContain("GRANT UPDATE ON public.affiliate_commissions");
  });

  it("computes commission from the post-discount line total, never a client rate", () => {
    expect(sql).toContain("ROUND(it.line_total * LEAST(it.c_value, 100) / 100, 2)");
    expect(sql).toContain("LEAST(ROUND(it.c_value * it.quantity, 2), it.line_total)");
    // The rate comes from the joined products row at payment time.
    expect(sql).toContain("p.affiliate_commission_type AS c_type, p.affiliate_commission_value AS c_value");
  });

  it("blocks self-referral commission", () => {
    expect(sql).toContain("af.id = it.affiliate_id AND af.user_id = customer_user");
  });

  it("credits the affiliate wallet once per affiliate per order", () => {
    expect(sql).toContain("INSERT INTO wallets (party_type, party_id, user_id, balance)");
    expect(sql).toContain("VALUES ('affiliate', agg.affiliate_id, aff.user_id, 0)");
    expect(sql).toContain("EXCEPTION WHEN unique_violation THEN");
    expect(sql).toContain("UPDATE wallets SET balance = balance + agg.amount");
  });

  it("locks the credit function to the service role", () => {
    expect(sql).toContain("REVOKE EXECUTE ON FUNCTION public.credit_affiliate_for_order(uuid) FROM PUBLIC;");
    expect(sql).toContain("REVOKE EXECUTE ON FUNCTION public.credit_affiliate_for_order(uuid) FROM anon, authenticated;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.credit_affiliate_for_order(uuid) TO service_role;");
  });

  it("submits the order with the affiliate credit after the merchant credit", () => {
    const merchant = sql.indexOf("PERFORM public.credit_merchant_for_order(_order_id, 'live');");
    const affiliate = sql.indexOf("PERFORM public.credit_affiliate_for_order(_order_id);");
    expect(merchant).toBeGreaterThan(-1);
    expect(affiliate).toBeGreaterThan(merchant);
  });

  it("accepts only the list price or the server-computed discounted price", () => {
    expect(sql).toContain("public.product_selling_price(");
    expect(sql).toContain("COALESCE(it.current_price, it.price_snapshot), it.discount_type, it.discount_value");
    expect(sql).toContain("RAISE EXCEPTION 'Order price data is stale or tampered'");
  });

  it("resolves affiliate codes only for active affiliates", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.resolve_affiliate_code(_code TEXT)");
    expect(sql).toContain("WHERE l.code = _code AND a.status = 'active'");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.resolve_affiliate_code(text) TO anon, authenticated;");
  });

  it("pairs SECURITY DEFINER with an explicit search_path on every definer", () => {
    const definers = (sql.match(/SECURITY DEFINER/g) ?? []).length;
    const searchPaths = (sql.match(/SET search_path/g) ?? []).length;
    expect(definers).toBeGreaterThan(0);
    expect(searchPaths).toBe(definers);
  });
});
