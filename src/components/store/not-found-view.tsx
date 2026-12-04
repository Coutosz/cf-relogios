import Link from "next/link";
import { DialArc } from "@/components/brand/motifs";
import { buttonClasses } from "@/components/ui/button";

/** Shared 404 content (store segment and root fallback). */
export function NotFoundView() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 py-20 text-center">
      <div className="relative h-28 w-28">
        <DialArc className="absolute inset-0 h-full w-full text-gold/60" ticks={60} />
        <span className="tabular absolute inset-0 flex items-center justify-center font-serif text-[1.75rem] text-ivory">404</span>
      </div>
      <h1 className="mt-10 text-display-md">Página não encontrada</h1>
      <p className="mt-4 text-[1rem] leading-relaxed text-mist">
        O endereço pode ter mudado ou o produto não está mais disponível.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/relogios" className={buttonClasses({ variant: "primary" })}>
          Ver relógios
        </Link>
        <Link href="/" className={buttonClasses({ variant: "secondary" })}>
          Ir para o início
        </Link>
      </div>
    </div>
  );
}
