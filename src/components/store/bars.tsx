import Link from "next/link";
import { formatBps } from "@/lib/money";
import { InfoIcon, PixIcon } from "@/components/ui/icons";

/** Thin truthful announcement. Hidden by the layout when PIX is disabled. */
export function AnnouncementBar({ pixDiscountBps }: { pixDiscountBps: number }) {
  return (
    <div className="border-b border-line bg-ink">
      <p className="mx-auto flex h-9 max-w-[var(--container-page)] items-center justify-center gap-2.5 px-5 text-center">
        <PixIcon size={14} className="text-gold" />
        <span className="eyebrow text-ivory">
          <span className="text-gold">{formatBps(pixDiscountBps)} de desconto</span> no PIX
        </span>
        <span aria-hidden="true" className="hidden h-3 w-px bg-line-strong sm:block" />
        <Link href="/pagamento" className="eyebrow link-draw hidden text-mist hover:text-ivory sm:inline">
          Como funciona
        </Link>
      </p>
    </div>
  );
}

export function DemoNotice() {
  return (
    <div className="bg-ink-2">
      <p className="mx-auto flex max-w-[var(--container-page)] items-start justify-center gap-2 px-5 py-2 text-center text-[0.75rem] leading-snug text-mist sm:items-center">
        <InfoIcon size={14} className="mt-px shrink-0 text-gold sm:mt-0" />
        <span>
          <span className="text-ivory">Ambiente de demonstração:</span> produtos, imagens, preços e fretes são ilustrativos.
        </span>
      </p>
    </div>
  );
}
