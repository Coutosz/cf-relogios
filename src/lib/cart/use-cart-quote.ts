"use client";

import { useEffect, useRef, useState } from "react";
import { getCartQuote } from "@/server/cart/actions";
import { useCart } from "./store";
import type { CartQuote } from "./types";

type QuoteState =
  | { status: "idle"; quote: null; error: null }
  | { status: "loading"; quote: CartQuote | null; error: null }
  | { status: "ready"; quote: CartQuote; error: null }
  | { status: "error"; quote: CartQuote | null; error: string };

/**
 * Keeps an up-to-date server quote for the current cart. Debounced, cancels
 * stale responses, and drops variants the server reports as removed.
 */
export function useCartQuote(options: { includeShipping?: boolean; enabled?: boolean } = {}) {
  const { includeShipping = false, enabled = true } = options;
  const entries = useCart((s) => s.entries);
  const couponCode = useCart((s) => s.couponCode);
  const paymentMethod = useCart((s) => s.paymentMethod);
  const cep = useCart((s) => s.cep);
  const drop = useCart((s) => s.drop);
  const [state, setState] = useState<QuoteState>({ status: "idle", quote: null, error: null });
  const requestId = useRef(0);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    if (entries.length === 0) {
      setState({ status: "idle", quote: null, error: null });
      return;
    }
    const id = ++requestId.current;
    setState((prev) => ({ status: "loading", quote: prev.quote, error: null }));
    const timer = setTimeout(async () => {
      const res = await getCartQuote({
        entries,
        paymentMethod,
        couponCode: couponCode || undefined,
        cep: includeShipping && cep.length === 8 ? cep : undefined,
      });
      if (id !== requestId.current) return;
      if (!res.ok) {
        setState((prev) => ({ status: "error", quote: prev.quote, error: res.error }));
        return;
      }
      if (res.data.removedVariantIds.length) drop(res.data.removedVariantIds);
      setState({ status: "ready", quote: res.data, error: null });
    }, 180);
    return () => clearTimeout(timer);
  }, [entries, couponCode, paymentMethod, cep, includeShipping, enabled, drop, refreshKey]);

  return { ...state, refresh: () => setRefreshKey((k) => k + 1) };
}
