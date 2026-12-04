"use server";

/**
 * CONTRACT (owned by the Full-Stack Engineer agent — implementation pending).
 * Both actions take FormData so they work with progressive enhancement (<form action>).
 */

export type FormState = { status: "idle" | "success" | "error"; message: string; fieldErrors?: Record<string, string> };

/** Newsletter opt-in. Requires explicit consent checkbox `consent=on`; fields: email, consent. */
export async function subscribeNewsletter(_prev: FormState, formData: FormData): Promise<FormState> {
  void formData;
  return { status: "error", message: "Em implementação." };
}

/**
 * LGPD data-subject request (art. 18). Fields: type (access|correction|deletion|portability|
 * revoke_consent|other), name, email, message.
 */
export async function submitDataRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  void formData;
  return { status: "error", message: "Em implementação." };
}
