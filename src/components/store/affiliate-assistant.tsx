"use client";

import Image from "next/image";
import { useActionState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { AlertIcon, ArrowUpRightIcon } from "@/components/ui/icons";
import { store } from "@/config/store";
import { formatBRL } from "@/lib/money";
import { askAssistant } from "@/server/affiliate/actions";
import type { AffiliateOffer, AssistantState } from "@/server/affiliate/types";

/**
 * "Não achou? A gente procura na Shopee." Shown under an empty search when the assistant is on.
 * Everything in the results comes from Shopee; the disclosure says who sells and that we earn a
 * commission (CDC art. 6º, III and 31: clear information before the purchase).
 */
export function AffiliateAssistant({ initialText }: { initialText: string }) {
  const [state, action, pending] = useActionState(askAssistant, { status: "idle", text: initialText } as AssistantState);
  const [, startTransition] = useTransition();

  return (
    <section aria-labelledby="assistente-titulo" className="border-t border-line-strong py-12">
      <p className="eyebrow text-gold">Fora da loja</p>
      <h2 id="assistente-titulo" className="caps-x mt-5 text-display-sm text-ivory">
        A gente procura na Shopee
      </h2>
      <p className="mt-3 max-w-md text-body text-mist">Diga como é o relógio. Mostramos opções vendidas pela Shopee.</p>

      <form
        action={action}
        className="mt-7 flex max-w-xl flex-col gap-4 sm:flex-row sm:items-start"
        onSubmit={(event) => {
          // Keeps what was typed on screen (React's form action would reset the field).
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => action(data));
        }}
      >
        <Input
          label="Como é o relógio?"
          name="pedido"
          defaultValue={state.text}
          maxLength={300}
          required
          placeholder="Ex.: digital, preto, até R$ 200"
          hint="Não escreva dados pessoais. Uma IA lê o texto para entender o pedido."
          wrapperClassName="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" loading={pending} loadingLabel="Procurando" className="sm:mt-6">
          Procurar
        </Button>
      </form>

      <div aria-live="polite" className="mt-8">
        {state.status === "error" ? (
          <p className="flex items-start gap-2 text-small text-danger" role="alert">
            <AlertIcon size={16} className="mt-px shrink-0" />
            {state.message}
          </p>
        ) : null}
        {state.status === "done" ? <Results summary={state.summary} offers={state.offers} /> : null}
      </div>
    </section>
  );
}

function Results({ summary, offers }: { summary: string; offers: AffiliateOffer[] }) {
  return (
    <div>
      <p className="text-small text-mist">
        Procuramos: <span className="text-ivory">{summary}</span>
      </p>
      {offers.length === 0 ? (
        <p className="mt-4 text-body text-mist">Nada parecido na Shopee agora. Tente descrever de outro jeito.</p>
      ) : (
        <>
          <p className="mt-5 max-w-2xl border-l-2 border-gold pl-4 text-small leading-relaxed text-mist">
            <strong className="font-medium text-ivory">Vendido e entregue pela Shopee, não pela {store.brandName}.</strong>{" "}
            Preço, prazo, troca e garantia são da Shopee e do vendedor. Se você comprar pelo link, a {store.brandName}{" "}
            ganha uma comissão. O preço para você é o mesmo.
          </p>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
            {offers.map((offer) => (
              <li key={offer.id}>
                <OfferCard offer={offer} />
              </li>
            ))}
          </ul>
          <p className="mt-6 text-meta text-mist">Preços da Shopee no momento da busca. Podem mudar.</p>
        </>
      )}
    </div>
  );
}

function OfferCard({ offer }: { offer: AffiliateOffer }) {
  return (
    <a
      href={offer.link}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className="group flex h-full flex-col"
    >
      <div className="relative aspect-square overflow-hidden border border-line bg-ink-2">
        {offer.imageUrl ? (
          <Image
            src={offer.imageUrl}
            alt=""
            fill
            sizes="(min-width: 768px) 30vw, 45vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-meta text-mist">Sem foto</span>
        )}
        <span className="label absolute left-2 top-2 bg-ink/85 px-2 py-1 text-ivory">Shopee</span>
      </div>
      <p className="mt-3 line-clamp-2 text-small text-ivory group-hover:underline">{offer.name}</p>
      <p className="mt-2 text-small text-ivory">
        {offer.maxPriceCents ? <span className="text-meta text-mist">a partir de </span> : null}
        <span className="font-mono">{formatBRL(offer.priceCents)}</span>
      </p>
      {offer.shopName ? <p className="mt-1 text-meta text-mist">{offer.shopName}</p> : null}
      <span className="label mt-3 inline-flex items-center gap-1.5 text-gold">
        Ver na Shopee <ArrowUpRightIcon size={14} />
        <span className="sr-only">(abre em nova aba; link de afiliado)</span>
      </span>
    </a>
  );
}
