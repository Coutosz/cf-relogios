"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Monogram } from "@/components/brand/logo";
import { playSound } from "@/components/sound/store";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { AlertIcon, ArrowRightIcon, LockIcon, MinusIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Loader } from "@/components/ui/loader";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCep } from "@/lib/br";
import { useCart } from "@/lib/cart/store";
import { MAX_QTY_PER_ITEM, type CartQuote, type QuoteLine } from "@/lib/cart/types";
import { formatBRL } from "@/lib/money";
import { useDualQuote } from "./use-dual-quote";
import { useMounted } from "./use-mounted";

type Variant = "drawer" | "page";

/**
 * Cart contents + summary. Every amount shown comes from the server quote; the browser only
 * stores variant ids and quantities.
 */
export function CartView({ variant, onNavigate }: { variant: Variant; onNavigate?: () => void }) {
  const mounted = useMounted();
  const { status, quote, error, empty } = useDualQuote({ includeShipping: variant === "page" });
  const entries = useCart((s) => s.entries);

  if (!mounted) return <CartSkeleton variant={variant} />;
  if (empty) return <EmptyCart variant={variant} onNavigate={onNavigate} />;
  if (!quote) {
    return status === "error" ? <QuoteError message={error ?? ""} /> : <CartSkeleton variant={variant} />;
  }

  const blocked = quote.lines.some((l) => l.issue === "out_of_stock");
  const updating = status === "loading";

  return (
    <div className={cn(variant === "page" ? "grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12 lg:gap-8" : "flex flex-col")}>
      <section aria-label="Itens da sacola" className={cn(variant === "drawer" ? "px-6" : "lg:col-span-7")}>
        <ul className={cn("divide-y divide-line", variant === "page" && "border-y border-line-strong")}>
          {quote.lines.map((line, i) => (
            <CartLine
              key={line.variantId}
              line={line}
              eager={i === 0 && variant === "page"}
              requested={entries.find((e) => e.variantId === line.variantId)?.quantity ?? line.quantity}
              compact={variant === "drawer"}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
        {status === "error" ? <QuoteError message={error ?? ""} /> : null}
      </section>

      <section
        aria-label="Resumo"
        className={cn(
          variant === "page" ? "h-fit border-t border-line-strong pt-5 lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9" : "mt-2 px-6 pb-6",
        )}
      >
        {variant === "page" ? <h2 className="caps-x mb-6 text-title-md">Resumo</h2> : null}
        <CouponField quote={quote} />
        {variant === "page" ? <CepField quote={quote} /> : null}
        <Summary quote={quote} updating={updating} variant={variant} />
        {blocked ? (
          <p className="mt-4 flex gap-2 text-meta text-danger" role="alert">
            <AlertIcon size={16} className="mt-px shrink-0" />
            Remova os itens esgotados para continuar.
          </p>
        ) : null}
        <div className="mt-5 flex flex-col gap-3">
          <ButtonLink
            href="/checkout"
            variant="primary"
            size="lg"
            block
            aria-disabled={blocked || undefined}
            tabIndex={blocked ? -1 : undefined}
            onClick={(e) => {
              if (blocked) e.preventDefault();
              else onNavigate?.();
            }}
            icon={<ArrowRightIcon size={16} className="relative" />}
          >
            Finalizar compra
          </ButtonLink>
          {variant === "drawer" ? (
            <Link href="/carrinho" onClick={onNavigate} className="label link-draw self-center text-mist hover:text-ivory">
              Ver sacola completa
            </Link>
          ) : null}
          <p className="eyebrow flex items-center justify-center gap-2 text-mist">
            <LockIcon size={14} /> Pagamento no ambiente do provedor
          </p>
        </div>
      </section>
    </div>
  );
}

function CartLine({
  line,
  requested,
  compact,
  eager,
  onNavigate,
}: {
  line: QuoteLine;
  /** First line of the cart page: often its largest image, so it is not lazy-loaded. */
  eager?: boolean;
  requested: number;
  compact: boolean;
  onNavigate?: () => void;
}) {
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const max = Math.max(1, Math.min(MAX_QTY_PER_ITEM, line.available));
  const out = line.issue === "out_of_stock";
  const qty = Math.min(requested, max);
  const showVariant = line.variantName && line.variantName.toLowerCase() !== "padrão";

  return (
    <li className="flex gap-4 py-5">
      <Link
        href={`/relogios/${line.slug}`}
        onClick={onNavigate}
        className="plate block aspect-[4/5] w-20 shrink-0 sm:w-24"
        tabIndex={-1}
        aria-hidden="true"
      >
        {line.image ? (
          <Image
            src={line.image.url}
            alt=""
            fill
            sizes="96px"
            loading={eager ? "eager" : undefined}
            className={cn("object-cover", out && "opacity-40 grayscale")} />
        ) : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/relogios/${line.slug}`} onClick={onNavigate} className="title-x text-title-2xs hover:text-gold">
              {line.name}
            </Link>
            {showVariant ? <p className="mt-1 text-meta text-mist">{line.variantName}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => {
              remove(line.variantId);
              playSound("tick");
            }}
            className="-mr-2 -mt-2 inline-flex h-10 w-10 shrink-0 items-center justify-center text-mist transition-colors hover:text-danger"
            aria-label={`Remover ${line.name} da sacola`}
          >
            <TrashIcon size={17} />
          </button>
        </div>

        <div className={cn("mt-auto flex flex-wrap items-end justify-between gap-3 pt-3", compact && "pt-2")}>
          {out ? (
            <p className="label text-danger">Esgotado</p>
          ) : (
            <QuantityStepper
              value={qty}
              max={max}
              label={line.name}
              onChange={(q) => {
                setQuantity(line.variantId, q);
                playSound("tick");
              }}
            />
          )}
          <div className="num ml-auto text-right">
            {line.pixEligible && line.pixUnitPriceCents < line.unitPriceCents ? (
              <>
                <p className="text-body text-ivory">
                  {formatBRL(line.pixUnitPriceCents * Math.max(line.quantity, 1))}{" "}
                  <span className="text-tiny uppercase tracking-[0.06em] text-gold">no PIX</span>
                </p>
                <p className="text-caption text-mist">{formatBRL(line.unitPriceCents * Math.max(line.quantity, 1))} no cartão</p>
              </>
            ) : (
              <p className="text-body">{formatBRL(line.unitPriceCents * Math.max(line.quantity, 1))}</p>
            )}
          </div>
        </div>
        {line.issue === "quantity_reduced" ? (
          <p className="mt-2 text-meta text-danger" role="status">
            Temos {line.available} {line.available === 1 ? "unidade" : "unidades"} em estoque; a quantidade foi ajustada.
          </p>
        ) : null}
        {!out && line.quantity >= max && max < MAX_QTY_PER_ITEM ? (
          <p className="mt-2 text-caption text-mist">Quantidade máxima disponível.</p>
        ) : null}
      </div>
    </li>
  );
}

export function QuantityStepper({
  value,
  max,
  label,
  onChange,
}: {
  value: number;
  max: number;
  label: string;
  onChange: (q: number) => void;
}) {
  return (
    <div className="inline-flex h-10 items-center border border-control" role="group" aria-label={`Quantidade de ${label}`}>
      <button
        type="button"
        className="inline-flex h-full w-10 items-center justify-center text-ivory transition-colors hover:text-gold disabled:text-mist/50"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Diminuir quantidade"
      >
        <MinusIcon size={15} />
      </button>
      <output className="num w-8 text-center text-small" aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className="inline-flex h-full w-10 items-center justify-center text-ivory transition-colors hover:text-gold disabled:text-mist/50"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Aumentar quantidade"
      >
        <PlusIcon size={15} />
      </button>
    </div>
  );
}

function couponMessage(quote: CartQuote): { tone: "ok" | "warn"; text: string } | null {
  const c = quote.coupon;
  if (!c) return null;
  switch (c.status) {
    case "applied":
      return { tone: "ok", text: `Cupom ${c.code} aplicado.` };
    case "below_minimum":
      return { tone: "warn", text: `O cupom ${c.code} exige um valor mínimo de compra.` };
    case "not_combinable_pix_better":
      return { tone: "warn", text: `No PIX, o desconto do PIX é maior que o do cupom ${c.code} e é o que vale.` };
    case "invalid":
      return { tone: "warn", text: `Cupom ${c.code} inválido ou expirado.` };
    default:
      return null;
  }
}

function CouponField({ quote }: { quote: CartQuote }) {
  const couponCode = useCart((s) => s.couponCode);
  const setCoupon = useCart((s) => s.setCoupon);
  const [draft, setDraft] = useState(couponCode);
  const id = useId();
  const msg = couponMessage(quote);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setCoupon(draft.replace(/[^A-Za-z0-9_-]/g, ""));
  };
  return (
    <form onSubmit={submit} className="mb-5">
      <label htmlFor={id} className="label text-mist">
        Cupom de desconto
      </label>
      <div className="mt-2 flex">
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value.toUpperCase().slice(0, 40))}
          autoComplete="off"
          spellCheck={false}
          placeholder="CÓDIGO"
          aria-describedby={msg ? `${id}-msg` : undefined}
          className="num h-11 min-w-0 flex-1 border border-control bg-ink-3 px-3 text-small uppercase tracking-[0.1em] placeholder:text-mist/70 focus:border-gold focus:outline-none"
        />
        {couponCode ? (
          <button
            type="button"
            onClick={() => {
              setCoupon("");
              setDraft("");
            }}
            className="label h-11 border border-l-0 border-control px-4 text-mist hover:text-ivory"
          >
            Remover
          </button>
        ) : (
          <button type="submit" className="label h-11 border border-l-0 border-control px-4 text-ivory hover:text-gold">
            Aplicar
          </button>
        )}
      </div>
      {msg ? (
        <p id={`${id}-msg`} className={cn("mt-2 text-meta", msg.tone === "ok" ? "text-success" : "text-danger")} role="status">
          {msg.text}
        </p>
      ) : null}
    </form>
  );
}

function CepField({ quote }: { quote: CartQuote }) {
  const cep = useCart((s) => s.cep);
  const setCep = useCart((s) => s.setCep);
  const [draft, setDraft] = useState(formatCep(cep));
  const id = useId();
  const sh = quote.shipping;
  let msg: string | null = null;
  if (sh.status === "unavailable") {
    msg =
      sh.reason === "invalid_cep"
        ? "CEP inválido."
        : sh.reason === "no_rate"
          ? "Ainda não entregamos nesta região."
          : "Não foi possível calcular o frete agora.";
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setCep(draft);
      }}
      className="mb-5"
    >
      <label htmlFor={id} className="label text-mist">
        Calcular frete
      </label>
      <div className="mt-2 flex">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          value={draft}
          onChange={(e) => setDraft(formatCep(e.target.value))}
          aria-describedby={msg ? `${id}-msg` : `${id}-hint`}
          className="num h-11 min-w-0 flex-1 border border-control bg-ink-3 px-3 text-small placeholder:text-mist/70 focus:border-gold focus:outline-none"
        />
        <button type="submit" className="label h-11 border border-l-0 border-control px-4 text-ivory hover:text-gold">
          Calcular
        </button>
      </div>
      {msg ? (
        <p id={`${id}-msg`} className="mt-2 text-meta text-danger" role="status">
          {msg}
        </p>
      ) : (
        <p id={`${id}-hint`} className="mt-2 text-caption text-mist">
          Valores e regras em{" "}
          <Link href="/entrega" className="link-underline hover:text-ivory">
            Entrega
          </Link>
          .
        </p>
      )}
    </form>
  );
}

function Row({ label, value, tone, strong }: { label: React.ReactNode; value: React.ReactNode; tone?: "gold" | "mist"; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className={cn("text-small", tone === "mist" ? "text-mist" : "text-ivory/85")}>{label}</dt>
      <dd className={cn("num text-right", strong ? "text-lede" : "text-small", tone === "gold" && "text-gold")}>{value}</dd>
    </div>
  );
}

function Summary({ quote, updating, variant }: { quote: CartQuote; updating: boolean; variant: Variant }) {
  const p = quote.pricing;
  const pix = p.pixAlternative;
  const sh = quote.shipping;
  const shippingValue =
    sh.status === "ok" ? (p.freeShipping || p.shippingCents === 0 ? "Grátis" : formatBRL(p.shippingCents ?? sh.priceCents)) : variant === "page" ? "Informe o CEP" : "Calculado no checkout";
  return (
    <div aria-busy={updating} className="relative">
      <dl className={cn("border-t border-line pt-3 transition-opacity", updating && "opacity-60")}>
        <Row label="Subtotal" value={formatBRL(p.subtotalCents)} />
        {p.couponDiscountCents > 0 ? <Row label="Cupom (cartão)" value={`− ${formatBRL(p.couponDiscountCents)}`} /> : null}
        <Row label="Frete" value={shippingValue} tone={sh.status === "ok" ? undefined : "mist"} />
        {sh.status === "ok" && sh.deliveryEstimate ? <Row label="Prazo estimado" value={sh.deliveryEstimate} tone="mist" /> : null}
      </dl>
      <dl className={cn("mt-3 border-t border-line pt-3 transition-opacity", updating && "opacity-60")}>
        {pix && quote.pixEnabled ? (
          <>
            <div className="flex items-baseline justify-between gap-4 py-1.5">
              <dt className="text-body text-ivory">
                Total no PIX
                {pix.discountCents > 0 ? (
                  <span className="num mt-0.5 block text-caption text-mist">desconto de {formatBRL(pix.discountCents)}</span>
                ) : null}
              </dt>
              <dd className="num text-figure-sm leading-none tracking-[-0.03em] text-gold">{formatBRL(pix.totalCents)}</dd>
            </div>
            <Row label="Total no cartão" value={formatBRL(p.totalCents)} />
          </>
        ) : (
          <Row label="Total" value={formatBRL(p.totalCents)} strong />
        )}
      </dl>
      {sh.status !== "ok" ? (
        <p className="mt-2 text-caption text-mist">Totais sem frete. {variant === "drawer" ? "O frete é calculado pelo CEP no checkout." : ""}</p>
      ) : null}
      {updating ? (
        <div className="absolute right-0 top-0">
          <Loader size={16} label="Atualizando valores" />
        </div>
      ) : null}
    </div>
  );
}

function EmptyCart({ variant, onNavigate }: { variant: Variant; onNavigate?: () => void }) {
  return (
    <div className={cn("flex flex-col items-center text-center", variant === "drawer" ? "px-6 py-16" : "py-20")}>
      <Monogram decorative className="h-14 w-14 text-ivory/80" />
      <p className="eyebrow mt-8 text-gold">00 itens</p>
      <p className="caps-x mt-3 text-title leading-tight">Sacola vazia</p>
      <p className="mt-3 max-w-xs text-body text-mist">Escolha um relógio no catálogo.</p>
      <ButtonLink href="/relogios" variant="secondary" className="mt-8" onClick={onNavigate}>
        Ver relógios
      </ButtonLink>
    </div>
  );
}

function QuoteError({ message }: { message: string }) {
  return (
    <p className="mx-6 my-4 flex gap-2 border-y border-danger/50 py-3 text-meta text-danger" role="alert">
      <AlertIcon size={16} className="mt-px shrink-0" />
      {message || "Não foi possível atualizar a sacola."} Tente novamente em instantes.
    </p>
  );
}

function CartSkeleton({ variant }: { variant: Variant }) {
  return (
    <div className={cn("flex flex-col gap-5", variant === "drawer" ? "px-6 py-6" : "py-6")} aria-busy="true">
      <span className="sr-only">Carregando a sacola</span>
      {[0, 1].map((i) => (
        <div key={i} className="flex gap-4">
          <Skeleton className="aspect-[4/5] w-20" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-auto h-9 w-28" />
          </div>
        </div>
      ))}
      <Skeleton className="mt-4 h-24 w-full" />
    </div>
  );
}
