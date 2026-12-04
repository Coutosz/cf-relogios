import { formatBps, formatBRL } from "@/lib/money";
import { Badge } from "./badge";
import { cn } from "./cn";

type PriceProps = {
  priceCents: number;
  /** Unit price with the PIX discount (server computed). */
  pixPriceCents: number;
  pixEligible: boolean;
  pixDiscountBps: number;
  /** Max card installments configured in the store (null = not shown). */
  maxInstallments?: number | null;
  size?: "card" | "page";
  className?: string;
};

/**
 * Price presentation. All values come from the server (cents); this component only formats.
 *  - card: PIX price (gold) + card price, compact.
 *  - page: PIX price, savings in R$, card price and the condition text.
 */
export function PriceBlock({
  priceCents,
  pixPriceCents,
  pixEligible,
  pixDiscountBps,
  maxInstallments,
  size = "card",
  className,
}: PriceProps) {
  const hasPix = pixEligible && pixPriceCents < priceCents;
  const savings = priceCents - pixPriceCents;
  const pct = formatBps(pixDiscountBps);

  if (!hasPix) {
    return (
      <div className={cn("tabular", className)}>
        <p className={cn(size === "page" ? "text-2xl" : "text-[0.9375rem]", "text-ivory")}>{formatBRL(priceCents)}</p>
        {size === "page" && maxInstallments && maxInstallments > 1 ? (
          <p className="mt-1 text-sm text-mist">No cartão, em até {maxInstallments}x no checkout do provedor de pagamento.</p>
        ) : null}
      </div>
    );
  }

  if (size === "card") {
    return (
      <div className={cn("tabular flex flex-col gap-0.5", className)}>
        <p className="text-[0.9375rem] text-ivory">
          <span className="text-gold">{formatBRL(pixPriceCents)}</span>
          <span className="ml-1.5 text-[0.75rem] text-mist">no PIX</span>
        </p>
        <p className="text-[0.75rem] text-mist">
          ou {formatBRL(priceCents)} no cartão
        </p>
      </div>
    );
  }

  return (
    <div className={cn("tabular", className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="font-serif text-[2.125rem] leading-none text-gold">{formatBRL(pixPriceCents)}</p>
        <Badge tone="gold">-{pct} no PIX</Badge>
      </div>
      <p className="mt-2 text-[0.9375rem] text-ivory">
        à vista no PIX · você economiza <strong className="font-medium text-gold">{formatBRL(savings)}</strong>
      </p>
      <p className="mt-3 text-[0.9375rem] text-ivory/90">
        ou <span className="text-ivory">{formatBRL(priceCents)}</span> no cartão
        {maxInstallments && maxInstallments > 1 ? <span className="text-mist">, em até {maxInstallments}x</span> : null}
      </p>
      <p className="mt-3 max-w-md text-[0.8125rem] leading-relaxed text-mist">
        Desconto de {pct} para pagamento via PIX. O total final, com frete e eventual cupom, é calculado no
        carrinho e confirmado no checkout.
      </p>
    </div>
  );
}

/** "-10% no PIX" marker used on cards. */
export function PixBadge({ bps, className }: { bps: number; className?: string }) {
  return (
    <Badge tone="gold" className={className}>
      -{formatBps(bps)} no PIX
    </Badge>
  );
}
