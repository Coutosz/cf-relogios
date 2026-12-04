import "server-only";
import { env } from "@/server/env";
import { fakeProvider } from "./fake";
import { createMercadoPagoProvider } from "./mercadopago";
import type { PaymentProvider } from "./types";

export type PaymentAvailability = {
  available: boolean;
  provider: "mercadopago" | "fake" | "none";
  sandbox: boolean;
};

/** Sandbox when forced by MERCADOPAGO_SANDBOX or when the token is a legacy "TEST-" token. */
export function isMercadoPagoSandbox(): boolean {
  const e = env();
  return e.MERCADOPAGO_SANDBOX || Boolean(e.MERCADOPAGO_ACCESS_TOKEN?.startsWith("TEST-"));
}

/** What the checkout UI may offer, derived only from server configuration. */
export function paymentAvailability(): PaymentAvailability {
  const e = env();
  switch (e.PAYMENT_PROVIDER) {
    case "fake":
      return { available: e.NODE_ENV !== "production", provider: "fake", sandbox: true };
    case "mercadopago":
      // Without the webhook secret no payment could ever be confirmed: not available.
      return {
        available: Boolean(e.MERCADOPAGO_ACCESS_TOKEN && e.MERCADOPAGO_WEBHOOK_SECRET),
        provider: "mercadopago",
        sandbox: isMercadoPagoSandbox(),
      };
    default:
      return { available: false, provider: "none", sandbox: false };
  }
}

/** The configured provider, or null when online payment is not available. */
export function getPaymentProvider(): PaymentProvider | null {
  const e = env();
  if (!paymentAvailability().available) return null;
  if (e.PAYMENT_PROVIDER === "fake") {
    if (e.NODE_ENV === "production") return null; // belt and braces: env() already refuses it
    return fakeProvider;
  }
  if (e.PAYMENT_PROVIDER === "mercadopago" && e.MERCADOPAGO_ACCESS_TOKEN) {
    return createMercadoPagoProvider({
      accessToken: e.MERCADOPAGO_ACCESS_TOKEN,
      siteUrl: e.SITE_URL.replace(/\/+$/, ""),
      sandbox: isMercadoPagoSandbox(),
    });
  }
  return null;
}

export type { PaymentProvider, ProviderPayment, ProviderName } from "./types";
