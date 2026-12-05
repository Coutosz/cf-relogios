import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { formatBps } from "@/lib/money";

type Item = { key: string; title: string; text: ReactNode };

/**
 * Buying facts — only what holds by design or by law: the PIX rule configured in the store,
 * shipping by CEP, the hosted payment flow and the 7-day withdrawal right (CDC art. 49).
 */
export function trustItems({ pixEnabled, pixDiscountBps }: { pixEnabled: boolean; pixDiscountBps: number }): Item[] {
  const items: Item[] = [];
  if (pixEnabled) {
    items.push({
      key: "pix",
      title: `PIX −${formatBps(pixDiscountBps)}`,
      text: "Nos produtos elegíveis. O valor aparece na sacola e é confirmado no checkout.",
    });
  }
  items.push(
    {
      key: "frete",
      title: "Frete pelo CEP",
      text: "Calculado na sacola, antes do pagamento, e mostrado separado do preço.",
    },
    {
      key: "pagamento",
      title: "Pagamento no provedor",
      text: "Você paga no ambiente do provedor de pagamento. Não recebemos os dados do cartão.",
    },
    {
      key: "arrependimento",
      title: "7 dias para desistir",
      text: (
        <>
          Contados do recebimento (CDC, art. 49).{" "}
          <Link href="/trocas-e-devolucoes" className="link-underline text-ivory/90 hover:text-ivory">
            Trocas e devoluções
          </Link>
        </>
      ),
    },
  );
  return items;
}

/** Numbered fact rows (grid on wide screens, stacked list in narrow columns). */
export function TrustList({
  pixEnabled,
  pixDiscountBps,
  layout = "grid",
  className,
}: {
  pixEnabled: boolean;
  pixDiscountBps: number;
  layout?: "grid" | "stack";
  className?: string;
}) {
  const items = trustItems({ pixEnabled, pixDiscountBps });
  const grid = layout === "grid";
  return (
    <ol
      className={cn(
        grid ? "grid border-t border-line sm:grid-cols-2 lg:grid-cols-4" : "flex flex-col border-t border-line",
        className,
      )}
    >
      {items.map((it, i) => (
        <li
          key={it.key}
          className={cn(
            "border-b border-line",
            grid ? "py-6 sm:px-6 sm:[&:nth-child(odd)]:pl-0 lg:border-b-0 lg:border-l lg:px-6 lg:py-8 lg:first:border-l-0 lg:first:pl-0" : "grid grid-cols-[2rem_minmax(0,1fr)] py-4",
          )}
        >
          <span className="num block text-[0.75rem] text-gold">{String(i + 1).padStart(2, "0")}</span>
          <div>
            <p className={cn("text-ivory", grid ? "caps-x mt-4 text-[1.125rem] leading-tight" : "text-[0.9375rem] font-medium")}>
              {it.title}
            </p>
            <p className={cn("text-[0.8125rem] leading-relaxed text-mist", grid ? "mt-3 max-w-[30ch]" : "mt-1")}>{it.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
