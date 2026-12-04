/**
 * Supplier identification and contact data (Decreto nº 7.962/2013, art. 2º).
 *
 * The store currently operates as a PESSOA FÍSICA (no CNPJ). The decree requires the
 * supplier's name and registration number "no CPF ou no CNPJ" plus physical and
 * electronic addresses. If a CNPJ is opened later (e.g. MEI), switch `supplier.type`
 * to "pj" and fill the company data — the UI adapts the labels automatically.
 *
 * Every value marked PREENCHER must be filled with REAL data before going live.
 * Nothing here may be invented. The UI shows "PREENCHER" visibly until it is replaced.
 */
export const PREENCHER = "PREENCHER";

export type SupplierType = "pf" | "pj";

export const store = {
  brandName: "CF Relógios",
  supplier: {
    type: "pf" as SupplierType,
    /** PF: nome completo do responsável · PJ: razão social. */
    name: PREENCHER,
    /** PF: CPF · PJ: CNPJ. */
    document: PREENCHER,
  },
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

/** Labels for the supplier identification block ("Responsável · CPF" or "Razão social · CNPJ"). */
export function supplierLabels(type: SupplierType = store.supplier.type) {
  return type === "pj"
    ? { name: "Razão social", document: "CNPJ" }
    : { name: "Responsável", document: "CPF" };
}

export const isFilled = (value: string | null | undefined) => Boolean(value) && value !== PREENCHER;
