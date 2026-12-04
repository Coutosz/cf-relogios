import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { LockIcon, PixIcon, ReturnIcon, ShieldIcon } from "@/components/ui/icons";
import { formatBps } from "@/lib/money";

type Item = { icon: ReactNode; title: string; text: ReactNode };

/**
 * Trust elements — only facts that hold by design or by law: the PIX rule configured in the
 * store, the hosted payment flow, the 7-day withdrawal right (CDC art. 49) and the exchange policy.
 */
export function trustItems({ pixEnabled, pixDiscountBps }: { pixEnabled: boolean; pixDiscountBps: number }): Item[] {
  const items: Item[] = [];
  if (pixEnabled) {
    items.push({
      icon: <PixIcon size={20} />,
      title: `${formatBps(pixDiscountBps)} de desconto no PIX`,
      text: "Nos produtos elegíveis. O valor com desconto aparece na sacola e é confirmado no checkout.",
    });
  }
  items.push(
    {
      icon: <LockIcon size={20} />,
      title: "Pagamento em ambiente seguro",
      text: "O pagamento é concluído no ambiente do provedor de pagamento. Não recebemos os dados do seu cartão.",
    },
    {
      icon: <ReturnIcon size={20} />,
      title: "7 dias para desistir",
      text: (
        <>
          Direito de arrependimento em compras on-line, contado do recebimento (CDC, art. 49).{" "}
          <Link href="/trocas-e-devolucoes" className="link-underline text-ivory/90 hover:text-ivory">
            Como funciona
          </Link>
        </>
      ),
    },
    {
      icon: <ShieldIcon size={20} />,
      title: "Política de trocas clara",
      text: (
        <>
          Regras de troca e devolução publicadas antes da compra.{" "}
          <Link href="/trocas-e-devolucoes" className="link-underline text-ivory/90 hover:text-ivory">
            Ler a política
          </Link>
        </>
      ),
    },
  );
  return items;
}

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
  return (
    <ul
      className={cn(
        layout === "grid" ? "grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4" : "flex flex-col divide-y divide-line",
        className,
      )}
    >
      {items.map((it) => (
        <li key={it.title} className={cn("flex gap-4", layout === "grid" ? "bg-ink p-6 lg:p-8" : "py-4")}>
          <span className="mt-0.5 shrink-0 text-gold">{it.icon}</span>
          <div>
            <p className={cn("text-ivory", layout === "grid" ? "font-serif text-[1.25rem] leading-tight" : "text-[0.9375rem]")}>
              {it.title}
            </p>
            <p className="mt-2 text-[0.8125rem] leading-relaxed text-mist">{it.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
