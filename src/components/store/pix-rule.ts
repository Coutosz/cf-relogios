import { formatBps } from "@/lib/money";

type PixSettings = {
  pixEnabled: boolean;
  pixDiscountBps: number;
  pixStacksWithCoupon: boolean;
  pixAppliesToShipping: boolean;
};

/**
 * The PIX rule in one plain line, built from the store settings (never hard-coded), e.g.
 * "10% de desconto no PIX nos produtos elegíveis. Não inclui o frete. Não soma com cupom: vale o maior."
 * Returns null when the PIX discount is off.
 */
export function pixRuleText(s: PixSettings): string | null {
  if (!s.pixEnabled || s.pixDiscountBps <= 0) return null;
  const parts = [`${formatBps(s.pixDiscountBps)} de desconto no PIX nos produtos elegíveis.`];
  parts.push(s.pixAppliesToShipping ? "Vale também para o frete." : "Não inclui o frete.");
  parts.push(s.pixStacksWithCoupon ? "Soma com cupom." : "Não soma com cupom: vale o maior.");
  return parts.join(" ");
}
