/**
 * Consent texts shown next to opt-in checkboxes. The VERSION is stored with each consent
 * record (LGPD art. 8º: the controller must be able to prove consent). When the text
 * changes, bump the version — existing records keep the version they agreed to.
 */
export const NEWSLETTER_CONSENT_VERSION = "newsletter-2026-12-04";

export const NEWSLETTER_CONSENT_TEXT =
  "Quero receber e-mails da CF Relógios com novidades, lançamentos e ofertas. " +
  "Posso cancelar a qualquer momento pelo link presente em cada e-mail ou pela página “Seus dados”.";

/** Shown next to the data-subject request form (/seus-dados). */
export const DATA_REQUEST_NOTICE =
  "Usaremos seus dados apenas para responder a esta solicitação. Podemos pedir uma confirmação de identidade " +
  "antes de atender pedidos de acesso, correção ou exclusão, para proteger você.";
