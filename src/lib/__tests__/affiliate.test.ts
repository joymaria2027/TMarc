import { beforeEach, describe, expect, it } from "vitest";
import {
  AFFILIATE_ATTRIBUTION_KEY,
  AFFILIATE_ATTRIBUTION_TTL_MS,
  buildAffiliateUrl,
  clearAffiliateAttribution,
  commissionForLine,
  commissionPerUnit,
  discountAmount,
  readAffiliateAttribution,
  saveAffiliateAttribution,
  sellingPrice,
} from "../affiliate";

/**
 * These helpers mirror the ledger rules in
 * supabase/migrations/20261221000001_affiliate_program.sql:
 * product_selling_price() and credit_affiliate_for_order().
 * The database stays authoritative; this suite pins the display math.
 */
describe("affiliate pricing", () => {
  it("returns the list price when there is no discount", () => {
    expect(sellingPrice({ price: 42.5 })).toBe(42.5);
    expect(sellingPrice({ price: "42.50", discount_type: null, discount_value: 0 })).toBe(42.5);
  });

  it("applies a percent discount and rounds to cents", () => {
    expect(sellingPrice({ price: 100, discount_type: "percent", discount_value: 10 })).toBe(90);
    expect(sellingPrice({ price: 19.99, discount_type: "percent", discount_value: 15 })).toBe(16.99);
  });

  it("applies a fixed amount discount", () => {
    expect(sellingPrice({ price: 50, discount_type: "amount", discount_value: 12.5 })).toBe(37.5);
  });

  it("never goes below zero", () => {
    expect(sellingPrice({ price: 10, discount_type: "amount", discount_value: 25 })).toBe(0);
    expect(sellingPrice({ price: 10, discount_type: "percent", discount_value: 150 })).toBe(0);
  });

  it("reports the per-unit discount", () => {
    expect(discountAmount({ price: 100, discount_type: "percent", discount_value: 10 })).toBe(10);
    expect(discountAmount({ price: 100 })).toBe(0);
  });
});

describe("affiliate commission", () => {
  it("pays a percent of the post-discount line total", () => {
    // 2 x 45 after discount = 90; 10% = 9.
    expect(commissionForLine({ lineTotal: 90, quantity: 2, type: "percent", value: 10 })).toBe(9);
  });

  it("pays a fixed amount per unit, capped at the line total", () => {
    expect(commissionForLine({ lineTotal: 20, quantity: 3, type: "amount", value: 5 })).toBe(15);
    expect(commissionForLine({ lineTotal: 12, quantity: 3, type: "amount", value: 5 })).toBe(12);
  });

  it("pays nothing without a configured commission", () => {
    expect(commissionForLine({ lineTotal: 100, quantity: 1 })).toBe(0);
    expect(commissionForLine({ lineTotal: 100, quantity: 1, type: "percent", value: 0 })).toBe(0);
    expect(commissionForLine({ lineTotal: 0, quantity: 1, type: "percent", value: 10 })).toBe(0);
  });

  it("estimates a per-unit sale from the discounted price", () => {
    expect(commissionPerUnit({
      price: 100, affiliate_commission_type: "percent", affiliate_commission_value: 10,
    })).toBe(10);
    expect(commissionPerUnit({
      price: 100, discount_type: "percent", discount_value: 20,
      affiliate_commission_type: "percent", affiliate_commission_value: 10,
    })).toBe(8);
  });
});

describe("affiliate attribution", () => {
  beforeEach(() => localStorage.clear());

  it("stores and reads the affiliate for a product", () => {
    saveAffiliateAttribution("p1", "a1", 1_000);
    expect(readAffiliateAttribution("p1", 1_000)).toBe("a1");
    expect(readAffiliateAttribution("p2", 1_000)).toBeNull();
  });

  it("expires after the attribution window", () => {
    saveAffiliateAttribution("p1", "a1", 1_000);
    expect(readAffiliateAttribution("p1", 1_000 + AFFILIATE_ATTRIBUTION_TTL_MS)).toBe("a1");
    expect(readAffiliateAttribution("p1", 1_001 + AFFILIATE_ATTRIBUTION_TTL_MS)).toBeNull();
    // Expired entries are removed, not just ignored.
    expect(localStorage.getItem(AFFILIATE_ATTRIBUTION_KEY)).toBe("{}");
  });

  it("clears one product without touching the others", () => {
    saveAffiliateAttribution("p1", "a1", 1_000);
    saveAffiliateAttribution("p2", "a2", 1_000);
    clearAffiliateAttribution("p1");
    expect(readAffiliateAttribution("p1", 1_000)).toBeNull();
    expect(readAffiliateAttribution("p2", 1_000)).toBe("a2");
  });

  it("survives malformed storage", () => {
    localStorage.setItem(AFFILIATE_ATTRIBUTION_KEY, "not json");
    expect(readAffiliateAttribution("p1")).toBeNull();
  });

  it("builds a product link that carries the affiliate code", () => {
    expect(buildAffiliateUrl("https://shop.example/", "p1", "abc123"))
      .toBe("https://shop.example/shop/p/p1?aff=abc123");
  });
});
