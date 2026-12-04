/**
 * Supplier identification and contact data (Decreto nº 7.962/2013, art. 2º).
 *
 * Every value marked PREENCHER must be filled with the company's REAL data before
 * going live. Nothing here may be invented. The UI shows "PREENCHER" visibly
 * until it is replaced, so missing data is never silently hidden.
 */
export const PREENCHER = "PREENCHER";

export const store = {
  brandName: "CF Relógios",
  legalName: PREENCHER, // Razão social
  cnpj: PREENCHER,
  stateRegistration: PREENCHER, // Inscrição estadual, se houver
  address: {
    street: PREENCHER,
    district: PREENCHER,
    city: PREENCHER,
    uf: PREENCHER,
    cep: PREENCHER,
  },
  contact: {
    email: PREENCHER, // e-mail de atendimento
    phone: PREENCHER, // telefone / WhatsApp com DDD
    hours: PREENCHER, // horário de atendimento
  },
  /** Encarregado pelo tratamento de dados pessoais (LGPD, art. 41). */
  dpo: {
    name: PREENCHER,
    email: PREENCHER,
  },
  social: {
    instagram: null as string | null,
  },
} as const;

export const isFilled = (value: string | null | undefined) => Boolean(value) && value !== PREENCHER;
