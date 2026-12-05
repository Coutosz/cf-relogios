"use client";

import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/button";

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="sheet-frame">
      <div className="max-w-2xl py-10 lg:py-16">
        <p className="eyebrow flex gap-2 text-mist">
          <span className="text-gold">Erro</span>
          <span aria-hidden="true">—</span>
          <span>Falha ao carregar</span>
        </p>
        <h1 className="caps-x mt-5 text-display-md text-ivory">Página indisponível</h1>
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-mist">
          Não foi possível carregar esta página agora. Sua sacola continua salva neste navegador. Tente de novo em instantes.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Button onClick={() => reset()}>Tentar novamente</Button>
          <Link href="/" className={buttonClasses({ variant: "secondary" })}>
            Ir para o início
          </Link>
        </div>
      </div>
    </div>
  );
}
