"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PaymentMethod } from "@/lib/pricing";
import { MAX_CART_LINES, MAX_QTY_PER_ITEM, type CartEntry } from "./types";

/**
 * Client cart state, persisted in localStorage so it survives navigation and reloads.
 * It holds only variant ids, quantities and preferences — prices always come from
 * the server quote (`getCartQuote`).
 */
type CartState = {
  entries: CartEntry[];
  couponCode: string;
  paymentMethod: PaymentMethod;
  cep: string;
  /** UI only (not persisted). */
  drawerOpen: boolean;
  /** Incremented on every add — lets the UI play feedback animations. */
  lastAddedAt: number;
  add: (variantId: number, quantity?: number) => void;
  setQuantity: (variantId: number, quantity: number) => void;
  remove: (variantId: number) => void;
  drop: (variantIds: number[]) => void;
  clear: () => void;
  setCoupon: (code: string) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setCep: (cep: string) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
};

const clampQty = (q: number) => Math.min(Math.max(Math.trunc(q) || 1, 1), MAX_QTY_PER_ITEM);

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      entries: [],
      couponCode: "",
      paymentMethod: "pix",
      cep: "",
      drawerOpen: false,
      lastAddedAt: 0,
      add: (variantId, quantity = 1) =>
        set((s) => {
          const existing = s.entries.find((e) => e.variantId === variantId);
          const entries = existing
            ? s.entries.map((e) => (e.variantId === variantId ? { ...e, quantity: clampQty(e.quantity + quantity) } : e))
            : s.entries.length >= MAX_CART_LINES
              ? s.entries
              : [...s.entries, { variantId, quantity: clampQty(quantity) }];
          return { entries, lastAddedAt: Date.now() };
        }),
      setQuantity: (variantId, quantity) =>
        set((s) => ({
          entries: s.entries.map((e) => (e.variantId === variantId ? { ...e, quantity: clampQty(quantity) } : e)),
        })),
      remove: (variantId) => set((s) => ({ entries: s.entries.filter((e) => e.variantId !== variantId) })),
      drop: (variantIds) => set((s) => ({ entries: s.entries.filter((e) => !variantIds.includes(e.variantId)) })),
      clear: () => set({ entries: [], couponCode: "" }),
      setCoupon: (couponCode) => set({ couponCode: couponCode.trim().toUpperCase().slice(0, 40) }),
      setPaymentMethod: (paymentMethod) => set({ paymentMethod }),
      setCep: (cep) => set({ cep: cep.replace(/\D/g, "").slice(0, 8) }),
      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false }),
    }),
    {
      name: "cf-cart-v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ entries: s.entries, couponCode: s.couponCode, paymentMethod: s.paymentMethod, cep: s.cep }),
      // Defensive rehydration: discard anything malformed in localStorage.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<CartState>;
        const entries = Array.isArray(p.entries)
          ? p.entries
              .filter((e) => Number.isSafeInteger(e?.variantId) && e.variantId > 0)
              .slice(0, MAX_CART_LINES)
              .map((e) => ({ variantId: e.variantId, quantity: clampQty(e.quantity) }))
          : [];
        return {
          ...current,
          entries,
          couponCode: typeof p.couponCode === "string" ? p.couponCode.slice(0, 40) : "",
          paymentMethod: p.paymentMethod === "card" ? "card" : "pix",
          cep: typeof p.cep === "string" ? p.cep.replace(/\D/g, "").slice(0, 8) : "",
        };
      },
    },
  ),
);

export const selectItemCount = (s: CartState) => s.entries.reduce((sum, e) => sum + e.quantity, 0);
