"use client";

import { createContext, useActionState, useContext, useId, useTransition, type ReactNode } from "react";
import { initialFormState, type AdminFormState } from "./form-state";

type Ctx = { state: AdminFormState; pending: boolean };
const FormCtx = createContext<Ctx>({ state: initialFormState, pending: false });

export const useAdminForm = () => useContext(FormCtx);

type Props = {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  children: ReactNode;
  className?: string;
  /** Accessible name of the form (e.g. "Dados do produto"). */
  label?: string;
  encType?: "multipart/form-data";
};

/**
 * Admin form wired to a server action through `useActionState`.
 * - Without JavaScript it is a plain HTML form posting to the server action.
 * - With JavaScript it submits in a transition WITHOUT React's automatic form reset,
 *   so typed values survive validation errors.
 */
export function AdminForm({ action, children, className, label, encType }: Props) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const [, startTransition] = useTransition();
  const messageId = useId();

  return (
    <FormCtx.Provider value={{ state, pending }}>
      <form
        action={formAction}
        encType={encType}
        aria-label={label}
        aria-describedby={state.message ? messageId : undefined}
        className={className}
        onSubmit={(event) => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          const data = new FormData(event.currentTarget, submitter);
          startTransition(() => formAction(data));
        }}
      >
        <FormMessage id={messageId} />
        {children}
      </form>
    </FormCtx.Provider>
  );
}

function FormMessage({ id }: { id: string }) {
  const { state } = useAdminForm();
  return (
    <div id={id} aria-live="polite" role={state.status === "error" ? "alert" : "status"}>
      {state.message ? (
        <p
          className={`mb-4 border px-3 py-2 text-sm ${
            state.status === "error" ? "border-danger/60 text-danger" : "border-success/60 text-success"
          }`}
        >
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
