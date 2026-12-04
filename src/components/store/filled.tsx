import { isFilled, PREENCHER } from "@/config/store";

/**
 * Shows a supplier value, or a VISIBLE "PREENCHER" marker while the real data has not
 * been provided (nothing is ever invented or hidden).
 */
export function Filled({ value, className }: { value: string | null | undefined; className?: string }) {
  if (isFilled(value)) return <span className={className}>{value}</span>;
  return (
    <span
      className={`inline-block border border-dashed border-gold-deep px-1.5 py-px font-mono text-[0.6875rem] tracking-[0.12em] text-gold ${className ?? ""}`}
      title="Dado pendente: preencher com a informação real da loja"
    >
      {PREENCHER}
    </span>
  );
}
