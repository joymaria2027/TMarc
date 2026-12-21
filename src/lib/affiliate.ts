/**
 * Affiliate pricing helpers.
 *
 * These are display/estimation mirrors of the ledger rules in
 * supabase/migrations/20261221000001_affiliate_program.sql:
 *
 *   - product_selling_price(): list price minus the product discount.
 *   - credit_affiliate_for_order(): commission on the POST-discount line total.
 *
 * The database is authoritative. Never send these numbers as money input:
 * checkout sends price snapshots that submit_order re-validates, and the
 * commission rate is read server-side from the product at payment time.
 */

export type CommissionType = "percent" | "amount";

export interface DiscountableProduct {
  price: number | string;
  discount_type?: string | null;
  discount_value?: number | string | null;
}

export interface CommissionableProduct extends DiscountableProduct {
  affiliate_commission_type?: string | null;
  affiliate_commission_value?: number | string | null;
}

/** Two-decimal money rounding, matching Postgres ROUND(value, 2). */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** What one unit costs the customer after the product discount. */
export function sellingPrice(product: DiscountableProduct): number {
  const price = Number(product.price) || 0;
  const value = Math.max(0, Number(product.discount_value) || 0);
  if (product.discount_type === "percent") {
    return Math.max(0, roundMoney(price * (1 - Math.min(value, 100) / 100)));
  }
  if (product.discount_type === "amount") {
    return Math.max(0, roundMoney(price - value));
  }
  return roundMoney(price);
}

/** The per-unit amount the merchant gives up through the discount. */
export function discountAmount(product: DiscountableProduct): number {
  const price = Number(product.price) || 0;
  return Math.max(0, roundMoney(price - sellingPrice(product)));
}

/**
 * Commission for one order line, mirroring credit_affiliate_for_order:
 * percent of the post-discount line total, or a fixed amount per unit capped
 * at what the merchant actually received for the line.
 */
export function commissionForLine(input: {
  lineTotal: number;
  quantity: number;
  type?: string | null;
  value?: number | string | null;
}): number {
  const lineTotal = Math.max(0, roundMoney(Number(input.lineTotal) || 0));
  const quantity = Math.max(0, Math.trunc(Number(input.quantity) || 0));
  const value = Math.max(0, Number(input.value) || 0);
  if (!input.type || value <= 0 || lineTotal <= 0 || quantity <= 0) return 0;
  if (input.type === "percent") {
    return roundMoney((lineTotal * Math.min(value, 100)) / 100);
  }
  return Math.min(roundMoney(value * quantity), lineTotal);
}

/** What one sale of this product earns the affiliate, for catalog display. */
export function commissionPerUnit(product: CommissionableProduct): number {
  return commissionForLine({
    lineTotal: sellingPrice(product),
    quantity: 1,
    type: product.affiliate_commission_type,
    value: product.affiliate_commission_value,
  });
}

// ---------------------------------------------------------------------------
// Attribution
//
// The affiliate code travels in the product URL (?aff=CODE). The product page
// resolves it to an affiliate id once and stores it per product. Checkout only
// forwards that id; the commission rate is never client-supplied.
// ---------------------------------------------------------------------------

export const AFFILIATE_ATTRIBUTION_KEY = "delivery-ace-affiliate-attribution-v1";
export const AFFILIATE_ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface AttributionEntry {
  affiliateId: string;
  at: number;
}

type AttributionStore = Record<string, AttributionEntry>;

function readStore(): AttributionStore {
  try {
    const raw = localStorage.getItem(AFFILIATE_ATTRIBUTION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as AttributionStore) : {};
  } catch {
    return {};
  }
}

function writeStore(store: AttributionStore) {
  try {
    localStorage.setItem(AFFILIATE_ATTRIBUTION_KEY, JSON.stringify(store));
  } catch {
    // Storage is best-effort: a blocked localStorage must not break shopping.
  }
}

export function saveAffiliateAttribution(productId: string, affiliateId: string, now = Date.now()) {
  if (!productId || !affiliateId) return;
  const store = readStore();
  store[productId] = { affiliateId, at: now };
  writeStore(store);
}

export function readAffiliateAttribution(productId: string, now = Date.now()): string | null {
  const entry = readStore()[productId];
  if (!entry) return null;
  if (now - entry.at > AFFILIATE_ATTRIBUTION_TTL_MS) {
    clearAffiliateAttribution(productId);
    return null;
  }
  return entry.affiliateId;
}

export function clearAffiliateAttribution(productId: string) {
  const store = readStore();
  if (!(productId in store)) return;
  delete store[productId];
  writeStore(store);
}

/** The shareable link: product page plus the affiliate's stable code. */
export function buildAffiliateUrl(origin: string, productId: string, code: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}/shop/p/${encodeURIComponent(productId)}?aff=${encodeURIComponent(code)}`;
}
