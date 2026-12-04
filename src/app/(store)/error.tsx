"use client";

import Link from "next/link";
import { Monogram } from "@/components/brand/logo";
import { Button, buttonClasses } from "@/components/ui/button";

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 py-20 text-center">
      <Monogram decorative className="h-14 w-14 text-ivory/80" />
      <h1 className="mt-8 text-display-md">Algo saiu do compasso</h1>
      <p className="mt-4 text-[1rem] leading-relaxed text-mist">
        Não foi possível carregar esta página agora. Sua sacola continua salva neste navegador. Tente novamente em instantes.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={() => reset()}>Tentar novamente</Button>
        <Link href="/" className={buttonClasses({ variant: "secondary" })}>
          Ir para o início
        </Link>
      </div>
    </div>
  );
}
