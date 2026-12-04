"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "@/lib/cart/store";
import type { CartQuote } from "@/lib/cart/types";
import { getCartQuote } from "@/server/cart/actions";

type State =
  | { status: "idle"; quote: null; error: null }
  | { status: "loading"; quote: CartQuote | null; error: null }
  | { status: "ready"; quote: CartQuote; error: null }
  | { status: "error"; quote: CartQuote | null; error: string };

/**
 * Cart display quote priced for CARD on the server: `pricing` holds the card totals and
 * `pricing.pixAlternative` the PIX totals — so the cart can show both, authoritatively,
 * without the browser computing any price. (The checkout uses `useCartQuote` with the
 * customer's chosen method.) Debounced, ignores stale responses, drops removed variants.
 */
export function useDualQuote({ includeShipping = false, enabled = true } = {}) {
  const entries = useCart((s) => s.entries);
  const couponCode = useCart((s) => s.couponCode);
  const cep = useCart((s) => s.cep);
  const drop = useCart((s) => s.drop);
  const [state, setState] = useState<State>({ status: "idle", quote: null, error: null });
  const req = useRef(0);

  useEffect(() => {
    if (!enabled || entries.length === 0) return;
    const id = ++req.current;
    const timer = setTimeout(async () => {
      setState((prev) => ({ status: "loading", quote: prev.quote, error: null }));
      const res = await getCartQuote({
        entries,
        paymentMethod: "card",
        couponCode: couponCode || undefined,
        cep: includeShipping && cep.length === 8 ? cep : undefined,
      });
      if (id !== req.current) return;
      if (!res.ok) {
        setState((prev) => ({ status: "error", quote: prev.quote, error: res.error }));
        return;
      }
      if (res.data.removedVariantIds.length) drop(res.data.removedVariantIds);
      setState({ status: "ready", quote: res.data, error: null });
    }, 160);
    return () => clearTimeout(timer);
  }, [entries, couponCode, cep, includeShipping, enabled, drop]);

  if (entries.length === 0) return { status: "idle" as const, quote: null, error: null, empty: true };
  return { ...state, empty: false };
}
