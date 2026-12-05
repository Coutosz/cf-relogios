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
  /** One-line PIX rule built on the server from the store settings (page size only). */
  pixRule?: string | null;
  size?: "card" | "page";
  className?: string;
};

/**
 * Price presentation. All values come from the server (cents); this component only formats.
 * Figures are set in mono with tabular digits so they align like a price list.
 *  - card: PIX price + card price, compact.
 *  - page: spec rows (PIX, savings, card) and the PIX rule in one line.
 */
export function PriceBlock({
  priceCents,
  pixPriceCents,
  pixEligible,
  pixDiscountBps,
  maxInstallments,
  pixRule,
  size = "card",
  className,
}: PriceProps) {
  const hasPix = pixEligible && pixPriceCents < priceCents;
  const pct = formatBps(pixDiscountBps);
  const installments = maxInstallments && maxInstallments > 1 ? maxInstallments : null;

  if (size === "card") {
    if (!hasPix) {
      return (
        <div className={cn("num text-[0.875rem] text-ivory", className)}>
          <p>{formatBRL(priceCents)}</p>
        </div>
      );
    }
    return (
      <div className={cn("num flex flex-col gap-0.5", className)}>
        <p className="text-[0.875rem] text-ivory">
          {formatBRL(pixPriceCents)} <span className="text-[0.6875rem] uppercase tracking-[0.06em] text-gold">no PIX</span>
        </p>
        <p className="text-[0.75rem] text-mist">{formatBRL(priceCents)} no cartão</p>
      </div>
    );
  }

  const row = "grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-4 border-b border-line py-3";
  return (
    <div className={cn("border-t border-line", className)}>
      {hasPix ? (
        <div className={row}>
          <span className="label text-gold">PIX</span>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <p className="num text-[1.875rem] leading-none tracking-[-0.03em] text-ivory">{formatBRL(pixPriceCents)}</p>
            <Badge tone="gold">-{pct}</Badge>
          </div>
        </div>
      ) : null}
      {hasPix ? (
        <div className={row}>
          <span className="label text-mist">Economia</span>
          <p className="text-[0.875rem] text-mist">
            <span className="num text-gold">{formatBRL(priceCents - pixPriceCents)}</span> pagando no PIX
          </p>
        </div>
      ) : null}
      <div className={row}>
        <span className="label text-mist">{hasPix ? "Cartão" : "Preço"}</span>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className={cn("num leading-none", hasPix ? "text-[1.125rem] text-ivory" : "text-[1.875rem] tracking-[-0.03em] text-ivory")}>
            {formatBRL(priceCents)}
          </p>
          {installments ? <span className="text-[0.8125rem] text-mist">em até {installments}x no provedor</span> : null}
        </div>
      </div>
      {hasPix && pixRule ? <p className="pt-3 text-[0.8125rem] leading-relaxed text-mist">{pixRule}</p> : null}
    </div>
  );
}

/** "-10% PIX" marker used on cards. */
export function PixBadge({ bps, className }: { bps: number; className?: string }) {
  return (
    <Badge tone="gold" className={className}>
      -{formatBps(bps)} PIX
    </Badge>
  );
}
