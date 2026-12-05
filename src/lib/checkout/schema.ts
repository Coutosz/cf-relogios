import { z } from "@/lib/zod";
import { isValidCpf, isValidPhone, onlyDigits, UFS } from "@/lib/br";
import { cartEntriesSchema } from "@/lib/cart/types";

/**
 * Checkout input — shared by the client form (instant feedback) and the server
 * action (authoritative validation). Collects only what is needed to identify the
 * buyer and deliver the order. The CPF is required for the shipping documentation
 * (declaração de conteúdo / etiqueta) since the store currently sells as pessoa física.
 */
const text = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, "Texto muito longo.");

export const checkoutSchema = z.object({
  entries: cartEntriesSchema.min(1, "Seu carrinho está vazio."),
  paymentMethod: z.enum(["pix", "card"]),
  couponCode: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Za-z0-9_-]*$/, "Cupom inválido.")
    .optional()
    .transform((v) => (v ? v.toUpperCase() : undefined)),

  name: text(5, 120, "Informe seu nome completo.").refine((v) => v.includes(" "), "Informe nome e sobrenome."),
  email: z.string().trim().toLowerCase().max(160).pipe(z.email("Informe um e-mail válido.")),
  phone: z
    .string()
    .transform(onlyDigits)
    .refine(isValidPhone, "Informe um celular com DDD."),
  cpf: z.string().transform(onlyDigits).refine(isValidCpf, "CPF inválido."),

  cep: z
    .string()
    .transform(onlyDigits)
    .refine((v) => v.length === 8, "CEP inválido."),
  street: text(2, 160, "Informe o endereço."),
  number: text(1, 20, "Informe o número."),
  complement: z.string().trim().max(80).optional().default(""),
  district: text(2, 80, "Informe o bairro."),
  city: text(2, 80, "Informe a cidade."),
  uf: z.enum(UFS, { message: "Selecione o estado." }),

  acceptTerms: z.literal(true, { message: "É preciso aceitar os termos para continuar." }),

  /**
   * Optional: the total (cents) the customer saw in the order summary. When sent and the
   * server total differs (price, stock or rule changed), the order is NOT created and the
   * result comes back with `cartChanged: true` so the UI can refresh the quote.
   */
  expectedTotalCents: z.number().int().nonnegative().optional(),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderNumber: string; redirectUrl: string }
  | {
      ok: false;
      error: string;
      /** Field-level messages keyed by input name. */
      fieldErrors?: Partial<Record<keyof CheckoutInput, string>>;
      /** The cart changed on the server (price, stock) — UI should refresh the quote. */
      cartChanged?: boolean;
    };
