import Link from "next/link";
import { StoppedDial } from "@/components/brand/clock";
import { buttonClasses } from "@/components/ui/button";

/**
 * Shared 404 content (store segment and root fallback): the sheet layout with a figure of a
 * dial stopped at 4:04 — only its seconds hand keeps the real Brasília time (hidden under
 * reduced motion).
 */
export function NotFoundView() {
  return (
    <div className="sheet-frame w-full">
      <div className="grid items-end gap-12 py-10 lg:grid-cols-12 lg:gap-8 lg:py-16">
        <div className="lg:col-span-7">
          <p className="eyebrow flex gap-2 text-mist">
            <span className="text-gold">Erro 404</span>
            <span aria-hidden="true">—</span>
            <span>Endereço sem página</span>
          </p>
          <h1 className="caps-x mt-5 text-display-lg text-ivory">
            <span className="enter-mask">
              <span className="enter-type">Página não encontrada</span>
            </span>
          </h1>
          <p className="enter-fade mt-5 max-w-lg text-[1.0625rem] leading-relaxed text-mist">
            O endereço pode ter mudado ou o produto saiu do catálogo.
          </p>
          <div className="enter-rise mt-9 flex flex-wrap gap-3" style={{ ["--i" as string]: 3 }}>
            <Link href="/relogios" className={buttonClasses({ variant: "primary" })}>
              Ver relógios
            </Link>
            <Link href="/" className={buttonClasses({ variant: "secondary" })}>
              Ir para o início
            </Link>
          </div>
        </div>
        <figure className="mx-auto w-full max-w-[22rem] lg:col-span-4 lg:col-start-9 lg:max-w-none">
          <div className="plate plate-vignette enter-plate flex aspect-square items-center justify-center">
            <StoppedDial className="relative z-[1] w-[72%] text-paper/80" />
          </div>
          <figcaption className="eyebrow mt-3 flex justify-between gap-3 text-mist">
            <span>Fig. 404</span>
            <span>Parado às 4h04</span>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
