-- Affiliate program: product discounts, affiliate links and commission ledger.
--
-- Money rules (the ledger is the source of truth):
--
--   * A product discount lowers the price the customer pays. order_items
--     .price_snapshot holds that post-discount unit price and orders.subtotal
--     is the sum of line totals, so credit_merchant_for_order credits the
--     merchant the discounted amount. The merchant funds the discount.
--
--   * An affiliate commission is a share of the post-discount line total the
--     merchant actually receives. It is computed HERE, server-side, from the
--     product's affiliate settings at payment time. The client only supplies
--     attribution (which affiliate), never a rate or an amount.
--
--   * Commission is credited to the affiliate's wallet in the same transaction
--     that marks the order paid (submit_order), so a paid order can never have
--     an uncredited commission.

-- ---------------------------------------------------------------------------
-- 1. Product pricing knobs
-- ---------------------------------------------------------------------------
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS discount_type TEXT,
  ADD COLUMN IF NOT EXISTS discount_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS affiliate_commission_type TEXT,
  ADD COLUMN IF NOT EXISTS affiliate_commission_value NUMERIC(12,2) NOT NULL DEFAULT 0;

ALTER TABLE public.products
  ADD CONSTRAINT products_discount_type_valid
    CHECK (discount_type IS NULL OR discount_type IN ('percent', 'amount')),
  ADD CONSTRAINT products_discount_value_valid
    CHECK (discount_value >= 0),
  ADD CONSTRAINT products_discount_percent_range
    CHECK (discount_type IS DISTINCT FROM 'percent' OR discount_value <= 100),
  ADD CONSTRAINT products_affiliate_commission_type_valid
    CHECK (affiliate_commission_type IS NULL OR affiliate_commission_type IN ('percent', 'amount')),
  ADD CONSTRAINT products_affiliate_commission_value_valid
    CHECK (affiliate_commission_value >= 0),
  ADD CONSTRAINT products_affiliate_commission_percent_range
    CHECK (affiliate_commission_type IS DISTINCT FROM 'percent' OR affiliate_commission_value <= 100);

-- The single definition of "what the customer pays for one unit". Used by
-- submit_order to validate client-authored price snapshots and mirrored (as a
-- pure function, tested) in src/lib/affiliate.ts for display.
CREATE OR REPLACE FUNCTION public.product_selling_price(
  _price NUMERIC,
  _discount_type TEXT,
  _discount_value NUMERIC
) RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT GREATEST(
    CASE
      WHEN _discount_type = 'percent' THEN ROUND(_price * (1 - LEAST(COALESCE(_discount_value, 0), 100) / 100), 2)
      WHEN _discount_type = 'amount'  THEN ROUND(_price - COALESCE(_discount_value, 0), 2)
      ELSE ROUND(_price, 2)
    END,
    0
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Affiliates
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.affiliates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT affiliates_status_valid CHECK (status IN ('active', 'suspended'))
);

ALTER TABLE public.affiliates ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.affiliates TO authenticated;
GRANT ALL ON public.affiliates TO service_role;

CREATE POLICY affiliates_self_read ON public.affiliates
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY affiliates_self_insert ON public.affiliates
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'active');

-- Affiliates may edit their display name. The WITH CHECK keeps status pinned
-- to 'active' for self-service updates, so a suspended affiliate cannot
-- reactivate themselves; admins bypass the check.
CREATE POLICY affiliates_self_update ON public.affiliates
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR (user_id = auth.uid() AND status = 'active')
  );

CREATE TRIGGER update_affiliates_updated_at
  BEFORE UPDATE ON public.affiliates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------------------
-- 3. Affiliate links (one stable code per affiliate + product)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.affiliate_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES public.affiliates(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (affiliate_id, product_id)
);

ALTER TABLE public.affiliate_links ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.affiliate_links TO authenticated;
GRANT ALL ON public.affiliate_links TO service_role;

CREATE POLICY affiliate_links_read ON public.affiliate_links
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.affiliates a
      WHERE a.id = affiliate_links.affiliate_id AND a.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.products p
      JOIN public.merchants m ON m.id = p.merchant_id
      WHERE p.id = affiliate_links.product_id AND m.manager_user_id = auth.uid()
    )
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE TRIGGER update_affiliate_links_updated_at
  BEFORE UPDATE ON public.affiliate_links
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Idempotent link creation. The affiliate never types a code: the dashboard
-- calls this for a product and gets the same code back every time.
CREATE OR REPLACE FUNCTION public.get_or_create_affiliate_link(_product_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a RECORD;
  p RECORD;
  v_code TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to create an affiliate link';
  END IF;

  SELECT * INTO a FROM affiliates
  WHERE user_id = auth.uid() AND status = 'active';
  IF a IS NULL THEN
    RAISE EXCEPTION 'Join the affiliate program first';
  END IF;

  SELECT * INTO p FROM products
  WHERE id = _product_id AND approval_status = 'approved' AND is_active = true;
  IF p IS NULL THEN
    RAISE EXCEPTION 'Product is not available';
  END IF;
  IF COALESCE(p.affiliate_commission_value, 0) <= 0 THEN
    RAISE EXCEPTION 'This product has no affiliate commission';
  END IF;

  SELECT code INTO v_code FROM affiliate_links
  WHERE affiliate_id = a.id AND product_id = _product_id;
  IF v_code IS NOT NULL THEN
    RETURN v_code;
  END IF;

  INSERT INTO affiliate_links (affiliate_id, product_id, code)
  VALUES (a.id, _product_id, SUBSTR(MD5(gen_random_uuid()::text), 1, 12))
  ON CONFLICT (affiliate_id, product_id) DO UPDATE SET updated_at = now()
  RETURNING code INTO v_code;

  RETURN v_code;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_or_create_affiliate_link(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_or_create_affiliate_link(uuid) TO authenticated;

-- Public read of the attribution code -> affiliate id. Only active affiliates
-- resolve, and only the affiliate id is exposed (never the user id or email).
CREATE OR REPLACE FUNCTION public.resolve_affiliate_code(_code TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT l.affiliate_id
  FROM affiliate_links l
  JOIN affiliates a ON a.id = l.affiliate_id
  WHERE l.code = _code AND a.status = 'active';
$$;
REVOKE EXECUTE ON FUNCTION public.resolve_affiliate_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_affiliate_code(text) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Order line attribution (written at checkout, rate never trusted from it)
-- ---------------------------------------------------------------------------
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS affiliate_id UUID REFERENCES public.affiliates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_order_items_affiliate ON public.order_items(affiliate_id);

-- ---------------------------------------------------------------------------
-- 5. Commission ledger
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.affiliate_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES public.affiliates(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE SET NULL,
  base_amount NUMERIC(12,2) NOT NULL CHECK (base_amount >= 0),
  commission_type TEXT,
  commission_value NUMERIC(12,2),
  commission_amount NUMERIC(12,2) NOT NULL CHECK (commission_amount >= 0),
  status TEXT NOT NULL DEFAULT 'credited',
  wallet_transaction_id UUID REFERENCES public.wallet_transactions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT affiliate_commissions_status_valid CHECK (status IN ('credited', 'reversed'))
);

CREATE INDEX IF NOT EXISTS idx_affiliate_commissions_affiliate ON public.affiliate_commissions(affiliate_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_commissions_order ON public.affiliate_commissions(order_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_commissions_product ON public.affiliate_commissions(product_id);

ALTER TABLE public.affiliate_commissions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.affiliate_commissions TO authenticated;
GRANT ALL ON public.affiliate_commissions TO service_role;

CREATE POLICY affiliate_commissions_affiliate_read ON public.affiliate_commissions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.affiliates a
      WHERE a.id = affiliate_commissions.affiliate_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY affiliate_commissions_merchant_read ON public.affiliate_commissions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.merchants m
      WHERE m.id = affiliate_commissions.merchant_id AND m.manager_user_id = auth.uid()
    )
  );

CREATE POLICY affiliate_commissions_staff_read ON public.affiliate_commissions
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'accountant'::app_role)
    OR public.has_role(auth.uid(), 'business_owner'::app_role)
  );

-- ---------------------------------------------------------------------------
-- 6. Commission credit, called from submit_order inside the payment tx
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.credit_affiliate_for_order(_order_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  it RECORD;
  agg RECORD;
  aff RECORD;
  w_id UUID;
  tx_id UUID;
  comm NUMERIC;
  credited NUMERIC := 0;
  customer_user UUID;
  order_ref TEXT;
BEGIN
  SELECT c.user_id, COALESCE(o.order_reference, LEFT(o.id::text, 8))
    INTO customer_user, order_ref
  FROM orders o
  JOIN customers c ON c.id = o.customer_id
  WHERE o.id = _order_id;

  -- 6a. One ledger row per attributable order line. The commission rate is
  -- read from the product here, at payment time; order_items.affiliate_id is
  -- the only thing the client supplied.
  FOR it IN
    SELECT oi.id AS order_item_id, oi.affiliate_id, oi.product_id, oi.line_total, oi.quantity,
           p.merchant_id, p.affiliate_commission_type AS c_type, p.affiliate_commission_value AS c_value
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    JOIN affiliates af ON af.id = oi.affiliate_id
    WHERE oi.order_id = _order_id
      AND oi.affiliate_id IS NOT NULL
      AND af.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM affiliate_commissions ac WHERE ac.order_item_id = oi.id
      )
  LOOP
    -- Self-referral: an affiliate buying through their own link earns nothing.
    IF EXISTS (
      SELECT 1 FROM affiliates af
      WHERE af.id = it.affiliate_id AND af.user_id = customer_user
    ) THEN
      CONTINUE;
    END IF;

    IF COALESCE(it.c_value, 0) <= 0 THEN
      CONTINUE;
    END IF;

    comm := CASE
      WHEN it.c_type = 'percent' THEN ROUND(it.line_total * LEAST(it.c_value, 100) / 100, 2)
      ELSE LEAST(ROUND(it.c_value * it.quantity, 2), it.line_total)
    END;
    IF comm <= 0 THEN
      CONTINUE;
    END IF;

    INSERT INTO affiliate_commissions (
      affiliate_id, order_id, order_item_id, product_id, merchant_id,
      base_amount, commission_type, commission_value, commission_amount
    ) VALUES (
      it.affiliate_id, _order_id, it.order_item_id, it.product_id, it.merchant_id,
      it.line_total, it.c_type, it.c_value, comm
    )
    ON CONFLICT (order_item_id) DO NOTHING;
  END LOOP;

  -- 6b. Credit one wallet transaction per affiliate per order. The partial
  -- unique index (wallet_id, order_id) on credits makes a replay a no-op.
  FOR agg IN
    SELECT affiliate_id, SUM(commission_amount) AS amount
    FROM affiliate_commissions
    WHERE order_id = _order_id
      AND wallet_transaction_id IS NULL
      AND status = 'credited'
    GROUP BY affiliate_id
  LOOP
    SELECT * INTO aff FROM affiliates WHERE id = agg.affiliate_id;

    INSERT INTO wallets (party_type, party_id, user_id, balance)
    VALUES ('affiliate', agg.affiliate_id, aff.user_id, 0)
    ON CONFLICT (party_type, party_id) DO NOTHING
    RETURNING id INTO w_id;

    IF w_id IS NULL THEN
      SELECT id INTO w_id FROM wallets
      WHERE party_type = 'affiliate' AND party_id = agg.affiliate_id;
    END IF;

    BEGIN
      INSERT INTO wallet_transactions (wallet_id, type, amount, description, order_id)
      VALUES (
        w_id, 'credit', agg.amount,
        'Affiliate commission for order ' || order_ref,
        _order_id
      )
      RETURNING id INTO tx_id;
    EXCEPTION WHEN unique_violation THEN
      tx_id := NULL;
    END;

    IF tx_id IS NOT NULL THEN
      UPDATE wallets SET balance = balance + agg.amount, updated_at = now() WHERE id = w_id;
      UPDATE affiliate_commissions
        SET wallet_transaction_id = tx_id
        WHERE order_id = _order_id
          AND affiliate_id = agg.affiliate_id
          AND wallet_transaction_id IS NULL;
      credited := credited + agg.amount;
    END IF;
  END LOOP;

  RETURN credited;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.credit_affiliate_for_order(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.credit_affiliate_for_order(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_affiliate_for_order(uuid) TO service_role;

-- ---------------------------------------------------------------------------
-- 7. submit_order: accept the server-computed discounted price, then credit
--    the affiliate in the same transaction as the merchant.
--
-- This is the latest definition (money_ledger_integrity) reproduced whole; the
-- only changes are the discount-aware price check and the affiliate credit.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_order(_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  o RECORD;
  it RECORD;
  mrow RECORD;
  is_restaurant boolean;
BEGIN
  SELECT * INTO o FROM orders WHERE id = _order_id FOR UPDATE;
  IF o IS NULL THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status <> 'pending_payment' THEN RETURN false; END IF;

  -- Payment must have been confirmed by the payment webhook (service-role writer).
  IF NOT EXISTS (
    SELECT 1 FROM public.order_payment_verifications v
    WHERE v.order_id = _order_id
      AND v.amount_covers_order = true
  ) THEN
    RAISE EXCEPTION 'Payment for this order has not been confirmed';
  END IF;

  SELECT mm.*, bt.name AS business_type_name INTO mrow
  FROM merchants mm LEFT JOIN business_types bt ON bt.id = mm.business_type_id
  WHERE mm.id = o.merchant_id;

  IF mrow IS NULL OR mrow.approval_status <> 'approved' OR mrow.is_active = false THEN
    RAISE EXCEPTION 'Merchant is not approved or inactive';
  END IF;

  is_restaurant := COALESCE(LOWER(mrow.business_type_name) LIKE '%restaurant%'
                         OR LOWER(mrow.business_type_name) LIKE '%food%', false);

  FOR it IN SELECT oi.*, p.track_inventory, p.quantity AS stock_qty, p.available_today,
                   p.price AS current_price, p.is_active AS product_is_active,
                   p.discount_type, p.discount_value
            FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id
            WHERE oi.order_id = _order_id
  LOOP
    IF it.product_id IS NULL THEN CONTINUE; END IF;

    -- Client-authored snapshots are untrusted: line math must be internally
    -- consistent and each price must still match the merchant's catalog price,
    -- either at list price or at the server-computed discounted price.
    IF ABS(it.line_total - (it.price_snapshot * it.quantity)) > 0.009 THEN
      RAISE EXCEPTION 'Order price data is stale or tampered';
    END IF;
    IF it.product_is_active IS NOT NULL AND NOT it.product_is_active THEN
      RAISE EXCEPTION 'Product % is no longer available', it.name_snapshot;
    END IF;
    IF ABS(COALESCE(it.current_price, it.price_snapshot) - it.price_snapshot) > 0.009
       AND ABS(public.product_selling_price(
             COALESCE(it.current_price, it.price_snapshot), it.discount_type, it.discount_value
           ) - it.price_snapshot) > 0.009 THEN
      RAISE EXCEPTION 'Order price data is stale or tampered';
    END IF;

    IF is_restaurant THEN
      IF NOT COALESCE(it.available_today, true) THEN
        RAISE EXCEPTION 'Product % is not available today', it.name_snapshot;
      END IF;
    ELSIF COALESCE(it.track_inventory, true) THEN
      IF COALESCE(it.stock_qty, 0) < it.quantity THEN
        RAISE EXCEPTION 'Insufficient stock for %', it.name_snapshot;
      END IF;
      UPDATE products SET quantity = quantity - it.quantity WHERE id = it.product_id;
    END IF;
  END LOOP;

  -- The goods subtotal must equal the sum of line totals.
  IF ABS(COALESCE(o.subtotal, 0) - (
       SELECT COALESCE(SUM(line_total), 0) FROM order_items WHERE order_id = _order_id
     )) > 0.009 THEN
    RAISE EXCEPTION 'Order price data is stale or tampered';
  END IF;

  -- The payable total must equal subtotal + delivery_fee.
  IF ABS(COALESCE(o.total, 0)
       - (COALESCE(o.subtotal, 0) + COALESCE(o.delivery_fee, 0))) > 0.009 THEN
    RAISE EXCEPTION 'Order total does not match subtotal plus delivery fee';
  END IF;

  UPDATE orders SET status = 'paid', payment_status = 'paid', updated_at = now() WHERE id = _order_id;

  PERFORM public.credit_merchant_for_order(_order_id, 'live');
  PERFORM public.credit_affiliate_for_order(_order_id);

  INSERT INTO delivery_alerts (delivery_id, alert_type, message)
  VALUES (NULL, 'new_order',
    'New paid order ' || COALESCE(o.order_reference, LEFT(o.id::text,8)) ||
    ' for D ' || o.total || ' — please accept and prepare.');

  PERFORM public.log_dispatch_event(_order_id, NULL, NULL, 'order_paid',
    jsonb_build_object('subtotal', o.subtotal, 'total', o.total, 'merchant_id', o.merchant_id));

  RETURN true;
END;
$$;
