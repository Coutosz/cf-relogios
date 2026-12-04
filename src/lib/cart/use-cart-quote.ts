"use client";

import { useEffect, useState } from "react";
import { getCartQuote } from "@/server/cart/actions";
import { useCart } from "./store";
import type { CartQuote } from "./types";

type QuoteState =
  | { status: "idle"; quote: null; error: null }
  | { status: "loading"; quote: CartQuote | null; error: null }
  | { status: "ready"; quote: CartQuote; error: null }
  | { status: "error"; quote: CartQuote | null; error: string };

type Resolved = { key: string; quote: CartQuote | null; error: string | null };

/**
 * Keeps an up-to-date server quote for the current cart. Debounced, ignores
 * stale responses, and drops variants the server reports as removed.
 *
 * The status is derived from "which request does the latest response belong to",
 * so the effect never sets state synchronously (only after the server answers).
 */
export function useCartQuote(options: { includeShipping?: boolean; enabled?: boolean } = {}) {
  const { includeShipping = false, enabled = true } = options;
  const entries = useCart((s) => s.entries);
  const couponCode = useCart((s) => s.couponCode);
  const paymentMethod = useCart((s) => s.paymentMethod);
  const cep = useCart((s) => s.cep);
  const drop = useCart((s) => s.drop);
  const [refreshKey, setRefreshKey] = useState(0);
  const [resolved, setResolved] = useState<Resolved>({ key: "", quote: null, error: null });

  const shippingCep = includeShipping && cep.length === 8 ? cep : undefined;
  const key = JSON.stringify([entries, couponCode, paymentMethod, shippingCep ?? null, refreshKey]);
  const active = enabled && entries.length > 0;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await getCartQuote({
        entries,
        paymentMethod,
        couponCode: couponCode || undefined,
        cep: shippingCep,
      });
      if (cancelled) return;
      if (!res.ok) {
        setResolved((prev) => ({ key, quote: prev.quote, error: res.error }));
        return;
      }
      if (res.data.removedVariantIds.length) drop(res.data.removedVariantIds);
      setResolved({ key, quote: res.data, error: null });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, key, entries, couponCode, paymentMethod, shippingCep, drop]);

  const refresh = () => setRefreshKey((k) => k + 1);

  let state: QuoteState;
  if (!active) state = { status: "idle", quote: null, error: null };
  else if (resolved.key !== key) state = { status: "loading", quote: resolved.quote, error: null };
  else if (resolved.error !== null) state = { status: "error", quote: resolved.quote, error: resolved.error };
  else if (resolved.quote) state = { status: "ready", quote: resolved.quote, error: null };
  else state = { status: "loading", quote: null, error: null };

  return { ...state, refresh };
}
