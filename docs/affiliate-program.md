# Affiliate program

Affiliates promote products with a tracked link. When a referred order is paid,
the affiliate's commission is credited to their wallet in the same database
transaction that credits the merchant.

## Flow

1. **Merchant configures a product** (`/merchant/products` or the admin product
   dialog): optional customer **discount** and optional **affiliate commission**,
   each either a percentage or a fixed amount.
2. **Anyone joins as an affiliate** (`/affiliate`). No admin approval; admins can
   suspend from `/admin/affiliates`.
3. **The affiliate copies a product link.** The dashboard calls
   `get_or_create_affiliate_link(product_id)`, which returns one stable code per
   affiliate + product. The URL is `/shop/p/<productId>?aff=<code>`.
4. **The product page resolves the code** with `resolve_affiliate_code(code)` and
   stores the affiliate id per product in localStorage for 30 days.
5. **Checkout forwards attribution.** Each cart line carries `affiliate_id`; the
   `order_items` insert records it. The client never sends a rate or amount.
6. **Payment settles everything.** The ModemPay webhook verifies the payment and
   calls `submit_order`, which validates prices, credits the merchant, and calls
   `credit_affiliate_for_order`.

## Money rules

- **Discount lowers the sale price.** `order_items.price_snapshot` is the
  post-discount unit price, so `orders.subtotal` (and the merchant credit) is
  already discounted. The merchant funds the discount.
- **Commission is on what the merchant receives.** Base = post-discount line
  total. Percent: `round(base * rate / 100, 2)`. Fixed: `min(rate * quantity,
  base)`.
- **The rate is server-side.** It is read from `products` at payment time inside
  `credit_affiliate_for_order`; `order_items.affiliate_id` is the only
  client-supplied input.
- **Self-referral earns nothing.** If the affiliate's user is the order's
  customer, no commission row is written.
- **Idempotent.** `affiliate_commissions.order_item_id` is unique and the
  `(wallet_id, order_id)` credit index is partial-unique, so a replay cannot pay
  twice.
- **One wallet credit per affiliate per order**, aggregating that order's lines.

## Files

| Piece | Location |
|---|---|
| Migration (tables, RLS, functions, `submit_order`) | `supabase/migrations/20261221000001_affiliate_program.sql` |
| Shared pricing/attribution helpers | `src/lib/affiliate.ts` |
| Affiliate dashboard | `src/pages/AffiliateDashboardPage.tsx` |
| Admin affiliates | `src/pages/AffiliatesPage.tsx` |
| Canonical terms | `CONTEXT.md` |

## Verification

- `src/lib/__tests__/affiliate.test.ts` pins the display math and attribution.
- `src/lib/__tests__/affiliateProgramGuards.test.ts` pins the SQL contract.
- The migration was executed against Postgres 16 with a Supabase-shaped
  scaffold, covering link idempotency, discounted settlement, commission math,
  replay, tamper rejection and self-referral.
