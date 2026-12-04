"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { NEWSLETTER_CONSENT_VERSION } from "@/content/consent";
import { getDb } from "@/server/db/client";
import { dataSubjectRequests, newsletterSubscribers } from "@/server/db/schema";
import { randomToken } from "@/server/security/crypto";
import { rateLimitByIp } from "@/server/security/rate-limit";

/**
 * CONTRACT (owned by the Full-Stack Engineer agent).
 * Both actions take FormData so they work with progressive enhancement (<form action>).
 * E-mail sending is not configured yet: no confirmation e-mails are sent (see docs/arquitetura.md).
 */

export type FormState = { status: "idle" | "success" | "error"; message: string; fieldErrors?: Record<string, string> };

const emailSchema = z.string().trim().toLowerCase().max(160).pipe(z.email("Informe um e-mail válido."));

function firstErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "");
    if (key && !out[key]) out[key] = i.message;
  }
  return out;
}

const newsletterSchema = z.object({
  email: emailSchema,
  consent: z.literal("on", { message: "Marque a caixa para autorizar o envio de e-mails." }),
});

const NEWSLETTER_OK = "Inscrição registrada. Obrigado! Você pode cancelar quando quiser.";

/** Newsletter opt-in. Requires explicit consent checkbox `consent=on`; fields: email, consent. */
export async function subscribeNewsletter(_prev: FormState, formData: FormData): Promise<FormState> {
  const limit = await rateLimitByIp("newsletter", 5, 10 * 60_000);
  if (!limit.ok) return { status: "error", message: "Muitas tentativas. Tente novamente em alguns minutos." };
  // Honeypot for naive bots (field hidden from people; optional in the form).
  if (String(formData.get("website") ?? "")) return { status: "success", message: NEWSLETTER_OK };

  const parsed = newsletterSchema.safeParse({ email: formData.get("email") ?? "", consent: formData.get("consent") ?? "" });
  if (!parsed.success) {
    return { status: "error", message: "Revise os campos destacados.", fieldErrors: firstErrors(parsed.error.issues) };
  }

  try {
    const db = await getDb();
    const inserted = await db
      .insert(newsletterSubscribers)
      .values({ email: parsed.data.email, consentVersion: NEWSLETTER_CONSENT_VERSION, unsubscribeToken: randomToken(24) })
      .onConflictDoNothing()
      .returning({ id: newsletterSubscribers.id });
    if (inserted.length === 0) {
      // Already known: only a previously cancelled subscription is renewed (new consent record).
      await db
        .update(newsletterSubscribers)
        .set({ unsubscribedAt: null, consentVersion: NEWSLETTER_CONSENT_VERSION, consentedAt: new Date(), unsubscribeToken: randomToken(24) })
        .where(and(eq(newsletterSubscribers.email, parsed.data.email), isNotNull(newsletterSubscribers.unsubscribedAt)));
    }
  } catch {
    return { status: "error", message: "Não foi possível registrar agora. Tente novamente em instantes." };
  }
  // Same answer whether the e-mail was new or not (does not reveal who is subscribed).
  return { status: "success", message: NEWSLETTER_OK };
}

const REQUEST_TYPES = ["access", "correction", "deletion", "portability", "revoke_consent", "other"] as const;

const dataRequestSchema = z.object({
  type: z.enum(REQUEST_TYPES, { message: "Escolha o tipo de solicitação." }),
  name: z.string().trim().min(2, "Informe seu nome.").max(120, "Nome muito longo."),
  email: emailSchema,
  message: z
    .string()
    .trim()
    .min(10, "Descreva sua solicitação (mínimo de 10 caracteres).")
    .max(2000, "Mensagem muito longa (máximo de 2.000 caracteres)."),
});

/**
 * LGPD data-subject request (art. 18). Fields: type (access|correction|deletion|portability|
 * revoke_consent|other), name, email, message.
 */
export async function submitDataRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const limit = await rateLimitByIp("lgpd-request", 5, 60 * 60_000);
  if (!limit.ok) return { status: "error", message: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." };
  if (String(formData.get("website") ?? "")) return { status: "success", message: "Solicitação recebida." };

  const parsed = dataRequestSchema.safeParse({
    type: formData.get("type") ?? "",
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    message: formData.get("message") ?? "",
  });
  if (!parsed.success) {
    return { status: "error", message: "Revise os campos destacados.", fieldErrors: firstErrors(parsed.error.issues) };
  }

  try {
    const db = await getDb();
    const [row] = await db.insert(dataSubjectRequests).values(parsed.data).returning({ id: dataSubjectRequests.id });
    const protocol = `LGPD-${String(row!.id).padStart(6, "0")}`;
    return {
      status: "success",
      message:
        `Solicitação recebida (protocolo ${protocol}). Responderemos pelo e-mail informado dentro dos prazos da LGPD. ` +
        "Podemos pedir uma confirmação de identidade antes de atender.",
    };
  } catch {
    return { status: "error", message: "Não foi possível registrar agora. Tente novamente em instantes." };
  }
}
