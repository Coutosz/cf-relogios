"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Monogram } from "@/components/brand/logo";
import { store, supplierLabels } from "@/config/store";
import { playSound } from "@/components/sound/store";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { AlertIcon, ArrowRightIcon, CardIcon, CheckIcon, InfoIcon, LockIcon, PixIcon } from "@/components/ui/icons";
import { Loader } from "@/components/ui/loader";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCep, formatCpf, formatPhone, onlyDigits, UFS } from "@/lib/br";
import { useCart } from "@/lib/cart/store";
import type { CartQuote } from "@/lib/cart/types";
import { useCartQuote } from "@/lib/cart/use-cart-quote";
import { checkoutSchema, type CheckoutInput } from "@/lib/checkout/schema";
import { formatBps, formatBRL } from "@/lib/money";
import { lookupCep } from "@/server/cart/actions";
import { placeOrder } from "@/server/checkout/actions";
import { Filled } from "./filled";
import { useDualQuote } from "./use-dual-quote";
import { useMounted } from "./use-mounted";

type Fields = {
  name: string;
  email: string;
  phone: string;
  cpf: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  uf: string;
};
type FieldName = keyof Fields;
type Errors = Partial<Record<FieldName | "acceptTerms", string>>;

const STEPS = [
  { id: "contato", title: "Contato", fields: ["name", "email", "phone", "cpf"] as FieldName[] },
  { id: "entrega", title: "Entrega", fields: ["cep", "street", "number", "complement", "district", "city", "uf"] as FieldName[] },
  { id: "pagamento", title: "Pagamento", fields: [] as FieldName[] },
  { id: "revisao", title: "Revisão", fields: [] as FieldName[] },
] as const;

const EMPTY: Fields = { name: "", email: "", phone: "", cpf: "", cep: "", street: "", number: "", complement: "", district: "", city: "", uf: "" };

/** Hosted checkout origins the store may send the customer to after placing an order. */
const PAYMENT_ORIGINS = ["https://www.mercadopago.com.br", "https://sandbox.mercadopago.com.br"];

/**
 * Defense in depth: only follow same-origin paths or the payment provider's hosted checkout,
 * even though the URL comes from our own server.
 */
function safeRedirect(url: string): string | null {
  try {
    const target = new URL(url, window.location.origin);
    if (target.origin === window.location.origin) return target.pathname + target.search + target.hash;
    if (target.protocol === "https:" && PAYMENT_ORIGINS.includes(target.origin)) return target.href;
  } catch {
    // fall through
  }
  return null;
}

function validateField(name: FieldName, value: string): string | undefined {
  const schema = checkoutSchema.shape[name];
  const res = schema.safeParse(value);
  return res.success ? undefined : res.error.issues[0]?.message;
}

type Props = { paymentAvailable: boolean; sandbox: boolean };

export function CheckoutForm({ paymentAvailable, sandbox }: Props) {
  const mounted = useMounted();
  const entries = useCart((s) => s.entries);
  const couponCode = useCart((s) => s.couponCode);
  const paymentMethod = useCart((s) => s.paymentMethod);
  const setPaymentMethod = useCart((s) => s.setPaymentMethod);
  const setCep = useCart((s) => s.setCep);
  const clearCart = useCart((s) => s.clear);

  const quoteState = useCartQuote({ includeShipping: true, enabled: mounted });
  const dual = useDualQuote({ includeShipping: true, enabled: mounted });
  const quote = quoteState.quote;

  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [cepStatus, setCepStatus] = useState<"idle" | "loading" | "found" | "notfound">("idle");
  const [submit, setSubmit] = useState<{ status: "idle" | "sending" | "redirecting" | "error"; message?: string; cartChanged?: boolean }>({ status: "idle" });
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const numberRef = useRef<HTMLInputElement>(null);
  const cepRequest = useRef(0);

  const pixEnabled = quote?.pixEnabled ?? dual.quote?.pixEnabled ?? true;
  // If PIX is switched off in the store, fall back to card.
  useEffect(() => {
    if (quote && !quote.pixEnabled && paymentMethod === "pix") setPaymentMethod("card");
  }, [quote, paymentMethod, setPaymentMethod]);

  const set = (name: FieldName, value: string) => {
    setFields((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: validateField(name, value) }));
  };
  const blur = (name: FieldName) => {
    const value = fields[name];
    if (value || errors[name]) setErrors((e) => ({ ...e, [name]: validateField(name, value) }));
  };

  const onCepChange = async (raw: string) => {
    const masked = formatCep(raw);
    set("cep", masked);
    const digits = onlyDigits(masked);
    if (digits.length !== 8) {
      setCepStatus("idle");
      return;
    }
    setCep(digits);
    const id = ++cepRequest.current;
    setCepStatus("loading");
    const res = await lookupCep(digits);
    if (id !== cepRequest.current) return;
    if (res.ok) {
      setFields((f) => ({
        ...f,
        street: res.data.street || f.street,
        district: res.data.district || f.district,
        city: res.data.city || f.city,
        uf: res.data.uf || f.uf,
      }));
      setErrors((e) => ({ ...e, cep: undefined, street: undefined, district: undefined, city: undefined, uf: undefined }));
      setCepStatus("found");
      numberRef.current?.focus();
    } else {
      setCepStatus("notfound");
    }
  };

  const validateStep = (i: number) => {
    const next: Errors = {};
    for (const f of STEPS[i]!.fields) next[f] = validateField(f, fields[f]);
    setErrors((e) => ({ ...e, ...next }));
    const firstBad = STEPS[i]!.fields.find((f) => next[f]);
    if (firstBad) document.getElementsByName(firstBad)[0]?.focus();
    return !firstBad;
  };

  const goTo = (i: number) => {
    setStep(i);
    setMaxStep((m) => Math.max(m, i));
    requestAnimationFrame(() => {
      const el = stepRefs.current[i];
      el?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      el?.querySelector<HTMLElement>("input, select, button")?.focus({ preventScroll: true });
    });
  };

  const continueFrom = (i: number) => {
    if (i === 1 && quote?.shipping.status === "unavailable") {
      setErrors((e) => ({ ...e, cep: "Não entregamos neste CEP ou não foi possível calcular o frete." }));
      return;
    }
    if (validateStep(i)) {
      playSound("tick");
      goTo(i + 1);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!paymentAvailable || submit.status === "sending" || submit.status === "redirecting") return;
    // Validate everything once more (client side; the server re-validates).
    const all: Errors = {};
    for (const s of STEPS) for (const f of s.fields) all[f] = validateField(f, fields[f]);
    if (!acceptTerms) all.acceptTerms = "É preciso aceitar os termos para continuar.";
    setErrors(all);
    const badStep = STEPS.findIndex((s) => s.fields.some((f) => all[f]));
    if (badStep >= 0) {
      goTo(badStep);
      return;
    }
    if (all.acceptTerms) return;
    if (!quote || quoteState.status === "loading") return;

    const input: CheckoutInput = {
      entries,
      paymentMethod,
      couponCode: couponCode || undefined,
      ...fields,
      uf: fields.uf as CheckoutInput["uf"],
      acceptTerms: true,
      expectedTotalCents: quote.pricing.totalCents,
    };
    setSubmit({ status: "sending" });
    const result = await placeOrder(input);
    if (result.ok) {
      const target = safeRedirect(result.redirectUrl);
      if (!target) {
        setSubmit({ status: "error", message: "Não foi possível abrir o pagamento. Tente novamente." });
        return;
      }
      setSubmit({ status: "redirecting" });
      playSound("confirm");
      clearCart();
      window.location.assign(target);
      return;
    }
    if (result.fieldErrors) {
      const fe = result.fieldErrors as Errors;
      setErrors((prev) => ({ ...prev, ...fe }));
      const s = STEPS.findIndex((st) => st.fields.some((f) => fe[f]));
      if (s >= 0) goTo(s);
    }
    if (result.cartChanged) quoteState.refresh();
    setSubmit({ status: "error", message: result.error, cartChanged: result.cartChanged });
  };

  if (!mounted) return <CheckoutSkeleton />;
  if (entries.length === 0 && submit.status !== "redirecting") return <EmptyCheckout />;

  const blocked = quote?.lines.some((l) => l.issue === "out_of_stock") ?? false;
  const busy = submit.status === "sending" || submit.status === "redirecting";
  const pixTotal = dual.quote?.pricing.pixAlternative?.totalCents;
  const cardTotal = dual.quote?.pricing.totalCents;

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12 lg:gap-8">
      <div className="flex min-w-0 flex-col lg:col-span-7">
        {/* Mobile: the order summary stays one tap away at the top. */}
        <details className="group/sum mb-4 border-y border-line-strong lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
            <span className="label flex items-center gap-2.5 text-ivory">
              <span
                aria-hidden="true"
                className="num text-copy leading-none text-gold transition-transform group-open/sum:rotate-45 motion-reduce:transition-none"
              >
                +
              </span>
              Resumo do pedido
            </span>
            <span className="num shrink-0 text-title-2xs text-gold">{quote ? formatBRL(quote.pricing.totalCents) : "—"}</span>
          </summary>
          <div className="border-t border-line">
            <OrderSummary quote={quote} loading={quoteState.status === "loading"} error={quoteState.error} bare />
          </div>
        </details>
        {!paymentAvailable ? (
          <Notice tone="warn" title="Pagamentos on-line temporariamente indisponíveis">
            Você pode revisar sua sacola e preencher os dados, mas não é possível concluir pedidos agora. Sua sacola fica
            salva neste navegador. Se preferir, fale com o{" "}
            <Link href="/atendimento" className="link-underline text-ivory">
              atendimento
            </Link>
            .
          </Notice>
        ) : sandbox ? (
          <Notice tone="info" title="Pagamento em modo de teste">
            O provedor de pagamento está em ambiente de testes: nenhuma cobrança real é feita.
          </Notice>
        ) : null}

        {STEPS.map((s, i) => {
          const state = i === step ? "current" : i < step || i <= maxStep ? "done" : "todo";
          return (
            <section
              key={s.id}
              ref={(el) => {
                stepRefs.current[i] = el;
              }}
              aria-labelledby={`passo-${s.id}`}
              className={cn(
                "relative scroll-mt-28 border-t transition-colors last:border-b",
                state === "current" ? "border-ivory" : "border-line-strong",
              )}
            >
              <header className="flex items-center justify-between gap-4 py-5">
                <h2 id={`passo-${s.id}`} className="flex items-center gap-4">
                  <span
                    className={cn(
                      "num inline-flex h-7 min-w-9 items-center justify-center border px-1.5 text-caption",
                      state === "current" ? "border-ivory text-ivory" : state === "done" ? "border-gold-deep text-gold" : "border-line-strong text-mist",
                    )}
                    aria-hidden="true"
                  >
                    {state === "done" && i !== step ? <CheckIcon size={14} /> : String(i + 1).padStart(2, "0")}
                  </span>
                  <span className={cn("caps-x text-title-sm leading-none", state === "todo" && "text-mist")}>{s.title}</span>
                  {i === step ? <span className="sr-only">(etapa atual)</span> : null}
                </h2>
                {i !== step && i <= maxStep ? (
                  <button type="button" onClick={() => goTo(i)} className="label link-draw text-mist hover:text-ivory">
                    Editar<span className="sr-only"> {s.title}</span>
                  </button>
                ) : null}
              </header>

              {i !== step && i <= maxStep ? <StepSummary index={i} fields={fields} paymentMethod={paymentMethod} /> : null}

              {i === step ? (
                <div className="pb-8">
                  {i === 0 ? (
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Input label="Nome completo" name="name" autoComplete="name" value={fields.name} onChange={(e) => set("name", e.target.value)} onBlur={() => blur("name")} error={errors.name} wrapperClassName="sm:col-span-2" maxLength={120} />
                      <Input label="E-mail" name="email" type="email" inputMode="email" autoComplete="email" value={fields.email} onChange={(e) => set("email", e.target.value)} onBlur={() => blur("email")} error={errors.email} hint="Para a confirmação e as atualizações do pedido." maxLength={160} />
                      <Input label="Celular com DDD" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" value={fields.phone} onChange={(e) => set("phone", formatPhone(e.target.value))} onBlur={() => blur("phone")} error={errors.phone} placeholder="(11) 91234-5678" />
                      <Input
                        label="CPF"
                        name="cpf"
                        inputMode="numeric"
                        autoComplete="off"
                        value={fields.cpf}
                        onChange={(e) => set("cpf", formatCpf(e.target.value))}
                        onBlur={() => blur("cpf")}
                        error={errors.cpf}
                        placeholder="000.000.000-00"
                        hint="Necessário para a documentação do envio (declaração de conteúdo e etiqueta de envio) e para identificar o pagamento."
                        wrapperClassName="sm:col-span-2"
                      />
                    </div>
                  ) : null}

                  {i === 1 ? (
                    <div className="grid gap-5 sm:grid-cols-6">
                      <Input
                        label="CEP"
                        name="cep"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        value={fields.cep}
                        onChange={(e) => onCepChange(e.target.value)}
                        onBlur={() => blur("cep")}
                        error={errors.cep}
                        placeholder="00000-000"
                        wrapperClassName="sm:col-span-2"
                        trailing={cepStatus === "loading" ? <Loader size={18} label="Buscando endereço" /> : cepStatus === "found" ? <CheckIcon size={16} className="text-success" /> : null}
                        hint={cepStatus === "notfound" ? "Não encontramos este CEP. Preencha o endereço manualmente." : <ShippingHint quote={quote} />}
                      />
                      <Input label="Endereço" name="street" autoComplete="address-line1" value={fields.street} onChange={(e) => set("street", e.target.value)} onBlur={() => blur("street")} error={errors.street} wrapperClassName="sm:col-span-4" maxLength={160} />
                      <Input ref={numberRef} label="Número" name="number" autoComplete="address-line2" value={fields.number} onChange={(e) => set("number", e.target.value)} onBlur={() => blur("number")} error={errors.number} wrapperClassName="sm:col-span-2" maxLength={20} />
                      <Input label="Complemento" name="complement" optional autoComplete="address-line3" value={fields.complement} onChange={(e) => set("complement", e.target.value)} error={errors.complement} wrapperClassName="sm:col-span-4" maxLength={80} />
                      <Input label="Bairro" name="district" value={fields.district} onChange={(e) => set("district", e.target.value)} onBlur={() => blur("district")} error={errors.district} wrapperClassName="sm:col-span-2" maxLength={80} />
                      <Input label="Cidade" name="city" autoComplete="address-level2" value={fields.city} onChange={(e) => set("city", e.target.value)} onBlur={() => blur("city")} error={errors.city} wrapperClassName="sm:col-span-3" maxLength={80} />
                      <Select label="UF" name="uf" autoComplete="address-level1" value={fields.uf} onChange={(e) => set("uf", e.target.value)} onBlur={() => blur("uf")} error={errors.uf} wrapperClassName="sm:col-span-1">
                        <option value="">—</option>
                        {UFS.map((uf) => (
                          <option key={uf} value={uf}>
                            {uf}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ) : null}

                  {i === 2 ? (
                    <fieldset>
                      <legend className="sr-only">Forma de pagamento</legend>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {pixEnabled ? (
                          <PayOption
                            value="pix"
                            checked={paymentMethod === "pix"}
                            onChange={() => setPaymentMethod("pix")}
                            icon={<PixIcon size={22} />}
                            title="PIX"
                            badge={quote ? `-${formatBps(quote.pixDiscountBps)}` : undefined}
                            amount={pixTotal}
                            text="Pagamento instantâneo, com desconto nos produtos elegíveis. O código PIX é gerado na página do provedor."
                          />
                        ) : null}
                        <PayOption
                          value="card"
                          checked={paymentMethod === "card"}
                          onChange={() => setPaymentMethod("card")}
                          icon={<CardIcon size={22} />}
                          title="Cartão de crédito"
                          amount={cardTotal}
                          text="Os dados do cartão são digitados apenas na página segura do provedor de pagamento, onde as opções de parcelamento são exibidas."
                        />
                      </div>
                      <p className="mt-4 flex items-start gap-2 text-meta text-mist">
                        <LockIcon size={15} className="mt-px shrink-0" />
                        Ao confirmar, você será levado ao ambiente seguro do provedor de pagamento para concluir.
                      </p>
                    </fieldset>
                  ) : null}

                  {i === 3 ? (
                    <div className="flex flex-col gap-8">
                      <dl className="grid gap-x-8 gap-y-4 text-body sm:grid-cols-2">
                        <ReviewItem label="Contato">
                          {fields.name}
                          <br />
                          <span className="text-mist">{fields.email}</span>
                        </ReviewItem>
                        <ReviewItem label="Entrega">
                          {fields.street}, {fields.number}
                          {fields.complement ? ` — ${fields.complement}` : ""}
                          <br />
                          <span className="text-mist">
                            {fields.district} · {fields.city}/{fields.uf} · {fields.cep}
                          </span>
                        </ReviewItem>
                        <ReviewItem label="Pagamento">{paymentMethod === "pix" ? "PIX" : "Cartão de crédito"}</ReviewItem>
                        <ReviewItem label="Total">
                          <span className="num text-title-sm text-gold">{quote ? formatBRL(quote.pricing.totalCents) : "—"}</span>
                        </ReviewItem>
                      </dl>
                      <ContractSummary quote={quote} paymentMethod={paymentMethod} />
                      <Checkbox
                        name="acceptTerms"
                        checked={acceptTerms}
                        onChange={(e) => {
                          setAcceptTerms(e.target.checked);
                          if (e.target.checked) setErrors((er) => ({ ...er, acceptTerms: undefined }));
                        }}
                        error={errors.acceptTerms}
                        label={
                          <>
                            Li e aceito os{" "}
                            <Link href="/termos-de-uso" target="_blank" className="link-underline text-ivory">
                              Termos de Uso
                            </Link>{" "}
                            e a{" "}
                            <Link href="/trocas-e-devolucoes" target="_blank" className="link-underline text-ivory">
                              Política de Trocas e Devoluções
                            </Link>
                            , e estou ciente da{" "}
                            <Link href="/politica-de-privacidade" target="_blank" className="link-underline text-ivory">
                              Política de Privacidade
                            </Link>
                            .
                          </>
                        }
                      />
                    </div>
                  ) : null}

                  {i < 3 ? (
                    <div className="mt-8 flex justify-end">
                      <Button type="button" onClick={() => continueFrom(i)} variant="primary" icon={<ArrowRightIcon size={16} />}>
                        Continuar
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <aside aria-label="Resumo do pedido" className="lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9 lg:self-start">
        <div className="hidden lg:block">
          <OrderSummary quote={quote} loading={quoteState.status === "loading"} error={quoteState.error} />
        </div>

        {submit.status === "error" && submit.message ? (
          <div role="alert" className="mt-4">
            <Notice tone="error" title={submit.cartChanged ? "Sua sacola mudou" : "Não foi possível concluir"}>
              {submit.cartChanged ? "Preços, estoque ou frete foram atualizados. Confira o resumo e confirme novamente." : submit.message}
            </Notice>
          </div>
        ) : null}
        {blocked ? (
          <div className="mt-4">
            <Notice tone="error" title="Há itens esgotados">
              Volte à{" "}
              <Link href="/carrinho" className="link-underline text-ivory">
                sacola
              </Link>{" "}
              e remova os itens esgotados para continuar.
            </Notice>
          </div>
        ) : null}

        <div className="mt-5">
          <Button
            type="submit"
            size="lg"
            block
            className="h-14"
            loading={busy}
            disabled={!paymentAvailable || blocked || step < 3 || !quote}
            icon={<LockIcon size={16} />}
          >
            {submit.status === "redirecting"
              ? "Indo para o pagamento…"
              : submit.status === "sending"
                ? "Criando seu pedido…"
                : paymentMethod === "pix"
                  ? "Confirmar e pagar com PIX"
                  : "Confirmar e pagar com cartão"}
          </Button>
          <p className="eyebrow mt-3 text-center text-mist">
            {step < 3 ? "Complete as etapas para confirmar o pedido." : "Você será redirecionado ao provedor de pagamento."}
          </p>
        </div>
      </aside>
    </form>
  );
}

function ShippingHint({ quote }: { quote: CartQuote | null }) {
  const sh = quote?.shipping;
  if (!sh || sh.status === "not_requested") return <>Usado para calcular o frete.</>;
  if (sh.status === "unavailable") return <span className="text-danger">{sh.reason === "no_rate" ? "Ainda não entregamos nesta região." : "Não foi possível calcular o frete para este CEP."}</span>;
  return (
    <>
      Frete para {sh.uf}: {sh.free || sh.priceCents === 0 ? "grátis" : formatBRL(sh.priceCents)}
      {sh.deliveryEstimate ? ` · ${sh.deliveryEstimate}` : ""}
    </>
  );
}

function StepSummary({ index, fields, paymentMethod }: { index: number; fields: Fields; paymentMethod: string }) {
  let text: ReactNode = null;
  if (index === 0 && fields.name) text = `${fields.name} · ${fields.email}`;
  if (index === 1 && fields.street) text = `${fields.street}, ${fields.number} — ${fields.city}/${fields.uf}`;
  if (index === 2) text = paymentMethod === "pix" ? "PIX" : "Cartão de crédito";
  if (!text) return null;
  return <p className="-mt-2 truncate pb-5 pl-[3.25rem] text-small text-mist">{text}</p>;
}

function PayOption({
  value,
  checked,
  onChange,
  icon,
  title,
  badge,
  amount,
  text,
}: {
  value: string;
  checked: boolean;
  onChange: () => void;
  icon: ReactNode;
  title: string;
  badge?: string;
  amount?: number;
  text: string;
}) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer flex-col gap-3 border p-5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold",
        checked ? "border-ivory" : "border-line-strong hover:border-ivory/60",
      )}
    >
      <input type="radio" name="paymentMethod" value={value} checked={checked} onChange={onChange} className="sr-only" />
      <span className="flex items-center justify-between gap-3">
        <span className={cn("flex items-center gap-3", checked ? "text-gold" : "text-ivory")}>
          {icon}
          <span className="text-copy text-ivory">{title}</span>
          {badge ? <span className="eyebrow border border-gold/50 px-1.5 py-0.5 text-2xs text-gold">{badge}</span> : null}
        </span>
        <span
          aria-hidden="true"
          className={cn("inline-flex h-4 w-4 items-center justify-center rounded-full border", checked ? "border-ivory" : "border-control")}
        >
          <span className={cn("h-2 w-2 rounded-full bg-ivory transition-transform", checked ? "scale-100" : "scale-0")} />
        </span>
      </span>
      {amount !== undefined ? <span className="num text-title-md leading-none tracking-[-0.02em] text-ivory">{formatBRL(amount)}</span> : null}
      <span className="text-meta leading-relaxed text-mist">{text}</span>
    </label>
  );
}

/**
 * Contract summary shown before the order is placed (Decreto nº 7.962/2013, art. 4º, I):
 * who sells, what, for how much, delivery, payment and the rights that matter most.
 * Every value comes from the server quote or src/config/store.ts (PREENCHER until filled).
 */
function ContractSummary({ quote, paymentMethod }: { quote: CartQuote | null; paymentMethod: string }) {
  const labels = supplierLabels();
  const sh = quote?.shipping;
  const p = quote?.pricing;
  const rows: { label: string; value: ReactNode }[] = [
    {
      label: "Fornecedor",
      value: (
        <>
          {labels.name}: <Filled value={store.supplier.name} /> · {labels.document}: <Filled value={store.supplier.document} />
        </>
      ),
    },
    {
      label: "Produtos",
      value: quote ? (
        <ul>
          {quote.lines.map((l) => (
            <li key={l.variantId}>
              {l.quantity}× {l.name}
              {l.variantName && l.variantName.toLowerCase() !== "padrão" ? ` (${l.variantName})` : ""} —{" "}
              <span className="num">{formatBRL(l.unitPriceCents * l.quantity)}</span>
            </li>
          ))}
        </ul>
      ) : (
        "—"
      ),
    },
    {
      label: "Frete",
      value:
        sh?.status === "ok" && p ? (
          <>
            <span className="num">{p.freeShipping || p.shippingCents === 0 ? "Grátis" : formatBRL(p.shippingCents ?? 0)}</span> · prazo:{" "}
            <Filled value={sh.deliveryEstimate} />
          </>
        ) : (
          "Calculado pelo CEP"
        ),
    },
    {
      label: "Total",
      value: p ? (
        <>
          <span className="num text-ivory">{formatBRL(p.totalCents)}</span> no {(quote?.paymentMethod ?? paymentMethod) === "pix" ? "PIX" : "cartão"}, pago no
          ambiente do provedor
        </>
      ) : (
        "—"
      ),
    },
    { label: "Desistência", value: "7 dias a partir do recebimento, com devolução do valor pago (CDC, art. 49)." },
    { label: "Garantia legal", value: "90 dias para reclamar de defeitos (CDC, art. 26)." },
    { label: "Atendimento", value: <Filled value={store.contact.email} /> },
  ];
  return (
    <section aria-labelledby="resumo-contrato">
      <p className="eyebrow text-mist">Decreto nº 7.962/2013, art. 4º</p>
      <h3 id="resumo-contrato" className="caps-x mt-2 text-lede">
        Resumo do contrato
      </h3>
      <dl className="mt-4 border-t border-line text-meta">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-1 border-b border-line py-2.5 sm:grid-cols-[minmax(8rem,max-content)_minmax(0,1fr)] sm:gap-4">
            <dt className="label text-mist">{r.label}</dt>
            <dd className="text-ivory/90">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ReviewItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="label text-mist">{label}</dt>
      <dd className="mt-1.5 text-ivory/90">{children}</dd>
    </div>
  );
}

function OrderSummary({
  quote,
  loading,
  error,
  bare = false,
}: {
  quote: CartQuote | null;
  loading: boolean;
  error: string | null;
  bare?: boolean;
}) {
  const frame = bare ? "pb-5" : "border-t border-ivory pt-5";
  if (!quote) {
    return (
      <div className={frame}>
        {error ? (
          <p className="text-small text-danger" role="alert">
            {error}
          </p>
        ) : (
          <div className="flex flex-col gap-3" aria-busy="true">
            <span className="sr-only">Carregando o resumo</span>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
      </div>
    );
  }
  const p = quote.pricing;
  const sh = quote.shipping;
  return (
    <div className={frame} aria-busy={loading}>
      <div className={cn("flex items-center justify-between", bare && "sr-only")}>
        <h2 className="caps-x text-title-sm">Resumo</h2>
        {loading ? <Loader size={16} label="Atualizando valores" /> : null}
      </div>
      <ul className="mt-5 flex flex-col gap-4">
        {quote.lines.map((l) => (
          <li key={l.variantId} className="flex gap-3">
            <div className="plate aspect-[4/5] w-14 shrink-0">
              {l.image ? <Image src={l.image.url} alt="" fill sizes="56px" className="object-cover" /> : null}
              <span className="num absolute right-0 top-0 z-[2] bg-night/80 px-1 text-tiny text-paper">{l.quantity}×</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="title-x truncate text-name-xs">{l.name}</p>
              {l.variantName && l.variantName.toLowerCase() !== "padrão" ? <p className="truncate text-caption text-mist">{l.variantName}</p> : null}
              {l.issue ? <p className="text-caption text-danger">{l.issue === "out_of_stock" ? "Esgotado" : `Disponível: ${l.available}`}</p> : null}
            </div>
            <p className="num text-meta">{formatBRL(l.unitPriceCents * l.quantity)}</p>
          </li>
        ))}
      </ul>
      <dl className={cn("mt-5 border-t border-line pt-4 text-small transition-opacity", loading && "opacity-60")}>
        <SummaryRow label="Subtotal" value={formatBRL(p.subtotalCents)} />
        {p.couponDiscountCents > 0 ? <SummaryRow label={`Cupom ${quote.coupon?.code ?? ""}`} value={`− ${formatBRL(p.couponDiscountCents)}`} /> : null}
        {p.pixDiscountCents > 0 ? <SummaryRow label={`Desconto PIX (${formatBps(quote.pixDiscountBps)})`} value={`− ${formatBRL(p.pixDiscountCents)}`} gold /> : null}
        <SummaryRow
          label="Frete"
          value={sh.status === "ok" ? (p.freeShipping || p.shippingCents === 0 ? "Grátis" : formatBRL(p.shippingCents ?? 0)) : sh.status === "unavailable" ? "Indisponível" : "Informe o CEP"}
          muted={sh.status !== "ok"}
        />
        {sh.status === "ok" && sh.deliveryEstimate ? <SummaryRow label="Prazo estimado" value={sh.deliveryEstimate} muted /> : null}
      </dl>
      {quote.coupon && quote.coupon.status !== "applied" ? (
        <p className="mt-2 flex items-start gap-1.5 text-caption text-mist">
          <InfoIcon size={13} className="mt-px shrink-0" />
          {quote.coupon.status === "not_combinable_pix_better"
            ? `No PIX vale o desconto do PIX, maior que o do cupom ${quote.coupon.code}.`
            : quote.coupon.status === "below_minimum"
              ? `O cupom ${quote.coupon.code} exige um valor mínimo de compra.`
              : `Cupom ${quote.coupon.code} inválido ou expirado.`}
        </p>
      ) : null}
      <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
        <span className="text-body">Total {quote.paymentMethod === "pix" ? "no PIX" : "no cartão"}</span>
        <span className="num text-figure leading-none tracking-[-0.03em] text-gold">{formatBRL(p.totalCents)}</span>
      </div>
      {sh.status !== "ok" ? <p className="mt-2 text-right text-caption text-mist">Frete somado após informar o CEP.</p> : null}
      <Link href="/carrinho" className="label link-draw mt-5 inline-block text-mist hover:text-ivory">
        Alterar sacola
      </Link>
    </div>
  );
}

function SummaryRow({ label, value, gold, muted }: { label: string; value: string; gold?: boolean; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className={muted ? "text-mist" : "text-ivory/85"}>{label}</dt>
      <dd className={cn("num text-right", gold && "text-gold", muted && "text-mist")}>{value}</dd>
    </div>
  );
}

function Notice({ tone, title, children }: { tone: "info" | "warn" | "error"; title: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "mb-4 flex gap-3 border-y py-4 text-small leading-relaxed",
        tone === "info" && "border-line-strong text-ivory/85",
        tone === "warn" && "border-gold/50 text-ivory/90",
        tone === "error" && "border-danger/60 text-ivory/90",
      )}
    >
      {tone === "info" ? <InfoIcon size={18} className="mt-0.5 shrink-0 text-mist" /> : <AlertIcon size={18} className={cn("mt-0.5 shrink-0", tone === "warn" ? "text-gold" : "text-danger")} />}
      <div>
        <p className="font-medium text-ivory">{title}</p>
        <p className="mt-1 text-mist">{children}</p>
      </div>
    </div>
  );
}

function EmptyCheckout() {
  return (
    <div className="flex flex-col items-start border-t border-line-strong py-16">
      <Monogram decorative className="h-12 w-12 text-ivory/80" />
      <p className="eyebrow mt-8 text-gold">00 itens</p>
      <p className="caps-x mt-3 text-display-sm">Sacola vazia</p>
      <p className="mt-3 max-w-sm text-body text-mist">Adicione um relógio à sacola para finalizar a compra.</p>
      <ButtonLink href="/relogios" variant="secondary" className="mt-8">
        Ver relógios
      </ButtonLink>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12 lg:gap-8" aria-busy="true">
      <span className="sr-only">Carregando o checkout</span>
      <div className="flex flex-col gap-4 lg:col-span-7">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
      <Skeleton className="h-96 w-full lg:col-span-4 lg:col-start-9" />
    </div>
  );
}
