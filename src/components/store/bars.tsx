import Link from "next/link";
import { formatBps } from "@/lib/money";

/**
 * One thin mono strip above the header with the store notices that are true right now:
 * the demo-mode disclaimer and the PIX discount. Nothing promotional beyond that.
 */
export function StoreNotices({
  demoMode,
  pixEnabled,
  pixDiscountBps,
}: {
  demoMode: boolean;
  pixEnabled: boolean;
  pixDiscountBps: number;
}) {
  if (!demoMode && !pixEnabled) return null;
  return (
    <aside aria-label="Avisos da loja" className="border-b border-line">
      <div className="sheet-frame flex flex-col items-start gap-x-8 gap-y-1 py-2 sm:flex-row sm:items-center sm:justify-between">
        {demoMode ? (
          <p className="eyebrow flex items-center gap-2 text-mist">
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-gold-deep" />
            <span>
              <span className="text-ivory">Demonstração</span> — produtos, imagens, preços e fretes ilustrativos
            </span>
          </p>
        ) : (
          <span />
        )}
        {pixEnabled ? (
          <p className="eyebrow flex items-center gap-3 text-mist">
            <span>
              <span className="text-gold">PIX −{formatBps(pixDiscountBps)}</span> nos produtos elegíveis
            </span>
            <Link href="/pagamento" className="link-draw hidden shrink-0 whitespace-nowrap text-ivory sm:inline">
              Ver regras
            </Link>
          </p>
        ) : null}
      </div>
    </aside>
  );
}
