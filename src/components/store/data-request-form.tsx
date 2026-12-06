"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { AlertIcon, CheckIcon } from "@/components/ui/icons";
import { DATA_REQUEST_NOTICE } from "@/content/consent";
import { submitDataRequest, type FormState } from "@/server/lgpd/actions";

const initial: FormState = { status: "idle", message: "" };

const TYPES = [
  { value: "access", label: "Confirmar e acessar meus dados" },
  { value: "correction", label: "Corrigir dados" },
  { value: "deletion", label: "Excluir dados" },
  { value: "portability", label: "Portabilidade dos dados" },
  { value: "revoke_consent", label: "Revogar consentimento (ex.: newsletter)" },
  { value: "other", label: "Outra solicitação" },
];

/** LGPD data-subject request (art. 18). Progressive enhancement: works without JavaScript. */
export function DataRequestForm() {
  const [state, action, pending] = useActionState(submitDataRequest, initial);
  const [, startTransition] = useTransition();
  const fe = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <div className="flex items-start gap-3 border-y border-gold-deep py-5" role="status">
        <CheckIcon size={20} className="mt-0.5 shrink-0 text-gold" />
        <p className="text-copy leading-relaxed">{state.message}</p>
      </div>
    );
  }

  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        // With JavaScript: submit in a transition instead of React's form action, which resets
        // the form afterwards and would erase what was typed when the server returns an error.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <Select label="Tipo de solicitação" name="type" defaultValue="" error={fe.type} required>
        <option value="" disabled>
          Selecione
        </option>
        {TYPES.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </Select>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Nome" name="name" autoComplete="name" maxLength={120} error={fe.name} required />
        <Input label="E-mail" name="email" type="email" autoComplete="email" maxLength={160} error={fe.email} required hint="O mesmo usado nas compras ou na newsletter." />
      </div>
      <Textarea label="Descreva a solicitação" name="message" maxLength={2000} error={fe.message} required />
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="dr-website">Não preencha</label>
        <input id="dr-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-meta leading-relaxed text-mist">{DATA_REQUEST_NOTICE}</p>
      {state.status === "error" ? (
        <p className="flex items-start gap-2 text-small text-danger" role="alert">
          <AlertIcon size={16} className="mt-px shrink-0" />
          {state.message}
        </p>
      ) : null}
      <div>
        <Button type="submit" loading={pending}>
          Enviar solicitação
        </Button>
      </div>
    </form>
  );
}
