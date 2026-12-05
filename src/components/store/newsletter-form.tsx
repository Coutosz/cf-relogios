"use client";

import Link from "next/link";
import { useActionState, useId, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Checkbox } from "@/components/ui/field";
import { AlertIcon, ArrowRightIcon, CheckIcon } from "@/components/ui/icons";
import { NEWSLETTER_CONSENT_TEXT } from "@/content/consent";
import { subscribeNewsletter, type FormState } from "@/server/lgpd/actions";

const initial: FormState = { status: "idle", message: "" };

/**
 * Newsletter opt-in with an explicit, unticked consent checkbox (LGPD art. 8º).
 * Works without JavaScript: it is a plain <form action> bound to a server action.
 */
export function NewsletterForm({ className, tone = "default" }: { className?: string; tone?: "default" | "feature" }) {
  const [state, action, pending] = useActionState(subscribeNewsletter, initial);
  const [, startTransition] = useTransition();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const emailErr = state.fieldErrors?.email;
  const consentErr = state.fieldErrors?.consent;

  if (state.status === "success") {
    return (
      <div className={cn("flex items-start gap-3 border-y border-gold-deep py-4", className)} role="status">
        <CheckIcon size={18} className="mt-0.5 shrink-0 text-gold" />
        <p className="text-body text-ivory">{state.message}</p>
      </div>
    );
  }

  return (
    <form
      action={action}
      className={cn("flex min-w-0 flex-col gap-4", className)}
      noValidate
      onSubmit={(event) => {
        // With JavaScript: submit in a transition instead of React's form action, which resets
        // the form afterwards and would erase what was typed when the server returns an error.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-email`} className="label text-mist">
          Seu e-mail
        </label>
        <div
          className={cn(
            "flex items-stretch border-b transition-colors focus-within:border-gold",
            emailErr ? "border-danger" : "border-control",
          )}
        >
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            size={1}
            maxLength={160}
            placeholder="nome@exemplo.com"
            aria-invalid={emailErr ? true : undefined}
            aria-describedby={emailErr ? `${id}-email-err` : undefined}
            className={cn(
              "w-full min-w-0 flex-1 bg-transparent py-3 text-ivory placeholder:text-mist/60 focus:outline-none",
              tone === "feature" ? "font-display text-title [font-stretch:var(--heading-stretch)]" : "text-copy",
            )}
          />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            loading={pending}
            className="shrink-0 px-2"
            icon={<ArrowRightIcon size={16} />}
          >
            Inscrever
          </Button>
        </div>
        {emailErr ? (
          <p id={`${id}-email-err`} className="flex items-start gap-1.5 text-meta text-danger">
            <AlertIcon size={15} className="mt-px shrink-0" />
            {emailErr}
          </p>
        ) : null}
      </div>
      <Checkbox name="consent" label={NEWSLETTER_CONSENT_TEXT} error={consentErr} className="text-meta" />
      {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Não preencha</label>
        <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {state.status === "error" && !emailErr && !consentErr ? (
        <p className="flex items-start gap-1.5 text-meta text-danger" role="alert">
          <AlertIcon size={15} className="mt-px shrink-0" />
          {state.message}
        </p>
      ) : null}
      <p className="text-caption leading-relaxed text-mist">
        Detalhes em{" "}
        <Link href="/politica-de-privacidade" className="link-underline hover:text-ivory">
          Política de Privacidade
        </Link>
        .
      </p>
    </form>
  );
}
